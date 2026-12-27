import { Feature } from '../../core/feature.js';

/** Card widths in pixels below which the layout changes. */
const NARROW = 760;
const MEDIUM = 1000;
const WIDE = 1240;

/** Reacts to the size of the card and finds the free area for the 3D picture. */
export class Viewport extends Feature {
  constructor(card) {
    super(card);
    /** areas that would cover room labels */
    this.obstacles = [];
    this.measured = false;
  }

  connect() {
    this.onResize ||= () => this.resize();
    this.observer = new ResizeObserver(this.onResize);
    this.observer.observe(this.card);
    this.observer.observe(this.$('.hud'));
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
    this.#applyHeight(stage);
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;

    const narrow = width < NARROW;
    const medium = !narrow && width < MEDIUM;
    const panelOpen = !!this.card.roomPanel.roomId && !this.card.arrange.active;
    stage.classList.toggle('narrow', narrow);
    stage.classList.toggle('medium', medium);
    stage.classList.toggle('compact-tools', !narrow && width < WIDE);
    stage.classList.toggle('panel-open', panelOpen);

    this.obstacles = this.#findObstacles();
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

  #applyHeight(stage) {
    const top = Math.max(0, this.card.getBoundingClientRect().top);
    const height = this.config.height || `${Math.max(460, innerHeight - top)}px`;
    if (this.appliedHeight === height) return;
    this.appliedHeight = height;
    stage.style.height = height;
  }

  #findObstacles() {
    // not the stage, because the 3D view moves away for the details page
    const origin = this.$('.overview').getBoundingClientRect();
    return ['.media', '.hud-top', '.air-legend', '.panel', '.corner']
      .map((selector) => this.$(selector))
      .filter((element) => element.offsetWidth)
      .map((element) => {
        const box = element.getBoundingClientRect();
        return {
          left: box.left - origin.left,
          top: box.top - origin.top,
          right: box.right - origin.left,
          bottom: box.bottom - origin.top,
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
