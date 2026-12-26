import { Feature } from '../../core/feature.js';

/** Box at the bottom right that holds the path of the sun and the server. */
export class Corner extends Feature {
  init() {
    this.$('.corner').innerHTML = `
      <div class="sun-path" role="slider" tabindex="0" aria-label="${this.text.sun.label}"
        aria-valuemin="0" aria-valuemax="1439"></div>
      <div class="server" hidden></div>`;
  }

  /** Call after one of the parts appeared, disappeared or changed its size. */
  contentChanged() {
    const corner = this.$('.corner');
    const empty = [...corner.children].every((part) => part.hidden);
    const size = `${empty} ${corner.offsetHeight}`;
    corner.hidden = empty;
    if (this.lastSize === size) return;
    this.lastSize = size;
    if (this.card.viewport.measured) this.card.viewport.resize();
  }
}
