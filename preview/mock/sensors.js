/** Simulated climate and server sensors, set up like the real integrations. */

const ROOMS = [
  { name: 'Wohnzimmer', temperature: 21.8, carbon_dioxide: 742, humidity: 44 },
  { name: 'Büro', temperature: 22.6, carbon_dioxide: 1284, humidity: 41 },
  { name: 'Schlafzimmer', temperature: 19.1, carbon_dioxide: 618, humidity: 47 },
  { name: 'Balkon', temperature: 2.7, humidity: 81 },
  { name: 'Badezimmer', temperature: 23.2, carbon_dioxide: 701, humidity: 58 },
];
const KINDS = {
  temperature: ['°C', 'Temperatur'],
  carbon_dioxide: ['ppm', 'CO2'],
  humidity: ['%', 'Luftfeuchtigkeit'],
};

/** [integration, entity name, translation key, value, unit, friendly name] */
const SERVER = [
  ['systemmonitor', 'processor_use', 'processor_use', 23, '%', 'CPU'],
  ['systemmonitor', 'processor_temperature', 'processor_temperature', 47, '°C', 'CPU temperature'],
  ['systemmonitor', 'memory_use_percent', 'memory_use_percent', 58, '%', 'Memory'],
  ['systemmonitor', 'disk_use_percent', 'disk_use_percent', 64, '%', 'Disk'],
  ['systemmonitor', 'disk_free_srv_storage', 'disk_free', 1716.6, 'GiB', 'Disk free /srv/storage'],
  ['systemmonitor', 'disk_use_percent_srv_storage', 'disk_use_percent', 71, '%', 'Disk usage /srv/storage'],
  ['systemmonitor', 'throughput_network_in', 'throughput_network_in', 2.4, 'MB/s', 'Network in'],
  ['systemmonitor', 'throughput_network_out', 'throughput_network_out', 0.6, 'MB/s', 'Network out'],
  ['adguard', 'dns_queries_blocked', 'dns_queries_blocked', 1284, 'queries', 'Blocked'],
  ['adguard', 'dns_queries_blocked_ratio', 'dns_queries_blocked_ratio', 14.2, '%', 'Blocked ratio'],
];

/** @returns {{ states: object, entities: object, areas: object }} parts of the hass object */
export function createSensors() {
  const states = {};
  const entities = {};
  const areas = {};
  const add = (entity, value, attributes, entry) => {
    states[entity] = { entity_id: entity, state: String(value), attributes };
    entities[entity] = entry;
  };
  for (const { name, ...values } of ROOMS) {
    const id = name.toLowerCase().replace('ü', 'u');
    areas[id] = { area_id: id, name };
    for (const [kind, value] of Object.entries(values)) {
      const [unit, label] = KINDS[kind];
      add(
        `sensor.netatmo_${id}_${kind}`,
        value,
        { device_class: kind, unit_of_measurement: unit, friendly_name: `Netatmo ${name} ${label}` },
        { platform: 'netatmo', area_id: id },
      );
    }
  }
  for (const [platform, name, key, value, unit, label] of SERVER)
    add(
      `sensor.${platform}_${name}`,
      value,
      { unit_of_measurement: unit, friendly_name: label },
      { platform, translation_key: key, device_id: platform },
    );
  return { states, entities, areas };
}
