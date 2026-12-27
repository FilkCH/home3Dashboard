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

const HOURS_AHEAD = 12;
/** From here on, rain is more likely than not. */
const LIKELY = 50;
/** In mm per hour. Only used when the service gives no probability. */
const ENOUGH = 0.2;
const SNOW = ['snowy', 'snowy-rainy'];
const WET = ['rainy', 'pouring', 'lightning-rainy', 'hail', ...SNOW];

/**
 * When it will start to rain or snow within the next hours.
 * @param {object[]} hourly forecast from Home Assistant
 * @param {string} condition weather now
 * @returns {{ snow: boolean, from: Date | null } | null} from is null if it can start any moment,
 *   the result is null if it stays dry or is already wet
 */
export function rainAhead(hourly, condition, now) {
  if (WET.includes(condition)) return null;
  const next = hourly
    .map((entry) => ({ ...entry, date: new Date(entry.datetime) }))
    .filter(({ date }) => date - now > -HOUR && date - now <= HOURS_AHEAD * HOUR)
    .sort((a, b) => a.date - b.date)
    .find(isWet);
  if (!next) return null;
  const cold = !WET.includes(next.condition) && next.temperature <= 0;
  return { snow: SNOW.includes(next.condition) || cold, from: next.date > now ? next.date : null };
}

function isWet({ condition, precipitation, precipitation_probability: probability }) {
  if (probability != null) return probability >= LIKELY;
  return WET.includes(condition) || precipitation >= ENOUGH;
}
