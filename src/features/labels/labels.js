import { clamp } from '../../core/math.js';
import { escapeHtml } from '../../core/html.js';
import { Feature } from '../../core/feature.js';
import { boundsOf } from '../../engine/polygon.js';

const GAP = 6;
const LABEL_HEIGHT_IN_ROOM = 0.5;
const RESIZE_TIME = 480;

/** Room signs on the map: switch, name, brightness and climate. */
export class Labels extends Feature {
  init() {
    const { text } = this;
    /** place id -> element */
    this.elements = {};
    /** place id -> width, measuring on every frame would be slow */
    this.widths = {};
    for (const place of this.home.places) {
      const label = document.createElement('div');
      if (place.group) {
        label.className = 'room-label';
        label.innerHTML = `
          <button class="rocker" role="switch" aria-label="${escapeHtml(place.name)}"><i></i></button>
          <button class="room-info" aria-label="${escapeHtml(text.panel.details(place.name))}">
            <b>${escapeHtml(place.name)}</b><small></small><em class="climate"></em>
          </button>`;
        label.querySelector('.rocker').onclick = () => this.card.lights.toggle(place);
        label.querySelector('.room-info').onclick = () => this.card.roomPanel.open(place.id);
      } else {
        label.className = 'room-label is-plain';
        label.hidden = true;
        label.innerHTML = `<div class="room-info"><b>${escapeHtml(place.name)}</b><em class="climate"></em></div>`;
      }
      this.$('.labels').append(label);
      this.elements[place.id] = label;
    }
  }

  connect() {
    // the text gets another width once the font is there
    document.fonts?.load('700 16px "Wohnung Grotesk"').then(() => {
      this.widths = {};
      this.scene.requestFrame();
    });
  }

  disconnect() {
    cancelAnimationFrame(this.resizeRequest);
  }

  /** Call after the content of a label changed. */
  contentChanged(placeId) {
    delete this.widths[placeId];
  }

  /** Places all labels above their rooms, without overlaps. Runs on every drawn frame. */
  updatePositions() {
    const camera = this.scene.renderer?.camera;
    if (!camera?.view) return;
    const boxes = this.home.places
      .filter((place) => !this.elements[place.id].hidden)
      .map((place) => {
        const element = this.elements[place.id];
        const [x, z] = place.labelAt || this.#middleOf(place);
        const [left, top] = camera.project(x, LABEL_HEIGHT_IN_ROOM, z);
        this.widths[place.id] ||= element.offsetWidth;
        return { element, x: left, y: top, width: this.widths[place.id], height: element.offsetHeight || 48 };
      });
    pushApart(boxes);

    const stageWidth = this.$('.stage').clientWidth;
    const { obstacles } = this.card.viewport;
    for (const box of boxes) {
      box.x = clamp(box.x, box.width / 2 + 8, stageWidth - box.width / 2 - 8);
      box.element.style.transform = `translate(${box.x - box.width / 2}px,${box.y - box.height / 2}px)`;
      const covered = !this.card.arrange.active && obstacles.some((area) => overlaps(box, area));
      box.element.classList.toggle('is-covered', covered);
    }
    this.card.arrange.updateHandlePositions();
  }

  #middleOf(place) {
    const [x0, z0, x1, z1] = boundsOf(this.home.outlineOf(place.id));
    return [(x0 + x1) / 2, (z0 + z1) / 2];
  }

  /** While labels grow or shrink, keep measuring so that they stay on their room. */
  followResize() {
    const end = performance.now() + RESIZE_TIME;
    const step = () => {
      this.widths = {};
      this.updatePositions();
      if (performance.now() < end && this.card.isConnected) this.resizeRequest = requestAnimationFrame(step);
    };
    cancelAnimationFrame(this.resizeRequest);
    step();
  }
}

/** Moves overlapping labels up and down until there is room between them. */
function pushApart(boxes) {
  for (let pass = 0; pass < 6; pass++)
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]];
        const overlapX = (a.width + b.width) / 2 + GAP - Math.abs(a.x - b.x);
        const overlapY = (a.height + b.height) / 2 + GAP - Math.abs(a.y - b.y);
        if (overlapX <= 0 || overlapY <= 0) continue;
        const direction = a.y <= b.y ? -1 : 1;
        a.y += (direction * overlapY) / 2;
        b.y -= (direction * overlapY) / 2;
      }
}

const overlaps = (box, area) =>
  box.x - box.width / 2 < area.right &&
  box.x + box.width / 2 > area.left &&
  box.y - box.height / 2 < area.bottom &&
  box.y + box.height / 2 > area.top;
