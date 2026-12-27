/** Invents what Home Assistant would have recorded. The same times always give the same values. */

const HOUR = 3600000;
const QUARTER = HOUR / 4;

/** 1 at a certain hour of the day, less before and after. */
const peak = (hour, at, width) => {
  const distance = ((hour - at + 36) % 24) - 12;
  return Math.exp(-(distance ** 2) / (2 * width ** 2));
};
const ripple = (time) => Math.sin(time / 2.9e6) * 0.6 + Math.sin(time / 9.7e6) * 0.4;

/** entity pattern -> difference to the value now, by hour of the day */
const CURVES = [
  [/balkon_temperature/, (hour) => 4 * peak(hour, 14, 3) - 1.5, 0.3],
  [/temperature/, (hour) => 1.6 * peak(hour, 19, 4) - 1.2, 0.15],
  [/schlafzimmer_carbon/, (hour) => 700 * peak(hour, 4, 2.6), 25],
  [/carbon/, (hour) => 450 * peak(hour, 20, 2.5) + 200 * peak(hour, 12, 1.5) - 150, 25],
  [/humidity/, (hour) => 8 * peak(hour, 7, 2), 1.5],
  [/processor_use/, (hour) => 30 * peak(hour, 3, 0.8), 6],
  [/memory/, () => 0, 3],
];

function valueAt(entity, now, time) {
  const [, curve, noise] = CURVES.find(([pattern]) => pattern.test(entity)) || [null, () => 0, 0];
  const at = (moment) => {
    const date = new Date(moment);
    return curve(date.getHours() + date.getMinutes() / 60) + noise * ripple(moment);
  };
  // the curve arrives exactly at the value now
  return now + at(time) - at(Date.now());
}

const row = (time, s, a) => ({ s: String(s), lu: time / 1000, ...(a && { a }) });

/** Lights are on in the early morning and in the evening, longer in some rooms. */
function lightRows(entity, state, start, end) {
  const extra = entity.length % 4;
  const rows = [row(start, 'off')];
  for (let day = new Date(start).setHours(0, 0, 0, 0); day < end; day += 24 * HOUR)
    for (const [from, to] of [
      [6.5, 7.5 + extra / 2],
      [17 - extra, 22.5],
    ])
      rows.push(row(day + from * HOUR, 'on'), row(day + to * HOUR, 'off'));
  const past = rows.filter(({ lu }) => lu * 1000 >= start && lu * 1000 < end);
  if (past.at(-1).s !== state) past.push(row(end - HOUR / 2, state));
  return past;
}

const PLAYED = {
  'media_player.wohnzimmer': [
    [7, 0.6, { media_title: 'Sample radio' }],
    [9, 0.1, { media_title: 'Sample track one', media_artist: 'Sample band' }],
    [9.1, 0.1, { media_title: 'Sample track two', media_artist: 'Sample band' }],
    [9.2, 0.3, { media_title: 'Sample track three', media_artist: 'Sample band' }],
  ],
  'media_player.tv': [
    [10, 1.8, { media_title: 'Sample film', media_content_type: 'movie' }],
    [
      20,
      0.8,
      { media_title: 'Sample episode', media_series_title: 'Sample series', media_content_type: 'tvshow' },
    ],
  ],
};

function mediaRows(entity, start, end) {
  const rows = [row(start, 'idle', {})];
  for (let day = new Date(start).setHours(0, 0, 0, 0); day < end; day += 24 * HOUR)
    for (const [from, length, attributes] of PLAYED[entity] || [])
      rows.push(row(day + from * HOUR, 'playing', attributes), row(day + (from + length) * HOUR, 'idle', {}));
  return (
    rows
      .filter(({ lu }) => lu * 1000 >= start && lu * 1000 < end)
      .sort((a, b) => a.lu - b.lu)
      // the next song starts when the last one ends
      .filter((r, i, all) => r.s === 'playing' || all[i + 1]?.lu !== r.lu)
  );
}

function sensorRows(entity, state, start, end) {
  const rows = [];
  for (let time = start; time < end; time += QUARTER)
    rows.push(row(time, valueAt(entity, +state, time).toFixed(1)));
  return rows;
}

/** Answer to history/history_during_period */
export function recordedHistory(states, { start_time, entity_ids }) {
  const [start, end] = [+new Date(start_time), Date.now()];
  return Object.fromEntries(
    entity_ids
      .filter((entity) => states[entity])
      .map((entity) => {
        const { state } = states[entity];
        if (entity.startsWith('light.')) return [entity, lightRows(entity, state, start, end)];
        if (entity.startsWith('media_player.')) return [entity, mediaRows(entity, start, end)];
        return [entity, isNaN(state) ? [row(start, state)] : sensorRows(entity, state, start, end)];
      }),
  );
}

/** Answer to recorder/statistics_during_period */
export function recordedStatistics(states, { start_time, statistic_ids }) {
  const result = {};
  for (const entity of statistic_ids) {
    const now = +states[entity]?.state;
    if (isNaN(now)) continue;
    result[entity] = [];
    for (let time = Math.ceil(+new Date(start_time) / HOUR) * HOUR; time + HOUR <= Date.now(); time += HOUR)
      result[entity].push({ start: time, end: time + HOUR, mean: valueAt(entity, now, time) });
  }
  return result;
}
