import { clamp } from '../../core/math.js';

/**
 * What the background shows in each Home Assistant condition. Strength 0 to 1 of:
 * haze = thin high clouds, clouds, fog, rain, snow, hail, wind = passing gusts, lightning
 */
const EFFECTS = {
  sunny: {},
  'clear-night': {},
  partlycloudy: { haze: 0.4, clouds: 0.6 },
  cloudy: { haze: 0.8, clouds: 1 },
  fog: { fog: 1, haze: 0.4 },
  rainy: { haze: 0.8, clouds: 0.8, rain: 0.65 },
  pouring: { haze: 1, clouds: 1, rain: 1 },
  snowy: { haze: 0.8, clouds: 0.6, snow: 1 },
  'snowy-rainy': { haze: 0.8, clouds: 0.7, snow: 0.6, rain: 0.45 },
  hail: { haze: 0.8, clouds: 0.9, hail: 1 },
  lightning: { haze: 1, clouds: 1, lightning: 1 },
  'lightning-rainy': { haze: 1, clouds: 1, rain: 0.8, lightning: 1 },
  windy: { haze: 0.3, wind: 1 },
  'windy-variant': { haze: 0.6, clouds: 0.8, wind: 1 },
};

const TO_KMH = { 'km/h': 1, 'm/s': 3.6, mph: 1.609, kn: 1.852, 'ft/s': 1.097 };
/** Wind in km/h from which gusts appear, and where they are strongest. */
const GUSTS = [25, 55];

/** Wind speed of a weather entity in km/h, 0 if unknown. */
export function windSpeed({ wind_speed: speed, wind_speed_unit: unit } = {}) {
  return (Number(speed) || 0) * (TO_KMH[unit] ?? 1);
}

/** @returns {Record<string, number>} strength of every visible effect */
export function effectsOf(condition, attributes) {
  const effects = { ...EFFECTS[condition] };
  const gusts = clamp((windSpeed(attributes) - GUSTS[0]) / (GUSTS[1] - GUSTS[0]), 0, 1);
  // rarely reported as a condition of its own, for example while it rains
  if (EFFECTS[condition] && gusts > 0) effects.wind = Math.max(effects.wind || 0, gusts);
  return effects;
}
