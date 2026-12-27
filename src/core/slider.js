/**
 * Follows a finger or the arrow keys on a slider. The browser sends no "change" when the slider
 * returns to where it began, so lifting the finger also counts as the end.
 * @param {HTMLInputElement} input
 * @param {{ onMove: () => void, onDone: () => void }} handlers onDone comes once after one or more onMove
 */
export function onSlide(input, { onMove, onDone }) {
  let moved = false;
  input.oninput = () => {
    moved = true;
    onMove();
  };
  input.onchange =
    input.onpointerup =
    input.onpointercancel =
      () => {
        if (!moved) return;
        moved = false;
        onDone();
      };
}
