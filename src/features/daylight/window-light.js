import { FLOORS, GLAZING, WINDOWS } from '#apartment';
import { bakeLight, forEachCell, GRID, WALL_CELLS } from '../../engine/light-grid.js';
import { MATERIAL } from '../../engine/mesh.js';
import { boundsOf, insidePolygon } from '../../engine/polygon.js';

/** Light starts this far inside the room. */
const WINDOW_INSET = 0.055;
const GLAZING_INSET = 0.08;
const REACH = 8.5;

/** Every opening as a light source: points inside, direction to the outside, width. */
function findOpenings() {
  const windows = WINDOWS.map(({ glass, opening: [x0, z0, x1, z1], outside }) => {
    const eastSide = outside[0] !== 0;
    const inner = eastSide ? x0 - WINDOW_INSET : z1 + WINDOW_INSET;
    const [from, to] = eastSide ? [glass[1], glass[3]] : [glass[0], glass[2]];
    const points = [0.15, 0.5, 0.85].map((t) => {
      const along = from + (to - from) * t;
      return eastSide ? [inner, along] : [along, inner];
    });
    return { points, outside, width: to - from, belowBalcony: false };
  });
  const fronts = GLAZING.map(([x0, z0, x1, z1]) => {
    const width = Math.hypot(x1 - x0, z1 - z0);
    const outside = [-(z1 - z0) / width, (x1 - x0) / width];
    const count = Math.max(3, Math.round(width * 2));
    const points = Array.from({ length: count }, (_, i) => {
      const t = (i + 0.5) / count;
      return [
        x0 + (x1 - x0) * t - outside[0] * GLAZING_INSET,
        z0 + (z1 - z0) * t - outside[1] * GLAZING_INSET,
      ];
    });
    return { points, outside, width, belowBalcony: true };
  });
  return [...windows, ...fronts];
}

/** Daylight outside: full in the open, less on the balcony, because there is another one above. */
function createOutsideMap() {
  const map = new Float32Array(GRID.width * GRID.depth);
  const balcony = FLOORS.find((floor) => floor.id === 'balkon').outline;
  const [, , balconyRight, balconyFront] = boundsOf(balcony);
  const indoors = FLOORS.filter((floor) => floor.material !== MATERIAL.DECKING).map((floor) => floor.outline);
  forEachCell((index, x, z) => {
    if (WALL_CELLS[index] || indoors.some((outline) => insidePolygon(x, z, outline))) return;
    if (!insidePolygon(x, z, balcony)) map[index] = 1;
    else {
      const toEdge = Math.max(0, Math.min(balconyFront - z, balconyRight - x));
      map[index] = 0.42 + 0.45 * Math.exp(-toEdge / 0.8);
    }
  });
  return map;
}

/** Light maps for daylight. They only depend on the floor plan, so they are calculated once. */
export function createWindowLight() {
  const outside = createOutsideMap();
  const openings = findOpenings().map((opening) => {
    const map = bakeLight(opening.points, REACH, opening.width * 0.8);
    for (let i = 0; i < map.length; i++) if (outside[i]) map[i] = 0;
    return { ...opening, map };
  });
  return { outside, openings };
}
