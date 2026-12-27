import { toCss } from '../../core/color.js';
import { Feature } from '../../core/feature.js';
import { clamp, mix, smoothstep } from '../../core/math.js';
import { sunPosition } from '../daylight/sun-position.js';

const MINUTES = 1440;
/** Size of the drawing. */
const WIDTH = 276;
const HEIGHT = 66;
const HORIZON = 46;
/** The upper edge of the sun touches the horizon at this elevation. */
const SUNRISE = -0.833;
const KEY_STEPS = { ArrowLeft: -15, ArrowDown: -15, ArrowRight: 15, ArrowUp: 15 };
const RETURN_TIME = 900;
/** Only used when the dashboard never goes idle. */
const RETURN_DELAY = 10000;

const minutesOf = (date) => date.getHours() * 60 + date.getMinutes();
const atMinute = (date, minute) => {
  const result = new Date(date);
  result.setHours(0, minute, 0, 0);
  return result;
};

/** Today's path of the sun. Dragging the sun previews the light at another time. */
export class SunPath extends Feature {
  constructor(card) {
    super(card);
    /** @type {Date | null} previewed time, null = now */
    this.previewTime = null;
  }

  init() {
    const element = this.$('.sun-path');
    this.element = element;
    let dragging = false;
    const preview = (event) => {
      const box = element.getBoundingClientRect();
      this.#preview(clamp(((event.clientX - box.left) / box.width) * MINUTES, 0, MINUTES - 1));
    };
    element.onpointerdown = (event) => {
      if (this.card.idle.active) return;
      element.setPointerCapture(event.pointerId);
      dragging = true;
      preview(event);
    };
    element.onpointermove = (event) => dragging && preview(event);
    element.onpointerup = element.onpointercancel = () => {
      if (dragging) this.#returnLater();
      dragging = false;
    };
    element.onkeydown = (event) => {
      const step = KEY_STEPS[event.key];
      if (!step) return;
      event.preventDefault();
      const minute = minutesOf(this.previewTime || this.card.now());
      this.#preview((minute + step + MINUTES) % MINUTES);
      this.#returnLater();
    };
    this.render();
  }

  tick() {
    if (!this.previewTime) this.render();
  }

  disconnect() {
    clearTimeout(this.returnTimer);
    cancelAnimationFrame(this.returnRequest);
    this.previewTime = null;
  }

  #preview(minute) {
    clearTimeout(this.returnTimer);
    cancelAnimationFrame(this.returnRequest);
    this.previewTime = atMinute(this.card.now(), Math.round(minute));
    this.renderRequest ||= requestAnimationFrame(() => {
      this.renderRequest = 0;
      this.#show();
    });
  }

  #show() {
    this.card.daylight.render();
    this.card.sunMoon.render();
    this.render();
  }

  /** Normally the preview ends when the dashboard goes idle. */
  #returnLater() {
    clearTimeout(this.returnTimer);
    if (!(+this.config.idle_seconds > 0))
      this.returnTimer = setTimeout(() => this.returnToNow(), RETURN_DELAY);
  }

  /** Glides back to the current time. */
  returnToNow() {
    if (!this.previewTime) return;
    clearTimeout(this.returnTimer);
    const from = +this.previewTime;
    const start = performance.now();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = () => {
      const progress = calm ? 1 : Math.min(1, (performance.now() - start) / RETURN_TIME);
      const eased = smoothstep(0, 1, progress);
      this.previewTime = progress < 1 ? new Date(from + (+this.card.now() - from) * eased) : null;
      this.#show();
      if (progress < 1) this.returnRequest = requestAnimationFrame(step);
    };
    step();
  }

  render() {
    const { location } = this.card.daylight;
    const { element } = this;
    element.hidden = !location || this.config.sun_arc === false || this.config.daylight === false;
    if (!element.hidden) {
      const time = this.previewTime || this.card.now();
      this.#drawPath(time, location);
      this.#placeSun(time);
    }
    this.card.corner.contentChanged();
  }

  /** The curve only changes once a day. */
  #drawPath(time, location) {
    const { format } = this.card;
    const key = [time.toDateString(), location, this.text.language, format.locale, format.hour12].join();
    if (this.pathKey === key) return;
    this.pathKey = key;

    const elevationAt = (minute) => sunPosition(+atMinute(time, minute), ...location).elevation;
    const { points, sunrise, sunset } = tracePath(elevationAt);
    const highest = Math.max(...points.map((p) => p.elevation));
    const upScale = 38 / Math.max(38, highest);
    const toY = (elevation) =>
      HORIZON - (elevation - SUNRISE) * (elevation > SUNRISE ? upScale : Math.min(upScale, 0.27));
    this.heightAt = (minute) => toY(elevationAt(minute));

    const line = points
      .map(
        (p, i) =>
          `${i ? 'L' : 'M'}${((p.minute / MINUTES) * WIDTH).toFixed(1)} ${toY(p.elevation).toFixed(1)}`,
      )
      .join('');
    const clock = (minute) => format.time(atMinute(time, minute));
    const length = sunrise !== null && sunset !== null ? Math.round(sunset - sunrise) : null;
    this.daylightText = length === null ? '' : this.text.sun.daylight(Math.floor(length / 60), length % 60);
    this.element.innerHTML = `
      <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true">
        <defs>
          <linearGradient id="day-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#ffd27a" stop-opacity=".42"/>
            <stop offset="1" stop-color="#ff9d5c" stop-opacity=".04"/>
          </linearGradient>
          <radialGradient id="sun-halo">
            <stop offset="0" stop-color="var(--sun-dot)" stop-opacity=".75"/>
            <stop offset="1" stop-color="var(--sun-dot)" stop-opacity="0"/>
          </radialGradient>
          <clipPath id="above-horizon"><rect width="${WIDTH}" height="${HORIZON}"/></clipPath>
          <clipPath id="passed"><rect class="passed" height="${HORIZON}"/></clipPath>
        </defs>
        <path class="night-line" d="${line}"/>
        <g clip-path="url(#above-horizon)">
          <path d="${line}V${HORIZON}H0Z" fill="url(#day-fill)" clip-path="url(#passed)"/>
          <path class="day-line" d="${line}"/>
        </g>
        <path class="horizon" d="M0 ${HORIZON}H${WIDTH}"/>
        <g class="sun-dot"><circle r="17" fill="url(#sun-halo)"/><circle r="6" fill="var(--sun-dot)"/></g>
      </svg>
      <div class="sun-times">
        <span>${sunrise !== null ? `↑ ${clock(sunrise)}` : ''}</span>
        <p></p>
        <span>${sunset !== null ? `${clock(sunset)} ↓` : ''}</span>
      </div>`;
  }

  #placeSun(time) {
    const { element } = this;
    const minute = minutesOf(time);
    const x = (minute / MINUTES) * WIDTH;
    const y = this.heightAt(minute);
    const color =
      y < HORIZON ? toCss(mix([255, 146, 78], [255, 222, 140], smoothstep(0, 16, HORIZON - y))) : '#b9c8de';
    const clock = this.card.format.time(time);
    const caption = element.querySelector('p');
    const captionText = this.previewTime ? `${this.text.sun.preview} ${clock}` : this.daylightText;
    element.style.setProperty('--sun-dot', color);
    element.querySelector('.sun-dot').setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    element.querySelector('.passed').setAttribute('width', x.toFixed(1));
    element.classList.toggle('is-preview', !!this.previewTime);
    if (caption.textContent !== captionText) caption.textContent = captionText;
    element.setAttribute('aria-valuenow', minute);
    element.setAttribute('aria-valuetext', clock);
  }
}

/** Follows the sun through the day in steps of ten minutes. Times are minutes or null (polar regions). */
export function tracePath(elevationAt) {
  const STEP = 10;
  const points = [];
  let sunrise = null;
  let sunset = null;
  for (let minute = 0; minute <= MINUTES; minute += STEP) {
    const elevation = elevationAt(minute);
    const before = points.at(-1)?.elevation;
    if (before < SUNRISE !== elevation < SUNRISE && before !== undefined) {
      const crossing = minute - STEP + (STEP * (SUNRISE - before)) / (elevation - before);
      if (elevation >= SUNRISE) sunrise = crossing;
      else sunset = crossing;
    }
    points.push({ minute, elevation });
  }
  return { points, sunrise, sunset };
}

/** Sunrise and sunset of a day, null where the sun stays up or down. */
export function sunTimes(date, location) {
  const { sunrise, sunset } = tracePath(
    (minute) => sunPosition(+atMinute(date, minute), ...location).elevation,
  );
  const timeOf = (minute) => (minute === null ? null : atMinute(date, minute));
  return { sunrise: timeOf(sunrise), sunset: timeOf(sunset) };
}
