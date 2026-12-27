/** Movement in pixels before it is clear whether a finger swipes or scrolls. */
const DECISION = 10;
/** Faster than this counts as a swipe, however short it was, in widths per second. */
const FLICK = 0.5;
const SPEED_WINDOW = 120;

/**
 * Reports sideways swipes. Taps and scrolling up and down are left alone.
 * All distances are parts of the width that moves, so they are independent of the screen.
 * @param {HTMLElement} element
 * @param {object} options
 * @param {() => number} options.width of what moves, in screen pixels
 * @param {boolean} [options.narrow] the element is so small that a mouse leaves it at once
 * @param {(event: PointerEvent) => boolean} [options.accepts] may this touch become a swipe?
 * @param {() => void} options.onStart
 * @param {(distance: number) => void} options.onMove -1 = one width to the left
 * @param {(distance: number, flick: -1 | 0 | 1) => void} options.onEnd flick: direction of a fast swipe
 */
export function onSwipe(element, { width, narrow = false, accepts = () => true, onStart, onMove, onEnd }) {
  /** a swipe is over, but its click may still come */
  let clickExpected = false;
  /** @type {{ id: number, x: number, y: number, swiping: boolean, trail: { x: number, time: number }[] } | null} */
  let touch = null;
  const distance = (event) => (event.clientX - touch.x) / width();

  element.addEventListener('pointerdown', (event) => {
    clickExpected = false;
    if (!event.isPrimary || event.button || !accepts(event)) return;
    touch = { id: event.pointerId, x: event.clientX, y: event.clientY, swiping: false, trail: [] };
    if (narrow) element.setPointerCapture(event.pointerId);
  });
  element.addEventListener('pointermove', (event) => {
    if (event.pointerId !== touch?.id) return;
    if (!touch.swiping) {
      const [dx, dy] = [Math.abs(event.clientX - touch.x), Math.abs(event.clientY - touch.y)];
      if (Math.max(dx, dy) < DECISION) return;
      if (dy > dx) {
        touch = null;
        return;
      }
      touch.swiping = true;
      // from now on nothing below the finger gets a click
      element.setPointerCapture(event.pointerId);
      onStart();
    }
    touch.trail.push({ x: event.clientX, time: event.timeStamp });
    onMove(distance(event));
  });
  const end = (event) => {
    if (event.pointerId !== touch?.id) return;
    const { swiping, trail } = touch;
    const moved = distance(event);
    touch = null;
    if (!swiping) return;
    clickExpected = true;
    if (event.type === 'pointercancel') {
      onEnd(0, 0);
      return;
    }
    const recent = trail.find(({ time }) => event.timeStamp - time < SPEED_WINDOW) || trail.at(-1);
    const seconds = Math.max(1, event.timeStamp - recent.time) / 1000;
    const speed = (event.clientX - recent.x) / width() / seconds;
    onEnd(moved, Math.abs(speed) > FLICK ? Math.sign(speed) : 0);
  };
  element.addEventListener('pointerup', end);
  element.addEventListener('pointercancel', end);
  element.addEventListener(
    'click',
    (event) => {
      // detail is 0 for a click with the keyboard
      if (clickExpected && event.detail) event.stopImmediatePropagation();
      clickExpected = false;
    },
    { capture: true },
  );
}
