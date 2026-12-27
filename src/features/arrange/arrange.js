import { SWAPPABLE_ROOMS } from '#apartment';
import { Feature } from '../../core/feature.js';
import { escapeHtml, icon } from '../../core/html.js';
import { shortName } from '../../core/home-model.js';
import { mergeLayouts, sameLayout } from '../../core/merge-layouts.js';
import { clamp } from '../../core/math.js';
import { FURNITURE_CATALOG } from '../../engine/models/furniture.js';
import {
  loadLocalLayout,
  loadSharedLayouts,
  saveLayout,
  watchSharedLayouts,
} from '../../ha/layout-storage.js';
import { createHandle } from './handle.js';
import { inspectorHtml, wireRotationSlider } from './inspector.js';

const SIZE_STEP = 0.1;
const SIZE_LIMITS = [0.2, 4];
const SAVE_DELAY = 500;
/** Another device saved while a finger moves something here: look again after this time. */
const RETRY_DELAY = 1000;
const MAX_UNDO = 50;
const TOP_VIEW = { pitch: 1.32, yaw: 0 };

/** Arrange mode: move lamps and furniture, add and change furniture, choose climate sensors. */
export class Arrange extends Feature {
  constructor(card) {
    super(card);
    this.active = false;
    this.roomId = null;
    this.selectedId = null;
    /** [{ item, element }] of the shown room */
    this.handles = [];
    /** loading and saving wait for each other */
    this.queue = Promise.resolve();
    /** changes since arrange mode was opened: [{ before, after }], complete snapshots */
    this.history = [];
  }

  init() {
    /** The saved arrangement as last seen. What differs from it was changed on this device. */
    this.base = this.home.snapshot();
    /** the arrangement after the last finished change */
    this.latest = this.base;
    this.$('.arrange-bar').onclick = (event) => {
      const data = event.target.closest('button')?.dataset;
      if (data?.room) this.selectRoom(data.room);
      if (data?.arrange) this.#runBarAction(data.arrange);
    };
    this.$('.inspector').onclick = (event) => {
      const data = event.target.closest('button')?.dataset;
      if (data?.add) this.#addFurniture(data.add);
      if (data?.change) this.#change(data.change);
    };
    this.#enqueue(() => this.#load({ orLocal: true }));
  }

  connect() {
    this.stopWatching = watchSharedLayouts(this.hass, () => this.#loadSoon());
  }

  disconnect() {
    this.stopWatching?.();
    clearTimeout(this.loadTimer);
  }

  /** Several reports at once lead to one look. */
  #loadSoon(delay = 0) {
    clearTimeout(this.loadTimer);
    this.loadTimer = setTimeout(() => this.#enqueue(() => this.#load()), delay);
  }

  #enqueue(task) {
    this.queue = this.queue.then(task, task);
  }

  /** Takes over what other devices saved. Changes made here and not saved yet stay. */
  async #load({ orLocal = false } = {}) {
    const saved = this.#combine(await loadSharedLayouts(this.hass)) || (orLocal && loadLocalLayout());
    if (!saved?.pos) return;
    if (this.#dragging) this.#loadSoon(RETRY_DELAY);
    else this.#mergeWith(saved);
  }

  /** The arrangement for all users with the own changes of this user, if there are any. */
  #combine({ system, user }) {
    if (!system?.pos || !user?.pos) return system || user;
    // saved by an earlier version, so nobody knows what is newer
    if (!user.base) return system;
    return mergeLayouts(this.home.snapshot(user.base), this.home.snapshot(user), system);
  }

  /** Call after every finished change on this device. */
  changed() {
    const after = this.home.snapshot();
    if (!sameLayout(this.latest, after)) {
      this.history.push({ before: this.latest, after });
      if (this.history.length > MAX_UNDO) this.history.shift();
      this.latest = after;
      this.#showUndo();
    }
    this.#save();
  }

  /** Takes back only the last change made here. What other devices changed since then stays. */
  #undo() {
    const last = this.history.pop();
    if (!last) return;
    const current = this.home.snapshot();
    this.home.layout = mergeLayouts(last.after, last.before, this.home.layout);
    this.latest = this.home.snapshot();
    this.#layoutReplaced(current);
    this.#showUndo();
    this.#save();
  }

  #showUndo() {
    const button = this.$('[data-arrange=undo]');
    if (button) button.disabled = !this.history.length;
  }

  /** Collects quick changes and saves them together. */
  #save() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.#enqueue(() => this.#store()), SAVE_DELAY);
  }

  /** Other devices may have saved since the last time, so their changes are read and kept. */
  async #store() {
    const shared = await loadSharedLayouts(this.hass);
    if (this.#dragging) {
      this.#save();
      return;
    }
    const saved = this.#combine(shared);
    if (saved?.pos) this.#mergeWith(saved);
    const saving = this.home.snapshot();
    const place = await saveLayout(this.hass, this.home.layout, shared);
    if (place !== 'local') this.base = saving;
    const status = this.$('.save-status');
    if (status) status.textContent = this.text.arrange.saved[place];
  }

  #mergeWith(saved) {
    const current = this.home.snapshot();
    const merged = mergeLayouts(this.base, current, saved);
    this.latest = this.home.snapshot(mergeLayouts(this.base, this.latest, saved));
    this.base = this.home.snapshot(saved);
    this.home.layout = merged;
    if (!sameLayout(this.home.snapshot(), current)) this.#layoutReplaced(current);
  }

  /** @param {object} before snapshot of what is still shown */
  #layoutReplaced(before) {
    this.home.loadFurniture();
    this.card.climate.layoutChanged();
    if (this.card.viewport.measured) this.scene.rebuild();
    if (!this.active) return;
    if (!!this.home.layout.swap !== before.swap) this.scene.focusRoom(this.roomId);
    this.#refresh();
  }

  /** Shows changes from another device while arranging. */
  #refresh() {
    const focusedId = this.handles.find(({ element }) => element.matches(':focus'))?.item.id;
    this.card.climate.renderPicker(this.$('.sensor-picker'), this.roomId);
    this.#renderHandles();
    if (!this.#selected) this.selectedId = null;
    // the rotation slider must survive while a finger is on it
    if (!this.turnOrigin) this.#renderInspector();
    this.handles.find(({ item }) => item.id === focusedId)?.element.focus();
  }

  get #dragging() {
    return !!this.$('.handle.is-dragged');
  }

  /** After one item changed. Its own light was already calculated while it moved. */
  #commit() {
    this.scene.updateFurniture();
    this.scene.requestFrame();
    this.changed();
  }

  /** After many things changed at once. */
  #commitAll() {
    this.scene.rebuild();
    this.card.airView.render(); // rooms may have swapped their floors
    this.changed();
  }

  /* ---- Mode and room ---- */

  setActive(active) {
    this.card.roomPanel.close();
    this.active = active;
    this.selectedId = null;
    this.history = [];
    this.$('.stage').classList.toggle('arranging', active);
    this.$('.arrange-bar').hidden = !active;
    this.card.media.render();
    if (active) {
      this.#renderBar();
      this.scene.moveCamera(TOP_VIEW);
      this.card.viewport.resize();
      this.selectRoom(this.home.places[0].id);
      this.#enqueue(() => this.#load());
    } else {
      this.$('.handles').replaceChildren();
      this.handles = [];
      this.#renderInspector();
      this.scene.focusRoom(null);
      this.scene.resetCamera();
      this.card.viewport.resize();
    }
    this.card.idle.wake(); // arranging may take longer than other things
  }

  selectRoom(roomId) {
    this.roomId = roomId;
    this.scene.focusRoom(roomId);
    for (const tab of this.$('.arrange-bar').querySelectorAll('[data-room]'))
      tab.setAttribute('aria-pressed', tab.dataset.room === roomId);
    this.#select(null);
    this.card.climate.renderPicker(this.$('.sensor-picker'), roomId);
  }

  #renderBar() {
    const { arrange: text } = this.text;
    const tabs = this.home.places.map((p) => `<button data-room="${p.id}">${escapeHtml(p.name)}</button>`);
    const [a, b] = SWAPPABLE_ROOMS.map((id) => escapeHtml(this.home.place(id).name));
    this.$('.arrange-bar').innerHTML = `
      <div class="tabs">${tabs.join('')}</div>
      <p>${text.hint}</p>
      <div class="sensor-picker"></div>
      <div class="actions">
        <button data-arrange="undo" aria-label="${text.undo}" disabled>${icon('undo')}</button>
        <button data-arrange="swap">${text.swap(a, b)}</button>
        <button data-arrange="reset">${text.reset}</button>
        <button data-arrange="done" class="primary">${text.done}</button>
      </div>
      <p class="save-status" aria-live="polite"></p>`;
  }

  #runBarAction(action) {
    if (action === 'done') {
      this.setActive(false);
      return;
    }
    if (action === 'undo') {
      this.#undo();
      return;
    }
    if (action === 'swap') this.home.layout.swap = !this.home.layout.swap;
    if (action === 'reset') this.home.resetRoom(this.roomId);
    this.#commitAll();
    this.selectRoom(this.roomId);
  }

  /* ---- Handles on the map ---- */

  #select(itemId) {
    this.selectedId = itemId;
    this.#renderHandles();
    this.#renderInspector();
  }

  get #selected() {
    return this.handles.find(({ item }) => item.id === this.selectedId)?.item;
  }

  #renderHandles() {
    const room = this.home.place(this.roomId);
    const items = [...this.home.furniture, ...this.home.lamps].filter((item) => item.room === this.roomId);
    this.handles = items.map((item) => ({
      item,
      element: createHandle({
        name: item.name || shortName(this.hass.states[item.entity], item.entity, room),
        isFurniture: !!item.parts,
        selected: item.id === this.selectedId,
        positionOf: () => this.home.positionOf(item),
        floorAt: (x, y) => this.#floorAt(x, y),
        onMove: (x, z, rotation) => this.#moveItem(item, x, z, rotation),
        onTap: () => this.#select(this.selectedId === item.id ? null : item.id),
        canSelect: !!(item.parts || item.length),
        onDone: () => this.#commit(),
      }),
    }));
    this.$('.handles').replaceChildren(...this.handles.map(({ element }) => element));
    this.scene.requestFrame();
  }

  #floorAt(clientX, clientY) {
    const box = this.$('canvas').getBoundingClientRect();
    return this.scene.renderer.camera.floorAt(clientX - box.left, clientY - box.top, 0.3);
  }

  updateHandlePositions() {
    if (!this.active) return;
    for (const { item, element } of this.handles) {
      const [x, z] = this.home.positionOf(item);
      const [left, top] = this.scene.renderer.camera.project(x, item.parts ? 0.3 : 0.35, z);
      element.style.transform = `translate(${left}px,${top}px) translate(-50%,-50%)`;
    }
  }

  #moveItem(item, x, z, rotation) {
    this.home.setPosition(item, x, z, rotation);
    this.scene.itemMoved(item);
  }

  /* ---- Inspector: add, resize, rotate ---- */

  #renderInspector() {
    const inspector = this.$('.inspector');
    inspector.hidden = !this.active;
    if (!this.active) return;
    this.turnOrigin = null;
    const item = this.#selected;
    const name =
      item &&
      (item.name || shortName(this.hass.states[item.entity], item.entity, this.home.place(item.room)));
    inspector.innerHTML = inspectorHtml(this.text, item && { ...item, name, degrees: this.#degreesOf(item) });
    if (item) wireRotationSlider(inspector, (degrees, done) => this.#turn(degrees, done));
  }

  #degreesOf(item) {
    return Math.round(this.home.positionOf(item)[2] * 90) % 360;
  }

  #addFurniture(type) {
    const { w, d, parts, names } = FURNITURE_CATALOG[type];
    const room = this.home.place(this.roomId);
    const item = {
      id: `${type}_${Date.now().toString(36)}`,
      type,
      room: room.id,
      u: 0.5,
      v: 0.5,
      w,
      d,
      rot: 0,
      parts,
      name: names[this.home.language],
    };
    this.home.furniture.push(item);
    // next to the label, which is always inside the room
    if (room.labelAt) this.#moveItem(item, ...room.labelAt);
    this.home.storeFurniture();
    this.#commit();
    this.#select(item.id);
  }

  /** @param {string} change done, remove, turn:<degrees> or w:/d:<metres> */
  #change(change) {
    const item = this.#selected;
    if (!item) return;
    const [action, amount] = change.split(':');
    if (action === 'done') {
      this.#select(null);
      return;
    }
    if (action === 'turn') this.#turn(this.#degreesOf(item) + +amount, true);
    if (action === 'remove') {
      this.home.furniture = this.home.furniture.filter((other) => other !== item);
      delete this.home.layout.pos[item.id];
    }
    if (action === 'w' || action === 'd') {
      const [x, z] = this.home.positionOf(item);
      item[action] = +clamp(item[action] + +amount * SIZE_STEP, ...SIZE_LIMITS).toFixed(2);
      this.#moveItem(item, x, z);
    }
    if (action !== 'turn') {
      this.home.storeFurniture();
      this.#commit();
    }
    this.#select(action === 'remove' ? null : item.id);
  }

  /** Always turns around the position where turning began, so walls do not push the item away. */
  #turn(degrees, done) {
    const item = this.#selected;
    if (!item) return;
    this.turnOrigin ||= this.home.positionOf(item);
    const [x, z] = this.turnOrigin;
    this.#moveItem(item, x, z, (((degrees % 360) + 360) % 360) / 90);
    if (!done) return;
    this.turnOrigin = null;
    if (item.parts) this.home.storeFurniture();
    this.#commit();
  }
}
