import { escapeHtml } from '../../core/html.js';

const TAP_TOLERANCE = 6;
const KEY_STEP = 0.1;
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const FIVE_DEGREES = 5 / 90;

/**
 * Point on the map to drag a lamp or piece of furniture with finger, mouse or arrow keys.
 * @param {object} options
 * @param {string} options.name
 * @param {boolean} options.isFurniture
 * @param {boolean} options.selected
 * @param {boolean} options.canSelect tapping opens the inspector
 * @param {() => number[]} options.positionOf current [x, z, quarter turns]
 * @param {(clientX: number, clientY: number) => number[] | null} options.floorAt
 * @param {(x: number, z: number, rotation?: number) => void} options.onMove
 * @param {() => void} options.onTap
 * @param {() => void} options.onDone the movement is finished
 */
export function createHandle({
  name,
  isFurniture,
  selected,
  canSelect,
  positionOf,
  floorAt,
  onMove,
  onTap,
  onDone,
}) {
  const element = document.createElement('button');
  element.className = `handle ${isFurniture ? 'is-furniture' : 'is-lamp'}`;
  element.classList.toggle('is-selected', selected);
  element.innerHTML = `<i></i><span>${escapeHtml(name)}</span>`;

  /** where the drag began, null = not dragging */
  let drag = null;

  element.onpointerdown = (event) => {
    element.setPointerCapture(event.pointerId);
    const point = floorAt(event.clientX, event.clientY);
    if (!point) return;
    const [x, z] = positionOf();
    drag = {
      offsetX: point[0] - x,
      offsetZ: point[1] - z,
      startX: event.clientX,
      startY: event.clientY,
      travel: 0,
    };
    element.classList.add('is-dragged');
  };

  element.onpointermove = (event) => {
    if (!drag) return;
    drag.travel = Math.max(drag.travel, Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY));
    if (drag.travel < TAP_TOLERANCE) return;
    const point = floorAt(event.clientX, event.clientY);
    if (point) onMove(point[0] - drag.offsetX, point[1] - drag.offsetZ);
  };

  element.onpointerup = element.onpointercancel = (event) => {
    if (!drag) return;
    const wasTap = drag.travel < TAP_TOLERANCE;
    drag = null;
    element.classList.remove('is-dragged');
    if (!wasTap || !canSelect) onDone();
    else if (event.type === 'pointerup') onTap();
  };

  element.onkeydown = (event) => {
    const arrow = ARROWS[event.key];
    const [x, z, rotation] = positionOf();
    if (arrow) {
      event.preventDefault();
      onMove(x + arrow[0] * KEY_STEP, z + arrow[1] * KEY_STEP);
    } else if (event.key === 'r') onMove(x, z, rotation + FIVE_DEGREES);
    else return;
    onDone();
  };
  return element;
}
