import { Feature } from '../../core/feature.js';
import { escapeHtml } from '../../core/html.js';
import { entitiesOfDomain, registryChanged } from '../../ha/entities.js';
import { ForecastSubscription } from '../../ha/forecast-subscription.js';
import { groupByDay, rainAhead } from './forecast.js';
import { weatherIcon } from './weather-icon.js';

const MINUTE = 60000;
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
    this.hourly = [];
    /** for the rain warning, and for the details page */
    this.hourlySubscription = new ForecastSubscription(['hourly'], (forecast) => {
      this.hourly = forecast;
      this.render();
      this.card.details.renderSoon();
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
    this.hourlySubscription.stop();
  }

  update(previous) {
    const registry = registryChanged(previous, this.hass);
    if (registry) this.#findEntity();
    if (!registry && !this.changed(this.entity, previous)) return;
    this.#syncSubscription();
    this.render();
  }

  tick() {
    const minute = Math.floor(this.card.now() / MINUTE);
    if (this.lastMinute === minute) return;
    this.lastMinute = minute;
    this.render(); // rain comes closer, and at midnight the days move on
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
    if (!this.card.isConnected) return;
    this.subscription.sync(this.hass, this.entity);
    this.hourlySubscription.sync(this.hass, this.entity);
  }

  /** Takes the place of the condition, which the icon shows as well. */
  #rainHtml(condition) {
    const rain = rainAhead(this.hourly, condition, new Date());
    if (!rain) return '';
    const { rain: text } = this.text;
    const what = rain.snow ? text.snow : text.rain;
    return `<span class="rain-ahead">${rain.from ? text.from(what, this.card.format.time(rain.from)) : text.soon(what)}</span>`;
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
          ${this.#rainHtml(state.state) || `<span>${this.text.weather[state.state] || escapeHtml(state.state)}</span>`}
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
