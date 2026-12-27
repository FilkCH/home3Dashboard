const TRACKS = [
  ['Sample track one', 'Sample band'],
  ['Sample track two', 'Sample band'],
  ['Sample track three', 'Sample duo'],
];
const COVER = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56">
    <rect width="56" height="56" fill="#e2684a"/>
    <circle cx="20" cy="36" r="26" fill="#f3b45b"/>
    <circle cx="42" cy="16" r="9" fill="#23405f"/>
  </svg>`,
)}`;
const PAUSE = 1;
const PREVIOUS = 16;
const NEXT = 32;
const PLAY = 16384;

export const createMediaPlayers = () => ({
  'media_player.wohnzimmer': {
    entity_id: 'media_player.wohnzimmer',
    state: 'playing',
    last_changed: '2026-12-23T15:00:00Z',
    attributes: {
      friendly_name: 'Wohnzimmer speaker',
      media_title: TRACKS[0][0],
      media_artist: TRACKS[0][1],
      entity_picture: COVER,
      supported_features: PLAY | PAUSE | PREVIOUS | NEXT,
    },
  },
  'media_player.tv': {
    entity_id: 'media_player.tv',
    state: 'paused',
    last_changed: '2026-12-23T14:00:00Z',
    attributes: { friendly_name: 'TV', media_title: 'Sample film', supported_features: PLAY | PAUSE },
  },
});

/** Changed state of a player after a media_player service. */
export function applyMediaService(player, service) {
  if (service === 'media_play_pause')
    return { ...player, state: player.state === 'playing' ? 'paused' : 'playing' };
  if (service === 'media_pause') return { ...player, state: 'paused' };
  if (service === 'media_play') return { ...player, state: 'playing' };
  const current = TRACKS.findIndex(([title]) => title === player.attributes.media_title);
  const step = service === 'media_next_track' ? 1 : TRACKS.length - 1;
  const [media_title, media_artist] = TRACKS[(current + step) % TRACKS.length];
  return { ...player, attributes: { ...player.attributes, media_title, media_artist } };
}
