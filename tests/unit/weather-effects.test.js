import assert from 'node:assert/strict';
import { test } from 'node:test';
import en from '../../src/i18n/en.js';
import { effectsOf, windSpeed } from '../../src/features/weather-effects/effects.js';

test('clear and unknown weather shows nothing', () => {
  for (const condition of ['sunny', 'clear-night', 'unavailable', undefined])
    assert.deepEqual(effectsOf(condition), {});
  assert.deepEqual(effectsOf('unavailable', { wind_speed: 80 }), {});
});

test('every other condition of Home Assistant has an effect', () => {
  const calm = ['sunny', 'clear-night', 'exceptional'];
  for (const condition of Object.keys(en.weather).filter((name) => !calm.includes(name)))
    assert.ok(Object.keys(effectsOf(condition)).length, condition);
});

test('strong wind adds gusts to any weather, in every unit', () => {
  assert.equal(effectsOf('rainy', { wind_speed: 20, wind_speed_unit: 'km/h' }).wind, undefined);
  assert.equal(effectsOf('rainy', { wind_speed: 20, wind_speed_unit: 'm/s' }).wind, 1);
  assert.ok(effectsOf('sunny', { wind_speed: 40, wind_speed_unit: 'km/h' }).wind > 0);
  assert.equal(windSpeed({ wind_speed: 10, wind_speed_unit: 'mph' }), 16.09);
});
