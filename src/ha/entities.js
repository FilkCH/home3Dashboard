/** Read-only helpers for Home Assistant's states and registries. */

/** Area of an entity, or of the device it belongs to. */
export function areaOf(hass, entity) {
  const entry = hass.entities?.[entity];
  return entry?.area_id || hass.devices?.[entry?.device_id]?.area_id || null;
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
    Object.keys(previous.states).length !== Object.keys(hass.states).length
  );
}

export const entitiesOfDomain = (hass, domain) =>
  Object.keys(hass.states).filter((entity) => entity.startsWith(`${domain}.`));
