import { areaOf, areaOfPlace, deviceOf, entitiesOfDomain, platformOf } from '../../ha/entities.js';
import { CAN } from '../../ha/media-player.js';

/** States in which the screen is lit, the most interesting first. */
const LIT_STATES = ['playing', 'buffering', 'paused', 'on'];
const TV_NAMES = /\b(tv|television|fernseher)\b/i;
/** Smart displays also take casts, but are no TV. */
const SMART_DISPLAYS = /\bhub\b|display/i;
/** They know what apps on the TV play, with title and poster, one player for each device. */
const MEDIA_SERVERS = ['plex', 'jellyfin', 'emby'];
/** Apps that play from these servers, as Android TV Remote reports them. */
const MEDIA_SERVER_APPS = [
  'com.edde746.plezy',
  'com.plexapp.android',
  'org.jellyfin.androidtv',
  'tv.emby.embyatv',
];
/** What apps call a TV box that has no name of its own. */
const TV_BOX_NAMES = /chromecast|google tv/i;

/** Home screen and screen saver of Google TV: the box is on, but nobody watches anything. */
const HOME_SCREENS = [
  'com.google.android.apps.tv.launcherx',
  'com.google.android.tvlauncher',
  'com.google.android.apps.tv.dreamx',
  'com.google.android.backdrop',
];

/** Not "idle": a Chromecast then still names the last app that was cast to it, even while another one plays. */
export const isLit = (state) =>
  LIT_STATES.includes(state?.state) &&
  !(state.state === 'on' && HOME_SCREENS.includes(state.attributes.app_id || state.attributes.app_name));

/**
 * Finds the media players that belong to the TV in the plan, the one to show first.
 * With several, for example a TV and the box connected to it, the one that is playing comes first.
 * @param {object[]} places all rooms of the plan
 * @param {string} roomId where the TV stands
 * @param {string | string[] | boolean} [configured] from the YAML, otherwise they are recognised by type or name
 * @returns {string[]} entities
 */
export function findTvPlayers(hass, places, roomId, configured) {
  const { states } = hass;
  const rank = (entity) =>
    isLit(states[entity]) ? LIT_STATES.indexOf(states[entity].state) : LIT_STATES.length;
  const players =
    configured && configured !== true
      ? [configured].flat().filter((entity) => states[entity])
      : detect(hass, places, roomId);
  return players.sort((a, b) => rank(a) - rank(b));
}

/**
 * Some players only report what is playing. Another one of the same TV can then control it,
 * for example the remote control of a Chromecast.
 * @param {string[]} players all players of the TV
 * @param {string} player the one to control
 * @param {number} feature from CAN
 * @returns {string | null} the player that takes the command
 */
export function controllerOf(hass, players, player, feature) {
  const can = (entity) => !!(hass.states[entity]?.attributes.supported_features & feature);
  if (can(player)) return player;
  if (!players.includes(player)) return null;
  return players.find((entity) => isLit(hass.states[entity]) && can(entity)) || null;
}

const NOT_REACHABLE = ['off', 'unavailable', 'unknown'];

/**
 * Who changes the volume of a player. For the TV this can be another of its players, also one that is
 * idle: a Chromecast sets the volume while an app of its own plays.
 * @param {string[]} players all players of the TV
 * @param {string} player the one that is shown
 * @returns {{ entity: string, level: number | null, muted: boolean } | null}
 *   level from 0 to 1, null if it can only be made louder and quieter
 */
export function volumeOf(hass, players, player) {
  const candidates = [player, ...(players.includes(player) ? players : [])].filter(
    (entity) => hass.states[entity] && !NOT_REACHABLE.includes(hass.states[entity].state),
  );
  const attributes = (entity) => hass.states[entity].attributes;
  const can = (entity, feature) => !!(attributes(entity).supported_features & feature);
  const exact = candidates.find((e) => can(e, CAN.VOLUME_SET) && attributes(e).volume_level != null);
  if (exact) {
    const { volume_level: level, is_volume_muted: muted } = attributes(exact);
    return { entity: exact, level, muted: !!muted };
  }
  const stepwise = candidates.find((e) => can(e, CAN.VOLUME_STEP));
  return stepwise ? { entity: stepwise, level: null, muted: false } : null;
}

/**
 * What a tap on the TV does.
 * @param {string[]} players from findTvPlayers
 * @returns {{ entity: string, service: string } | null}
 */
export function tapAction(hass, players) {
  const [shown] = players;
  if (!isLit(hass.states[shown])) return null;
  const { state } = hass.states[shown];
  const [service, feature] = {
    paused: ['media_play', CAN.PLAY],
    // many TVs only report "on" and know themselves whether something is playing
    on: ['media_play_pause', CAN.PAUSE],
  }[state] || ['media_pause', CAN.PAUSE];
  const entity = controllerOf(hass, players, shown, feature);
  return entity && { entity, service };
}

/** A Chromecast is plugged into a TV. Home Assistant marks casting speakers as such. */
const isChromecast = (hass, entity) =>
  platformOf(hass, entity) === 'cast' &&
  hass.states[entity].attributes.device_class !== 'speaker' &&
  !SMART_DISPLAYS.test(deviceOf(hass, entity)?.model || '');

const isMediaServer = (hass, entity) => MEDIA_SERVERS.includes(platformOf(hass, entity));

/** The TVs in the room, and what media servers play on them. */
function detect(hass, places, roomId) {
  const tvs = detectTvs(hass, places, roomId);
  const tvNames = tvs.flatMap((entity) => {
    const device = deviceOf(hass, entity);
    return [hass.states[entity].attributes.friendly_name, device?.name_by_user, device?.name].filter(Boolean);
  });
  const sessions = entitiesOfDomain(hass, 'media_player').filter(
    (entity) => isMediaServer(hass, entity) && !hass.entities[entity].hidden,
  );
  const named = sessions.filter((entity) => {
    // "Plex (Plezy - Living room)" plays on the Chromecast "Living room"
    const name = hass.states[entity].attributes.friendly_name || '';
    return TV_BOX_NAMES.test(name) || TV_NAMES.test(name) || tvNames.some((tv) => containsName(name, tv));
  });
  if (named.length) return [...tvs, ...named];
  // the app is open on the TV and only one device is playing, so it is this one, whatever its name
  const active = sessions.filter((entity) => isLit(hass.states[entity]));
  const appIsOpen = tvs.some((entity) => {
    const { state, attributes } = hass.states[entity];
    return state === 'on' && MEDIA_SERVER_APPS.includes(attributes.app_id || attributes.app_name);
  });
  return appIsOpen && active.length === 1 ? [...tvs, ...active] : tvs;
}

/** Is a name part of a text, as whole words? */
function containsName(text, name) {
  const words = (value) =>
    ` ${value
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .join(' ')} `;
  return words(text).includes(words(name.trim()));
}

/**
 * TVs and Chromecasts in the same room, and those without a room. If none is in the same room,
 * the rooms in Home Assistant may have other names, so only those in another room of the plan are left out.
 */
function detectTvs(hass, places, roomId) {
  const tvs = entitiesOfDomain(hass, 'media_player').filter((entity) => {
    const { device_class, friendly_name } = hass.states[entity].attributes;
    if (hass.entities?.[entity]?.hidden || isMediaServer(hass, entity)) return false;
    return (
      device_class === 'tv' ||
      isChromecast(hass, entity) ||
      TV_NAMES.test(`${entity.replaceAll(/[._]/g, ' ')} ${friendly_name}`)
    );
  });
  const placeAreas = new Map(places.map((place) => [place.id, areaOfPlace(hass, place)]));
  const roomArea = placeAreas.get(roomId);
  const inRoom = tvs.filter((entity) => roomArea && areaOf(hass, entity) === roomArea);
  const withoutRoom = tvs.filter((entity) => !areaOf(hass, entity));
  if (inRoom.length) return [...inRoom, ...withoutRoom];
  const otherAreas = [...placeAreas.values()].filter((area) => area && area !== roomArea);
  const inUnknownRoom = tvs.filter(
    (entity) => areaOf(hass, entity) && !otherAreas.includes(areaOf(hass, entity)),
  );
  return [...withoutRoom, ...inUnknownRoom];
}
