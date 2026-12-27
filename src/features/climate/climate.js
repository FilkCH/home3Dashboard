import { Feature } from '../../core/feature.js';
import { escapeHtml } from '../../core/html.js';
import { numericState, registryChanged } from '../../ha/entities.js';
import { findSensors, sensorsOfKind } from './sensor-matching.js';

export const CO2_WARNING = 1000;
export const CO2_BAD = 1500;

/** Temperature, CO₂ and humidity per room. */
export class Climate extends Feature {
  init() {
    this.#assign();
  }

  update(previous) {
    if (registryChanged(previous, this.hass)) {
      this.#assign();
      return;
    }
    const used = Object.values(this.sensors).flatMap((sensors) => Object.values(sensors));
    if (!used.some((entity) => this.changed(entity, previous))) return;
    this.render();
    this.card.roomPanel.refresh();
  }

  /** The layout was loaded or a sensor was chosen by hand. */
  layoutChanged() {
    this.#assign();
  }

  #assign() {
    /** place id -> { temperature, co2, humidity } as entity ids */
    this.sensors = findSensors(this.hass, this.home, this.config.rooms);
    this.render();
  }

  /** @param {'temperature' | 'co2' | 'humidity'} kind @returns {number | null} */
  numberOf(placeId, kind) {
    const state = numericState(this.hass, this.sensors[placeId]?.[kind]);
    return state && +state.state;
  }

  /** Values of a place as text, null where there is no sensor or no value. */
  readingOf(placeId) {
    const { format } = this.card;
    const { temperature, co2, humidity } = this.sensors[placeId] || {};
    const value = (entity) => numericState(this.hass, entity)?.state ?? null;
    const [degrees, ppm, percent] = [value(temperature), value(co2), value(humidity)];
    return {
      temperature: degrees === null ? null : `${format.number(degrees, 1)}°`,
      co2: ppm === null ? null : `${format.number(ppm)} ppm`,
      humidity: percent === null ? null : `${format.number(percent)} %`,
      air: ppm === null ? '' : +ppm >= CO2_BAD ? 'bad' : +ppm >= CO2_WARNING ? 'mid' : 'good',
    };
  }

  render() {
    let labelsChanged = false;
    for (const place of this.home.places) {
      const reading = this.readingOf(place.id);
      const label = this.card.labels.elements[place.id];
      const element = label.querySelector('.climate');
      const html = [
        reading.temperature && `<span>${reading.temperature}</span>`,
        reading.co2 && `<span class="status level-${reading.air}">${reading.co2}</span>`,
      ]
        .filter(Boolean)
        .join('');
      if (element.innerHTML !== html) {
        element.innerHTML = html;
        this.card.labels.contentChanged(place.id);
        labelsChanged = true;
      }
      if (!place.group) label.hidden = !html;
    }
    this.card.airView.render();
    // only the signs move, the picture of the home stays the same
    if (labelsChanged) this.card.labels.updatePositions();
  }

  /** Rows for the room panel. */
  detailRows(placeId) {
    const { climate: text } = this.text;
    const { temperature, co2, humidity, air } = this.readingOf(placeId);
    const advice = air === 'good' ? '' : `, ${text.openWindow}`;
    return [
      temperature && `<div><dt>${text.temperature}</dt><dd>${temperature}C</dd></div>`,
      co2 && `<div class="status level-${air}"><dt>${text.co2}</dt><dd>${co2}${advice}</dd></div>`,
      humidity && `<div><dt>${text.humidity}</dt><dd>${humidity}</dd></div>`,
    ]
      .filter(Boolean)
      .join('');
  }

  /** Lets the user choose the sensors of a place in arrange mode. */
  renderPicker(container, placeId) {
    const { climate: text } = this.text;
    const chosen = this.home.layout.clim?.[placeId] || {};
    // t and c are the keys in saved layouts
    container.innerHTML = [
      ['t', 'temperature', text.temperature],
      ['c', 'carbon_dioxide', text.co2],
    ]
      .map(([key, kind, name]) => {
        const options = sensorsOfKind(this.hass, kind).map((entity) => {
          const label = this.hass.states[entity].attributes.friendly_name || entity;
          return `<option value="${escapeHtml(entity)}">${escapeHtml(label)}</option>`;
        });
        return `<label>${name}<select data-key="${key}">
          <option value="">${text.automatic}</option><option value="-">${text.none}</option>${options.join('')}
        </select></label>`;
      })
      .join('');
    container.querySelectorAll('select').forEach((select) => {
      select.value = chosen[select.dataset.key] || '';
      select.onchange = () => {
        const { layout } = this.home;
        layout.clim = {
          ...layout.clim,
          [placeId]: { ...layout.clim?.[placeId], [select.dataset.key]: select.value || undefined },
        };
        this.#assign();
        this.card.arrange.changed();
      };
    });
  }
}
