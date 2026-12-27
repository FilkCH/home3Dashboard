import { escapeHtml } from '../../../core/html.js';
import { daysAgo, resample, summarize } from '../../../core/series.js';
import { fetchHourlyValues, fetchValues } from '../../../ha/history.js';
import { CO2_BAD, CO2_WARNING } from '../../climate/climate.js';
import { lineChart } from '../chart.js';
import { DetailCard } from './card.js';

const KINDS = ['temperature', 'co2', 'humidity'];
/** One value for every quarter of an hour. */
const STEPS = 96;
/** Small changes should look small, so a temperature curve covers at least this many degrees. */
const SMALLEST_RANGE = 4;
const FRESH_AIR = 400;

/** Every room with its values now and the curves of the last 24 hours. */
export class ClimateCard extends DetailCard {
  name = 'climate';
  values = {};

  get places() {
    const { sensors } = this.card.climate;
    return this.home.places.filter(({ id }) => sensors[id]?.temperature || sensors[id]?.co2);
  }

  async load() {
    const { sensors } = this.card.climate;
    const entities = this.places.flatMap(({ id }) => [sensors[id].temperature, sensors[id].co2]);
    this.values = await fetchValues(this.hass, entities.filter(Boolean), daysAgo(new Date(), 1));
  }

  render() {
    const { places, text } = this;
    if (!places.length) return '';
    const { climate } = this.card.text;
    return `${this.header(text.climate, `<small>${text.tapRoom}</small>`)}
      <div class="climate-table">
        <div class="climate-row is-head">
          <span></span>
          <small class="is-wide">${climate.temperature}, ${text.lastDay}</small><small>${text.lowHigh}</small>
          <small class="is-wide">${climate.co2}, ${text.lastDay}, ${text.lineAt(this.format.number(CO2_WARNING))}</small>
          <small>${climate.humidity}</small>
        </div>
        ${places.map((place) => this.#rowHtml(place)).join('')}
      </div>`;
  }

  #rowHtml(place) {
    const { climate } = this.card;
    const { temperature, co2, humidity, air } = climate.readingOf(place.id);
    const warmth = this.#lastDay(place.id, 'temperature');
    const range = summarize(warmth);
    const degrees = (value) => `${this.format.number(value, 1)}°`;
    return `<button class="climate-row" data-week="climate:${place.id}">
      <b>${escapeHtml(place.name)}</b>
      <span class="value">${temperature ?? '–'}</span>
      ${range ? lineChart(warmth, { ...temperatureScale(range), color: 'warm' }) : '<span></span>'}
      <small>${range ? `${degrees(range.low)}<br>${degrees(range.high)}` : ''}</small>
      ${co2 ? `<span class="value status level-${air}">${co2}</span>` : '<span class="value"></span>'}
      ${this.#airChart(place.id)}
      <span class="value">${humidity ?? ''}</span>
    </button>`;
  }

  #airChart(placeId) {
    const values = this.#lastDay(placeId, 'co2');
    const range = summarize(values);
    if (!range) return '<span></span>';
    return lineChart(values, { ...airScale(range), limit: CO2_WARNING, color: 'cool' });
  }

  /** The curve ends with the value that is shown as a number. */
  #lastDay(placeId, kind) {
    const points = this.values[this.card.climate.sensors[placeId]?.[kind]];
    if (!points) return [];
    const now = Date.now();
    return [...resample(points, daysAgo(now, 1), now, STEPS), this.card.climate.numberOf(placeId, kind)];
  }

  week(placeId) {
    const place = this.home.place(placeId);
    const { climate: text } = this.card.text;
    const looks = {
      temperature: { label: text.temperature, unit: '°', digits: 1, color: 'warm', scale: temperatureScale },
      co2: { label: text.co2, unit: ' ppm', digits: 0, color: 'cool', scale: airScale, limit: CO2_WARNING },
      humidity: { label: text.humidity, unit: ' %', digits: 0, color: 'cool' },
    };
    return {
      title: place.name,
      load: async (start) => {
        const sensors = this.card.climate.sensors[placeId] || {};
        const kinds = KINDS.filter((kind) => sensors[kind]);
        const values = await fetchHourlyValues(
          this.hass,
          kinds.map((kind) => sensors[kind]),
          start,
        );
        return kinds.map((kind) => ({ type: 'line', points: values[sensors[kind]] || [], ...looks[kind] }));
      },
    };
  }
}

function temperatureScale({ low, high }) {
  const margin = Math.max(0.4, (SMALLEST_RANGE - (high - low)) / 2);
  return { low: low - margin, high: high + margin };
}

const airScale = ({ low, high }) => ({
  low: Math.min(FRESH_AIR, low),
  high: Math.max(CO2_BAD, high),
});
