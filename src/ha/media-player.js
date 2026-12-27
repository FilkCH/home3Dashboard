/** What Home Assistant's media players can do and what they show. */

/** Home Assistant's feature flags. */
export const CAN = { PAUSE: 1, PREVIOUS: 16, NEXT: 32, STOP: 4096, PLAY: 16384 };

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

/** Full address of a picture that Home Assistant gave as a path. */
export const pictureUrl = (hass, picture) => (picture && hass.hassUrl ? hass.hassUrl(picture) : picture);
