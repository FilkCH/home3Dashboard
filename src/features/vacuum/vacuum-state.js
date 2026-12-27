import { deviceOf, entitiesOfDomain, numericState, platformOf } from '../../ha/entities.js';

/** Home Assistant's feature flag for "clean area". */
const CLEAN_AREA = 16384;
/** The integration that also tells where the vacuum is. */
const DREAME = 'dreame_vacuum';
const BUSY_STATES = ['cleaning', 'paused'];

const canCleanAreas = (state) => !!((state?.attributes.supported_features || 0) & CLEAN_AREA);

/** The vacuum to show: the configured one, otherwise the one that tells most about its rooms. */
export function findVacuum(hass, configured) {
  if (configured) return configured;
  const score = (entity) =>
    (platformOf(hass, entity) === DREAME ? 2 : 0) + (canCleanAreas(hass.states[entity]) ? 1 : 0);
  return (
    entitiesOfDomain(hass, 'vacuum')
      .filter((entity) => !hass.entities?.[entity]?.hidden)
      .sort((a, b) => score(b) - score(a))[0] || null
  );
}

/** Battery sensor of the same device. */
export function findBattery(hass, vacuum) {
  const device = hass.entities?.[vacuum]?.device_id;
  if (!device) return null;
  return entitiesOfDomain(hass, 'sensor').find(
    (entity) =>
      hass.entities[entity]?.device_id === device &&
      hass.states[entity].attributes.device_class === 'battery',
  );
}

/**
 * What the vacuum tells, in the same form for all integrations. Room ids are always text.
 *
 *   rooms      the vacuum's own rooms on its current map; without them Home Assistant's areas
 *   roomId     where it is now, null = unknown
 *   queue      rooms of the running job that are not finished
 *   atStation  also true while it washes its mop in the middle of a job
 */
export function readVacuum(hass, entity, battery) {
  const { state, attributes } = hass.states[entity] || { state: 'unavailable', attributes: {} };
  const ownRooms = roomsOnMap(attributes);
  const busy = BUSY_STATES.includes(state);
  const finished = (attributes.completed_segments || []).map(String);
  return {
    entity,
    state,
    busy,
    name: attributes.friendly_name || deviceOf(hass, entity)?.name || entity,
    available: !['unavailable', 'unknown'].includes(state),
    washing: attributes.washing === true,
    atStation: state === 'docked' || attributes.docked === true || attributes.washing === true,
    usesAreas: !ownRooms.length,
    rooms:
      ownRooms.length || !canCleanAreas({ attributes })
        ? ownRooms
        : Object.values(hass.areas || {}).map(({ area_id, name }) => ({ id: area_id, name })),
    roomId: attributes.current_segment ? String(attributes.current_segment) : null,
    queue: busy ? (attributes.active_segments || []).map(String).filter((id) => !finished.includes(id)) : [],
    battery: battery ? (numericState(hass, battery)?.state ?? null) : null,
  };
}

/** Dreame lists its rooms per map: { "Map 1": [{ id: 3, name: "Kitchen" }] } */
function roomsOnMap({ rooms, selected_map: map }) {
  if (!rooms || typeof rooms !== 'object') return [];
  const list = rooms[map] || Object.values(rooms)[0];
  return Array.isArray(list) ? list.map(({ id, name }) => ({ id: String(id), name: String(name) })) : [];
}

/** The service call that cleans these rooms: [domain, service, data] */
export function cleanRoomsCall({ entity, usesAreas }, roomIds) {
  return usesAreas
    ? ['vacuum', 'clean_area', { entity_id: entity, cleaning_area_id: roomIds }]
    : [DREAME, 'vacuum_clean_segment', { entity_id: entity, segments: roomIds.map(Number) }];
}
