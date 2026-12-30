import { MODEL_HEIGHT } from '#apartment';
import { kelvinToRgb, toLinear } from '../core/color.js';
import { mix } from '../core/math.js';
import { bakeLight } from '../engine/light-grid.js';
import { buildFurniture } from '../engine/models/furniture.js';
import { buildLamps } from '../engine/models/lamps.js';
import { buildTints } from '../engine/models/house.js';
import { insidePolygon } from '../engine/polygon.js';
import { Renderer } from '../engine/renderer.js';

const DEFAULT_LIGHT = [255, 190, 120];
/** The models of light strips and towers are made for five colors. */
const COLORS_PER_LAMP = 5;
const LIGHT_POWER = { spot: 1.5, tower: 1.5, strip: 1.5, chain: 1.5, floor: 1.5, ring: 1.6, drop: 1.5 };
/** Card width in pixels from which the media box lies beside the home, like MEDIUM in viewport.js. */
const MEDIA_BESIDE_HOME = 1000;
/** Fills the free screen area. */
const WHOLE_AREA = { zoom: 1, pan: [0, 0] };
const prefersCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Connects the home model with the renderer: lamp colors, camera movement, drawing on demand. */
export class Scene {
  /** @param {import('../card.js').HomeCard} card */
  constructor(card) {
    this.card = card;
    this.home = card.home;
    /** null without WebGL 2; the switches still work then */
    this.renderer = null;
    /** lamp id -> five linear rgb colors, shown now and aimed at */
    this.currentColors = {};
    this.targetColors = {};
    /** lamp id -> which floor cells it lights */
    this.lightMaps = {};
    this.lightsChanged = false;
    /** outline of a floor -> its color and strength, shown now and aimed at */
    this.tints = new Map();
    this.cameraTarget = null;
    this.frameRequest = 0;
    /** false = only something small moved, see requestSmallFrame */
    this.fullFrame = false;
    this.lastFrameTime = 0;
    /** true while the details page covers the picture, nothing is drawn then */
    this.paused = false;
  }

  init(canvas, maxPixelRatio) {
    this.renderer = new Renderer(canvas, maxPixelRatio);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.renderer.init();
      this.requestFrame();
    });
  }

  destroy() {
    cancelAnimationFrame(this.frameRequest);
    this.frameRequest = 0;
  }

  /* ---- Drawing ---- */

  /** Draws only when something changed. That saves power on a screen that is always on. */
  requestFrame() {
    this.fullFrame = true;
    this.requestSmallFrame();
  }

  /** Draws only the surroundings of what moves by itself, unless a full picture is due anyway. */
  requestSmallFrame() {
    if (this.paused || this.frameRequest || !this.card.isConnected || !this.renderer) return;
    this.frameRequest = requestAnimationFrame(() => {
      this.frameRequest = 0;
      if (this.fullFrame) this.#renderFrame();
      else this.renderer.drawMoving();
    });
  }

  #renderFrame() {
    this.fullFrame = false;
    const now = performance.now();
    const elapsed = Math.min(60, now - (this.lastFrameTime || now - 16));
    this.lastFrameTime = now;
    const lampsMoving = this.#animateLamps(elapsed);
    const tintsMoving = this.#animateTints(elapsed);
    const cameraMoving = this.#animateCamera(elapsed);
    this.renderer.draw();
    this.card.daylight.positionSun();
    this.card.labels.updatePositions();
    if (lampsMoving || tintsMoving || cameraMoving) this.requestFrame();
    else this.lastFrameTime = 0;
  }

  /* ---- Lamps ---- */

  /** Reads all lamp colors from Home Assistant. Changes fade in softly. */
  updateColors(immediately = false) {
    for (const lamp of this.home.lamps) {
      const main = this.#lightOf(lamp.entity);
      const segments = lamp.segments.map((entity) => this.#lightOf(entity));
      const isOn = (color) => color[0] + color[1] + color[2] > 0;
      // some lamps have fewer segments, then neighbors share a color
      const shown = isOn(main) && segments.some(isOn) ? segments : [main];
      this.targetColors[lamp.id] = Array.from(
        { length: COLORS_PER_LAMP },
        (_, i) => shown[Math.floor((i * shown.length) / COLORS_PER_LAMP)],
      );
      if (immediately || !this.currentColors[lamp.id])
        this.currentColors[lamp.id] = this.targetColors[lamp.id].map((color) => [...color]);
    }
    this.lightsChanged = true;
  }

  /** Color times brightness of a light entity as linear rgb. */
  #lightOf(entity) {
    const state = this.card.hass.states[entity];
    if (state?.state !== 'on') return [0, 0, 0];
    const { brightness, rgb_color, color_temp_kelvin } = state.attributes;
    const color = rgb_color || (color_temp_kelvin ? kelvinToRgb(color_temp_kelvin) : DEFAULT_LIGHT);
    const strength = 0.12 + 0.88 * Math.pow((brightness ?? 200) / 255, 1.4);
    return color.map((v) => toLinear(v) * strength);
  }

  #animateLamps(elapsed) {
    const pace = prefersCalm() ? 1 : 1 - Math.exp(-elapsed / 110);
    let changed = this.lightsChanged;
    let moving = false;
    for (const lamp of this.home.lamps) {
      const current = this.currentColors[lamp.id];
      const target = this.targetColors[lamp.id];
      for (let s = 0; s < COLORS_PER_LAMP; s++)
        for (let i = 0; i < 3; i++) {
          const difference = target[s][i] - current[s][i];
          if (!difference) continue;
          changed = true;
          if (Math.abs(difference) < 0.004) current[s][i] = target[s][i];
          else {
            current[s][i] += difference * pace;
            moving = true;
          }
        }
    }
    if (changed) this.#showLamps();
    return moving;
  }

  #showLamps() {
    const { states } = this.card.hass;
    const visible = this.home.lamps.filter((lamp) => states[lamp.entity]);
    const models = buildLamps(this.home, visible, (lamp) => this.currentColors[lamp.id]);
    this.renderer.setModel('lamps', models.vertices);
    this.renderer.setGlow(models.glow);
    this.renderer.setLights([
      ...this.home.lamps.map((lamp) => ({
        map: this.lightMaps[lamp.id],
        color: [0, 1, 2].map(
          (i) => this.currentColors[lamp.id].reduce((sum, s) => sum + s[i], 0) / COLORS_PER_LAMP,
        ),
      })),
      ...this.card.daylight.lights,
      ...this.card.tv.lights,
    ]);
    this.lightsChanged = false;
  }

  /**
   * Colors floors, softly fading from what is shown now. Floors that are not in the list lose their color.
   * @param {{ outline: number[][], color: number[] }[]} tints rgb from 0 to 255
   */
  setTints(tints) {
    const wanted = new Map(tints.map(({ outline, color }) => [outline, color.join()]));
    const active = [...this.tints.values()].filter((tint) => tint.targetStrength);
    if (
      active.length === wanted.size &&
      active.every(({ outline, targetColor }) => wanted.get(outline) === targetColor.join())
    )
      return;
    for (const tint of this.tints.values()) tint.targetStrength = 0;
    for (const { outline, color } of tints) {
      const shown = this.tints.get(outline) || { outline, color, strength: 0 };
      this.tints.set(outline, { ...shown, targetColor: color, targetStrength: 1 });
    }
    this.requestFrame();
  }

  #animateTints(elapsed) {
    const pace = prefersCalm() ? 1 : 1 - Math.exp(-elapsed / 170);
    let changed = false;
    let moving = false;
    for (const tint of this.tints.values()) {
      const target = [...tint.targetColor, tint.targetStrength * 255];
      const current = [...tint.color, tint.strength * 255];
      if (current.every((v, i) => v === target[i])) continue;
      changed = true;
      const close = current.every((v, i) => Math.abs(target[i] - v) < 1);
      const next = close ? target : mix(current, target, pace);
      tint.color = next.slice(0, 3);
      tint.strength = next[3] / 255;
      if (!close) moving = true;
      if (!tint.strength && !tint.targetStrength) this.tints.delete(tint.outline);
    }
    if (changed) this.renderer.setModel('tints', buildTints(this.tints.values()));
    return moving;
  }

  /** Rebuilds furniture and light after a change of the arrangement. */
  rebuild() {
    this.updateFurniture();
    this.#bakeAllLamps();
  }

  updateFurniture() {
    this.renderer?.setModel('furniture', buildFurniture(this.home));
    this.card.tv.furnitureChanged();
    this.card.cats.layoutChanged();
  }

  /** Redraws after one item moved. */
  itemMoved(item) {
    if (item.parts) this.updateFurniture();
    else {
      this.#bakeLamp(item);
      this.card.cats.layoutChanged();
    }
    this.lightsChanged = true;
    this.requestFrame();
  }

  #bakeLamp(lamp) {
    const radius = lamp.type === 'spot' ? 3.6 : 5.2;
    this.lightMaps[lamp.id] = bakeLight(this.home.lampPoints(lamp), radius, LIGHT_POWER[lamp.type] || 1.05);
  }

  /** In small portions, so that the interface never freezes. */
  #bakeAllLamps() {
    if (!this.renderer) return;
    const queue = [...this.home.lamps];
    const run = (this.bakeRun = {});
    const next = () => {
      if (run !== this.bakeRun) return;
      const start = performance.now();
      while (queue.length && performance.now() - start < 14) this.#bakeLamp(queue.shift());
      this.lightsChanged = true;
      this.requestFrame();
      if (queue.length) setTimeout(next, 0);
    };
    next();
  }

  /* ---- Camera ---- */

  /** Position the camera is heading for, or its current one. */
  get cameraState() {
    if (this.cameraTarget) return this.cameraTarget;
    const { yaw, pitch, zoom, focus, pan, rect } = this.renderer.camera;
    return { yaw, pitch, zoom, focus, pan: [...pan], rect: [...rect] };
  }

  /** @param {object} change any of yaw, pitch, zoom, focus, pan, rect */
  moveCamera(change) {
    if (!this.renderer) return;
    this.cameraTarget = { ...this.cameraState, ...change };
    this.requestFrame();
  }

  /** The view everything starts with and returns to. */
  get homeView() {
    const width = this.card.clientWidth || 1200;
    const height = this.card.clientHeight || 700;
    if (width <= height * 1.15) return { yaw: 0.36, pitch: 0.98, ...WHOLE_AREA };
    // below that width the media box has its own space under the home
    if (width < MEDIA_BESIDE_HOME) return { yaw: 0.98, pitch: 0.86, ...WHOLE_AREA };
    // smaller, turned and moved to the upper right, so that the media box leaves the balcony free
    return { yaw: 0.86, pitch: 0.86, zoom: 0.92, pan: [0.05, 0.04] };
  }

  resetCamera(immediately = false) {
    if (!this.renderer) return;
    const view = this.homeView;
    if (immediately) Object.assign(this.renderer.camera, view);
    else this.moveCamera(view);
  }

  /** @param {string | null} roomId null shows the whole home again */
  focusRoom(roomId) {
    if (!this.renderer) return;
    if (roomId)
      this.renderer.camera.focusPoints = this.home.outlineOf(roomId).flatMap(([x, z]) => [
        [x, 0, z],
        [x, MODEL_HEIGHT, z],
      ]);
    const focus = !roomId ? 0 : this.card.arrange.active ? 0.95 : 0.6;
    const { zoom, pan } = roomId || this.card.arrange.active ? WHOLE_AREA : this.homeView;
    this.moveCamera({ focus, zoom, pan });
  }

  #animateCamera(elapsed) {
    const target = this.cameraTarget;
    if (!target) return false;
    const { camera } = this.renderer;
    const pace = prefersCalm() ? 1 : 1 - Math.exp(-elapsed / 170);
    let moving = false;
    for (const key of ['yaw', 'pitch', 'zoom', 'focus']) {
      const difference = target[key] - camera[key];
      if (Math.abs(difference) < 0.0015) camera[key] = target[key];
      else {
        camera[key] += difference * pace;
        moving = true;
      }
    }
    for (const i of [0, 1]) {
      camera.pan[i] += (target.pan[i] - camera.pan[i]) * pace;
      if (Math.abs(target.pan[i] - camera.pan[i]) > 0.002) moving = true;
    }
    for (const i of [0, 1, 2, 3]) {
      const difference = target.rect[i] - camera.rect[i];
      if (Math.abs(difference) < 0.001) camera.rect[i] = target.rect[i];
      else {
        camera.rect[i] += difference * pace;
        moving = true;
      }
    }
    if (!moving) this.cameraTarget = null;
    return moving;
  }

  /** The room with lights at a screen position. */
  roomAt(pixelX, pixelY) {
    const point = this.renderer?.camera.floorAt(pixelX, pixelY);
    return point && this.home.rooms.find((room) => insidePolygon(...point, this.home.outlineOf(room.id)));
  }
}
