import assert from 'node:assert/strict';
import { test } from 'node:test';
import { litPath, moonPhase } from '../../src/features/sun-moon/moon-phase.js';
import { sunColor } from '../../src/features/sun-moon/sun-moon.js';

const HOUR = 3600e3;

test('new and full moon at the time of real eclipses', () => {
  // an eclipse only happens at exactly new or full moon
  const ECLIPSES = [
    ['2024-04-08T18:21:00Z', 0],
    ['2025-03-14T06:55:00Z', 180],
    ['2026-08-12T17:37:00Z', 0],
    ['2026-03-03T11:38:00Z', 180],
  ];
  for (const [iso, expected] of ECLIPSES) {
    const { angle, name } = moonPhase(Date.parse(iso));
    const difference = Math.abs(((angle - expected + 540) % 360) - 180);
    assert.ok(difference < 1, `${iso}: ${angle} is not close to ${expected}`);
    assert.equal(name, expected ? 'full' : 'new');
  }
});

test('the moon waxes after new moon and wanes after full moon', () => {
  const newMoon = Date.parse('2026-08-12T17:37:00Z');
  const names = [3.5, 7.4, 11, 18.5, 22, 26].map((days) => moonPhase(newMoon + days * 24 * HOUR).name);
  assert.deepEqual(names, [
    'waxingCrescent',
    'firstQuarter',
    'waxingGibbous',
    'waningGibbous',
    'lastQuarter',
    'waningCrescent',
  ]);
});

test('the lit side is right when waxing and left when waning', () => {
  const arcs = (angle) => [...litPath(angle, 30).matchAll(/A(\S+) 30 0 0 (\d)/g)].map((m) => [+m[1], +m[2]]);
  // [width, direction] of the edge and of the line back up
  assert.deepEqual(arcs(60), [
    [30, 1],
    [15, 0],
  ]);
  assert.deepEqual(arcs(120), [
    [30, 1],
    [15, 1],
  ]);
  assert.deepEqual(arcs(240), [
    [30, 0],
    [15, 0],
  ]);
  assert.deepEqual(arcs(300), [
    [30, 0],
    [15, 1],
  ]);
});

test('the sun is red at the horizon and gets paler towards noon', () => {
  const blue = [-10, 0, 5, 15, 30, 50, 80].map((elevation) => sunColor(elevation)[2]);
  assert.deepEqual(
    blue,
    [...blue].sort((a, b) => a - b),
  );
  assert.ok(blue[0] < 60 && blue.at(-1) > 200);
});
