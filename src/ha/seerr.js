/** Movies and shows from Seerr, through our own integration in Home Assistant, which holds the API key. */

/**
 * @typedef {object} Title
 * @property {'movie' | 'tv'} type
 * @property {number} id
 * @property {string} title
 * @property {string} year empty if it is not known
 * @property {number} rating from 0 to 10, 0 = nobody voted
 * @property {string} overview
 * @property {string | null} poster address of the picture
 * @property {'requested' | 'partial' | 'available' | null} status
 * @property {Season[] | null} [seasons] only for shows, null if they could not be read
 *
 * @typedef {{ number: number, status: Title['status'] }} Season
 */

/** Are both integrations set up? */
export const hasSeerr = (hass) =>
  ['wohnung_3d', 'overseerr'].every((name) => hass.config?.components?.includes(name));

/** @returns {Promise<{ movies: Title[], shows: Title[] }>} most popular first */
export async function fetchTrending(hass, language) {
  const { movies, shows } = await hass.callWS({ type: 'wohnung_3d/trending', language });
  const withType = (type) => (title) => ({ ...title, type });
  return { movies: movies.map(withType('movie')), shows: shows.map(withType('tv')) };
}

/** Seasons that can still be requested. */
export const openSeasons = ({ seasons }) => (seasons || []).filter(({ status }) => !status);

/** @param {'all' | number[]} [seasons] only for shows */
export const requestTitle = (hass, { type, id }, seasons = 'all') =>
  hass.callWS({
    type: 'wohnung_3d/request',
    media_type: type,
    media_id: id,
    ...(type === 'tv' ? { seasons } : {}),
  });

/** The title after a request, until Seerr reports it itself. */
export function afterRequest(title, requested) {
  const seasons = title.seasons?.map((season) =>
    !season.status && (requested === 'all' || requested.includes(season.number))
      ? { ...season, status: 'requested' }
      : season,
  );
  return { ...title, status: title.status || 'requested', ...(seasons ? { seasons } : {}) };
}

/** Titles for the small card: a movie and a show in turns, without those that are already there. */
export function pickTitles({ movies, shows }) {
  const isNew = ({ status }) => !status;
  const [first, second] = [movies.filter(isNew), shows.filter(isNew)];
  const turns = Array.from({ length: Math.max(first.length, second.length) }, (_, i) => [
    first[i],
    second[i],
  ]);
  return turns.flat().filter(Boolean);
}
