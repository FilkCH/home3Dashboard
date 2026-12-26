const HOUR = 3600000;
const dayKey = (date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/**
 * Turns daily, twice daily or hourly forecasts into one entry per day.
 * @param {object[]} forecast as Home Assistant sends it
 * @param {Date} now
 */
export function groupByDay(forecast, now) {
  const groups = new Map();
  for (const entry of forecast) {
    const date = new Date(entry.datetime);
    const key = dayKey(date);
    if (!groups.has(key)) groups.set(key, { date, entries: [] });
    groups.get(key).entries.push(entry);
  }
  const days = [...groups.values()].map(({ date, entries }) => {
    const daytime = entries.filter((entry) => entry.is_daytime !== false);
    const relevant = daytime.length ? daytime : entries;
    return {
      date,
      condition: relevant[Math.floor(relevant.length / 2)].condition,
      high: Math.max(...entries.map((entry) => entry.temperature)),
      low: Math.min(...entries.map((entry) => entry.templow ?? entry.temperature)),
    };
  });
  const today = dayKey(now);
  // 22 hours instead of 24, because of the change to summer time
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() + 22 * HOUR;
  return {
    today: days.find((day) => dayKey(day.date) === today),
    next: days.filter((day) => day.date.getTime() >= tomorrow && dayKey(day.date) !== today),
  };
}
