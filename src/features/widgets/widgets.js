import { Feature } from '../../core/feature.js';

/** The user's own Home Assistant cards below the clock, option "cards". */
export class Widgets extends Feature {
  init() {
    this.elements = [];
    this.render();
  }

  update() {
    for (const element of this.elements) element.hass = this.hass;
  }

  async render() {
    const container = this.$('.widgets');
    const configs = this.config.cards || [];
    container.replaceChildren();
    this.elements = [];
    if (!configs.length || !window.loadCardHelpers) return;
    const helpers = await window.loadCardHelpers();
    for (const config of configs) {
      const element = await helpers.createCardElement(config);
      element.hass = this.hass;
      this.elements.push(element);
      container.append(element);
    }
    this.card.viewport.resize();
  }
}
