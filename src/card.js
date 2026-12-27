import { version } from '../package.json';
import { readConfig } from './config.js';
import { HomeModel } from './core/home-model.js';
import { icon } from './core/html.js';
import { FEATURES } from './features/index.js';
import { Formatter, textsFor } from './i18n/index.js';
import { Scene } from './scene/scene.js';
import styles from './styles/index.js';

const TICK = 5000;

/**
 * The dashboard card. Only wires the parts together:
 *   home      what stands where            core/home-model.js
 *   scene     3D picture and camera        scene/scene.js
 *   features  everything else, by name     features/index.js, e.g. this.climate, this.media
 */
export class HomeCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.ready = false;
    /** set by the preview to show another time than now */
    this.simulatedTime = null;
  }

  /* ---- Interface that Home Assistant expects from a card ---- */

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this.config = readConfig(config);
    if (!this.ready) return;
    this.widgets.render();
    this.kiosk.tick();
  }

  getCardSize() {
    return 12;
  }

  getGridOptions() {
    return { columns: 'full', rows: 10, min_rows: 6 };
  }

  /** Called with a new object on every change in Home Assistant. */
  set hass(hass) {
    const previous = this.currentHass;
    this.currentHass = hass;
    if (this.ready) this.#forEachFeature('update', previous);
    else if (this.isConnected) this.#start();
  }

  get hass() {
    return this.currentHass;
  }

  connectedCallback() {
    if (this.hass && !this.ready) this.#start();
    else if (this.ready) this.#connect();
  }

  disconnectedCallback() {
    if (!this.ready) return;
    clearInterval(this.ticker);
    this.#forEachFeature('disconnect');
    this.scene.destroy();
  }

  /* ---- Texts and time, the same for all features ---- */

  get text() {
    return textsFor(this.config.language, this.hass);
  }

  get format() {
    return new Formatter(this.text, this.hass);
  }

  now() {
    return this.simulatedTime || new Date();
  }

  /* ---- Life of the card ---- */

  #start() {
    this.ready = true;
    this.home = new HomeModel(this.hass.states, this.config, this.text.language);
    this.scene = new Scene(this);
    this.features = Object.entries(FEATURES).map(([name, FeatureClass]) => {
      this[name] = new FeatureClass(this);
      return [name, this[name]];
    });
    this.shadowRoot.innerHTML = this.#template();
    this.#startScene();
    this.#forEachFeature('init');
    if (this.isConnected) this.#connect();
  }

  #startScene() {
    try {
      this.scene.init(this.shadowRoot.querySelector('canvas'), this.config.max_dpr);
      this.scene.resetCamera(true);
    } catch (error) {
      console.error('wohnung-3d', error);
      const message = this.shadowRoot.querySelector('.error');
      message.textContent = this.text.noWebgl;
      message.hidden = false;
      this.shadowRoot.querySelector('.stage').classList.add('no-webgl');
    }
  }

  #connect() {
    this.#forEachFeature('connect');
    clearInterval(this.ticker);
    this.ticker = setInterval(() => this.tick(), TICK);
    this.scene.requestFrame();
  }

  tick() {
    this.#forEachFeature('tick');
  }

  /** A mistake in one feature must not take the light switches with it. */
  #forEachFeature(method, ...values) {
    for (const [name, feature] of this.features)
      try {
        feature[method](...values);
      } catch (error) {
        console.error(`wohnung-3d: ${name}.${method}()`, error);
      }
  }

  #template() {
    const { tools } = this.text;
    return `<style>${styles}</style>
      <div class="stage">
       <div class="overview">
        <div class="sky"></div>
        <div class="sun"></div>
        <i class="stars"></i>
        <div class="sun-moon" role="img" hidden></div>
        <div class="weather-effects" aria-hidden="true"></div>
        <canvas></canvas>
        <div class="labels"></div>
        <div class="handles"></div>
        <div class="hud">
          <div class="hud-top">
            <div>
              <time></time>
              <p class="date"></p>
              <p class="lights-summary" aria-live="polite"></p>
            </div>
            <div class="weather"></div>
          </div>
          <div class="air-legend" hidden></div>
          <div class="widgets"></div>
        </div>
        <div class="media" hidden></div>
        <div class="tools">
          <button data-tool="adguard" hidden aria-haspopup="true">${icon('shield')}<span></span></button>
          <button data-tool="off" aria-label="${tools.allOff}">${icon('off')}<span>${tools.allOff}</span></button>
          <button data-tool="air" hidden>${icon('air')}</button>
          <button data-tool="view" aria-label="${tools.resetView}">${icon('view')}</button>
          <button data-tool="arrange" aria-label="${tools.arrange}">${icon('arrange')}</button>
        </div>
        <div class="corner" hidden></div>
        <small class="version">${version}</small>
        <button class="details-handle" aria-label="${this.text.details.open}">${icon('left')}</button>
        <div class="adguard-menu" hidden></div>
        <aside class="panel" hidden></aside>
        <div class="arrange-bar" hidden></div>
        <div class="inspector" hidden></div>
       </div>
       <section class="details" tabindex="-1" aria-label="${this.text.details.title}" hidden></section>
       <div class="night-veil"></div>
        <p class="error" hidden></p>
      </div>`;
  }
}
