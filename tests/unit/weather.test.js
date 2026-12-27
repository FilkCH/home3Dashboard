import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupByDay, rainAhead } from '../../src/features/weather/forecast.js';

const NOW = new Date(2026, 11, 26, 14, 0);
const at = (day, hour, temperature, more = {}) => ({
  datetime: new Date(2026, 11, day, hour).toISOString(),
  condition: 'cloudy',
  temperature,
  ...more,
});

test('daily forecast: today is separate, past days are dropped', () => {
  const { today, next } = groupByDay([at(25, 12, 1), at(26, 12, 5, { templow: -1 }), at(27, 12, 3)], NOW);
  assert.deepEqual([today.high, today.low], [5, -1]);
  assert.deepEqual(
    next.map((day) => day.date.getDate()),
    [27],
  );
});

test('hourly forecast becomes one entry per day', () => {
  const { next } = groupByDay([at(27, 6, -2), at(27, 13, 4), at(27, 20, 1)], NOW);
  assert.deepEqual([next.length, next[0].high, next[0].low], [1, 4, -2]);
});

test('twice daily forecast shows the condition of the day, not of the night', () => {
  const { next } = groupByDay(
    [
      at(27, 6, 4, { is_daytime: true, condition: 'sunny' }),
      at(27, 18, -3, { is_daytime: false, condition: 'fog' }),
    ],
    NOW,
  );
  assert.deepEqual([next[0].condition, next[0].high, next[0].low], ['sunny', 4, -3]);
});

test('rain ahead: the first hour in which rain is likely', () => {
  const rainy = (hour, chance, more) => at(26, hour, 5, { precipitation_probability: chance, ...more });
  const ahead = (hours, condition = 'cloudy') => rainAhead(hours, condition, NOW);
  assert.equal(ahead([rainy(15, 20), rainy(16, 60), rainy(17, 90)]).from.getHours(), 16);
  assert.equal(ahead([rainy(15, 20), rainy(16, 60)], 'rainy'), null); // it rains already
  assert.equal(ahead([rainy(12, 90), rainy(15, 40, { condition: 'rainy' })]), null);
  assert.equal(ahead([at(27, 9, 5, { precipitation_probability: 90 })]), null); // too far away
  assert.deepEqual(rainAhead([rainy(14, 80)], 'cloudy', new Date(2026, 11, 26, 14, 20)), {
    snow: false,
    from: null,
  });
  assert.equal(ahead([]), null);
});

test('rain ahead: without probabilities, and as snow', () => {
  const ahead = (more, temperature = 5) => rainAhead([at(26, 18, temperature, more)], 'cloudy', NOW);
  assert.equal(ahead({ precipitation: 0.1 }), null);
  assert.equal(ahead({ precipitation: 0.6 }).snow, false);
  assert.equal(ahead({ condition: 'pouring' }).snow, false);
  assert.equal(ahead({ condition: 'snowy' }).snow, true);
  assert.equal(ahead({ precipitation: 1 }, -2).snow, true);
});
