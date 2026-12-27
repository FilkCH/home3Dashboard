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
    this.forecast = [];
    this.#findEntity();
  }

  init() {
    this.render();
  }

  connect() {
    this.#findEntity();
    this.#syncSubscription();
    this.render();
  }

  disconnect() {
    this.#unsubscribe();
  }

  update(previous) {
    const registry = registryChanged(previous, this.hass);
    if (registry) this.#findEntity();
    if (!registry && !this.changed(this.entity, previous)) return;
    this.#syncSubscription();
    this.render();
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

  /** The weather may appear only after the card, for example while Home Assistant starts. */
  #findEntity() {
    this.entity ||= this.config.weather || entitiesOfDomain(this.hass, 'weather')[0];
  }

  /** The forecast that can be subscribed to right now, undefined while the weather is unavailable. */
  get #forecastType() {
    const state = this.hass.states[this.entity];
    if (!state || state.state === 'unavailable') return undefined;
    const features = state.attributes.supported_features || 0;
    return FORECAST_TYPES.find(([flag]) => features & flag)?.[1];
  }

  /**
   * Home Assistant forgets the subscription when the weather goes away and refuses a new one
   * until it is back. So subscribe again every time it returns.
   */
  #syncSubscription() {
    const type = this.card.isConnected ? this.#forecastType : undefined;
    if (type === this.subscription?.type) return;
    this.#unsubscribe();
    if (type) this.#subscribe(type);
  }

  async #subscribe(type) {
    const { connection } = this.hass;
    if (!connection?.subscribeMessage) return;
    const subscription = (this.subscription = { type });
    try {
      const stop = await connection.subscribeMessage(
        (message) => {
          if (this.subscription !== subscription) return;
          this.forecast = message.forecast || [];
          this.render();
        },
        { type: 'weather/subscribe_forecast', forecast_type: type, entity_id: this.entity },
      );
      // the card may have left the page while waiting
      if (this.subscription === subscription) subscription.stop = stop;
      else await stop();
    } catch (error) {
      console.warn('wohnung-3d: forecast', error);
      // the next change of the weather tries again
      if (this.subscription === subscription) this.subscription = null;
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
