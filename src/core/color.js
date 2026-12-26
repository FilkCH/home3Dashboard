import { clamp } from './math.js';

export const toCss = (rgb) => `rgb(${rgb.map((v) => Math.round(v)).join(',')})`;

/** Screen color value (0 to 255) to physical light. */
export const toLinear = (value) => Math.pow(value / 255, 2.2);

/** Approximate rgb color of a white tone. */
export function kelvinToRgb(kelvin) {
  const t = kelvin / 100;
  const byte = (v) => clamp(v, 0, 255);
  return [
    t <= 66 ? 255 : byte(329.7 * Math.pow(t - 60, -0.1332)),
    t <= 66 ? byte(99.47 * Math.log(t) - 161.12) : byte(288.12 * Math.pow(t - 60, -0.0755)),
    t >= 66 ? 255 : t <= 19 ? 0 : byte(138.52 * Math.log(t - 10) - 305.04),
  ];
}
