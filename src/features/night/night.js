import { detailsOf } from '../../config.js';
import { Feature } from '../../core/feature.js';
import { clamp } from '../../core/math.js';

const DEFAULTS = { from: '23:00', to: '07:00', dim: 0.95 };

/** "23:00" to minutes since midnight. YAML may already have turned it into a number. */
export function toMinutes(time) {
  if (typeof time === 'number') return time;
  const [hours, minutes] = String(time).split(':');
  return +hours * 60 + (+minutes || 0);
}

/** Is a time between two others? Also works across midnight. */
export function isBetween(minutes, from, to) {
  return from < to ? minutes >= from && minutes < to : from > to && (minutes >= from || minutes < to);
}

/** Near-black screen with a faint clock when idle at night. */
export class Night extends Feature {
  init() {
    this.tick();
  }

  get options() {
    return { ...DEFAULTS, ...detailsOf(this.config.night) };
  }

  /** Night hours, also used to keep the alarm quiet. */
  get isNightTime() {
    const now = this.card.now();
    const { from, to } = this.options;
    return isBetween(now.getHours() * 60 + now.getMinutes(), toMinutes(from), toMinutes(to));
  }

  tick() {
    const stage = this.$('.stage');
    const dim = clamp(+this.options.dim, 0, 1);
    stage.style.setProperty('--night-dim', dim);
    stage.style.setProperty('--night-clock', dim >= 1 ? 0 : 0.32);
    stage.classList.toggle('night', this.config.night !== false && this.isNightTime);
  }
}
