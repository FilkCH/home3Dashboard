import { escapeHtml } from '../../core/html.js';
import { onSlide } from '../../core/slider.js';
import { FURNITURE_CATALOG } from '../../engine/models/furniture.js';

/** Bar at the bottom: a catalog without selection, otherwise the settings of the selected item. */
export function inspectorHtml({ arrange: text, language }, item) {
  if (!item) {
    const entries = Object.entries(FURNITURE_CATALOG).map(
      ([type, { names }]) => `<button data-add="${type}">${names[language]}</button>`,
    );
    return `<b>${text.add}</b><div class="catalog">${entries.join('')}</div>`;
  }
  const size = (key, label, metres) => `
    <div class="stepper">
      <span>${label}</span>
      <button data-change="${key}:-1" aria-label="${label} ${text.smaller}">−</button>
      <output>${Math.round(metres * 100)} cm</output>
      <button data-change="${key}:1" aria-label="${label} ${text.larger}">+</button>
    </div>`;
  const furnitureOnly = !item.parts
    ? ''
    : `${size('w', text.width, item.w)}${size('d', text.depth, item.d)}
      <button data-change="remove">${text.remove}</button>`;
  return `
    <b>${escapeHtml(item.name)}</b>
    <div class="stepper rotation">
      <span>${text.rotate}</span>
      <button data-change="turn:-1" aria-label="−1°">−</button>
      <input type="range" min="0" max="359" value="${item.degrees}" aria-label="${text.rotate}">
      <button data-change="turn:1" aria-label="+1°">+</button>
      <output>${item.degrees}°</output>
      <button data-change="turn:90">+90°</button>
    </div>
    ${furnitureOnly}
    <button data-change="done" class="primary">${text.done}</button>`;
}

/**
 * The slider snaps to 45° steps, but only when dragged. Arrow keys move by single degrees.
 * @param {(degrees: number, done: boolean) => void} onTurn
 */
export function wireRotationSlider(inspector, onTurn) {
  const slider = inspector.querySelector('input');
  let dragged = false;
  const turn = (done) => {
    let degrees = +slider.value;
    const snapped = Math.round(degrees / 45) * 45;
    if (dragged && Math.abs(degrees - snapped) <= 2) degrees = snapped % 360;
    inspector.querySelector('.rotation output').textContent = `${degrees}°`;
    onTurn(degrees, done);
  };
  slider.onpointerdown = () => (dragged = true);
  slider.onkeydown = () => (dragged = false);
  onSlide(slider, { onMove: () => turn(false), onDone: () => turn(true) });
}
