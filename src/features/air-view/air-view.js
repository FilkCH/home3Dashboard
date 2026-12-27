import { toCss } from '../../core/color.js';
import { Feature } from '../../core/feature.js';
import { readLocal, writeLocal } from '../../core/local-store.js';
import { SCALES, colorFor } from './scale.js';

const STORAGE_KEY = 'wohnung3d_air_view';
/** Floors without a sensor, so that the light of their lamps is not mistaken for a value. */
const NEUTRAL = [104, 114, 126];
const MODES = Object.keys(SCALES);

/** Colors the floors by CO₂ or temperature. Each device remembers its choice. */
export class AirView extends Feature {
  constructor(card) {
    super(card);
    const saved = readLocal(STORAGE_KEY);
    /** 'co2', 'temperature' or null = off */
    this.mode = MODES.includes(saved) ? saved : null;
  }

  /** The button: CO₂, temperature, off. Skips what no sensor measures. */
  next() {
    const choices = [...this.#measuredModes(), null];
    this.show(choices[(choices.indexOf(this.mode) + 1) % choices.length]);
  }

  /** @param {'co2' | 'temperature' | null} mode null = off */
  show(mode) {
    this.mode = mode;
    writeLocal(STORAGE_KEY, this.mode);
    this.render();
  }

  #measuredModes() {
    const sensors = Object.values(this.card.climate.sensors);
    return MODES.filter((mode) => sensors.some((sensor) => sensor[mode]));
  }

  /** Called by the climate feature whenever a value or a sensor changed. */
  render() {
    const modes = this.#measuredModes();
    // the choice stays saved, in case the sensors come back
    const mode = modes.includes(this.mode) ? this.mode : null;
    const { airView: text, climate } = this.text;
    const button = this.$('[data-tool=air]');
    button.hidden = !modes.length;
    button.classList.toggle('is-on', !!mode);
    button.setAttribute('aria-label', `${text.label}: ${mode ? climate[mode] : text.off}`);
    this.#renderLegend(mode);
    this.scene.setTints(mode ? this.#tints(mode) : []);
  }

  #renderLegend(mode) {
    const legend = this.$('.air-legend');
    legend.hidden = !mode;
    if (!mode) return;
    const { stops, unit } = SCALES[mode];
    const [low, middle, high] = [stops[0], stops[(stops.length - 1) / 2], stops.at(-1)].map(([value]) =>
      this.card.format.number(value),
    );
    legend.innerHTML = `<b>${this.text.climate[mode]}</b>
      <i style="background:linear-gradient(90deg,${stops.map(([, color]) => toCss(color)).join()})"></i>
      <span>${low}</span><span>${middle}</span><span>${high} ${unit}</span>`;
  }

  /** One color per floor. Places that share a floor, like living room and kitchen, are averaged. */
  #tints(mode) {
    const values = new Map();
    for (const place of this.home.places) {
      const outline = this.home.outlineOf(place.id);
      const value = this.card.climate.numberOf(place.id, mode);
      values.set(outline, [...(values.get(outline) || []), ...(value === null ? [] : [value])]);
    }
    return [...values].map(([outline, list]) => ({
      outline,
      color: list.length ? colorFor(mode, list.reduce((sum, v) => sum + v, 0) / list.length) : NEUTRAL,
    }));
  }
}
