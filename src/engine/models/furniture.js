import { Mesh, VERTEX_SIZE } from '../mesh.js';

const FABRIC = [0.3, 0.34, 0.42];
const WOOD = [0.36, 0.27, 0.2];
const LINEN = [0.55, 0.57, 0.62];
const WHITE = [0.62, 0.66, 0.7];
const DARK = [0.16, 0.19, 0.23];
const CERAMIC = [0.8, 0.82, 0.84];
const GREEN = [0.2, 0.38, 0.24];
const RUG = [0.42, 0.4, 0.46];

/**
 * Furniture you can add in arrange mode.
 *
 * w, d    starting width and depth in metres
 * parts   boxes: [x0, z0, x1, z1, bottom, top, color]
 *         x and z from 0 to 1 across the piece, so it can be resized; heights in metres
 * screen  where a TV shows its picture: [x, z0, z1, bottom, top], facing towards x = 1
 * perches where a cat likes to lie: [x, z, height]
 */
export const FURNITURE_CATALOG = {
  sofa: {
    names: { de: 'Sofa', en: 'Sofa' },
    w: 0.95,
    d: 2.3,
    parts: [
      [0, 0, 1, 1, 0.06, 0.38, FABRIC],
      [0.74, 0, 1, 1, 0.38, 0.72, FABRIC],
      [0, 0, 0.74, 0.09, 0.38, 0.55, FABRIC],
      [0, 0.91, 0.74, 1, 0.38, 0.55, FABRIC],
    ],
    perches: [
      [0.36, 0.3, 0.38],
      [0.36, 0.7, 0.38],
    ],
  },
  cornerR: {
    names: { de: 'Ecksofa rechts', en: 'Corner sofa right' },
    w: 1.7,
    d: 2.7,
    parts: [
      [0.45, 0, 1, 1, 0.06, 0.38, FABRIC],
      [0, 0, 0.45, 0.34, 0.06, 0.38, FABRIC],
      [0.85, 0, 1, 1, 0.38, 0.72, FABRIC],
      [0, 0, 0.85, 0.09, 0.38, 0.72, FABRIC],
    ],
    perches: [
      [0.64, 0.82, 0.38],
      [0.64, 0.5, 0.38],
      [0.25, 0.21, 0.38],
    ],
  },
  corner: {
    names: { de: 'Ecksofa links', en: 'Corner sofa left' },
    w: 1.7,
    d: 2.7,
    parts: [
      [0.45, 0, 1, 1, 0.06, 0.38, FABRIC],
      [0, 0.66, 0.45, 1, 0.06, 0.38, FABRIC],
      [0.85, 0, 1, 1, 0.38, 0.72, FABRIC],
      [0, 0.91, 0.85, 1, 0.38, 0.72, FABRIC],
    ],
    perches: [
      [0.64, 0.18, 0.38],
      [0.64, 0.5, 0.38],
      [0.25, 0.79, 0.38],
    ],
  },
  chair: {
    names: { de: 'Sessel', en: 'Armchair' },
    w: 0.85,
    d: 0.85,
    parts: [
      [0, 0, 1, 1, 0.08, 0.36, FABRIC],
      [0.75, 0, 1, 1, 0.36, 0.75, FABRIC],
      [0, 0, 0.75, 0.17, 0.36, 0.52, FABRIC],
      [0, 0.83, 0.75, 1, 0.36, 0.52, FABRIC],
    ],
    perches: [[0.37, 0.5, 0.36]],
  },
  stool: {
    names: { de: 'Stuhl', en: 'Chair' },
    w: 0.45,
    d: 0.45,
    parts: [
      [0, 0, 1, 1, 0.42, 0.47, WOOD],
      [0.9, 0, 1, 1, 0.47, 0.88, WOOD],
      [0.04, 0.04, 0.14, 0.14, 0, 0.42, DARK],
      [0.86, 0.04, 0.96, 0.14, 0, 0.42, DARK],
      [0.04, 0.86, 0.14, 0.96, 0, 0.42, DARK],
      [0.86, 0.86, 0.96, 0.96, 0, 0.42, DARK],
    ],
  },
  table: {
    names: { de: 'Esstisch', en: 'Dining table' },
    w: 0.95,
    d: 1.9,
    parts: [
      [0, 0, 1, 1, 0.68, 0.74, WOOD],
      [0.08, 0.04, 0.16, 0.1, 0, 0.68, DARK],
      [0.84, 0.04, 0.92, 0.1, 0, 0.68, DARK],
      [0.08, 0.9, 0.16, 0.96, 0, 0.68, DARK],
      [0.84, 0.9, 0.92, 0.96, 0, 0.68, DARK],
    ],
  },
  coffee: {
    names: { de: 'Couchtisch', en: 'Coffee table' },
    w: 0.6,
    d: 1.1,
    parts: [
      [0, 0, 1, 1, 0.33, 0.38, WOOD],
      [0.12, 0.08, 0.88, 0.92, 0.08, 0.12, DARK],
      [0.08, 0.05, 0.16, 0.1, 0, 0.33, DARK],
      [0.84, 0.05, 0.92, 0.1, 0, 0.33, DARK],
      [0.08, 0.9, 0.16, 0.95, 0, 0.33, DARK],
      [0.84, 0.9, 0.92, 0.95, 0, 0.33, DARK],
    ],
  },
  desk: {
    names: { de: 'Schreibtisch', en: 'Desk' },
    w: 1.5,
    d: 0.72,
    parts: [
      [0, 0, 1, 1, 0.68, 0.74, WOOD],
      [0.02, 0.05, 0.06, 0.95, 0, 0.68, DARK],
      [0.94, 0.05, 0.98, 0.95, 0, 0.68, DARK],
      [0.28, 0.2, 0.72, 0.25, 0.8, 1.12, [0.05, 0.06, 0.07]],
    ],
  },
  bed: {
    names: { de: 'Bett', en: 'Bed' },
    w: 1.7,
    d: 2.05,
    parts: [
      [0, 0, 1, 1, 0.08, 0.3, WOOD],
      [0.02, 0, 0.98, 0.95, 0.3, 0.5, LINEN],
      [0.07, 0.74, 0.47, 0.93, 0.5, 0.6, CERAMIC],
      [0.53, 0.74, 0.93, 0.93, 0.5, 0.6, CERAMIC],
      [0, 0.96, 1, 1, 0.3, 0.9, WOOD],
    ],
    perches: [
      [0.28, 0.2, 0.5],
      [0.7, 0.3, 0.5],
      [0.5, 0.55, 0.5],
    ],
  },
  night: {
    names: { de: 'Nachttisch', en: 'Nightstand' },
    w: 0.45,
    d: 0.4,
    parts: [[0, 0, 1, 1, 0.06, 0.48, WOOD]],
  },
  tv: {
    names: { de: 'TV', en: 'TV' },
    w: 0.42,
    d: 1.9,
    parts: [
      [0, 0, 1, 1, 0.1, 0.42, WOOD],
      [0.25, 0.02, 0.36, 0.98, 0.43, 1.24, [0.05, 0.06, 0.07]],
    ],
    screen: [0.36, 0.035, 0.965, 0.45, 1.22],
  },
  low: {
    names: { de: 'Sideboard', en: 'Sideboard' },
    w: 1.6,
    d: 0.42,
    parts: [[0, 0, 1, 1, 0.1, 0.75, WOOD]],
  },
  shelf: {
    names: { de: 'Regal', en: 'Shelf' },
    w: 1.0,
    d: 0.32,
    parts: [
      [0, 0, 1, 1, 1.12, 1.16, WOOD],
      [0, 0, 0.04, 1, 0, 1.12, WOOD],
      [0.96, 0, 1, 1, 0, 1.12, WOOD],
      [0.04, 0, 0.96, 1, 0.05, 0.09, WOOD],
      [0.04, 0, 0.96, 1, 0.4, 0.44, WOOD],
      [0.04, 0, 0.96, 1, 0.76, 0.8, WOOD],
    ],
  },
  closet: { names: { de: 'Schrank', en: 'Wardrobe' }, w: 1.8, d: 0.6, parts: [[0, 0, 1, 1, 0, 1.2, WHITE]] },
  plant: {
    names: { de: 'Pflanze', en: 'Plant' },
    w: 0.4,
    d: 0.4,
    parts: [
      [0.25, 0.25, 0.75, 0.75, 0, 0.3, CERAMIC],
      [0.1, 0.2, 0.9, 0.8, 0.42, 0.72, GREEN],
      [0.25, 0.05, 0.75, 0.95, 0.36, 0.88, GREEN],
    ],
  },
  rug: {
    names: { de: 'Teppich', en: 'Rug' },
    w: 2.4,
    d: 1.7,
    parts: [[0, 0, 1, 1, 0.004, 0.016, RUG]],
    perches: [
      [0.3, 0.4, 0.016],
      [0.7, 0.6, 0.016],
    ],
  },
  bowls: {
    names: { de: 'Katzennäpfe', en: 'Cat bowls' },
    w: 0.62,
    d: 0.26,
    parts: [
      [0, 0, 1, 1, 0.004, 0.014, DARK],
      [0.08, 0.14, 0.4, 0.86, 0.014, 0.065, CERAMIC],
      [0.12, 0.23, 0.36, 0.77, 0.065, 0.075, [0.2, 0.1, 0.05]],
      [0.6, 0.14, 0.92, 0.86, 0.014, 0.065, CERAMIC],
      [0.64, 0.23, 0.88, 0.77, 0.065, 0.069, [0.12, 0.34, 0.5]],
    ],
  },
};

/** @param {import('../../core/home-model.js').HomeModel} home */
export function buildFurniture(home) {
  const mesh = new Mesh();
  for (const item of home.furniture) {
    const [x, z, quarterTurns] = home.positionOf(item);
    const first = mesh.vertices.length;
    for (const [x0, z0, x1, z1, y0, y1, color] of item.parts)
      mesh.box(
        (x0 - 0.5) * item.w,
        (z0 - 0.5) * item.d,
        (x1 - 0.5) * item.w,
        (z1 - 0.5) * item.d,
        y0,
        y1,
        color,
      );
    placeVertices(mesh.vertices, first, x, z, (quarterTurns * Math.PI) / 2);
  }
  return mesh.vertices;
}

/** Rotates and moves all vertices from an index on. */
function placeVertices(vertices, first, x, z, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let i = first; i < vertices.length; i += VERTEX_SIZE) {
    const [px, pz, nx, nz] = [vertices[i], vertices[i + 2], vertices[i + 3], vertices[i + 5]];
    vertices[i] = x + px * cos - pz * sin;
    vertices[i + 2] = z + px * sin + pz * cos;
    vertices[i + 3] = nx * cos - nz * sin;
    vertices[i + 5] = nx * sin + nz * cos;
  }
}
