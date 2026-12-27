import { daysAgo, resample } from '../../../core/series.js';
import { fetchHourlyValues, fetchValues } from '../../../ha/history.js';
import { toGigabytes } from '../../server/units.js';
import { lineChart } from '../chart.js';
import { DetailCard } from './card.js';

/** One value for every quarter of an hour. */
const STEPS = 96;

/** All values of the server, the curve of its load, and seven days on tap. */
export class ServerCard extends DetailCard {
  name = 'server';
  load24 = null;

  async load() {
    const [cpu] = this.card.server.sensors.cpu || [];
    this.load24 = cpu ? (await fetchValues(this.hass, [cpu], daysAgo(new Date(), 1)))[cpu] : null;
  }

  render() {
    const { server } = this.card;
    const { health } = server;
    if (!health) return '';
    const { server: text } = this.card.text;
    const status = `<small class="status level-${health.level}">${health.text}</small>`;
    return `${this.header(`${text.title}${status}`, this.weekButton())}
      <div class="server-rows">${server.allRowsHtml()}</div>
      ${this.#loadHtml()}`;
  }

  #loadHtml() {
    if (!this.load24?.length) return '';
    const now = Date.now();
    const values = resample(this.load24, daysAgo(now, 1), now, STEPS);
    return `<div class="server-load"><small>${this.card.text.server.rows.cpu}, ${this.text.lastDay}</small>
      ${lineChart(values, { low: 0, high: 100, color: 'cool' })}</div>`;
  }

  week() {
    const { server: text } = this.card.text;
    const looks = {
      cpu: { label: text.rows.cpu, unit: ' %', digits: 0, color: 'cool' },
      temperature: { label: text.rows.temperature, unit: ' °C', digits: 0, color: 'warm' },
      memory: { label: text.rows.memory, unit: ' %', digits: 0, color: 'cool' },
      storage_free: {
        label: `${text.rows.storage}, ${this.text.free}`,
        unit: ' GB',
        digits: 0,
        color: 'cool',
      },
    };
    return {
      title: text.title,
      load: async (start) => {
        const { sensors } = this.card.server;
        const names = Object.keys(looks).filter((name) => sensors[name]);
        const values = await fetchHourlyValues(
          this.hass,
          names.map((name) => sensors[name][0]),
          start,
        );
        return names.map((name) => {
          const [entity] = sensors[name];
          const unit = this.hass.states[entity]?.attributes.unit_of_measurement;
          const convert = name === 'storage_free' ? (value) => toGigabytes(value, unit) : (value) => value;
          const points = (values[entity] || []).map(({ time, value }) => ({
            time,
            value: value === null ? null : convert(value),
          }));
          return { type: 'line', points, ...looks[name] };
        });
      },
    };
  }
}
