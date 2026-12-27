import { Feature } from '../../core/feature.js';
import { clamp } from '../../core/math.js';

const TAP_TOLERANCE = 8;
const HOLD_TIME = 450;
const ZOOM = [0.7, 5];
const PITCH = [0.35, 1.5];

/** Touch and mouse on the map: tap, hold, rotate, pinch and wheel. */
export class Gestures extends Feature {
  init() {
    const canvas = this.$('canvas');
    this.canvas = canvas;
    /** pointer id -> last position */
    this.pointers = new Map();
    /** how far the finger travelled; a tap must stay below TAP_TOLERANCE */
    this.travel = 0;
    this.pinchDistance = null;
    canvas.addEventListener('pointerdown', (e) => this.#down(e));
    canvas.addEventListener('pointermove', (e) => this.#move(e));
    canvas.addEventListener('pointerup', (e) => this.#up(e));
    canvas.addEventListener('pointercancel', (e) => this.#up(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => this.#wheel(e), { passive: false });
  }

  disconnect() {
    clearTimeout(this.holdTimer);
  }

  #positionOf(event) {
    const box = this.canvas.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }

  #down(event) {
    if (!this.scene.renderer) return;
    this.canvas.setPointerCapture(event.pointerId);
    const position = this.#positionOf(event);
    this.pointers.set(event.pointerId, position);
    this.pinchDistance = null;
    clearTimeout(this.holdTimer);
    if (this.pointers.size > 1) {
      this.travel = Infinity;
      return;
    }
    this.travel = 0;
    this.holdTimer = setTimeout(() => this.#hold(position), HOLD_TIME);
  }

  #hold(position) {
    if (this.card.vacuum.opened) return;
    if (this.travel >= TAP_TOLERANCE || this.pointers.size !== 1) return;
    const room = this.scene.roomAt(...position);
    if (!room) return;
    this.travel = Infinity; // lifting the finger is no tap any more
    if (this.card.arrange.active) this.card.arrange.selectRoom(room.id);
    else this.card.roomPanel.open(room.id);
  }

  #move(event) {
    const last = this.pointers.get(event.pointerId);
    if (!last) return;
    const position = this.#positionOf(event);
    const [dx, dy] = [position[0] - last[0], position[1] - last[1]];
    this.pointers.set(event.pointerId, position);
    this.travel += Math.abs(dx) + Math.abs(dy);
    if (this.pointers.size === 1 && this.travel >= TAP_TOLERANCE) this.#rotate(dx, dy);
    else if (this.pointers.size === 2) this.#pinch(dx, dy);
  }

  #rotate(dx, dy) {
    const { yaw, pitch } = this.scene.cameraState;
    this.scene.moveCamera({ yaw: yaw - dx * 0.006, pitch: clamp(pitch + dy * 0.005, ...PITCH) });
  }

  #pinch(dx, dy) {
    const [a, b] = [...this.pointers.values()];
    const distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (this.pinchDistance) {
      const { zoom, pan } = this.scene.cameraState;
      this.scene.moveCamera({
        zoom: clamp((zoom * distance) / this.pinchDistance, ...ZOOM),
        pan: [pan[0] + dx / this.canvas.clientWidth, pan[1] - dy / this.canvas.clientHeight],
      });
    }
    this.pinchDistance = distance;
  }

  #up(event) {
    if (!this.pointers.delete(event.pointerId)) return;
    clearTimeout(this.holdTimer);
    this.pinchDistance = null;
    if (event.type === 'pointerup' && this.travel < TAP_TOLERANCE && !this.pointers.size)
      this.#tap(this.#positionOf(event));
  }

  #tap(position) {
    if (this.card.vacuum.opened) {
      this.card.vacuum.tapMap(...position);
      return;
    }
    const room = this.scene.roomAt(...position);
    if (this.card.arrange.active) {
      if (room) this.card.arrange.selectRoom(room.id);
    } else if (room) this.card.lights.toggle(room);
    else this.card.roomPanel.close();
  }

  #wheel(event) {
    if (!this.scene.renderer) return;
    event.preventDefault();
    const { zoom } = this.scene.cameraState;
    this.scene.moveCamera({ zoom: clamp(zoom * Math.exp(-event.deltaY * 0.0012), ...ZOOM) });
  }
}
