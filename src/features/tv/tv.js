import { toLinear } from '../../core/color.js';
import { Feature } from '../../core/feature.js';
import { bakeLight } from '../../engine/light-grid.js';
import { buildScreen, findScreen } from '../../engine/models/screen.js';
import { entitiesOfDomain, registryChanged } from '../../ha/entities.js';
import { pictureUrl, trackOf } from '../../ha/media-player.js';
import { paintTvPicture } from './tv-picture.js';
import { controllerOf, findTvPlayers, isLit, tapAction, volumeOf } from './tv-player.js';

/** The TV lights up the room in the colors of its picture. */
const LIGHT_REACH = 3.4;
const LIGHT_POWER = 1.1;
/** Pauses before a cover that did not load is tried again, in milliseconds. */
const RETRY_PAUSES = [5000, 20000, 60000, 300000];
/** A finger needs at least this much space, in pixels. */
const TOUCH_SIZE = 60;

/** The TV in the plan shows what is playing. A tap pauses or resumes it. */
export class Tv extends Feature {
  constructor(card) {
    super(card);
    /** light source for the renderer: [{ map, color }] */
    this.lights = [];
    /** players of the TV, the shown one first */
    this.players = [];
    /** where the screen is, null without a TV in the plan */
    this.screen = null;
    /** last loaded cover: { url, image }, image is null if it could not be loaded */
    this.cover = {};
    /** how often the cover at this address did not load */
    this.failures = { url: null, count: 0 };
  }

  init() {
    this.furnitureChanged();
  }

  connect() {
    this.failures.count = 0;
    if (this.cover.image === null) this.cover = {};
    // titles are painted once, so paint them again when the font is there
    document.fonts?.load('700 16px "Wohnung Grotesk"').then(() => {
      this.lastKey = null;
      this.render();
    });
  }

  disconnect() {
    clearTimeout(this.retryTimer);
  }

  update(previous) {
    const players = entitiesOfDomain(this.hass, 'media_player');
    if (registryChanged(previous, this.hass) || players.some((p) => this.changed(p, previous))) this.render();
  }

  /** Call after furniture was moved, added or removed. */
  furnitureChanged() {
    if (!this.scene.renderer) return;
    const screen = this.config.tv === false ? null : findScreen(this.home);
    if (JSON.stringify(screen) === JSON.stringify(this.screen)) return;
    this.screen = screen;
    this.scene.renderer.setScreen(screen ? buildScreen(screen) : []);
    this.lightMap = screen && bakeLight(screen.lightPoints, LIGHT_REACH, LIGHT_POWER);
    this.lastKey = null;
    this.render();
  }

  render() {
    if (!this.scene.renderer) return;
    this.players = this.screen ? this.#findPlayers() : [];
    const state = this.hass.states[this.players[0]];
    const lit = isLit(state);
    const { title, subtitle } = lit ? trackOf(state) : {};
    const url = lit ? this.#coverUrl(state) : null;
    if (url && url !== this.cover.url) {
      this.#loadCover(url);
      // the picture before stays until the new one is there
      if (this.lastKey) return;
    }
    const cover = url && url === this.cover.url ? this.cover.image : null;
    const paused = state?.state === 'paused';
    const key = JSON.stringify([lit, paused, !!cover, cover ? url : [title, subtitle]]);
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.#show(lit && paintTvPicture({ cover, title, subtitle, paused }, this.screen.aspect));
  }

  /** Works without a screen too, because the media card needs it as well. */
  #findPlayers() {
    const room = this.home.furniture.find((item) => item.screen)?.room;
    return room ? findTvPlayers(this.hass, this.home.places, room, this.config.tv) : [];
  }

  /** Which player takes a command, if this one cannot do it itself: see controllerOf in tv-player.js */
  controllerOf(player, feature) {
    return controllerOf(this.hass, this.#findPlayers(), player, feature);
  }

  /** Who changes the volume of a player: see volumeOf in tv-player.js */
  volumeOf(player) {
    return volumeOf(this.hass, this.#findPlayers(), player);
  }

  #show(picture) {
    this.scene.renderer.setScreenPicture(picture ? picture.canvas : null);
    this.lights = picture ? [{ map: this.lightMap, color: picture.color.map(toLinear) }] : [];
    this.scene.lightsChanged = true;
    this.scene.requestFrame();
  }

  /** The way through Home Assistant comes first: other servers may not allow their pictures in WebGL. */
  #coverUrl({ attributes }) {
    return pictureUrl(this.hass, attributes.entity_picture_local || attributes.entity_picture) || null;
  }

  #loadCover(url) {
    if (url === this.loadingUrl) return;
    this.loadingUrl = url;
    const image = new Image();
    const done = (loaded) => {
      if (url !== this.loadingUrl) return; // something else is playing by now
      this.loadingUrl = null;
      this.cover = { url, image: loaded };
      if (!loaded) this.#retryLater(url);
      this.render();
    };
    image.crossOrigin = 'anonymous';
    image.onload = () => done(image);
    image.onerror = () => done(null);
    image.src = url;
  }

  /** The server may only have been busy. Until then the TV shows the title. */
  #retryLater(url) {
    if (this.failures.url !== url) this.failures = { url, count: 0 };
    const pause = RETRY_PAUSES[this.failures.count++];
    clearTimeout(this.retryTimer);
    if (!pause || !this.card.isConnected) return;
    this.retryTimer = setTimeout(() => {
      if (this.cover.url === url && !this.cover.image) this.cover = {};
      this.render();
    }, pause);
  }

  /**
   * Pauses or resumes if the TV is at this position on the canvas.
   * @returns {boolean} false if the tap was not meant for the TV
   */
  tap(x, y) {
    const action = this.screen && this.#isAt(x, y) && tapAction(this.hass, this.players);
    if (!action) return false;
    this.hass.callService('media_player', action.service, { entity_id: action.entity });
    return true;
  }

  #isAt(x, y) {
    const { camera } = this.scene.renderer;
    const { corners, normal } = this.screen;
    const facing = normal.reduce((sum, v, i) => sum + v * (camera.view.eye[i] - corners[0][i]), 0);
    if (facing <= 0) return false; // only its back is visible
    const points = corners.map((corner) => camera.project(...corner));
    return [x, y].every((value, axis) => {
      const values = points.map((point) => point[axis]);
      const [from, to] = [Math.min(...values), Math.max(...values)];
      return Math.abs(value - (from + to) / 2) <= Math.max(to - from, TOUCH_SIZE) / 2;
    });
  }
}
