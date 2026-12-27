/** Calculations with values over time. Times are milliseconds. */

const DAY = 86400000;

/**
 * Averages for equally long steps. Sensors only report changes, so a value counts until the next one.
 * @param {{ time: number, value: number | null }[]} points in order, null = unavailable from then on
 * @returns {(number | null)[]}
 */
export function resample(points, start, end, count) {
  const step = (end - start) / count;
  let held = null;
  let next = 0;
  return Array.from({ length: count }, (_, i) => {
    const values = [];
    const stepEnd = start + step * (i + 1);
    for (; next < points.length && points[next].time < stepEnd; next++) {
      held = points[next].value;
      if (held !== null) values.push(held);
    }
    return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : held;
  });
}

/**
 * How long at least one of several things was on, in milliseconds.
 * @param {{ time: number, state: string }[][]} histories one list for each thing, in order
 */
export function timeOn(histories, start, end) {
  const spans = histories
    .flatMap((rows) =>
      rows.map(({ time, state }, i) => ({
        on: state === 'on',
        from: Math.max(start, time),
        to: Math.min(end, rows[i + 1]?.time ?? end),
      })),
    )
    .filter(({ on, from, to }) => on && to > from)
    .sort((a, b) => a.from - b.from);
  let total = 0;
  let covered = start;
  for (const { from, to } of spans) {
    total += Math.max(0, to - Math.max(from, covered));
    covered = Math.max(covered, to);
  }
  return total;
}

/** The last days as { from, to }, the oldest first, today until now. Days can have 23 or 25 hours. */
export function lastDays(now, count) {
  return Array.from({ length: count }, (_, i) => {
    const midnight = (offset) =>
      +new Date(now.getFullYear(), now.getMonth(), now.getDate() - count + 1 + i + offset);
    return { from: midnight(0), to: Math.min(+now, midnight(1)) };
  });
}

export const daysAgo = (now, days) => +now - days * DAY;

/** Lowest, highest and average, null without values. */
export function summarize(values) {
  const known = values.filter((v) => v !== null);
  if (!known.length) return null;
  return {
    low: Math.min(...known),
    high: Math.max(...known),
    average: known.reduce((sum, v) => sum + v, 0) / known.length,
  };
}

/** About three round numbers inside a range, for the lines behind a chart. */
export function roundTicks(low, high) {
  const rough = (high - low) / 3 || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((factor) => factor * power).find((s) => s >= rough);
  const ticks = [];
  for (let i = Math.ceil(low / step); i * step <= high + step / 1e6; i++) ticks.push(+(i * step).toFixed(6));
  return ticks;
}
