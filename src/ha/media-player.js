/** What Home Assistant's media players can do and what they show. */

/** Home Assistant's feature flags. */
export const CAN = { PAUSE: 1, PREVIOUS: 16, NEXT: 32, STOP: 4096, PLAY: 16384 };

/** Title and second line of what is playing, empty when unknown. */
export function trackOf({ attributes }) {
  return {
    title: attributes.media_title || attributes.app_name || attributes.source || '',
    subtitle:
      attributes.media_artist ||
      attributes.media_series_title ||
      attributes.media_channel ||
      attributes.media_album_name ||
      '',
  };
}

/** Full address of a picture that Home Assistant gave as a path. */
export const pictureUrl = (hass, picture) => (picture && hass.hassUrl ? hass.hassUrl(picture) : picture);
