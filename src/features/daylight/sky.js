import { mix } from '../../core/math.js';

/** Sky colors by elevation of the sun: degrees, top, middle, bottom. */
const SKY = [
  [-9, [17, 30, 52], [24, 40, 66], [34, 52, 80]],
  [-3, [34, 48, 88], [78, 78, 118], [168, 112, 112]],
  [1, [48, 76, 124], [126, 120, 146], [222, 148, 106]],
  [7, [46, 98, 150], [104, 146, 178], [214, 184, 150]],
  [18, [36, 102, 160], [84, 148, 192], [160, 198, 216]],
  [90, [30, 100, 164], [78, 150, 202], [156, 204, 230]],
];

/** How much direct sun comes through, by Home Assistant's weather condition. */
const CLEARNESS = {
  sunny: 1,
  'clear-night': 1,
  windy: 0.85,
  partlycloudy: 0.7,
  exceptional: 0.5,
  'windy-variant': 0.45,
  cloudy: 0.18,
  lightning: 0.08,
  snowy: 0.08,
  fog: 0.05,
  hail: 0.05,
  rainy: 0.05,
  'snowy-rainy': 0.05,
  'lightning-rainy': 0.03,
  pouring: 0,
};
const UNKNOWN_WEATHER = 0.8;

export const clearnessOf = (condition) => CLEARNESS[condition] ?? UNKNOWN_WEATHER;

/**
 * @param {number} elevation of the sun in degrees
 * @param {number} grayness 0 = clear, 1 = colorless; clouds take away color and some brightness
 * @returns {number[][]} rgb colors: top, middle, bottom
 */
export function skyColors(elevation, grayness) {
  return clearSky(elevation).map((color) => {
    const gray = (color[0] * 0.3 + color[1] * 0.55 + color[2] * 0.15) * 0.94;
    return mix(color, [gray * 0.95, gray, gray * 1.06], grayness);
  });
}

function clearSky(elevation) {
  const upper = SKY.findIndex(([limit]) => elevation <= limit);
  if (upper <= 0) return SKY[0].slice(1);
  const [from, ...fromColors] = SKY[upper - 1];
  const [to, ...toColors] = SKY[upper];
  return fromColors.map((color, i) => mix(color, toColors[i], (elevation - from) / (to - from)));
}

/** CSS shadows of one small dot, the same stars every time. */
export function starShadows(count = 110) {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => {
    const left = (random() * 100).toFixed(2);
    const top = (random() * 100).toFixed(2);
    const spread = random() > 0.86 ? '.6px' : '0';
    const alpha = (0.25 + random() * 0.6).toFixed(2);
    return `${left}vw ${top}vh 0 ${spread} rgba(222,234,255,${alpha})`;
  }).join();
}
