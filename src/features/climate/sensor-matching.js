import { areaOf, areaOfPlace, deviceOf, entitiesOfDomain, platformOf } from '../../ha/entities.js';

/** Our name -> Home Assistant's device class, and the key in saved layouts. */
const KINDS = {
  temperature: { deviceClass: 'temperature', layoutKey: 't' },
  co2: { deviceClass: 'carbon_dioxide', layoutKey: 'c' },
  humidity: { deviceClass: 'humidity', layoutKey: 'h' },
};
const DERIVED_VALUES = /feels|gef(ü|ue|u)hlt|dew|taupunkt|apparent/i;
const OUTDOOR_NAMES = /outdoor|outside|au(ss|ß)en|balkon|balcon|terrass|ext(é|e)rie/i;
const OUTDOOR_MODELS = /outdoor module|NAModule1/i;

/** Points for how well a sensor fits. The highest wins. */
const SAME_AREA = 4;
const SAME_NAME = 2;
const OUTDOOR_MODULE = 1;
const NETATMO_BONUS = 10;

/** Visible sensors of a device class, without diagnostic values. */
export function sensorsOfKind(hass, deviceClass) {
  return entitiesOfDomain(hass, 'sensor').filter(
    (entity) =>
      hass.states[entity].attributes.device_class === deviceClass &&
      !hass.entities?.[entity]?.entity_category &&
      !hass.entities?.[entity]?.hidden,
  );
}

/**
 * Finds the climate sensors of every place. In this order:
 * chosen in arrange mode, set in the YAML, same area in Home Assistant, matching name.
 * @returns {Record<string, { temperature?: string, co2?: string, humidity?: string }>}
 */
export function findSensors(hass, home, configuredRooms = {}) {
  const result = Object.fromEntries(home.places.map((place) => [place.id, {}]));
  for (const [kind, { deviceClass, layoutKey }] of Object.entries(KINDS)) {
    const candidates = sensorsOfKind(hass, deviceClass)
      .map((entity) => describe(hass, entity))
      .filter((sensor) => !DERIVED_VALUES.test(sensor.names));
    for (const place of home.places) {
      const chosen = home.layout.clim?.[place.id]?.[layoutKey];
      if (chosen === '-') continue; // "None" was chosen
      const entity = chosen || configuredRooms[place.id]?.[kind] || bestMatch(hass, place, candidates);
      if (entity) result[place.id][kind] = entity;
    }
  }
  return result;
}

function describe(hass, entity) {
  const device = deviceOf(hass, entity);
  const netatmo = platformOf(hass, entity) === 'netatmo';
  return {
    entity,
    netatmo,
    area: areaOf(hass, entity),
    names: [entity, hass.states[entity].attributes.friendly_name, device?.name_by_user, device?.name].join(
      ' ',
    ),
    // recognised by model, because the name and area can be anything
    outdoorModule: netatmo && OUTDOOR_MODELS.test(device?.model || ''),
  };
}

/** Names can contain characters with a meaning in patterns, like "Room (left)". */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function bestMatch(hass, place, sensors) {
  const pattern = place.matches || new RegExp([place.name, place.slug].map(escapeRegExp).join('|'), 'i');
  const area = areaOfPlace(hass, place);
  let best = { score: 0, entity: null };
  for (const sensor of sensors) {
    if (sensor.outdoorModule && !place.outdoor) continue;
    const fit = score(sensor, place, area, pattern);
    const total = fit && fit + (sensor.netatmo ? NETATMO_BONUS : 0);
    if (total > best.score) best = { score: total, entity: sensor.entity };
  }
  return best.entity;
}

function score(sensor, place, area, pattern) {
  if (area && sensor.area === area) return SAME_AREA;
  if (sensor.area && !place.outdoor) return 0; // it belongs to another room
  if (pattern.test(sensor.names)) return SAME_NAME;
  const looksOutdoor = sensor.netatmo && (sensor.outdoorModule || OUTDOOR_NAMES.test(sensor.names));
  return place.outdoor && looksOutdoor ? OUTDOOR_MODULE : 0;
}
