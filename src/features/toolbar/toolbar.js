import { Feature } from '../../core/feature.js';

/** Buttons at the top right. */
export class Toolbar extends Feature {
  init() {
    const actions = {
      off: () => this.card.lights.allOff(),
      air: () => this.card.airView.next(),
      view: () => {
        this.card.roomPanel.close();
        this.scene.resetCamera();
      },
      arrange: () => this.card.arrange.setActive(true),
    };
    this.$('.tools').onclick = (event) => {
      const tool = event.target.closest('button')?.dataset.tool;
      this.card.adguard.toggleMenu(tool === 'adguard' && this.$('.adguard-menu').hidden);
      actions[tool]?.();
    };
  }
}
