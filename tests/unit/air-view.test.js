import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCALES, colorFor } from '../../src/features/air-view/scale.js';

test('beyond the ends of a scale the color stays the same', () => {
  assert.deepEqual(colorFor('co2', 400), SCALES.co2.stops[0][1]);
  assert.deepEqual(colorFor('co2', 5000), SCALES.co2.stops.at(-1)[1]);
  assert.deepEqual(colorFor('temperature', -12), SCALES.temperature.stops[0][1]);
  assert.deepEqual(colorFor('temperature', 35), SCALES.temperature.stops.at(-1)[1]);
});

test('fresh air is green, stale air red', () => {
  const [freshRed, freshGreen] = colorFor('co2', 650);
  const [staleRed, staleGreen] = colorFor('co2', 1950);
  assert.ok(freshGreen > freshRed);
  assert.ok(staleRed > staleGreen);
});

test('CO₂ is yellow at 1000 ppm and red from 1500', () => {
  assert.deepEqual(colorFor('co2', 1000), [255, 200, 48]);
  assert.deepEqual(colorFor('co2', 1500), [240, 56, 48]);
  assert.deepEqual(colorFor('co2', 1800), [240, 56, 48]);
});

test('cold is blue, warm is orange', () => {
  const [coldRed, , coldBlue] = colorFor('temperature', 17);
  const [warmRed, , warmBlue] = colorFor('temperature', 25);
  assert.ok(coldBlue > coldRed);
  assert.ok(warmRed > warmBlue);
});

test('colors blend evenly between two steps', () => {
  const [[from, a], [to, b]] = SCALES.co2.stops;
  assert.deepEqual(
    colorFor('co2', (from + to) / 2),
    a.map((v, i) => (v + b[i]) / 2),
  );
});
