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
const SEEK = 2;
const VOLUME_SET = 4;
const PREVIOUS = 16;
const NEXT = 32;
const PLAY = 16384;

/** What a player reports when it starts, stops or jumps. */
const positionAt = (seconds) => ({
  media_position: seconds,
  media_position_updated_at: new Date().toISOString(),
});
/** Seconds played by now, although the state still holds an older position. */
function currentPosition({ state, attributes }) {
  const passed =
    state === 'playing' ? (Date.now() - new Date(attributes.media_position_updated_at)) / 1000 : 0;
  return Math.min(attributes.media_position + passed, attributes.media_duration);
}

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
      media_duration: 227,
      ...positionAt(72),
      volume_level: 0.35,
      supported_features: PLAY | PAUSE | PREVIOUS | NEXT | SEEK | VOLUME_SET,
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
export function applyMediaService(player, service, data) {
  const { attributes } = player;
  const changed = (more, state = player.state) => ({
    ...player,
    state,
    attributes: { ...attributes, ...more },
  });
  const playing = service === 'media_play_pause' ? player.state !== 'playing' : service === 'media_play';
  if (['media_play_pause', 'media_play', 'media_pause'].includes(service))
    return changed(
      attributes.media_duration ? positionAt(currentPosition(player)) : {},
      playing ? 'playing' : 'paused',
    );
  if (service === 'media_seek') return changed(positionAt(data.seek_position));
  if (service === 'volume_set') return changed({ volume_level: data.volume_level });
  if (service === 'volume_mute') return changed({ is_volume_muted: data.is_volume_muted });
  if (!['media_next_track', 'media_previous_track'].includes(service)) return player;
  const current = TRACKS.findIndex(([title]) => title === attributes.media_title);
  const step = service === 'media_next_track' ? 1 : TRACKS.length - 1;
  const [media_title, media_artist] = TRACKS[(current + step) % TRACKS.length];
  return changed({ media_title, media_artist, ...positionAt(0) });
}
