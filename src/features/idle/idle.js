import { Feature } from '../../core/feature.js';

/** A finger that is down longer than this without moving is treated as lost. */
const LOST_POINTER_TIME = 60000;
const CLICK_AFTER_TOUCH = 700;
/** Arranging needs time to think, so arrange mode ends later than everything else. */
const ARRANGE_SECONDS = 300;

/** Calms the dashboard down after a while. The first touch only wakes it, except on the handle of the details page. */
export class Idle extends Feature {
  init() {
    this.stage = this.$('.stage');
    this.pointers = new Set();
    this.lastPointerAt = 0;
    this.swallowedTouchAt = 0;
    const listen = (type, handler) => this.stage.addEventListener(type, handler, { capture: true });
    listen('pointerdown', (e) => this.#pointerDown(e));
    listen('pointermove', (e) => this.#pointerMove(e));
    listen('pointerup', (e) => this.#pointerUp(e));
    listen('pointercancel', (e) => this.#pointerUp(e));
    listen('click', (e) => this.#click(e));
    this.stage.addEventListener('keydown', (e) => this.#keyDown(e));
  }

  connect() {
    this.wake();
  }

  disconnect() {
    clearTimeout(this.timer);
  }

  get active() {
    return this.stage.classList.contains('idle');
  }

  /** Time counts from lifting the finger: while it is down, everything stays awake. */
  get isTouched() {
    return this.pointers.size > 0 && Date.now() - this.lastPointerAt < LOST_POINTER_TIME;
  }

  wake() {
    if (this.active) {
      this.stage.classList.remove('idle');
      this.card.labels.followResize();
    }
    clearTimeout(this.timer);
    const { details, arrange } = this.card;
    let seconds = details.isOpen ? details.returnSeconds : +this.config.idle_seconds;
    if (arrange.active && seconds > 0) seconds = Math.max(seconds, ARRANGE_SECONDS);
    if (seconds > 0) this.timer = setTimeout(() => this.rest(), seconds * 1000);
  }

  /** Goes idle now, unless somebody is using the dashboard. */
  rest() {
    if (this.isTouched) {
      this.wake();
      return;
    }
    if (this.card.arrange.active) this.card.arrange.setActive(false);
    clearTimeout(this.timer);
    this.card.details.close();
    if (!(+this.config.idle_seconds > 0)) return;
    this.card.roomPanel.close();
    this.card.adguard.toggleMenu(false);
    this.card.sunPath.returnToNow();
    this.scene.resetCamera();
    this.stage.classList.add('idle');
    this.card.labels.followResize();
  }

  #pointerDown(event) {
    this.pointers.add(event.pointerId);
    this.lastPointerAt = Date.now();
    const wasIdle = this.active;
    this.wake();
    const onMenu = event
      .composedPath()
      .some((node) => node.classList?.contains('adguard-menu') || node.dataset?.tool === 'adguard');
    if (!onMenu) this.card.adguard.toggleMenu(false);
    const onHandle = event.composedPath().some((node) => node.classList?.contains('details-handle'));
    if (!wasIdle || onHandle) return;
    event.stopPropagation();
    event.preventDefault();
    this.swallowedTouchAt = Date.now();
  }

  #pointerMove(event) {
    if (this.pointers.has(event.pointerId)) this.lastPointerAt = Date.now();
    const mouseMoved =
      event.pointerType === 'mouse' && Math.abs(event.movementX) + Math.abs(event.movementY) > 2;
    if (mouseMoved && this.active) this.wake();
  }

  #pointerUp(event) {
    if (!this.pointers.delete(event.pointerId)) return;
    this.wake();
    this.card.alarm.unlockAudio();
  }

  /** The browser sends a click after the touch that only woke the screen. */
  #click(event) {
    if (Date.now() - this.swallowedTouchAt < CLICK_AFTER_TOUCH) {
      event.stopPropagation();
      event.preventDefault();
    }
    this.swallowedTouchAt = 0;
  }

  #keyDown(event) {
    this.wake();
    if (event.key !== 'Escape') return;
    if (this.card.details.isOpen) this.card.details.back();
    else if (!this.$('.adguard-menu').hidden) this.card.adguard.toggleMenu(false);
    else if (this.card.arrange.active) this.card.arrange.setActive(false);
    else this.card.roomPanel.close();
  }
}
