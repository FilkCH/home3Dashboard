import { areaOf, deviceOf, entitiesOfDomain, platformOf } from '../../ha/entities.js';
import { CAN } from '../../ha/media-player.js';

/** States in which the screen is lit, the most interesting first. */
const LIT_STATES = ['playing', 'buffering', 'paused', 'on'];
const TV_NAMES = /\b(tv|television|fernseher)\b/i;
/** Smart displays also take casts, but are no TV. */
const SMART_DISPLAYS = /\bhub\b|display/i;

export const isLit = (state) => LIT_STATES.includes(state?.state);

/**
 * Finds the media player that belongs to the TV in the plan.
 * With several, for example a TV and the box connected to it, the one that is playing wins.
 * @param {{ name: string }} [room] where the TV stands
 * @param {string | string[] | boolean} [configured] from the YAML, otherwise it is recognised by type or name
 * @returns {string | null} entity
 */
export function findTvPlayer(hass, room, configured) {
  const { states } = hass;
  const rank = (entity) => (isLit(states[entity]) ? LIT_STATES.indexOf(states[entity].state) : Infinity);
  const candidates =
    configured && configured !== true
      ? [configured].flat().filter((entity) => states[entity])
      : detect(hass, room);
  return candidates.reduce((best, entity) => (best && rank(best) <= rank(entity) ? best : entity), null);
}

/** A Chromecast is plugged into a TV. Home Assistant marks casting speakers as such. */
const isChromecast = (hass, entity) =>
  platformOf(hass, entity) === 'cast' &&
  hass.states[entity].attributes.device_class !== 'speaker' &&
  !SMART_DISPLAYS.test(deviceOf(hass, entity)?.model || '');

/** TVs and Chromecasts in the same room first, then those that belong to no room. */
function detect(hass, room) {
  const tvs = entitiesOfDomain(hass, 'media_player').filter((entity) => {
    const { device_class, friendly_name } = hass.states[entity].attributes;
    if (hass.entities?.[entity]?.hidden) return false;
    return (
      device_class === 'tv' ||
      isChromecast(hass, entity) ||
      TV_NAMES.test(`${entity.replaceAll(/[._]/g, ' ')} ${friendly_name}`)
    );
  });
  const areaName = (entity) => hass.areas?.[areaOf(hass, entity)]?.name;
  const inRoom = tvs.filter((entity) => areaName(entity) === room?.name);
  return [...inRoom, ...tvs.filter((entity) => !areaName(entity))];
}

/** The media_player service for a tap on the TV, or null if the player cannot be controlled. */
export function tapService({ state, attributes }) {
  const can = (feature) => !!(attributes.supported_features & feature);
  if (state === 'paused') return can(CAN.PLAY) ? 'media_play' : null;
  if (state === 'playing' || state === 'buffering') return can(CAN.PAUSE) ? 'media_pause' : null;
  // many TVs only report "on" and know themselves whether something is playing
  return state === 'on' && can(CAN.PAUSE) && can(CAN.PLAY) ? 'media_play_pause' : null;
}
