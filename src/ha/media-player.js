/** What Home Assistant's media players can do and what they show. */

/** Home Assistant's feature flags. */
export const CAN = {
  PAUSE: 1,
  SEEK: 2,
  VOLUME_SET: 4,
  PREVIOUS: 16,
  NEXT: 32,
  VOLUME_STEP: 1024,
  STOP: 4096,
  PLAY: 16384,
};

/** Android TV Remote names apps by their package. These are common on a TV. */
const APP_NAMES = {
  'com.google.android.youtube.tv': 'YouTube',
  'com.google.android.youtube.tvmusic': 'YouTube Music',
  'com.google.android.youtube.tvkids': 'YouTube Kids',
  'com.edde746.plezy': 'Plezy',
  'com.netflix.ninja': 'Netflix',
  'com.amazon.amazonvideo.livingroom': 'Prime Video',
  'com.disney.disneyplus': 'Disney+',
  'com.spotify.tv.android': 'Spotify',
};
const PACKAGE_NAME = /^[a-z]\w*(\.\w+)+$/i;

/** Title and second line of what is playing, empty when unknown. */
export function trackOf({ attributes }) {
  const app = APP_NAMES[attributes.app_name] || attributes.app_name;
  return {
    title: attributes.media_title || (PACKAGE_NAME.test(app) ? '' : app) || attributes.source || '',
    subtitle:
      attributes.media_artist ||
      attributes.media_series_title ||
      attributes.media_channel ||
      attributes.media_album_name ||
      '',
  };
}

/**
 * How far it has played, in seconds. Home Assistant only reports the position now and then.
 * @param {number} now in milliseconds
 * @returns {{ position: number, duration: number } | null} null without a known length, like for radio
 */
export function progressOf({ state, attributes }, now) {
  const { media_position: reported, media_duration: duration } = attributes;
  if (reported == null || !(duration > 0)) return null;
  const since = (now - new Date(attributes.media_position_updated_at)) / 1000;
  const passed = state === 'playing' && since > 0 ? since : 0;
  return { position: Math.min(Math.max(0, reported + passed), duration), duration };
}

/** Seconds as 3:05 or 1:03:05 */
export function playTime(seconds) {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60];
  const twoDigits = (value) => String(value).padStart(2, '0');
  return h ? `${h}:${twoDigits(m)}:${twoDigits(s)}` : `${m}:${twoDigits(s)}`;
}

/** Full address of a picture that Home Assistant gave as a path. */
export const pictureUrl = (hass, picture) => (picture && hass.hassUrl ? hass.hassUrl(picture) : picture);
