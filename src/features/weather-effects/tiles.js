/**
 * Pictures for the weather layers. Each is drawn once and repeats without a visible edge,
 * so the browser only has to move finished pictures.
 */
const white = (alpha) => `rgba(255,255,255,${alpha})`;

/** Random numbers that are the same on every start. */
function randomFrom(seed) {
  let state = seed;
  return (from = 0, to = 1) => {
    state = (state * 16807) % 2147483647;
    return from + (state / 2147483647) * (to - from);
  };
}

/** Soft spot. Drawn again at the other side where it crosses the edge of the tile. */
function puff(context, width, x, y, radiusX, radiusY, rgb, alpha) {
  for (const shift of [-width, 0, width]) {
    if (x + shift + radiusX < 0 || x + shift - radiusX > width) continue;
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
    gradient.addColorStop(0.5, `rgba(${rgb},${alpha * 0.45})`);
    gradient.addColorStop(1, `rgba(${rgb},0)`);
    context.save();
    context.translate(x + shift, y);
    context.scale(radiusX, radiusY);
    context.fillStyle = gradient;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }
}

function drawClouds(context, width) {
  const random = randomFrom(11);
  const CLOUDS = [
    [170, 125, 1],
    [620, 75, 0.7],
    [960, 160, 1.15],
    [1400, 95, 0.85],
  ];
  for (const [x, y, size] of CLOUDS) {
    // shaded base first, bright billows on top
    for (let i = 0; i < 9; i++)
      puff(
        context,
        width,
        x + random(-130, 130) * size,
        y + 24 * size,
        85 * size,
        22 * size,
        '84,104,130',
        0.13,
      );
    for (let i = 0; i < 34; i++) {
      const across = random(-1, 1);
      const height = (1 - across * across) * 58;
      const radius = random(26, 54) * size * (1 - Math.abs(across) * 0.4);
      const top = y + (14 - random(0, height)) * size;
      puff(context, width, x + across * 150 * size, top, radius * 1.25, radius, '255,255,255', 0.17);
    }
  }
}

function drawBands(seed, count, height, alpha) {
  return (context, width) => {
    const random = randomFrom(seed);
    for (let i = 0; i < count; i++) {
      const radiusY = random(0.1, 0.24) * height;
      const y = random(radiusY, height - radiusY);
      puff(context, width, random(0, width), y, random(220, 480), radiusY, '255,255,255', alpha);
    }
  };
}

function drawRain(context, width, height) {
  const random = randomFrom(23);
  for (let i = 0; i < 46; i++) {
    const length = random(14, 34);
    const x = random(2, width - 2);
    const y = random(0, height - length); // never crosses the edge
    const gradient = context.createLinearGradient(0, y, 0, y + length);
    gradient.addColorStop(0, white(0));
    gradient.addColorStop(1, white(random(0.3, 0.75)));
    context.fillStyle = gradient;
    context.fillRect(x, y, 1.1, length);
  }
}

function drawFlakes(seed, count, [smallest, largest]) {
  return (context, width, height) => {
    const random = randomFrom(seed);
    for (let i = 0; i < count; i++) {
      const radius = random(smallest, largest);
      context.fillStyle = white(random(0.35, 0.9));
      context.beginPath();
      context.arc(random(4, width - 4), random(4, height - 4), radius, 0, Math.PI * 2);
      context.fill();
    }
  };
}

function drawGusts(context, width, height) {
  const random = randomFrom(31);
  context.lineWidth = 1.4;
  context.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const length = random(180, 380);
    const x = random(0, width - length);
    const y = random(30, height - 30);
    const bend = random(-14, 14);
    const gradient = context.createLinearGradient(x, 0, x + length, 0);
    gradient.addColorStop(0, white(0));
    gradient.addColorStop(0.7, white(0.6));
    gradient.addColorStop(1, white(0));
    context.strokeStyle = gradient;
    context.beginPath();
    context.moveTo(x, y);
    context.bezierCurveTo(x + length * 0.3, y - bend, x + length * 0.7, y + bend, x + length, y);
    context.stroke();
  }
}

/** Width, height, resolution and drawing. Soft pictures need little resolution. Sizes also in the CSS. */
const TILES = {
  haze: [1800, 420, 0.4, drawBands(5, 22, 420, 0.16)],
  clouds: [1600, 260, 0.75, drawClouds],
  fog: [1700, 460, 0.4, drawBands(17, 34, 460, 0.24)],
  rain: [420, 520, 2, drawRain],
  snow: [460, 520, 2, drawFlakes(41, 34, [0.8, 2.3])],
  hail: [420, 520, 2, drawFlakes(43, 24, [0.9, 1.6])],
  wind: [1500, 620, 1, drawGusts],
};

/** @returns {string} CSS background image, 'none' without a picture */
export function createTile(name) {
  if (!TILES[name]) return 'none';
  const [width, height, resolution, draw] = TILES[name];
  const canvas = document.createElement('canvas');
  canvas.width = width * resolution;
  canvas.height = height * resolution;
  const context = canvas.getContext('2d');
  if (!context) return 'none';
  context.scale(resolution, resolution);
  draw(context, width, height);
  return `url(${canvas.toDataURL()})`;
}
