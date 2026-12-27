/** Read-only helpers for Home Assistant's states and registries. */

/** Area of an entity, or of the device it belongs to. */
export function areaOf(hass, entity) {
  const entry = hass.entities?.[entity];
  return entry?.area_id || hass.devices?.[entry?.device_id]?.area_id || null;
}

/** Area in Home Assistant that belongs to a place in the plan: that of its lights, or one with the same name. */
export function areaOfPlace(hass, place) {
  const sameName = (area) => area.name === place.name || place.matches?.test(area.name);
  return (
    (place.group && areaOf(hass, place.group)) ||
    Object.values(hass.areas || {}).find(sameName)?.area_id ||
    null
  );
}

export function deviceOf(hass, entity) {
  return hass.devices?.[hass.entities?.[entity]?.device_id];
}

export const platformOf = (hass, entity) => hass.entities?.[entity]?.platform;

/** The state object if it holds a number, otherwise null (also when unavailable). */
export function numericState(hass, entity) {
  const state = hass.states[entity];
  return state && state.state !== '' && !isNaN(state.state) ? state : null;
}

/** Were entities, devices or areas added, removed or edited? */
export function registryChanged(previous, hass) {
  return (
    previous.entities !== hass.entities ||
    previous.devices !== hass.devices ||
    previous.areas !== hass.areas ||
    entityCountChanged(previous, hass)
  );
}

export const entityCountChanged = (previous, hass) =>
  previous.states !== hass.states && entityIndex(previous.states).count !== entityIndex(hass.states).count;

/** @returns {readonly string[]} entities like light.kitchen for the domain "light" */
export const entitiesOfDomain = (hass, domain) => entityIndex(hass.states).domains[domain] || [];

/** states -> { count, domains }. Several features ask after every change, so it is only counted once. */
const indexes = new WeakMap();

/** Home Assistant never changes a states object, it always sends a new one. */
function entityIndex(states) {
  let index = indexes.get(states);
  if (!index) {
    const entities = Object.keys(states);
    index = { count: entities.length, domains: Object.create(null) };
    for (const entity of entities) (index.domains[entity.slice(0, entity.indexOf('.'))] ||= []).push(entity);
    indexes.set(states, index);
  }
  return index;
}
