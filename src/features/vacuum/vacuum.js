import { Feature } from '../../core/feature.js';
import { escapeHtml, icon } from '../../core/html.js';
import { buildVacuum } from '../../engine/models/vacuum.js';
import { registryChanged } from '../../ha/entities.js';
import { matchRooms, NONE } from './room-matching.js';
import { cleanRoomsCall, findBattery, findVacuum, readVacuum } from './vacuum-state.js';
import { freeSpot, placeAt, zoneOf } from './zones.js';

/** Linear rgb for the light on the robot and the outlines of rooms. */
const COLOR = {
  active: [0.05, 0.75, 0.62],
  queued: [0.03, 0.2, 0.18],
  resting: [0.12, 0.2, 0.26],
  error: [0.95, 0.12, 0.06],
};
/** The robot stands this far in front of the middle of its station. */
const STATION_GAP = 0.28;
const MARKER_HEIGHT = 0.15;

/** The robot vacuum: where it is, what it does, and sending it to rooms. */
export class Vacuum extends Feature {
  init() {
    this.opened = false;
    /** chosen place ids */
    this.selected = new Set();
    this.message = '';
    /** a command is on its way */
    this.sending = false;
    this.panel = this.$('.vacuum-panel');
    this.marker = this.$('.vacuum-marker');
    this.button = this.$('[data-tool=vacuum]');
    this.marker.innerHTML = '<i></i>';
    this.button.onclick = this.marker.onclick = () => this.open();
    this.panel.onclick = (event) => this.#click(event.target.closest('button')?.dataset);
    // while choosing rooms, the labels belong to the vacuum and not to the lights
    this.$('.labels').addEventListener('click', (event) => this.#clickLabel(event), { capture: true });
    this.#find();
  }

  update(previous) {
    if (registryChanged(previous, this.hass)) this.#find();
    else if (this.changed(this.entity, previous) || this.changed(this.battery, previous)) this.render();
  }

  /** The arrangement or the chosen rooms changed. */
  layoutChanged() {
    this.render();
  }

  #find() {
    const { vacuum } = this.config;
    this.entity = vacuum === false ? null : findVacuum(this.hass, vacuum);
    this.battery = this.entity && findBattery(this.hass, this.entity);
    this.render();
  }

  /* ---- Reading ---- */

  #read() {
    this.vacuum = readVacuum(this.hass, this.entity, this.battery);
    /** place id -> room id of the vacuum */
    this.roomIds = matchRooms(this.home.places, this.vacuum.rooms, this.home.layout.vac);
    this.placeIds = Object.keys(this.roomIds);
    for (const id of this.selected) if (!this.roomIds[id] || this.vacuum.busy) this.selected.delete(id);
  }

  #placeOf(roomId) {
    return this.placeIds.find((id) => this.roomIds[id] === roomId) || null;
  }

  /** Where the robot is drawn, null when nobody knows. */
  #position() {
    if (!this.vacuum.available) return null;
    if (this.vacuum.atStation) {
      const station = this.home.furniture.find((item) => item.type === 'station');
      if (station) {
        const [x, z, turns] = this.home.positionOf(station);
        const angle = (turns * Math.PI) / 2;
        return [x - Math.sin(angle) * STATION_GAP, z + Math.cos(angle) * STATION_GAP];
      }
    }
    const placeId = this.#placeOf(this.vacuum.roomId);
    return placeId && freeSpot(this.home, placeId, zoneOf(this.home, placeId, this.placeIds));
  }

  get #statusText() {
    const { vacuum: text } = this.text;
    const { state, washing } = this.vacuum;
    return washing ? text.washing : text.states[state] || text.states.unavailable;
  }

  /** Name of the room it is in. Rooms missing in the plan still have a name. */
  get #roomName() {
    const { roomId, rooms, atStation, available } = this.vacuum;
    if (atStation || !available) return '';
    const place = this.#placeOf(roomId);
    return place ? this.home.place(place).name : rooms.find((room) => room.id === roomId)?.name || '';
  }

  /* ---- Showing ---- */

  render() {
    const { entity } = this;
    this.button.hidden = !entity;
    if (!entity) {
      this.marker.hidden = true;
      this.scene.renderer?.setModel('vacuum', []);
      this.close();
      this.scene.requestFrame();
      return;
    }
    this.#read();
    const { state, available } = this.vacuum;
    const status = [this.#statusText, this.#roomName].filter(Boolean).join(', ');
    const error = state === 'error';
    const away = available && (error || !this.vacuum.atStation) && state !== 'idle';
    this.button.innerHTML = `${icon('vacuum')}<span>${escapeHtml(away ? this.#roomName || this.#statusText : '')}</span>`;
    this.button.classList.toggle('is-warning', error);
    for (const element of [this.button, this.marker])
      element.setAttribute('aria-label', `${this.text.vacuum.title}: ${status}`);
    this.marker.classList.toggle('is-cleaning', state === 'cleaning' && !this.vacuum.atStation);
    this.#draw();
    if (this.opened) this.#renderPanel(status);
  }

  #draw() {
    const { state, busy, queue, roomId, atStation } = this.vacuum;
    this.position = this.#position();
    this.marker.hidden = !this.position;
    const current = busy && !atStation ? this.#placeOf(roomId) : null;
    const queued = queue.map((id) => this.#placeOf(id)).filter((id) => id && id !== current);
    const outline = (color) => (id) => ({ points: zoneOf(this.home, id, this.placeIds), color });
    this.scene.renderer?.setModel(
      'vacuum',
      buildVacuum({
        position: this.position,
        light: state === 'error' ? COLOR.error : busy ? COLOR.active : COLOR.resting,
        // the current room last, so that it wins where two outlines meet
        outlines: [
          ...queued.map(outline(COLOR.queued)),
          ...[...this.selected].map(outline(COLOR.active)),
          ...(current ? [current] : []).map(outline(COLOR.active)),
        ],
      }),
    );
    for (const [id, label] of Object.entries(this.card.labels.elements))
      label.classList.toggle('is-chosen', this.selected.has(id));
    this.scene.requestFrame();
  }

  /** Keeps the touch area on the robot. Runs on every drawn frame. */
  updateMarkerPosition() {
    if (!this.position) return;
    const [left, top] = this.scene.renderer.camera.project(this.position[0], MARKER_HEIGHT, this.position[1]);
    this.marker.style.transform = `translate(${left}px,${top}px) translate(-50%,-50%)`;
  }

  #renderPanel(status) {
    const { vacuum: text, panel } = this.text;
    const { state, busy, available, battery, roomId, queue } = this.vacuum;
    const row = (id) => {
      const vacuumRoom = this.roomIds[id];
      const note = !busy
        ? ''
        : vacuumRoom === roomId && !this.vacuum.atStation
          ? text.now
          : queue.includes(vacuumRoom)
            ? text.queued
            : '';
      return `<button data-place="${id}" aria-pressed="${this.selected.has(id)}"${busy || !available ? ' disabled' : ''}>
        ${escapeHtml(this.home.place(id).name)}<small>${note}</small></button>`;
    };
    const action = (name, label, primary = false) =>
      `<button data-vacuum="${name}"${primary ? ' class="primary"' : ''}${this.sending ? ' disabled' : ''}>${label}</button>`;
    const count = this.selected.size;
    const actions = [
      !busy && (count ? action('rooms', text.cleanRooms(count), true) : action('start', text.cleanAll)),
      state === 'cleaning' && action('pause', text.pause, true),
      state === 'paused' && action('start', text.resume, true),
      state !== 'docked' && state !== 'returning' && action('return_to_base', text.dock),
    ].filter(Boolean);
    const html = `
      <header>
        <h2>${text.title}</h2>
        <button class="panel-close" data-vacuum="close" aria-label="${panel.close}">${icon('close')}</button>
      </header>
      <div class="panel-content">
        <dl>
          <div><dt>${text.status}</dt><dd>${escapeHtml(status)}</dd></div>
          ${battery === null ? '' : `<div><dt>${text.battery}</dt><dd>${escapeHtml(battery)} %</dd></div>`}
        </dl>
        ${this.placeIds.length ? `<h3>${text.rooms}</h3>` : ''}
        <div class="vacuum-rooms">${this.placeIds.map(row).join('')}</div>
        <p>${this.placeIds.length ? (busy ? '' : text.hint) : available ? text.noRooms : ''}</p>
      </div>
      <footer>
        <p class="vacuum-message" role="status">${escapeHtml(this.message)}</p>
        ${available ? actions.join('') : ''}
      </footer>`;
    if (html === this.lastHtml) return;
    this.lastHtml = html;
    const { place, vacuum } = this.card.shadowRoot.activeElement?.dataset || {};
    const scrollTop = this.panel.querySelector('.panel-content')?.scrollTop || 0;
    this.panel.innerHTML = html;
    this.panel.querySelector('.panel-content').scrollTop = scrollTop;
    const focused = place ? `[data-place="${place}"]` : vacuum && `[data-vacuum="${vacuum}"]`;
    if (focused) this.panel.querySelector(focused)?.focus();
  }

  /* ---- Choosing rooms and sending ---- */

  open() {
    if (this.opened || !this.entity) return;
    this.card.roomPanel.close();
    this.opened = true;
    this.message = '';
    this.panel.hidden = false;
    this.$('.stage').classList.add('vacuuming');
    this.render();
    this.card.labels.followResize();
    this.card.viewport.resize();
  }

  close() {
    if (!this.opened) return;
    this.opened = false;
    this.selected.clear();
    this.lastHtml = null;
    this.panel.hidden = true;
    this.panel.replaceChildren();
    this.$('.stage').classList.remove('vacuuming');
    if (this.entity) this.render();
    this.card.labels.followResize();
    this.card.viewport.resize();
  }

  /** The map was tapped while the panel is open. */
  tapMap(pixelX, pixelY) {
    const point = this.scene.renderer?.camera.floorAt(pixelX, pixelY);
    if (point) this.#toggle(placeAt(this.home, point, this.placeIds));
  }

  #clickLabel(event) {
    if (!this.opened) return;
    event.stopPropagation();
    const label = event.target.closest('.room-label');
    const id = Object.entries(this.card.labels.elements).find(([, element]) => element === label)?.[0];
    // the label of the living room also stands for a kitchen that the vacuum does not know, and vice versa
    if (id) this.#toggle(this.roomIds[id] ? id : null);
  }

  #toggle(placeId) {
    if (this.vacuum.busy || !this.vacuum.available) return;
    this.message = placeId ? '' : this.text.vacuum.notAssigned;
    if (placeId && !this.selected.delete(placeId)) this.selected.add(placeId);
    this.render();
  }

  #click({ place, vacuum: action } = {}) {
    if (place) this.#toggle(place);
    if (action === 'close') this.close();
    else if (action === 'rooms')
      this.#send(
        cleanRoomsCall(
          this.vacuum,
          [...this.selected].map((id) => this.roomIds[id]),
        ),
      );
    else if (action) this.#send(['vacuum', action, { entity_id: this.entity }]);
  }

  async #send(call) {
    if (this.sending) return;
    this.sending = true;
    this.message = '';
    this.render();
    try {
      await this.hass.callService(...call);
      this.selected.clear();
    } catch (error) {
      this.message = this.text.vacuum.failed(error?.message || '');
    }
    this.sending = false;
    this.render();
  }

  /* ---- Arrange mode ---- */

  /** Lets the user choose which room of the vacuum a place is. */
  renderPicker(container, placeId) {
    const { vacuum: text, climate } = this.text;
    const rooms = this.entity ? this.vacuum.rooms : [];
    container.hidden = !rooms.length;
    if (!rooms.length) return;
    const { [placeId]: chosen, ...others } = this.home.layout.vac || {};
    const automatic = matchRooms(this.home.places, rooms, others)[placeId];
    const found = rooms.find((room) => room.id === automatic)?.name || climate.none;
    const options = rooms.map(
      ({ id, name }) => `<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`,
    );
    container.innerHTML = `<label>${text.room}<select>
        <option value="">${climate.automatic}: ${escapeHtml(found)}</option>
        <option value="${NONE}">${climate.none}</option>${options.join('')}
      </select></label>`;
    const select = container.querySelector('select');
    select.value = chosen || '';
    if (select.selectedIndex < 0) select.value = '';
    select.onchange = () => {
      this.home.layout.vac = { ...others, ...(select.value && { [placeId]: select.value }) };
      this.render();
      this.card.arrange.save();
    };
  }
}
