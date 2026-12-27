/** Size in pixels for which the wide layout is made. Larger touch screens show it enlarged. */
const DESIGN = [1200, 800];
/** Below this, clock, weather, buttons and home no longer fit beside each other. */
const SMALLEST = [1060, 700];
/** Smaller, and fingers miss the buttons. */
const MIN_SCALE = 0.75;

export const isLandscape = (width, height) => width > height * 1.15;

/**
 * How much the whole dashboard is enlarged or reduced.
 * Large tablets hang on the wall and are read from afar, so their extra space makes everything larger.
 * A computer with a mouse keeps its size, it is used from close up.
 * @param {number} width @param {number} height space in CSS pixels
 * @param {{ narrow: boolean, touch: boolean }} device
 */
export function stageScale(width, height, { narrow, touch }) {
  if (narrow || !isLandscape(width, height)) return 1;
  const fit = ([w, h]) => Math.min(width / w, height / h);
  const small = fit(SMALLEST);
  if (small < 1) return Math.max(MIN_SCALE, small);
  return touch ? Math.max(1, fit(DESIGN)) : 1;
}
