import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSensors } from '../../src/features/climate/sensor-matching.js';

const ROOM = {
  id: 'wohnzimmer',
  name: 'Wohnzimmer',
  slug: 'wohnzimmer',
  group: 'light.wohnzimmer_wohnzimmer',
};
const BALCONY = { id: 'balkon', name: 'Balkon', slug: 'balkon', group: 'light.balkon_balkon', outdoor: true };
const home = (layout = {}) => ({ places: [ROOM, BALCONY], layout });

/** One Netatmo temperature sensor as Home Assistant knows it. */
function hassWith({ name, area = null, model, platform = 'netatmo' }) {
  const entity = 'sensor.module_temperature';
  const attributes = { device_class: 'temperature', friendly_name: `${name} Temperature` };
  return {
    states: { [entity]: { state: '2.7', attributes } },
    entities: {
      [entity]: { platform, device_id: 'device' },
      [ROOM.group]: { area_id: 'wohnzimmer' },
      [BALCONY.group]: { area_id: 'balkon' },
    },
    devices: { device: { name, area_id: area, model } },
    areas: {
      wohnzimmer: { area_id: 'wohnzimmer', name: 'Wohnzimmer' },
      balkon: { area_id: 'balkon', name: 'Balkon' },
      balcony: { area_id: 'balcony', name: 'Balcony' },
    },
  };
}
const OUTDOOR = 'Smart Outdoor Module';

for (const [name, area] of [
  ['Balkon', 'balkon'],
  ['Balkon', null],
  ['Balcony', null],
  ['Netatmo Modul 1', null],
  ['Terrasse', 'wohnzimmer'],
  ['Balcony', 'balcony'],
])
  test(`outdoor module "${name}" in area ${area} belongs to the balcony, never to a room`, () => {
    const result = findSensors(hassWith({ name, area, model: OUTDOOR }), home());
    assert.equal(result.balkon.temperature, 'sensor.module_temperature');
    assert.equal(result.wohnzimmer.temperature, undefined);
  });

test('an indoor module of an unknown room is not guessed', () => {
  const result = findSensors(hassWith({ name: 'Bedroom 2', model: 'Smart Indoor Module' }), home());
  assert.deepEqual(result, { wohnzimmer: {}, balkon: {} });
});

test('choices in arrange mode win over the YAML, and the YAML over the search', () => {
  const hass = hassWith({ name: 'Wohnzimmer' });
  const yaml = { wohnzimmer: { temperature: 'sensor.yaml' } };
  const find = (layout, rooms) => findSensors(hass, home(layout), rooms).wohnzimmer.temperature;
  assert.equal(find({}, {}), 'sensor.module_temperature');
  assert.equal(find({}, yaml), 'sensor.yaml');
  assert.equal(find({ clim: { wohnzimmer: { t: 'sensor.chosen' } } }, yaml), 'sensor.chosen');
  assert.equal(find({ clim: { wohnzimmer: { t: '-' } } }, yaml), undefined);
});

test('a room name may contain any character', () => {
  const room = { ...ROOM, name: 'Room (left', group: null };
  const hass = hassWith({ name: 'Room (left' });
  assert.equal(
    findSensors(hass, { places: [room], layout: {} }).wohnzimmer.temperature,
    'sensor.module_temperature',
  );
});
