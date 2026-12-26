import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectServerSensors } from '../../src/features/server/sensor-detection.js';
import { toBytesPerSecond, toGigabytes } from '../../src/features/server/units.js';

/** @param {[string, string, string?][]} sensors [entity, translation key, device] */
const hassWith = (sensors) => ({
  states: Object.fromEntries(sensors.map(([entity]) => [entity, { state: '1', attributes: {} }])),
  entities: Object.fromEntries(
    sensors.map(([entity, key, device = 'server']) => [
      entity,
      { platform: 'systemmonitor', translation_key: key, device_id: device },
    ]),
  ),
});

test('storage is told apart from the main disk', () => {
  const found = detectServerSensors(
    hassWith([
      ['sensor.disk_use_percent_srv_storage', 'disk_use_percent'],
      ['sensor.disk_use_percent_snap_core', 'disk_use_percent'],
      ['sensor.disk_use_percent', 'disk_use_percent'],
      ['sensor.disk_free_srv_storage', 'disk_free'],
      ['sensor.disk_free', 'disk_free'],
    ]),
    {},
  );
  assert.deepEqual(found.disk, ['sensor.disk_use_percent']);
  assert.deepEqual(found.storage_free, ['sensor.disk_free_srv_storage']);
  assert.deepEqual(found.storage_percent, ['sensor.disk_use_percent_srv_storage']);
});

test('virtual network cards are not counted', () => {
  const found = detectServerSensors(
    hassWith([
      ['sensor.in_eth0', 'throughput_network_in'],
      ['sensor.in_docker0', 'throughput_network_in'],
      ['sensor.in_lo', 'throughput_network_in'],
    ]),
    {},
  );
  assert.deepEqual(found.network_in, ['sensor.in_eth0']);
});

test('two servers are not mixed, and the YAML wins', () => {
  const hass = hassWith([
    ['sensor.a_cpu', 'processor_use', 'a'],
    ['sensor.b_memory', 'memory_use_percent', 'b'],
  ]);
  assert.equal(detectServerSensors(hass, {}).memory, undefined);
  assert.deepEqual(detectServerSensors(hass, { memory: 'sensor.mine' }).memory, ['sensor.mine']);
});

test('units', () => {
  assert.equal(toGigabytes(1, 'GiB'), 1.073741824);
  assert.equal(toGigabytes(50), 50);
  assert.equal(toBytesPerSecond(8, 'Mbit/s'), 1e6);
});
