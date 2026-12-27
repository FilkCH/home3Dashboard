import { Feature } from '../../core/feature.js';
import { isLandscape, stageScale } from './stage-scale.js';

/** Card widths in pixels below which the layout changes. */
const NARROW = 760;
const MEDIUM = 1000;
/** Space between the forecast and the buttons at the top. */
const TOOLS_GAP = 24;

/** Reacts to the size of the card and finds the free area for the 3D picture. */
export class Viewport extends Feature {
  constructor(card) {
    super(card);
    /** areas that would cover room labels */
    this.obstacles = [];
    this.measured = false;
    /** screen pixels per pixel inside the stage */
    this.scale = 1;
  }

  /** Position of a pointer inside the stage. */
  positionOf({ clientX, clientY }) {
    const box = this.$('.stage').getBoundingClientRect();
    return [(clientX - box.left) / this.scale, (clientY - box.top) / this.scale];
  }

  connect() {
    this.onResize ||= () => this.resize();
    this.observer = new ResizeObserver(this.onResize);
    this.observer.observe(this.card);
    this.observer.observe(this.$('.hud'));
    this.observer.observe(this.$('.tools'));
    addEventListener('resize', this.onResize);
    this.resize();
  }

  disconnect() {
    this.observer?.disconnect();
    removeEventListener('resize', this.onResize);
  }

  /** Call after something changed its size or visibility. */
  resize() {
    const stage = this.$('.stage');
    this.#applyHeight();
    const { clientWidth: outerWidth, clientHeight: outerHeight } = this.card;
    if (!outerWidth || !outerHeight) return;

    const narrow = outerWidth < NARROW;
    const medium = !narrow && outerWidth < MEDIUM && !isLandscape(outerWidth, outerHeight);
    this.#applyScale(stage, outerWidth, outerHeight, narrow);
    const { clientWidth: width, clientHeight: height } = stage;
    const panelOpen = !!this.card.roomPanel.roomId && !this.card.arrange.active;
    stage.classList.toggle('narrow', narrow);
    stage.classList.toggle('medium', medium);
    stage.classList.toggle('panel-open', panelOpen);
    this.#fitTools(stage, narrow);

    this.obstacles = this.#findObstacles(stage);
    const area = this.#freeArea(width, height, { narrow, medium, panelOpen });
    const rect = [
      area.left / width,
      area.top / height,
      Math.max(0.1, (area.right - area.left) / width),
      Math.max(0.1, (area.bottom - area.top) / height),
    ];
    if (this.measured) this.scene.moveCamera({ rect });
    else this.#showFirstTime(rect);
  }

  #showFirstTime(rect) {
    this.measured = true;
    this.scene.resetCamera(true);
    if (this.scene.renderer) this.scene.renderer.camera.rect = rect;
    this.scene.rebuild();
    this.scene.requestFrame();
  }

  #applyHeight() {
    const top = Math.max(0, this.card.getBoundingClientRect().top);
    const height = this.config.height || `${Math.max(460, innerHeight - top)}px`;
    if (this.appliedHeight === height) return;
    this.appliedHeight = height;
    this.card.style.height = height;
  }

  /** The stage gets the size it is made for, and is then enlarged or reduced to fill the card. */
  #applyScale(stage, width, height, narrow) {
    const touch = matchMedia('(pointer: coarse)').matches;
    this.scale = stageScale(width, height, { narrow, touch });
    if (this.scene.renderer) this.scene.renderer.scale = this.scale;
    stage.style.width = `${width / this.scale}px`;
    stage.style.height = `${height / this.scale}px`;
    stage.style.setProperty('--stage-height', stage.style.height);
    stage.style.transform = this.scale === 1 ? '' : `scale(${this.scale})`;
  }

  /** Buttons show their names where there is room beside the forecast. */
  #fitTools(stage, narrow) {
    stage.classList.remove('compact-tools');
    if (narrow) return;
    const top = this.$('.hud-top');
    const end = this.$('.hud').offsetLeft + top.offsetWidth;
    stage.classList.toggle('compact-tools', end + TOOLS_GAP > this.$('.tools').offsetLeft);
  }

  #findObstacles(stage) {
    const origin = stage.getBoundingClientRect();
    return ['.media', '.hud-top', '.air-legend', '.panel', '.corner']
      .map((selector) => this.$(selector))
      .filter((element) => element.offsetWidth)
      .map((element) => {
        const box = element.getBoundingClientRect();
        return {
          left: (box.left - origin.left) / this.scale,
          top: (box.top - origin.top) / this.scale,
          right: (box.right - origin.left) / this.scale,
          bottom: (box.bottom - origin.top) / this.scale,
        };
      });
  }

  /** Space between clock, tools, media and panel, in pixels. */
  #freeArea(width, height, { narrow, medium, panelOpen }) {
    if (this.card.arrange.active)
      return {
        left: 24,
        top: narrow ? 230 : 140,
        right: width - 24,
        bottom: height - (narrow ? 150 : 110),
      };

    const area = { left: 24, top: 92, right: width - 24, bottom: height - 26 };
    const hud = this.$('.hud');
    const corner = this.$('.corner');
    const mediaVisible = !this.$('.media').hidden;
    if (narrow || medium) area.top = hud.offsetTop + hud.offsetHeight + 30;
    if (narrow) {
      area.bottom = height - (panelOpen ? height * 0.5 : mediaVisible ? 170 : 84);
      return area;
    }
    if (medium && mediaVisible) area.bottom = height - 140;
    if (medium && !corner.hidden) area.bottom = Math.min(area.bottom, height - corner.offsetHeight - 34);
    if (this.config.cards?.length) area.left = 348;
    if (panelOpen) area.right = width - 384;
    return area;
  }
}
