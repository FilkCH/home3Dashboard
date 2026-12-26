import { daysSince2000, sunLongitude } from '../daylight/sun-position.js';

const RADIANS = Math.PI / 180;
const sin = (degrees) => Math.sin(degrees * RADIANS);

/** Names of the phases, one for every 45°. Texts in i18n. */
const PHASES = [
  'new',
  'waxingCrescent',
  'firstQuarter',
  'waxingGibbous',
  'full',
  'waningGibbous',
  'lastQuarter',
  'waningCrescent',
];

/**
 * Phase of the moon, accurate to about half a degree (one hour).
 * Only the largest terms of the moon's orbit, after Meeus, Astronomical Algorithms.
 * @param {number} time milliseconds since 1970
 * @returns {{ angle: number, illuminated: number, name: string }}
 *   angle 0 = new, 90 = first quarter, 180 = full, 270 = last quarter; illuminated 0 to 1
 */
export function moonPhase(time) {
  const days = daysSince2000(time);
  const anomaly = 134.963 + 13.064993 * days;
  const sunAnomaly = 357.528 + 0.9856003 * days;
  const elongation = 297.85 + 12.19074912 * days;
  const moonLongitude =
    218.316 +
    13.17639648 * days +
    6.289 * sin(anomaly) +
    1.274 * sin(2 * elongation - anomaly) +
    0.658 * sin(2 * elongation) +
    0.214 * sin(2 * anomaly) -
    0.185 * sin(sunAnomaly);
  const angle = (((moonLongitude - sunLongitude(days)) % 360) + 360) % 360;
  return {
    angle,
    illuminated: (1 - Math.cos(angle * RADIANS)) / 2,
    name: PHASES[Math.round(angle / 45) % 8],
  };
}

/**
 * Outline of the sunlit part as an SVG path around 0,0, as seen from the northern hemisphere:
 * half of the edge, then back along the line between light and shadow.
 */
export function litPath(angle, radius) {
  const side = angle < 180 ? 1 : 0; // the waxing moon is lit on the right
  const bend = Math.cos(angle * RADIANS);
  const back = bend > 0 ? 1 - side : side;
  const width = (Math.abs(bend) * radius).toFixed(2);
  return `M0 ${-radius}A${radius} ${radius} 0 0 ${side} 0 ${radius}A${width} ${radius} 0 0 ${back} 0 ${-radius}Z`;
}
