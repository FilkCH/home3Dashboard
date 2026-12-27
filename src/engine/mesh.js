import { triangulate } from './polygon.js';

/** Surface kinds the shader knows, see shaders/surface.frag.glsl */
export const MATERIAL = {
  PLAIN: 0,
  WOOD: 1,
  TILE: 2,
  DECKING: 3,
  GROUND: 4,
  GLASS: 5,
  WALL_CAP: 6,
  TINT: 8,
  GLOWING: 9,
};

/** Floats per vertex: position 3, normal 3, color 3, material 1. */
export const VERTEX_SIZE = 10;
const TURN = 6.28319;

/** Collects triangles for the renderer. All sizes in metres. */
export class Mesh {
  constructor() {
    /** @type {number[]} */
    this.vertices = [];
  }

  vertex([x, y, z], normal, color, material) {
    this.vertices.push(x, y, z, ...normal, color[0], color[1], color[2], material);
  }

  quad(a, b, c, d, normal, color, material) {
    for (const p of [a, b, c, a, c, d]) this.vertex(p, normal, color, material);
  }

  /** Box from corner x0/z0 to x1/z1 and from height y0 to y1. */
  box(x0, z0, x1, z1, y0, y1, color, material = MATERIAL.PLAIN, top = { color, material }) {
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], top.color, top.material);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], color, material);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], color, material);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], color, material);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], color, material);
  }

  /** Upright strip between two points at any angle: glazing, railings, light strips. */
  slab(x0, z0, x1, z1, thickness, y0, y1, color, material = MATERIAL.PLAIN) {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const nx = -(z1 - z0) / length;
    const nz = (x1 - x0) / length;
    const a = (nx * thickness) / 2;
    const b = (nz * thickness) / 2;
    this.quad(
      [x0 + a, y0, z0 + b],
      [x1 + a, y0, z1 + b],
      [x1 + a, y1, z1 + b],
      [x0 + a, y1, z0 + b],
      [nx, 0, nz],
      color,
      material,
    );
    if (material === MATERIAL.GLASS) return; // one side is enough, it is see-through
    this.quad(
      [x1 - a, y0, z1 - b],
      [x0 - a, y0, z0 - b],
      [x0 - a, y1, z0 - b],
      [x1 - a, y1, z1 - b],
      [-nx, 0, -nz],
      color,
      material,
    );
    this.quad(
      [x0 - a, y1, z0 - b],
      [x0 + a, y1, z0 + b],
      [x1 + a, y1, z1 + b],
      [x1 - a, y1, z1 - b],
      [0, 1, 0],
      color,
      material,
    );
  }

  /** Round body, turned from a profile of [radius, height] points. */
  lathe(x, z, y, profile, color, material = MATERIAL.PLAIN, segments = 16) {
    const point = (radius, angle, height) => [
      x + Math.cos(angle) * radius,
      y + height,
      z + Math.sin(angle) * radius,
    ];
    for (let i = 0; i < profile.length - 1; i++) {
      const [r0, h0] = profile[i];
      const [r1, h1] = profile[i + 1];
      const [dr, dh] = [r1 - r0, h1 - h0];
      const length = Math.hypot(dr, dh) || 1;
      for (let s = 0; s < segments; s++) {
        const from = (s / segments) * TURN;
        const to = ((s + 1) / segments) * TURN;
        const middle = (from + to) / 2;
        const normal = [(Math.cos(middle) * dh) / length, -dr / length, (Math.sin(middle) * dh) / length];
        this.quad(
          point(r0, from, h0),
          point(r0, to, h0),
          point(r1, to, h1),
          point(r1, from, h1),
          normal,
          color,
          material,
        );
      }
    }
  }

  /** Flat area, for floors. */
  polygon(points, y, color, material) {
    for (const triangle of triangulate(points))
      for (const i of triangle) this.vertex([points[i][0], y, points[i][1]], [0, 1, 0], color, material);
  }
}
