import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isBetween, toMinutes } from '../../src/features/night/night.js';

test('times come as text or, from YAML, as minutes', () => {
  assert.equal(toMinutes('23:00'), 1380);
  assert.equal(toMinutes('7'), 420);
  assert.equal(toMinutes(1380), 1380);
});

test('night across midnight', () => {
  const isNight = (time) => isBetween(toMinutes(time), 1380, 420);
  assert.deepEqual(['22:59', '23:00', '03:00', '06:59', '07:00', '12:00'].map(isNight), [
    false,
    true,
    true,
    true,
    false,
    false,
  ]);
});

test('night within one day, and no night at all', () => {
  assert.equal(isBetween(90, 120, 360), false);
  assert.equal(isBetween(130, 120, 360), true);
  assert.equal(isBetween(120, 120, 120), false);
});
