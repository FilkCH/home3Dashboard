import { mix } from '../../core/math.js';

/**
 * Colors by value, softly blended in between. CO₂ turns yellow and red where the dots on the
 * room signs do. Temperature is pale where most people feel comfortable.
 */
export const SCALES = {
  co2: {
    unit: 'ppm',
    stops: [
      [600, [38, 190, 104]],
      [1000, [160, 206, 62]],
      [1300, [255, 200, 48]],
      [1650, [255, 134, 40]],
      [2000, [240, 56, 48]],
    ],
  },
  temperature: {
    unit: '°C',
    stops: [
      [16, [44, 108, 240]],
      [19, [80, 164, 250]],
      [21, [240, 220, 172]],
      [23.5, [255, 176, 72]],
      [26, [250, 104, 24]],
    ],
  },
};

/** @param {keyof SCALES} mode @param {number} value @returns {number[]} rgb, 0 to 255 */
export function colorFor(mode, value) {
  const { stops } = SCALES[mode];
  const upper = stops.findIndex(([limit]) => value <= limit);
  if (upper === 0) return stops[0][1];
  if (upper < 0) return stops.at(-1)[1];
  const [from, fromColor] = stops[upper - 1];
  const [to, toColor] = stops[upper];
  return mix(fromColor, toColor, (value - from) / (to - from));
}
