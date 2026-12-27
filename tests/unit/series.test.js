import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastDays, resample, roundTicks, summarize, timeOn } from '../../src/core/series.js';

test('a value counts until the next one, null while unavailable', () => {
  const points = [
    { time: 10, value: 4 },
    { time: 12, value: 6 },
    { time: 30, value: null },
    { time: 45, value: 8 },
  ];
  assert.deepEqual(resample(points, 0, 50, 5), [null, 5, 6, null, 8]);
  assert.deepEqual(resample([], 0, 10, 2), [null, null]);
});

test('time on counts overlapping lamps once and stays inside the period', () => {
  const lamp = (...changes) => changes.map(([time, state]) => ({ time, state }));
  assert.equal(timeOn([lamp([-50, 'on'], [20, 'off'], [90, 'on'])], 0, 100), 30);
  assert.equal(timeOn([lamp([10, 'on'], [40, 'off']), lamp([30, 'on'], [60, 'off'])], 0, 100), 50);
  assert.equal(timeOn([lamp([0, 'unavailable'])], 0, 100), 0);
  assert.equal(timeOn([], 0, 100), 0);
});

test('days end at midnight, today ends now', () => {
  const now = new Date(2026, 11, 27, 19);
  const days = lastDays(now, 7);
  assert.equal(days.length, 7);
  assert.equal(days[0].from, +new Date(2026, 11, 21));
  assert.equal(days[0].to, days[1].from);
  assert.deepEqual(days[6], { from: +new Date(2026, 11, 27), to: +now });
});

test('summary ignores gaps', () => {
  assert.deepEqual(summarize([null, 2, 4]), { low: 2, high: 4, average: 3 });
  assert.equal(summarize([null]), null);
});

test('round numbers for the lines behind a chart', () => {
  assert.deepEqual(roundTicks(400, 1500), [500, 1000, 1500]);
  assert.deepEqual(roundTicks(19.4, 23.1), [20, 22]);
  assert.deepEqual(roundTicks(-3, 3), [-2, 0, 2]);
});
