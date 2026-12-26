export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Soft transition from 0 to 1 between two edges. */
export function smoothstep(from, to, value) {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Blends two lists of numbers, for example colors. */
export const mix = (a, b, amount) => a.map((v, i) => v + (b[i] - v) * amount);
