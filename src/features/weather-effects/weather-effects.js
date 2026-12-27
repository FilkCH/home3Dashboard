import { Feature } from '../../core/feature.js';
import { effectsOf } from './effects.js';
import { createTile } from './tiles.js';

/** Moving layers, from back to front. Two of a kind at different speeds give depth. */
const LAYERS = [
  'haze',
  'clouds',
  'clouds is-near',
  'lightning',
  'wind',
  'rain',
  'rain is-near',
  'snow',
  'snow is-near',
  'hail',
  'fog',
  'fog is-near',
];

/** Subtle clouds, fog, rain, snow and wind behind the home, by the current weather. */
export class WeatherEffects extends Feature {
  init() {
    this.element = this.$('.weather-effects');
    this.element.innerHTML = LAYERS.map((name) => `<div class="effect ${name}"><i></i></div>`).join('');
    this.layers = [...this.element.children].map((layer) => ({ layer, name: layer.classList[1] }));
    this.tiles = {};
    this.render();
  }

  update() {
    this.render();
  }

  tick() {
    this.render();
  }

  render() {
    const { entity, condition } = this.card.weather;
    const off = this.config.weather_effects === false;
    const effects = off ? {} : effectsOf(condition, this.hass.states[entity]?.attributes);
    const key = JSON.stringify(effects);
    if (this.lastKey === key) return;
    this.lastKey = key;

    for (const { layer, name } of this.layers) {
      const strength = effects[name] || 0;
      if (strength) {
        this.tiles[name] ||= createTile(name);
        layer.firstChild.style.backgroundImage = this.tiles[name];
      }
      layer.style.setProperty('--strength', strength);
      layer.classList.toggle('is-on', strength > 0);
    }
    this.element.classList.toggle('is-windy', effects.wind > 0);
  }
}
