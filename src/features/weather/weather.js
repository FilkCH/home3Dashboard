import { Feature } from '../../core/feature.js';
import { escapeHtml } from '../../core/html.js';
import { entitiesOfDomain, registryChanged } from '../../ha/entities.js';
import { groupByDay } from './forecast.js';
import { weatherIcon } from './weather-icon.js';

const FORECAST_DAYS = 5;
/** Home Assistant's feature flags, best first. */
const FORECAST_TYPES = [
  [1, 'daily'],
  [4, 'twice_daily'],
  [2, 'hourly'],
];

/** Weather now, today's range and the next days. */
export class Weather extends Feature {
  constructor(card) {
    super(card);
    this.entity = this.config.weather || entitiesOfDomain(this.hass, 'weather')[0];
    this.forecast = [];
  }

  init() {
    this.render();
  }

  connect() {
    this.#subscribe();
  }

  disconnect() {
    this.#unsubscribe();
  }

  update(previous) {
    if (registryChanged(previous, this.hass) || this.changed(this.entity, previous)) this.render();
  }

  tick() {
    const day = this.card.now().toDateString();
    if (this.lastDay === day) return;
    this.lastDay = day;
    this.render(); // the forecast moves on at midnight
  }

  /** Condition as Home Assistant names it, for example "partlycloudy". */
  get condition() {
    return this.hass.states[this.entity]?.state;
  }

  async #subscribe() {
    this.#unsubscribe();
    const state = this.hass.states[this.entity];
    const { connection } = this.hass;
    if (!state || !connection?.subscribeMessage) return;
    const features = state.attributes.supported_features || 0;
    const type = FORECAST_TYPES.find(([flag]) => features & flag)?.[1];
    if (!type) return;
    const subscription = (this.subscription = {});
    try {
      const stop = await connection.subscribeMessage(
        (message) => {
          this.forecast = message.forecast || [];
          this.render();
        },
        { type: 'weather/subscribe_forecast', forecast_type: type, entity_id: this.entity },
      );
      // the card may have left the page while waiting
      if (this.subscription === subscription) subscription.stop = stop;
      else stop();
    } catch (error) {
      console.warn('wohnung-3d: forecast', error);
    }
  }

  async #unsubscribe() {
    const { subscription } = this;
    this.subscription = null;
    try {
      await subscription?.stop?.();
    } catch {
      // the connection was already closed
    }
  }

  render() {
    const element = this.$('.weather');
    const state = this.hass.states[this.entity];
    if (!state || state.state === 'unavailable') {
      element.innerHTML = '';
      this.lastHtml = '';
      return;
    }
    const { format } = this.card;
    const degrees = (value) => `${format.number(Math.round(value))}°`;
    const range = (day) => `${degrees(day.high)} <i>${degrees(day.low)}</i>`;
    const { today, next } = groupByDay(this.forecast, new Date());
    const { temperature } = state.attributes;

    const days = next.slice(0, FORECAST_DAYS).map(
      (day) => `<li>
          <span>${format.weekday(day.date)}</span>
          ${weatherIcon(day.condition)}
          <span class="range"><span class="visually-hidden">${this.text.weather[day.condition] || ''}</span>${range(day)}</span>
        </li>`,
    );
    const html = `
      <div class="weather-now">
        ${weatherIcon(state.state)}
        <div>
          <b>${temperature != null ? degrees(temperature) : ''}</b>
          <span>${this.text.weather[state.state] || escapeHtml(state.state)}</span>
          ${today ? `<span class="range">${range(today)}</span>` : ''}
        </div>
      </div>
      ${days.length ? `<ol>${days.join('')}</ol>` : ''}`;
    if (this.lastHtml === html) return;
    this.lastHtml = html;
    element.innerHTML = html;
    this.card.viewport.resize();
  }
}
