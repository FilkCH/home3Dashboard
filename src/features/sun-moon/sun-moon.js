import { toCss } from '../../core/color.js';
import { Feature } from '../../core/feature.js';
import { mix, smoothstep } from '../../core/math.js';
import { litPath, moonPhase } from './moon-phase.js';

const RADIUS = 30;
/** Between these elevations of the sun it fades. The moon follows a little later, or the sun would shine through. */
const SUN_FADE = [-3.5, -1];
const MOON_FADE = [-5, -2.5];
const MIDDLE = -3;
/** How far one sinks while the other rises, in units of the drawing. */
const TRAVEL = 16;

/** Color of the sun by its elevation in degrees: red at the horizon, nearly white high up. */
const SUN_COLORS = [
  [-3, [255, 84, 52]],
  [2, [255, 122, 56]],
  [8, [255, 168, 72]],
  [18, [255, 205, 104]],
  [35, [255, 226, 148]],
  [60, [255, 243, 208]],
];

export function sunColor(elevation) {
  const upper = SUN_COLORS.findIndex(([limit]) => elevation <= limit);
  if (upper === 0) return SUN_COLORS[0][1];
  if (upper < 0) return SUN_COLORS.at(-1)[1];
  const [from, fromColor] = SUN_COLORS[upper - 1];
  const [to, toColor] = SUN_COLORS[upper];
  return mix(fromColor, toColor, (elevation - from) / (to - from));
}

/** The sun in its current color by day, the moon in its current phase by night. */
export class SunMoon extends Feature {
  init() {
    this.element = this.$('.sun-moon');
    this.element.innerHTML = DRAWING;
    this.render();
  }

  tick() {
    this.render();
  }

  render() {
    const { element } = this;
    const { sun, sunKnown } = this.card.daylight;
    element.hidden = !sunKnown || this.config.sun_moon === false;
    if (element.hidden) return;

    const phase = moonPhase(+(this.card.sunPath.previewTime || this.card.now()));
    const key = `${sun.elevation.toFixed(1)} ${phase.angle.toFixed(1)} ${sun.clearness} ${this.text.language}`;
    if (this.lastKey === key) return;
    this.lastKey = key;

    this.#place('.sun-body', smoothstep(...SUN_FADE, sun.elevation));
    this.#place('.moon-body', 1 - smoothstep(...MOON_FADE, sun.elevation));
    // clouds, rain and fog veil it, but it stays recognizable
    element.style.opacity = 0.4 + 0.6 * smoothstep(0, 0.7, sun.clearness);
    element.style.setProperty('--sun-body', toCss(sunColor(sun.elevation)));
    element.querySelector('.moon-lit').setAttribute('d', litPath(phase.angle, RADIUS));
    element.querySelector('.moon-halo').setAttribute('opacity', (phase.illuminated * 0.5).toFixed(2));
    const { sunMoon } = this.text;
    const percent = Math.round(phase.illuminated * 100);
    element.setAttribute(
      'aria-label',
      sun.elevation > MIDDLE ? sunMoon.sun : sunMoon.moon(sunMoon[phase.name], percent),
    );
  }

  /** @param {number} presence 0 = gone, 1 = fully there */
  #place(selector, presence) {
    const body = this.element.querySelector(selector);
    body.setAttribute('opacity', presence.toFixed(2));
    body.setAttribute('transform', `translate(0 ${((1 - presence) * TRAVEL).toFixed(1)})`);
  }
}

/** Dark plains and craters, roughly where they are on the real moon: x, y, width, height. */
const PLAINS = [
  [-11, -12, 8, 7],
  [5, -13, 6, 5],
  [13, -6, 6, 5.5],
  [20, -1, 3.5, 5],
  [22, -12, 3, 3.5],
  [-18, 2, 7, 11],
  [-9, 13, 6, 5],
];
const CRATERS = [
  [-3, 22, 2.4],
  [-9, -1, 1.8],
  [8, 14, 1.7],
  [13, 19, 1.3],
];

const DRAWING = `
  <svg viewBox="-60 -60 120 120" aria-hidden="true">
    <defs>
      <radialGradient id="sun-body-halo">
        <stop offset=".4" stop-color="var(--sun-body)" stop-opacity=".6"/>
        <stop offset=".65" stop-color="var(--sun-body)" stop-opacity=".2"/>
        <stop offset="1" stop-color="var(--sun-body)" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="sun-body-disc">
        <stop offset="0" stop-color="color-mix(in srgb, var(--sun-body) 45%, #fff)"/>
        <stop offset=".6" stop-color="color-mix(in srgb, var(--sun-body) 82%, #fff)"/>
        <stop offset="1" stop-color="var(--sun-body)"/>
      </radialGradient>
      <radialGradient id="moon-halo">
        <stop offset=".45" stop-color="#cfdcf2" stop-opacity=".6"/>
        <stop offset="1" stop-color="#cfdcf2" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="moon-disc" cx=".45" cy=".4" r=".65">
        <stop offset="0" stop-color="#fbf7ec"/>
        <stop offset="1" stop-color="#cdd2da"/>
      </radialGradient>
      <filter id="moon-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".9"/></filter>
      <clipPath id="moon-edge"><circle r="${RADIUS}"/></clipPath>
      <mask id="moon-light" maskUnits="userSpaceOnUse" x="-32" y="-32" width="64" height="64">
        <path class="moon-lit" fill="#fff" filter="url(#moon-soft)"/>
      </mask>
    </defs>
    <g class="moon-body">
      <circle class="moon-halo" r="56" fill="url(#moon-halo)"/>
      <circle r="${RADIUS}" fill="#26364c"/>
      <g clip-path="url(#moon-edge)"><g mask="url(#moon-light)">
        <circle r="${RADIUS}" fill="url(#moon-disc)"/>
        <g fill="#8d97a8" opacity=".5" filter="url(#moon-soft)">
          ${PLAINS.map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`).join('')}
        </g>
        <g fill="#fff" opacity=".6">
          ${CRATERS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}
        </g>
      </g></g>
    </g>
    <g class="sun-body">
      <circle r="58" fill="url(#sun-body-halo)"/>
      <circle r="26" fill="url(#sun-body-disc)"/>
    </g>
  </svg>`;
