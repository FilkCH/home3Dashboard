import { kelvinToRgb, toCss } from '../../core/color.js';
import { Feature } from '../../core/feature.js';
import { escapeHtml, icon } from '../../core/html.js';
import { shortName } from '../../core/home-model.js';
import { onSlide } from '../../core/slider.js';
import { entitiesOfDomain } from '../../ha/entities.js';
import { toPercent } from '../lights/lights.js';

const WARM_WHITE = [255, 200, 140];
const COLOR_MODES = ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'];
const SEND_INTERVAL = 250;
/** After dragging, wait for the lamps before following their state again. */
const SETTLE_TIME = 900;

/** What a slider sends to Home Assistant. */
const SLIDER_DATA = {
  brightness: (value) => ({ brightness_pct: value }),
  temperature: (value) => ({ color_temp_kelvin: value }),
  hue: (value) => ({ hs_color: [value, 90] }),
};
const SLIDER_TEXT = {
  brightness: (value) => `${value} %`,
  temperature: (value) => `${value} K`,
  hue: () => '',
};

/** Details of a room: sliders, scenes and single lamps. */
export class RoomPanel extends Feature {
  constructor(card) {
    super(card);
    /** open room, null = closed */
    this.roomId = null;
    /** lamp the sliders control, null = whole room */
    this.lampId = null;
    this.dragging = false;
    this.timers = {};
  }

  disconnect() {
    this.#stopDragging();
  }

  #stopDragging() {
    clearTimeout(this.settleTimer);
    this.dragging = false;
  }

  open(roomId) {
    this.#stopDragging();
    this.roomId = roomId;
    this.lampId = null;
    this.structure = null;
    this.#render();
    this.scene.focusRoom(roomId);
    this.card.viewport.resize();
  }

  close() {
    if (!this.roomId) return;
    this.roomId = null;
    this.$('.panel').hidden = true;
    this.#markLabel();
    this.scene.focusRoom(null);
    this.card.viewport.resize();
  }

  /** Lights or climate changed. */
  refresh() {
    if (this.roomId && !this.dragging) this.#render();
  }

  #markLabel() {
    for (const [id, label] of Object.entries(this.card.labels.elements))
      label.classList.toggle('is-selected', id === this.roomId);
  }

  /** Everything the panel shows, read from the current states. */
  #readState() {
    const { states } = this.hass;
    const room = this.home.place(this.roomId);
    const roomState = this.card.lights.stateOf(room);
    const lamps = this.home.lampsIn(room).filter((lamp) => states[lamp.entity]);
    const lamp = lamps.find((l) => l.id === this.lampId);
    const entities = lamp ? [lamp.entity] : roomState.entities;
    const target = states[entities[0]];
    const { attributes = {} } = target || {};
    const on = lamp ? target.state === 'on' : roomState.on;
    const controlled = lamp || states[room.group] ? [target] : lamps.map((l) => states[l.entity]);
    const modes = controlled.flatMap((state) => state?.attributes.supported_color_modes || []);
    return {
      room,
      roomState,
      lamps,
      lamp,
      entities,
      attributes,
      on,
      color: !on ? null : lamp ? attributes.rgb_color || WARM_WHITE : roomState.color,
      canDim: modes.some((mode) => mode !== 'onoff'),
      hasColor: modes.some((mode) => COLOR_MODES.includes(mode)),
      hasWhite: modes.includes('color_temp'),
      coldest: attributes.max_color_temp_kelvin || 6500,
      warmest: attributes.min_color_temp_kelvin || 2000,
      scenes: entitiesOfDomain(this.hass, 'scene').filter((e) => e.startsWith(`scene.${room.slug}_`)),
    };
  }

  #render() {
    const panel = this.$('.panel');
    const state = this.#readState();
    this.entities = state.entities;
    this.#markLabel();
    // rebuild only when the structure changes, otherwise sliders would lose the finger
    const structure = [
      this.roomId,
      this.lampId,
      state.hasColor,
      state.hasWhite,
      state.canDim,
      state.lamps.length,
      state.scenes.length,
    ].join();
    if (structure !== this.structure) {
      this.structure = structure;
      this.#build(panel, state);
    }
    const climate = panel.querySelector('dl');
    const rows = this.card.climate.detailRows(this.roomId);
    if (climate.innerHTML !== rows) climate.innerHTML = rows;
    panel.style.setProperty('--lamp-color', state.color ? toCss(state.color) : '#6d7f93');
    this.#showSliderValues(panel, state);
    this.#showLamps(panel, state);
    panel.hidden = false;
  }

  /* ---- Building the HTML ---- */

  #build(panel, state) {
    const { panel: text } = this.text;
    const { room, lamps, scenes } = state;
    const scrollTop = panel.querySelector('.panel-content')?.scrollTop || 0;
    const slider = (kind, label, min, max, step = 1) => `
      <label class="slider slider-${kind}">
        <span>${label}<output></output></span>
        <input type="range" data-kind="${kind}" min="${min}" max="${max}" step="${step}">
      </label>`;
    const row = (id, name) => `
      <li data-lamp="${id}">
        <button class="rocker" role="switch" aria-label="${name}"><i></i></button>
        <button class="lamp-name">${name}<small></small></button>
      </li>`;
    const sceneButtons = scenes.map((entity) => {
      const name = shortName(this.hass.states[entity], entity, room);
      return `<button data-scene="${escapeHtml(entity)}">${escapeHtml(name)}</button>`;
    });

    panel.innerHTML = `
      <header>
        <h2>${escapeHtml(room.name)}</h2>
        <button class="panel-close" aria-label="${text.close}">${icon('close')}</button>
      </header>
      <div class="panel-content">
        <dl></dl>
        <div class="sliders">
          ${state.canDim ? slider('brightness', text.brightness, 1, 100) : ''}
          ${state.hasWhite ? slider('temperature', text.whiteTone, state.warmest, state.coldest, 50) : ''}
          ${state.hasColor ? slider('hue', text.color, 0, 360) : ''}
        </div>
        ${scenes.length ? `<h3>${text.scenes}</h3><div class="scenes">${sceneButtons.join('')}</div>` : ''}
        <h3>${text.lamps}</h3>
        <ul>
          ${row('', text.wholeRoom)}
          ${lamps.map((lamp) => row(lamp.id, escapeHtml(this.#lampName(lamp, room)))).join('')}
        </ul>
      </div>`;
    panel.querySelector('.panel-content').scrollTop = scrollTop;
    this.#paintWhiteSlider(panel, state);
    this.#addListeners(panel, state);
  }

  #lampName(lamp, room) {
    return shortName(this.hass.states[lamp.entity], lamp.entity, room);
  }

  #paintWhiteSlider(panel, { warmest, coldest }) {
    const steps = [0, 0.25, 0.5, 0.75, 1].map((t) => toCss(kelvinToRgb(warmest + (coldest - warmest) * t)));
    panel
      .querySelector('.slider-temperature input')
      ?.style.setProperty('--track', `linear-gradient(90deg,${steps.join(',')})`);
  }

  #addListeners(panel, { room, lamps }) {
    panel.querySelector('.panel-close').onclick = () => this.close();
    panel.querySelectorAll('[data-scene]').forEach((button) => {
      button.onclick = () => this.hass.callService('scene', 'turn_on', { entity_id: button.dataset.scene });
    });
    panel.querySelectorAll('li').forEach((item) => {
      const lamp = lamps.find((l) => l.id === item.dataset.lamp);
      item.querySelector('.rocker').onclick = () => {
        if (lamp) this.card.lights.switch(lamp.entity, this.hass.states[lamp.entity].state !== 'on');
        else this.card.lights.toggle(room);
      };
      item.querySelector('.lamp-name').onclick = () => {
        this.lampId = lamp?.id ?? null;
        this.#render();
      };
    });
    panel.querySelectorAll('input').forEach((input) => {
      onSlide(input, {
        onMove: () => {
          clearTimeout(this.settleTimer);
          this.dragging = true;
          this.#paintSlider(input);
          this.#send(input);
        },
        onDone: () => {
          this.#send(input, true);
          clearTimeout(this.settleTimer);
          this.settleTimer = setTimeout(() => {
            this.dragging = false;
            this.refresh();
          }, SETTLE_TIME);
        },
      });
    });
  }

  /* ---- Showing the current values ---- */

  #showSliderValues(panel, { on, attributes, roomState, warmest, coldest }) {
    const kelvin = attributes.color_temp_kelvin;
    const values = {
      brightness: on ? toPercent(attributes.brightness ?? roomState.percent * 2.55) : 1,
      temperature: kelvin || (warmest + coldest) / 2,
      hue: attributes.hs_color?.[0] || 0,
    };
    // instead of a number that would not be true
    const textInstead = { brightness: on ? null : this.text.lights.off, temperature: kelvin ? null : '' };
    panel.querySelectorAll('input').forEach((input) => {
      const { kind } = input.dataset;
      input.value = values[kind];
      this.#paintSlider(input, textInstead[kind]);
    });
  }

  #paintSlider(input, text) {
    const filled = ((input.value - input.min) / (input.max - input.min)) * 100;
    input.style.setProperty('--filled', `${filled}%`);
    input.parentElement.querySelector('output').textContent =
      text ?? SLIDER_TEXT[input.dataset.kind](input.value);
  }

  #showLamps(panel, { lamps, roomState }) {
    const { lights: text } = this.text;
    panel.querySelectorAll('li').forEach((item) => {
      const lamp = lamps.find((l) => l.id === item.dataset.lamp);
      const state = lamp && this.hass.states[lamp.entity];
      const on = lamp ? state.state === 'on' : roomState.on;
      const color = lamp ? state.attributes.rgb_color || WARM_WHITE : roomState.color;
      const unavailable = lamp ? state.state === 'unavailable' : roomState.unavailable;
      const selected = (lamp?.id ?? null) === this.lampId;
      const rocker = item.querySelector('.rocker');
      item.classList.toggle('is-on', on);
      item.classList.toggle('is-selected', selected);
      item.style.setProperty('--lamp-color', on && color ? toCss(color) : '');
      rocker.setAttribute('aria-checked', on);
      rocker.disabled = unavailable || (!lamp && !roomState.found);
      item.querySelector('.lamp-name').setAttribute('aria-pressed', selected);

      let label = `${roomState.percent} %`;
      if (lamp && unavailable) label = text.unavailable;
      else if (!on) label = text.off;
      else if (lamp)
        label = state.attributes.brightness != null ? `${toPercent(state.attributes.brightness)} %` : text.on;
      item.querySelector('small').textContent = label;
    });
  }

  /** While dragging, sends at most every SEND_INTERVAL milliseconds. */
  #send(input, immediately = false) {
    const { kind } = input.dataset;
    const { entities } = this;
    const send = () => {
      this.lastSent = Date.now();
      this.hass.callService('light', 'turn_on', { entity_id: entities, ...SLIDER_DATA[kind](+input.value) });
    };
    clearTimeout(this.timers[kind]);
    if (immediately || Date.now() - (this.lastSent || 0) > SEND_INTERVAL) send();
    else this.timers[kind] = setTimeout(send, SEND_INTERVAL);
  }
}
