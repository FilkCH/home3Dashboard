import {
  BUILT_INS,
  COLUMNS,
  ENTRANCE_DOOR,
  FLOORS,
  GLAZING,
  SHOWER_GLASS,
  SLABS,
  WALLS,
  WINDOWS,
} from '#apartment';
import { boundsOf, insidePolygon } from '../../engine/polygon.js';

/** Size of a square in metres. */
const CELL = 0.1;
/** Space a cat needs to every side. */
const MARGIN = 0.17;
/** Cats walk below everything that is higher than this, for example tables. */
const HEADROOM = 0.42;
/** Flat things like rugs are no obstacle. */
const FLAT = 0.03;
const WALL_HEIGHT = 9;
/** A resting cat is walked around, if there is another way. */
const DETOUR = 8;
const PERSONAL_SPACE = 0.45;
/** Lamps that stand on the floor. */
const STANDING_LAMPS = ['floor', 'tower', 'halo', 'mushroom', 'go', 'table', 'bulb'];

const [X0, Z0, X1, Z1] = boundsOf(SLABS.flatMap(([x0, z0, x1, z1]) => [[x0, z0], [x1, z1]])); // prettier-ignore
const WIDTH = Math.ceil((X1 - X0) / CELL);
const DEPTH = Math.ceil((Z1 - Z0) / CELL);
const NEIGHBOURS = [-1, 0, 1]
  .flatMap((i) => [-1, 0, 1].map((j) => [i, j, Math.hypot(i, j)]))
  .filter(([, , distance]) => distance);

const box = ([x0, z0, x1, z1], height) => ({
  ...{ x: (x0 + x1) / 2, z: (z0 + z1) / 2, angle: 0, height },
  ...{ halfWidth: (x1 - x0) / 2, halfDepth: (z1 - z0) / 2 },
});
const line = ([x0, z0, x1, z1]) => ({
  ...{ x: (x0 + x1) / 2, z: (z0 + z1) / 2, angle: Math.atan2(z1 - z0, x1 - x0), height: WALL_HEIGHT },
  ...{ halfWidth: Math.hypot(x1 - x0, z1 - z0) / 2, halfDepth: 0.04 },
});

const FIXED_OBSTACLES = [
  ...[...WALLS, ENTRANCE_DOOR, ...WINDOWS.map(({ opening }) => opening)].map((wall) =>
    box(wall, WALL_HEIGHT),
  ),
  ...COLUMNS.map(([x, z]) => box([x - 0.1, z - 0.1, x + 0.1, z + 0.1], WALL_HEIGHT)),
  ...[...GLAZING, ...SHOWER_GLASS].map(line),
  ...BUILT_INS.filter(([, , , , bottom]) => bottom < HEADROOM).map((item) => box(item, item[5])),
];

/** Where cats can walk, on a grid of small squares. Made again after furniture was moved. */
export class NavMap {
  /** @param {import('../../core/home-model.js').HomeModel} home */
  constructor(home) {
    /** height of what stands on a square */
    this.heights = new Float32Array(WIDTH * DEPTH);
    /** 1 = a cat fits here and can get here */
    this.free = new Uint8Array(WIDTH * DEPTH);
    for (let index = 0; index < this.free.length; index++) {
      const [x, z] = this.#centerOf(index);
      if (FLOORS.some(({ outline }) => insidePolygon(x, z, outline))) this.free[index] = 1;
      else this.heights[index] = WALL_HEIGHT;
    }
    for (const obstacle of [...FIXED_OBSTACLES, ...furnitureObstacles(home), ...lampObstacles(home)])
      this.#block(obstacle);
    this.#keepLargestArea();
    this.cells = [...this.free.keys()].filter((index) => this.free[index]);
  }

  #centerOf(index) {
    return [X0 + ((index % WIDTH) + 0.5) * CELL, Z0 + (Math.floor(index / WIDTH) + 0.5) * CELL];
  }

  /** Index of a square, -1 outside of the home. */
  #cellAt(x, z) {
    const [i, j] = [Math.floor((x - X0) / CELL), Math.floor((z - Z0) / CELL)];
    return i < 0 || j < 0 || i >= WIDTH || j >= DEPTH ? -1 : j * WIDTH + i;
  }

  #block({ x, z, angle, halfWidth, halfDepth, height }) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.hypot(halfWidth, halfDepth) + MARGIN + CELL;
    const columns = [x - reach, x + reach].map((v) => Math.floor((v - X0) / CELL));
    const rows = [z - reach, z + reach].map((v) => Math.floor((v - Z0) / CELL));
    for (let j = Math.max(0, rows[0]); j <= Math.min(DEPTH - 1, rows[1]); j++)
      for (let i = Math.max(0, columns[0]); i <= Math.min(WIDTH - 1, columns[1]); i++) {
        const index = j * WIDTH + i;
        const [cx, cz] = this.#centerOf(index);
        const [dx, dz] = [cx - x, cz - z];
        const outsideX = Math.max(0, Math.abs(dx * cos + dz * sin) - halfWidth);
        const outsideZ = Math.max(0, Math.abs(dz * cos - dx * sin) - halfDepth);
        const distance = Math.hypot(outsideX, outsideZ);
        if (distance < MARGIN) this.free[index] = 0;
        if (distance < CELL / 2) this.heights[index] = Math.max(this.heights[index], height);
      }
  }

  /** Without a way in, a place is no use. That also keeps the cats off the balcony. */
  #keepLargestArea() {
    const areaOf = new Int32Array(this.free.length);
    let largest = { size: 0 };
    let id = 0;
    for (let start = 0; start < this.free.length; start++) {
      if (!this.free[start] || areaOf[start]) continue;
      const queue = [start];
      areaOf[start] = ++id;
      for (let q = 0; q < queue.length; q++)
        for (const next of [queue[q] - 1, queue[q] + 1, queue[q] - WIDTH, queue[q] + WIDTH])
          if (this.free[next] && !areaOf[next]) {
            areaOf[next] = id;
            queue.push(next);
          }
      if (queue.length > largest.size) largest = { size: queue.length, id };
    }
    this.free.forEach((_, index) => (this.free[index] = largest.id && areaOf[index] === largest.id ? 1 : 0));
  }

  isFree(x, z) {
    return !!this.free[this.#cellAt(x, z)];
  }

  /** Can a cat walk straight from a to b? */
  isClear(a, b) {
    return this.#every(a, b, (index) => this.free[index]);
  }

  /** Can a cat jump from a to b, without a wall or a backrest higher than this in between? */
  canJump(a, b, height) {
    return this.#every(a, b, (index) => this.heights[index] <= height + 0.05);
  }

  #every([ax, az], [bx, bz], test) {
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL / 2)) || 1;
    for (let i = 0; i <= steps; i++) {
      const index = this.#cellAt(ax + ((bx - ax) * i) / steps, az + ((bz - az) * i) / steps);
      if (index < 0 || !test(index)) return false;
    }
    return true;
  }

  /** @param {() => number} random 0 to 1 @returns {number[] | null} [x, z] */
  randomPoint(random, accepts = () => true) {
    for (let attempt = 0; attempt < 40 && this.cells.length; attempt++) {
      const point = this.#centerOf(this.cells[Math.floor(random() * this.cells.length)]);
      if (accepts(point)) return point;
    }
    return null;
  }

  /** The free place closest to a point. */
  nearest([x, z], reach = Infinity, accepts = () => true) {
    let best = null;
    let bestDistance = reach;
    for (const index of this.cells) {
      const point = this.#centerOf(index);
      const distance = Math.hypot(point[0] - x, point[1] - z);
      if (distance < bestDistance && accepts(point)) [best, bestDistance] = [point, distance];
    }
    return best;
  }

  /**
   * Shortest way as a list of [x, z] points, or null if there is none.
   * @param {number[][]} [avoid] places of others, better not through them
   */
  path(from, to, avoid = []) {
    const start = this.isFree(...from) ? from : this.nearest(from);
    const end = this.isFree(...to) ? to : this.nearest(to);
    if (!start || !end) return null;
    const crowded = (index) => {
      const [x, z] = this.#centerOf(index);
      return avoid.some((p) => Math.hypot(p[0] - x, p[1] - z) < PERSONAL_SPACE);
    };
    const cells = this.#search(this.#cellAt(...start), this.#cellAt(...end), crowded);
    if (!cells) return null;
    const points = [start, ...cells.slice(1, -1).map((index) => this.#centerOf(index)), end];
    const straight = (a, b) => this.#every(a, b, (index) => this.free[index] && !crowded(index));
    return [from, ...shorten(points, straight).slice(start === from ? 1 : 0)];
  }

  /** A* search */
  #search(start, end, crowded) {
    const cost = new Float64Array(this.free.length).fill(Infinity);
    const cameFrom = new Int32Array(this.free.length).fill(-1);
    const remaining = (index) =>
      Math.hypot((index % WIDTH) - (end % WIDTH), Math.floor(index / WIDTH) - Math.floor(end / WIDTH));
    const open = new Heap();
    cost[start] = 0;
    open.push(start, remaining(start));
    while (open.size) {
      const index = open.pop();
      if (index === end) {
        const way = [end];
        while (way[0] !== start) way.unshift(cameFrom[way[0]]);
        return way;
      }
      for (const [i, j, distance] of NEIGHBOURS) {
        const next = index + i + j * WIDTH;
        if (!this.free[next] || !this.free[index + i] || !this.free[index + j * WIDTH]) continue;
        const total = cost[index] + distance * (crowded(next) ? DETOUR : 1);
        if (total >= cost[next]) continue;
        cost[next] = total;
        cameFrom[next] = index;
        open.push(next, total + remaining(next));
      }
    }
    return null;
  }
}

/** Leaves out corners that are not needed. */
function shorten(points, straight) {
  const result = [points[0]];
  let at = 0;
  while (at < points.length - 1) {
    let next = points.length - 1;
    while (next > at + 1 && !straight(points[at], points[next])) next--;
    result.push(points[next]);
    at = next;
  }
  return result;
}

function furnitureObstacles(home) {
  return home.furniture.flatMap((item) => {
    const [x, z, quarterTurns] = home.positionOf(item);
    const angle = (quarterTurns * Math.PI) / 2;
    return item.parts
      .filter(([, , , , bottom, top]) => bottom < HEADROOM && top > FLAT)
      .map(([x0, z0, x1, z1, , height]) => {
        const [px, pz] = toWorld(item, [x, z, angle], (x0 + x1) / 2, (z0 + z1) / 2);
        const [halfWidth, halfDepth] = [((x1 - x0) * item.w) / 2, ((z1 - z0) * item.d) / 2];
        return { x: px, z: pz, angle, halfWidth, halfDepth, height };
      });
  });
}

function lampObstacles(home) {
  return home.lamps
    .filter(({ type }) => STANDING_LAMPS.includes(type))
    .map((lamp) => ({ lamp, position: home.positionOf(lamp) }))
    .filter(({ lamp, position: [x, z] }) => home.surfaceHeight(lamp.room, x, z) < FLAT)
    .map(({ position: [x, z] }) => box([x - 0.06, z - 0.06, x + 0.06, z + 0.06], 1));
}

/** A spot on a piece of furniture, given from 0 to 1 across it, on the floor plan. */
export function toWorld({ w, d }, [x, z, angle], u, v) {
  const [px, pz] = [(u - 0.5) * w, (v - 0.5) * d];
  return [x + px * Math.cos(angle) - pz * Math.sin(angle), z + px * Math.sin(angle) + pz * Math.cos(angle)];
}

/** List that always gives back the entry with the lowest value first. */
class Heap {
  constructor() {
    this.entries = [];
  }

  get size() {
    return this.entries.length;
  }

  push(item, value) {
    const { entries } = this;
    let i = entries.push({ item, value }) - 1;
    while (i) {
      const parent = (i - 1) >> 1;
      if (entries[parent].value <= entries[i].value) break;
      [entries[parent], entries[i]] = [entries[i], entries[parent]];
      i = parent;
    }
  }

  pop() {
    const { entries } = this;
    const first = entries[0];
    const last = entries.pop();
    if (!entries.length) return first.item;
    entries[0] = last;
    for (let i = 0; ;) {
      const [left, right] = [2 * i + 1, 2 * i + 2];
      let smallest = i;
      if (entries[left]?.value < entries[smallest].value) smallest = left;
      if (entries[right]?.value < entries[smallest].value) smallest = right;
      if (smallest === i) return first.item;
      [entries[smallest], entries[i]] = [entries[i], entries[smallest]];
      i = smallest;
    }
  }
}
