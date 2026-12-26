import assert from 'node:assert/strict';
import { test } from 'node:test';
import { skyColors } from '../../src/features/daylight/sky.js';
import { sunPosition } from '../../src/features/daylight/sun-position.js';
import { tracePath } from '../../src/features/sun-path/sun-path.js';

const [LATITUDE, LONGITUDE] = [47, 8.3];
const position = (iso) => sunPosition(Date.parse(iso), LATITUDE, LONGITUDE);
const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not close to ${expected}`);

test('height at solar noon is 90° − latitude ± tilt of the earth', () => {
  near(position('2026-06-21T11:29:00Z').elevation, 90 - LATITUDE + 23.44, 0.1);
  near(position('2026-12-21T11:25:00Z').elevation, 90 - LATITUDE - 23.44, 0.1);
});

test('the sun moves from east over south to west', () => {
  near(position('2026-03-20T06:00:00Z').azimuth, 92, 5);
  near(position('2026-06-21T11:29:00Z').azimuth, 180, 1);
  near(position('2026-03-20T17:00:00Z').azimuth, 266, 5);
});

test('length of the day at the solstices', () => {
  const hours = (day) => {
    const start = Date.parse(`${day}T00:00:00Z`);
    const { sunrise, sunset } = tracePath(
      (m) => sunPosition(start + m * 60000, LATITUDE, LONGITUDE).elevation,
    );
    return (sunset - sunrise) / 60;
  };
  near(hours('2026-06-21'), 15.9, 0.1);
  near(hours('2026-12-21'), 8.5, 0.1);
});

test('no sunrise and no sunset in the polar night', () => {
  const { sunrise, sunset } = tracePath(() => -10);
  assert.deepEqual([sunrise, sunset], [null, null]);
});

test('clouds take the color out of the sky', () => {
  const colorfulness = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b);
  assert.ok(colorfulness(skyColors(30, 1)[0]) < colorfulness(skyColors(30, 0)[0]) / 3);
});
