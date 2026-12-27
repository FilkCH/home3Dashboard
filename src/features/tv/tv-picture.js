/** Paints what the TV shows. The result becomes a texture in the 3D scene. */

const HEIGHT = 300;
const FONT = '"Wohnung Grotesk", sans-serif';
/** Covers at least this wide fill the screen. Narrower ones stand in front of their own blurred colors. */
const WIDE = 1.4;
const TITLE_LINES = 2;

/**
 * @param {{ cover: HTMLImageElement | null, title: string, subtitle: string, paused: boolean }} content
 * @param {number} aspect width of the screen divided by its height
 * @returns {{ canvas: HTMLCanvasElement, color: number[] }} picture and its average color, 0 to 255
 */
export function paintTvPicture({ cover, title, subtitle, paused }, aspect) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(HEIGHT * aspect);
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (cover) paintCover(context, cover);
  else {
    paintBackground(context, title);
    paintTitle(context, title, subtitle);
  }
  if (paused) paintPaused(context);
  return { canvas, color: averageColor(canvas) };
}

function paintCover(context, cover) {
  const { width, height } = context.canvas;
  // pictures without a size of their own, for example some SVGs, count as square
  const [w, h] = [cover.naturalWidth || 1, cover.naturalHeight || 1];
  const draw = (source, scale) =>
    context.drawImage(source, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale);
  const fill = Math.max(width / w, height / h);
  if (w / h >= WIDE) {
    draw(cover, fill);
    return;
  }
  // enlarging a tiny copy blurs it, also in browsers without canvas filters
  draw(shrink(cover, 6, 6), fill);
  context.fillStyle = 'rgba(0,0,0,.4)';
  context.fillRect(0, 0, width, height);
  draw(cover, Math.min(width / w, height / h));
}

/** Every title gets its own color, the same one each time. */
function paintBackground(context, title) {
  const { width, height } = context.canvas;
  let hash = 0;
  for (const letter of title) hash = (hash * 31 + letter.codePointAt(0)) % 360;
  const hue = title ? hash : 215;
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, `hsl(${hue} 55% 42%)`);
  gradient.addColorStop(1, `hsl(${hue + 50} 60% 20%)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
}

function paintTitle(context, title, subtitle) {
  const { width, height } = context.canvas;
  const space = width * 0.88;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#fff';
  context.font = `700 72px ${FONT}`;
  const lines = wrap(context, title, space);
  const middle = height / 2 - (subtitle ? 32 : 0);
  lines.forEach((line, i) =>
    context.fillText(line, width / 2, middle + (i - (lines.length - 1) / 2) * 78, space),
  );
  if (!subtitle) return;
  context.font = `400 44px ${FONT}`;
  context.globalAlpha = 0.8;
  const [line] = wrap(context, subtitle, space, 1);
  context.fillText(line, width / 2, middle + (lines.length / 2) * 78 + 34, space);
  context.globalAlpha = 1;
}

/** Splits a text into lines. What does not fit ends with dots. */
function wrap(context, text, space, maxLines = TITLE_LINES) {
  const fits = (line) => context.measureText(line).width <= space;
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (fits(longer) || !lines.at(-1) || lines.length === maxLines) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines.map((line) => {
    if (fits(line)) return line;
    let letters = [...line];
    while (letters.length > 1 && !fits(`${letters.join('')}…`)) letters = letters.slice(0, -1);
    return `${letters.join('').trimEnd()}…`;
  });
}

/** Darker, with the play sign of the thing a tap does. */
function paintPaused(context) {
  const { width, height } = context.canvas;
  context.fillStyle = 'rgba(0,0,0,.58)';
  context.fillRect(0, 0, width, height);
  const size = height * 0.23;
  context.translate(width / 2, height / 2);
  context.beginPath();
  context.moveTo(-size * 0.75, -size);
  context.lineTo(size, 0);
  context.lineTo(-size * 0.75, size);
  context.closePath();
  context.fillStyle = context.strokeStyle = '#fff';
  context.lineJoin = 'round';
  context.lineWidth = 16;
  context.fill();
  context.stroke();
}

function shrink(source, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

function averageColor(canvas) {
  const small = shrink(canvas, 8, 4);
  const { data } = small.getContext('2d').getImageData(0, 0, small.width, small.height);
  const sum = [0, 0, 0];
  data.forEach((value, i) => i % 4 < 3 && (sum[i % 4] += value));
  return sum.map((value) => value / (data.length / 4));
}
