import { escapeHtml } from '../../../core/html.js';
import { ForecastSubscription } from '../../../ha/forecast-subscription.js';
import { sunTimes } from '../../sun-path/sun-path.js';
import { groupByDay } from '../../weather/forecast.js';
import { weatherIcon } from '../../weather/weather-icon.js';
import { axisLabels, lineChart } from '../chart.js';
import { DetailCard } from './card.js';

const HOUR = 3600000;
const HOURS = 24;
const DAYS = 6;
/** So much rain in an hour fills the chart, in mm. Only used when the service gives no probability. */
const HEAVY_RAIN = 4;

/** Weather now, the next 24 hours and the next days. */
export class WeatherCard extends DetailCard {
  name = 'weather';
  hourly = [];
  subscription = new ForecastSubscription(['hourly'], (forecast) => {
    this.hourly = forecast;
    this.details.renderSoon();
  });

  /** Follows the forecast only while the page is open. */
  sync(open) {
    if (open) this.subscription.sync(this.hass, this.card.weather.entity);
    else this.subscription.stop();
  }

  render() {
    const { weather } = this.card;
    const state = this.hass.states[weather.entity];
    if (!state || state.state === 'unavailable') return '';
    const outdoor = this.home.places.find((place) => place.outdoor);
    const hasSensor = outdoor && this.card.climate.readingOf(outdoor.id).temperature !== null;
    const button = hasSensor
      ? `<button class="week-button" data-week="climate:${outdoor.id}">${this.text.outdoorWeek}<i>›</i></button>`
      : '';
    return `${this.header(this.text.weather, button)}
      ${this.#nowHtml(state, outdoor)}
      ${this.#hoursHtml()}
      ${this.#daysHtml()}`;
  }

  #degrees(value) {
    return `${this.format.number(Math.round(value))}°`;
  }

  #nowHtml({ state, attributes }, outdoor) {
    const { text, format } = this;
    const { location } = this.card.daylight;
    const { sunrise, sunset } = location ? sunTimes(this.card.now(), location) : {};
    const { temperature, wind_speed: wind, wind_speed_unit: unit = '' } = attributes;
    const measured = outdoor && this.card.climate.readingOf(outdoor.id).temperature;
    const facts = [
      measured && [escapeHtml(outdoor.name), measured],
      wind != null && [text.wind, `${format.number(wind)} ${escapeHtml(unit)}`],
      sunrise && sunset && [text.sun, `${format.time(sunrise)} – ${format.time(sunset)}`],
    ].filter(Boolean);
    return `<div class="weather-summary">
      ${weatherIcon(state)}
      ${temperature == null ? '' : `<b>${this.#degrees(temperature)}</b>`}
      <span>${this.card.text.weather[state] || escapeHtml(state)}</span>
      <dl>${facts.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join('')}</dl>
    </div>`;
  }

  #hoursHtml() {
    const { text, format } = this;
    const from = Date.now() - HOUR;
    const hours = this.hourly.filter(({ datetime }) => +new Date(datetime) > from).slice(0, HOURS + 1);
    if (hours.length < 2) {
      const possible = this.subscription.typeFor(this.hass, this.card.weather.entity);
      return `<p class="empty">${possible ? text.loading : text.noHourly}</p>`;
    }
    const temperatures = hours.map((hour) => hour.temperature ?? null);
    const known = temperatures.filter((value) => value !== null);
    const [low, high] = [Math.min(...known), Math.max(...known)];
    const margin = Math.max(1, (6 - (high - low)) / 2);
    const scale = { low: low - margin, high: high + margin };
    const at = (i) => i / (hours.length - 1);
    const mark = (value, className) => {
      const i = temperatures.indexOf(value);
      const top = 100 - ((value - scale.low) / (scale.high - scale.low)) * 100;
      const edge = at(i) < 0.04 ? 'is-first' : at(i) > 0.96 ? 'is-last' : '';
      return `<em class="${className} ${edge}" style="left:${at(i) * 100}%;top:${top}%">${this.#degrees(value)}</em>`;
    };
    const rain = this.#rainOf(hours);
    const labels = hours
      .map((hour, i) => ({ at: at(i), text: format.time(new Date(hour.datetime)) }))
      .filter((_, i) => i % 6 === 0);
    return `<div class="hours">
      <p class="legend"><span class="is-warm">${this.card.text.climate.temperature}</span>${rain ? `<span class="is-cool">${rain.label}</span>` : ''}</p>
      <div class="hours-temperature">
        ${lineChart(temperatures, { ...scale, color: 'warm', dot: false })}
        ${mark(high, 'is-above')}${high > low ? mark(low, 'is-below') : ''}
      </div>
      ${rain ? rain.html : ''}
      ${axisLabels(labels)}
    </div>`;
  }

  /** Bars with the chance of rain, or its amount if that is all the service knows. */
  #rainOf(hours) {
    const { text, format } = this;
    const byChance = hours.some((hour) => hour.precipitation_probability != null);
    if (!byChance && !hours.some((hour) => hour.precipitation != null)) return null;
    const values = hours.map((hour) => (byChance ? hour.precipitation_probability : hour.precipitation) || 0);
    const highest = Math.max(...values);
    const full = byChance ? 100 : Math.max(HEAVY_RAIN, highest);
    const label = byChance ? `${format.number(highest)} %` : `${format.number(highest, 1)} mm`;
    // each bar stands for the hour that follows, so the last one has no place
    const bars = values
      .slice(0, -1)
      .map(
        (value, i) =>
          `<i style="height:${(value / full) * 100}%">${highest && i === values.indexOf(highest) ? `<em>${label}</em>` : ''}</i>`,
      );
    return {
      label: byChance ? text.rainChance : text.rainAmount,
      html: `<div class="hours-rain">${bars.join('')}</div>`,
    };
  }

  #daysHtml() {
    const { today, next } = groupByDay(this.card.weather.forecast, new Date());
    const days = [today, ...next].filter(Boolean).slice(0, DAYS);
    if (!days.length) return '';
    const items = days.map(
      (day) => `<li><span>${day === today ? this.text.today : this.format.weekday(day.date)}</span>
        ${weatherIcon(day.condition)}
        <span class="visually-hidden">${this.card.text.weather[day.condition] || ''}</span>
        <span>${this.#degrees(day.high)} <small>${this.#degrees(day.low)}</small></span></li>`,
    );
    return `<ol class="days">${items.join('')}</ol>`;
  }
}
