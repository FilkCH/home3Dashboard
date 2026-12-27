import {
  BUILT_INS,
  COLUMNS,
  ENTRANCE_DOOR,
  FLOORS,
  GLAZING,
  GROUND,
  MODEL_HEIGHT,
  POSTS,
  RAILING,
  ROOM_HEIGHT,
  SHOWER_GLASS,
  SLABS,
  UPPER_BALCONY_EDGES,
  WALLS,
  WINDOWS,
} from '#apartment';
import { MATERIAL, Mesh } from '../mesh.js';
import { triangulate } from '../polygon.js';

const WALL = [0.52, 0.56, 0.62];
const FRAME = [0.2, 0.23, 0.27];
const METAL = [0.3, 0.34, 0.38];
const WALL_CAP = { color: [0.86, 0.92, 1], material: MATERIAL.WALL_CAP };
const SILL_CAP = { color: WALL_CAP.color, material: MATERIAL.PLAIN };
const FLOOR_COLORS = {
  [MATERIAL.WOOD]: [0.42, 0.33, 0.26],
  [MATERIAL.TILE]: [0.225, 0.247, 0.277],
  [MATERIAL.DECKING]: [0.4, 0.29, 0.21],
};
const SILL_HEIGHT = 0.3;
const LINTEL_HEIGHT = 2.2;
const TINT_HEIGHT = 0.02;

const isVertical = ([x0, z0, x1, z1]) => z1 - z0 > x1 - x0;

/** Posts along a glazed front, about every 1.5 m. */
function postsAlong([x0, z0, x1, z1]) {
  const count = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5);
  return Array.from({ length: count + 1 }, (_, i) => [
    x0 + ((x1 - x0) * i) / count,
    z0 + ((z1 - z0) * i) / count,
  ]);
}

const boxAround = (mesh, x, z, half, y0, y1, color) =>
  mesh.box(x - half, z - half, x + half, z + half, y0, y1, color);

/** Everything visible that never changes. Walls are cut at MODEL_HEIGHT to look into the rooms. */
export function buildHouse() {
  const mesh = new Mesh();
  const { x0, z0, x1, z1, y } = GROUND;
  mesh.quad(
    [x0, y, z0],
    [x0, y, z1],
    [x1, y, z1],
    [x1, y, z0],
    [0, 1, 0],
    [0.16, 0.2, 0.27],
    MATERIAL.GROUND,
  );
  for (const [a, b, c, d] of SLABS)
    mesh.box(a - 0.04, b - 0.04, c + 0.04, d + 0.04, -0.3, -0.015, [0.3, 0.34, 0.4]);
  for (const floor of FLOORS)
    mesh.polygon(floor.outline, 0, floor.color || FLOOR_COLORS[floor.material], floor.material);
  for (const wall of WALLS) mesh.box(...wall, 0, MODEL_HEIGHT, WALL, MATERIAL.PLAIN, WALL_CAP);
  for (const { glass } of WINDOWS) {
    mesh.box(...glass, 0, SILL_HEIGHT, WALL, MATERIAL.PLAIN, SILL_CAP);
    mesh.box(...glass, MODEL_HEIGHT - 0.05, MODEL_HEIGHT, FRAME);
  }
  for (const front of GLAZING) {
    mesh.slab(...front, 0.08, 0, 0.05, FRAME);
    mesh.slab(...front, 0.08, MODEL_HEIGHT - 0.05, MODEL_HEIGHT, FRAME);
    for (const [x, z] of postsAlong(front)) boxAround(mesh, x, z, 0.03, 0, MODEL_HEIGHT, FRAME);
  }
  for (const [x, z] of COLUMNS)
    mesh.lathe(
      x,
      z,
      0,
      [
        [0.1, 0],
        [0.1, MODEL_HEIGHT],
        [0, MODEL_HEIGHT],
      ],
      WALL,
      MATERIAL.PLAIN,
      18,
    );
  for (const rail of RAILING) mesh.slab(...rail, 0.05, 0.72, 0.76, METAL);
  for (const [x, z] of POSTS) boxAround(mesh, x, z, 0.05, 0, MODEL_HEIGHT, METAL);
  for (const [a, b, c, d, y0, y1, color] of BUILT_INS) mesh.box(a, b, c, d, y0, y1, color);
  return mesh.vertices;
}

/**
 * Colors on the floors, just above rugs and below everything else.
 * @param {Iterable<{ outline: number[][], color: number[], strength: number }>} tints rgb from 0 to 255
 */
export function buildTints(tints) {
  const mesh = new Mesh();
  for (const { outline, color, strength } of tints)
    for (const triangle of triangulate(outline))
      for (const i of triangle) {
        const [x, z] = outline[i];
        // always flat, so the length of the normal is free to carry the strength
        mesh.vertex(
          [x, TINT_HEIGHT, z],
          [0, strength, 0],
          color.map((v) => v / 255),
          MATERIAL.TINT,
        );
      }
  return mesh.vertices;
}

export function buildGlass() {
  const mesh = new Mesh();
  const pane = (x0, z0, x1, z1, y0, y1) =>
    mesh.slab(x0, z0, x1, z1, 0.001, y0, y1, [1, 1, 1], MATERIAL.GLASS);
  for (const { glass } of WINDOWS) {
    const [x0, z0, x1, z1] = glass;
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    if (isVertical(glass)) pane(x, z0, x, z1, SILL_HEIGHT, MODEL_HEIGHT);
    else pane(x0, z, x1, z, SILL_HEIGHT, MODEL_HEIGHT);
  }
  for (const front of GLAZING) pane(...front, 0.05, MODEL_HEIGHT);
  for (const rail of RAILING) pane(...rail, 0.04, 0.72);
  for (const glass of SHOWER_GLASS) pane(...glass, 0.05, MODEL_HEIGHT);
  return mesh.vertices;
}

/**
 * What the sun sees: the home in full height with ceiling, closed entrance door and the balcony
 * of the floor above. Never drawn, only used to calculate shadows.
 */
export function buildSunBlockers() {
  const mesh = new Mesh();
  const color = [0, 0, 0];
  for (const wall of WALLS) mesh.box(...wall, -0.02, ROOM_HEIGHT, color);
  mesh.box(...ENTRANCE_DOOR, 0, ROOM_HEIGHT, color);
  for (const floor of FLOORS) mesh.polygon(floor.outline, ROOM_HEIGHT, color, MATERIAL.PLAIN);
  for (const edge of UPPER_BALCONY_EDGES) mesh.slab(...edge, 0.02, ROOM_HEIGHT, ROOM_HEIGHT + 0.2, color);
  for (const [x, z] of POSTS) boxAround(mesh, x, z, 0.05, 0, ROOM_HEIGHT, color);

  for (const { glass, opening } of WINDOWS) {
    const [x0, z0, x1, z1] = glass;
    mesh.box(...opening, 0, SILL_HEIGHT, color);
    mesh.box(...opening, LINTEL_HEIGHT, ROOM_HEIGHT, color);
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const mullion = isVertical(glass) ? [x0, z - 0.035, x1, z + 0.035] : [x - 0.035, z0, x + 0.035, z1];
    mesh.box(...mullion, SILL_HEIGHT, LINTEL_HEIGHT, color);
  }
  for (const front of GLAZING) {
    mesh.slab(...front, 0.4, ROOM_HEIGHT - 0.02, ROOM_HEIGHT, color); // closes the gap to the balcony above
    mesh.slab(...front, 0.12, 2.25, ROOM_HEIGHT, color);
    for (const [x, z] of postsAlong(front)) boxAround(mesh, x, z, 0.04, 0, ROOM_HEIGHT, color);
  }
  for (const rail of RAILING) mesh.slab(...rail, 0.05, 0.72, 0.76, color);
  for (const [x, z] of COLUMNS) boxAround(mesh, x, z, 0.09, 0, ROOM_HEIGHT, color);
  for (const [a, b, c, d, y0, y1] of BUILT_INS) mesh.box(a, b, c, d, y0, y1, color);
  return mesh.vertices;
}
