import { Feature } from '../../core/feature.js';
import { escapeHtml } from '../../core/html.js';
import { entitiesOfDomain, registryChanged } from '../../ha/entities.js';
import { ForecastSubscription } from '../../ha/forecast-subscription.js';
import { groupByDay } from './forecast.js';
import { weatherIcon } from './weather-icon.js';

const FORECAST_DAYS = 5;
/** Best first. */
const FORECAST_TYPES = ['daily', 'twice_daily', 'hourly'];

/** Weather now, today's range and the next days. */
export class Weather extends Feature {
  constructor(card) {
    super(card);
    this.forecast = [];
    this.subscription = new ForecastSubscription(FORECAST_TYPES, (forecast) => {
      this.forecast = forecast;
      this.render();
    });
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
    this.subscription.stop();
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

  #syncSubscription() {
    if (this.card.isConnected) this.subscription.sync(this.hass, this.entity);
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
