import { toCss } from '../../../core/color.js';
import { escapeHtml } from '../../../core/html.js';
import { lastDays, timeOn } from '../../../core/series.js';
import { fetchHistory } from '../../../ha/history.js';
import { DetailCard } from './card.js';

const HOUR = 3600000;
const WEEK = 7;

/** Which lamps are on, and for how long each room was lit today. */
export class LightsCard extends DetailCard {
  name = 'lights';
  history = null;

  get rooms() {
    return this.home.rooms.filter((room) => this.card.lights.stateOf(room).found);
  }

  /** The Hue group, or without one all lamps of the room. */
  #entitiesOf(room) {
    return this.card.lights.stateOf(room).entities;
  }

  async load() {
    const [{ from }] = lastDays(new Date(), 1);
    const entities = this.rooms.flatMap((room) => this.#entitiesOf(room));
    this.history = await fetchHistory(this.hass, entities, from);
  }

  render() {
    const { rooms, text, format, history } = this;
    if (!rooms.length) return '';
    const [{ from, to }] = lastDays(new Date(), 1);
    const hours = rooms.map((room) =>
      history
        ? timeOn(
            this.#entitiesOf(room).map((e) => history[e] || []),
            from,
            to,
          ) / HOUR
        : null,
    );
    const longest = Math.max(1, ...hours);
    let lampsOn = 0;
    const rows = rooms.map((room, i) => {
      const state = this.card.lights.stateOf(room);
      const lamps = this.home.lampsIn(room).filter((lamp) => this.hass.states[lamp.entity]);
      const lit = lamps.filter((lamp) => this.hass.states[lamp.entity].state === 'on').length;
      lampsOn += lit;
      const { lights } = this.card.text;
      const status = state.unavailable ? lights.unavailable : lights.off;
      return `<button class="light-row" data-week="lights:${room.id}">
        <i class="lamp-dot"${state.on && state.color ? ` style="background:${toCss(state.color)}"` : ''}></i>
        <span class="light-room">${escapeHtml(room.name)}</span>
        ${state.on ? `<small>${text.lampsOf(lit, lamps.length)}</small><small>${state.percent} %</small>` : `<small class="is-wide">${status}</small>`}
        <span class="bar"><i style="width:${((hours[i] || 0) / longest) * 100}%"></i></span>
        <span class="value">${hours[i] === null ? '–' : `${format.number(hours[i], 1)} h`}</span>
      </button>`;
    });
    return `${this.header(text.lights(lampsOn), `<small>${text.hoursToday}</small>`)}
      <div class="light-rows">${rows.join('')}</div>`;
  }

  week(roomId) {
    const room = this.home.place(roomId);
    return {
      title: room.name,
      load: async () => {
        const days = lastDays(new Date(), WEEK);
        const entities = this.#entitiesOf(room);
        const history = await fetchHistory(this.hass, entities, days[0].from);
        const known = entities.map((entity) => history[entity] || []);
        const bars = days.map(({ from, to }) => ({ day: from, hours: timeOn(known, from, to) / HOUR }));
        return [
          { type: 'bars', label: this.text.hoursOn, bars: known.some((rows) => rows.length) ? bars : [] },
        ];
      },
    };
  }
}
