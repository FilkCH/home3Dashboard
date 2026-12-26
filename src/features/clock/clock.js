import { Feature } from '../../core/feature.js';

/** Time and date. */
export class Clock extends Feature {
  init() {
    this.tick();
  }

  tick() {
    const now = this.card.now();
    this.$('time').textContent = this.card.format.time(now);
    this.$('.date').textContent = this.card.format.date(now);
  }
}
