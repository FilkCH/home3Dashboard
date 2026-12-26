import { WALLS, GRID } from '#apartment';

export { GRID };

const cellCenter = (i, j) => [GRID.x + (i + 0.5) * GRID.cell, GRID.z + (j + 0.5) * GRID.cell];

/** Calls visit(index, x, z) for every cell of the floor grid. */
export function forEachCell(visit) {
  for (let j = 0; j < GRID.depth; j++)
    for (let i = 0; i < GRID.width; i++) visit(j * GRID.width + i, ...cellCenter(i, j));
}

/** 1 where a wall stands. */
export const WALL_CELLS = (() => {
  const cells = new Uint8Array(GRID.width * GRID.depth);
  forEachCell((index, x, z) => {
    if (WALLS.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)) cells[index] = 1;
  });
  return cells;
})();

/** Soft darkening of the floor near walls ("ambient occlusion"). */
export const WALL_DARKNESS = (() => {
  const RADIUS = 4;
  const result = new Float32Array(WALL_CELLS.length);
  for (let j = 0; j < GRID.depth; j++)
    for (let i = 0; i < GRID.width; i++) {
      let sum = 0;
      let total = 0;
      for (let dj = -RADIUS; dj <= RADIUS; dj++)
        for (let di = -RADIUS; di <= RADIUS; di++) {
          const [a, b] = [i + di, j + dj];
          if (a < 0 || b < 0 || a >= GRID.width || b >= GRID.depth) continue;
          const weight = 1 / (1 + di * di + dj * dj);
          total += weight;
          sum += weight * WALL_CELLS[b * GRID.width + a];
        }
      result[j * GRID.width + i] = sum / total;
    }
  return result;
})();

/**
 * Calculates once which floor cells a light source reaches. Walls block it, doors let it through.
 * A new color or brightness then only needs a new sum, see Renderer.setLights.
 * @param {number[][]} points light source as [x, z] points
 * @param {number} radius reach in metres
 * @param {number} power
 */
export function bakeLight(points, radius, power) {
  const { width, depth, cell } = GRID;
  const map = new Float32Array(width * depth);
  const isWall = (x, z) => WALL_CELLS[(z | 0) * width + (x | 0)];

  // single lamps get four extra points around them for softer shadows
  const samples = [];
  const count = points.length > 1 ? 1 : 5;
  for (const [x, z] of points)
    for (let i = 0; i < count; i++) {
      const offset = i ? 0.12 : 0;
      const angle = i * 1.571 + 0.4;
      const sample = [
        (x + Math.cos(angle) * offset - GRID.x) / cell,
        (z + Math.sin(angle) * offset - GRID.z) / cell,
      ];
      if (!isWall(...sample)) samples.push(sample);
    }
  if (!samples.length) return map;

  const reach = radius / cell;
  const share = power / samples.length;
  for (const [sx, sz] of samples) {
    const i0 = Math.max(0, (sx - reach) | 0);
    const i1 = Math.min(width - 1, (sx + reach) | 0);
    const j0 = Math.max(0, (sz - reach) | 0);
    const j1 = Math.min(depth - 1, (sz + reach) | 0);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const index = j * width + i;
        if (WALL_CELLS[index]) continue;
        const dx = i + 0.5 - sx;
        const dz = j + 0.5 - sz;
        const distance = Math.hypot(dx, dz);
        if (distance > reach || isBlocked(isWall, sx, sz, dx, dz, distance)) continue;
        const metres = distance * cell;
        const fade = 1 - distance / reach;
        map[index] += (share * fade * fade) / (0.35 + metres * metres * 0.9);
      }
  }
  return map;
}

function isBlocked(isWall, x, z, dx, dz, distance) {
  const steps = Math.ceil(distance);
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    if (isWall(x + dx * t, z + dz * t)) return true;
  }
  return false;
}
