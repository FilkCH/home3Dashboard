/** Finds the server's sensors by integration, whatever language they are named in. */

const DISK_USE = ['systemmonitor:disk_use_percent', 'glances:disk_usage'];

/** Our name -> "integration:translation_key", first match wins. */
const SENSOR_KEYS = {
  cpu: ['systemmonitor:processor_use', 'glances:cpu_usage'],
  memory: ['systemmonitor:memory_use_percent', 'glances:memory_usage'],
  disk: DISK_USE,
  temperature: ['systemmonitor:processor_temperature'],
  network_in: ['systemmonitor:throughput_network_in', 'glances:network_rx'],
  network_out: ['systemmonitor:throughput_network_out', 'glances:network_tx'],
  blocked: ['adguard:dns_queries_blocked'],
  blocked_percent: ['adguard:dns_queries_blocked_ratio'],
  containers_running: ['portainer:containers_running', 'glances:container_active'],
  containers_stopped: ['portainer:containers_stopped'],
  storage_free: ['systemmonitor:disk_free', 'glances:disk_free'],
  storage_percent: DISK_USE,
};
export const SENSOR_NAMES = Object.keys(SENSOR_KEYS);

/** Taken from the same device as the CPU, so that two servers do not get mixed. */
const SAME_DEVICE = ['memory', 'disk', 'temperature', 'network_in', 'network_out'];
const NETWORK = ['network_in', 'network_out'];
const SUMMED = [...NETWORK, 'containers_running', 'containers_stopped'];
/** Virtual network cards would count the same traffic twice. */
const VIRTUAL_NETWORK = /_(lo|ifb\d*|veth\w*|br_?\w*|docker\d*|virbr\w*)(_|$)|loopback/i;
const DEFAULT_STORAGE = '/srv/storage';

/**
 * @param {object} options "server" from the card's YAML; sensors named there win
 * @returns {Record<string, string[]>} sensor name -> entities, several are added up
 */
export function detectServerSensors(hass, options) {
  const byKey = {};
  for (const [entity, { platform, translation_key: key, device_id: device }] of Object.entries(
    hass.entities || {},
  ))
    if (key && hass.states[entity]) (byKey[`${platform}:${key}`] ??= []).push({ entity, device });
  const find = (name) => SENSOR_KEYS[name].map((key) => byKey[key]).find(Boolean) || [];

  const isStorage = storageFilter(hass, options.storage || DEFAULT_STORAGE);
  const cpuDevice = options.cpu ? hass.entities?.[options.cpu]?.device_id : find('cpu')[0]?.device;
  const hasCpu = !!options.cpu || find('cpu').length > 0;

  const result = {};
  for (const name of SENSOR_NAMES) {
    if (options[name]) {
      result[name] = [options[name]].flat();
      continue;
    }
    let found = find(name);
    if (hasCpu && SAME_DEVICE.includes(name)) found = found.filter(({ device }) => device === cpuDevice);
    let entities = found.map(({ entity }) => entity);
    if (name.startsWith('storage')) entities = entities.filter(isStorage);
    // the main disk has the shortest name; mounted images are often 100 % full
    if (name === 'disk') entities = entities.filter((e) => !isStorage(e)).sort((a, b) => a.length - b.length);
    if (NETWORK.includes(name)) {
      const real = entities.filter((entity) => !VIRTUAL_NETWORK.test(entity));
      if (real.length) entities = real;
    }
    if (!SUMMED.includes(name)) entities = entities.slice(0, 1);
    if (entities.length) result[name] = entities;
  }
  return result;
}

/** Recognises sensors of a folder by entity id or name. */
function storageFilter(hass, folder) {
  const path = folder.replace(/\/+$/, '');
  const idEnding = `_${path
    .replace(/^\//, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')}`;
  return (entity) =>
    entity.endsWith(idEnding) ||
    (hass.states[entity].attributes.friendly_name || '').split(' ').includes(path);
}
