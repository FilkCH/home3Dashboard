import { MATERIAL, Mesh } from '../mesh.js';

const BODY = [0.2, 0.22, 0.25];
const QUAD = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, -1],
  [1, 1],
  [-1, 1],
];

const scale = (color, factor) => color.map((v) => v * factor);
const isLit = (color) => color[0] + color[1] + color[2] > 0.01;
/** Color and material of a lampshade: bright and glowing, or pale when switched off. */
const shade = (color) =>
  isLit(color)
    ? [color.map((v) => v * 2.6 + 0.25 * Math.max(...color)), MATERIAL.GLOWING]
    : [[0.5, 0.54, 0.6], MATERIAL.PLAIN];
/** Which of the five color segments a point of a strip belongs to. */
const segmentAt = (i, count) => Math.min(4, ((i / count) * 5) | 0);
const chainHeight = (i) => 0.62 - 0.16 * Math.sin(((i % 4) / 4) * 3.14159);

/**
 * One function per lamp shape. To add a shape, add a function and use its name in apartment/lamps.js.
 * Each gets the mesh, a glow function and the lamp:
 * x, z, y = position, average = color, segments = five colors, points = points along a strip.
 */
const SHAPES = {
  tower(mesh, glow, { x, z, segments }) {
    mesh.lathe(
      x,
      z,
      0,
      [
        [0.13, 0],
        [0.13, 0.03],
        [0, 0.03],
      ],
      BODY,
    );
    segments.forEach((color, i) => {
      const y = 0.03 + i * 0.27;
      mesh.box(x - 0.035, z - 0.035, x + 0.035, z + 0.035, y, 0.03 + (i + 1) * 0.27, ...shade(color));
      glow(x, 0.17 + i * 0.27, z, scale(color, 0.45), 0.55);
    });
  },
  strip(mesh, glow, { lamp, segments, points, rotation }) {
    const height = lamp.height ?? 0.06;
    const half = lamp.length / (points.length - 1) / 2 + 0.005;
    const dx = Math.cos(rotation) * half;
    const dz = Math.sin(rotation) * half;
    points.forEach(([x, z], i) => {
      const color = segments[segmentAt(i, points.length)];
      mesh.slab(x - dx, z - dz, x + dx, z + dz, 0.04, height, height + 0.03, ...shade(color));
      glow(x, height, z, scale(color, 0.28), 0.42);
    });
  },
  chain(mesh, glow, { segments, points }) {
    points.forEach(([x, z], i) => {
      const color = segments[segmentAt(i, points.length)];
      const y = chainHeight(i);
      mesh.lathe(
        x,
        z,
        y,
        [
          [0, 0],
          [0.045, 0.045],
          [0, 0.09],
        ],
        ...shade(color),
        8,
      );
      glow(x, y + 0.05, z, scale(color, 0.6), 0.3);
      if (!i) return;
      const middle = (y + chainHeight(i - 1)) / 2;
      mesh.slab(...points[i - 1], x, z, 0.012, middle + 0.085, middle + 0.095, BODY);
    });
  },
  spot(mesh, glow, { x, z, average }) {
    const lit = isLit(average);
    const color = lit ? average.map((v) => v * 0.9 + 0.1) : [0.4, 0.44, 0.5];
    const material = lit ? MATERIAL.GLOWING : MATERIAL.PLAIN;
    mesh.lathe(
      x,
      z,
      0.004,
      [
        [0.16, 0],
        [0.16, 0.012],
        [0, 0.012],
      ],
      color,
      material,
      20,
    );
    glow(x, 0.12, z, scale(average, 0.45), 0.6);
  },
  mushroom(mesh, glow, { x, y, z, average }) {
    const [color, material] = shade(average);
    mesh.lathe(
      x,
      z,
      y,
      [
        [0.09, 0],
        [0.05, 0.05],
        [0.04, 0.2],
      ],
      scale(color, 0.7),
      material,
    );
    mesh.lathe(
      x,
      z,
      y + 0.18,
      [
        [0.17, 0],
        [0.16, 0.07],
        [0.1, 0.14],
        [0, 0.17],
      ],
      color,
      material,
    );
    glow(x, y + 0.26, z, average, 0.7);
  },
  go(mesh, glow, { x, y, z, average }) {
    mesh.lathe(
      x,
      z,
      y,
      [
        [0.13, 0],
        [0.14, 0.05],
        [0.1, 0.13],
        [0, 0.16],
      ],
      ...shade(average),
    );
    glow(x, y + 0.1, z, average, 0.6);
  },
  table(mesh, glow, { x, y, z, average }) {
    mesh.lathe(
      x,
      z,
      y,
      [
        [0.07, 0],
        [0.07, 0.02],
        [0.012, 0.03],
        [0.012, 0.26],
      ],
      BODY,
    );
    mesh.lathe(
      x,
      z,
      y + 0.24,
      [
        [0.11, 0],
        [0.1, 0.07],
        [0, 0.09],
      ],
      ...shade(average),
    );
    glow(x, y + 0.28, z, average, 0.6);
  },
  halo(mesh, glow, { x, y, z, average }) {
    mesh.lathe(
      x,
      z,
      y,
      [
        [0.09, 0],
        [0.09, 0.03],
        [0.02, 0.05],
        [0.02, 0.12],
      ],
      BODY,
    );
    mesh.lathe(
      x,
      z,
      y + 0.1,
      [
        [0, 0],
        [0.1, 0.05],
        [0.13, 0.13],
        [0.1, 0.21],
        [0, 0.26],
      ],
      ...shade(average),
    );
    glow(x, y + 0.23, z, average, 0.75);
  },
  play(mesh, glow, { x, y, z, average }) {
    mesh.box(x - 0.035, z - 0.05, x + 0.035, z + 0.05, y, y + 0.28, BODY);
    mesh.box(x - 0.03, z - 0.056, x + 0.03, z + 0.056, y + 0.02, y + 0.26, ...shade(average));
    glow(x, y + 0.15, z, average, 0.5);
  },
  ring(mesh, glow, { x, z, average }) {
    const [color, material] = shade(average);
    mesh.lathe(
      x,
      z,
      1.02,
      [
        [0.36, 0],
        [0.4, 0.03],
        [0.36, 0.06],
        [0.32, 0.03],
        [0.36, 0],
      ],
      color,
      material,
      32,
    );
    glow(x, 1.05, z, scale(average, 0.8), 1);
  },
  drop(mesh, glow, { x, z, average }) {
    mesh.box(x - 0.006, z - 0.006, x + 0.006, z + 0.006, 1.12, 1.45, BODY);
    mesh.lathe(
      x,
      z,
      0.86,
      [
        [0, 0],
        [0.1, 0.06],
        [0.11, 0.13],
        [0.03, 0.26],
        [0, 0.27],
      ],
      ...shade(average),
    );
    glow(x, 0.98, z, average, 0.75);
  },
  floor(mesh, glow, { x, z, average }) {
    mesh.lathe(
      x,
      z,
      0,
      [
        [0.14, 0],
        [0.14, 0.03],
        [0.014, 0.04],
        [0.014, 1],
      ],
      BODY,
    );
    mesh.lathe(
      x,
      z,
      0.96,
      [
        [0.18, 0],
        [0.13, 0.24],
        [0, 0.24],
      ],
      ...shade(average),
    );
    glow(x, 1.08, z, average, 0.85);
  },
  bulb(mesh, glow, { x, y, z, average }) {
    mesh.lathe(
      x,
      z,
      y,
      [
        [0.05, 0],
        [0.05, 0.06],
        [0.03, 0.08],
      ],
      BODY,
    );
    mesh.lathe(
      x,
      z,
      y + 0.07,
      [
        [0, 0],
        [0.08, 0.04],
        [0.1, 0.1],
        [0.07, 0.18],
        [0, 0.2],
      ],
      ...shade(average),
    );
    glow(x, y + 0.17, z, average, 0.65);
  },
};

/** Lamps that stand on the floor or hang, even above furniture. */
const IGNORES_FURNITURE = new Set(['spot', 'drop']);

/**
 * @param {import('../../core/home-model.js').HomeModel} home
 * @param {object[]} lamps
 * @param {(lamp: object) => number[][]} segmentsOf five linear rgb colors
 */
export function buildLamps(home, lamps, segmentsOf) {
  const mesh = new Mesh();
  const glowVertices = [];
  const glow = (x, y, z, color, size) => {
    if (color[0] + color[1] + color[2] < 0.01) return;
    for (const [u, v] of QUAD) glowVertices.push(x, y, z, u, v, ...scale(color, 0.5), size);
  };
  for (const lamp of lamps) {
    const segments = segmentsOf(lamp);
    const [x, z, quarterTurns] = home.positionOf(lamp);
    const onFloor = lamp.length || IGNORES_FURNITURE.has(lamp.type);
    const draw = SHAPES[lamp.type] || SHAPES.bulb;
    draw(mesh, glow, {
      lamp,
      segments,
      x,
      z,
      y: onFloor ? 0 : home.surfaceHeight(lamp.room, x, z),
      rotation: (quarterTurns * Math.PI) / 2,
      points: home.lampPoints(lamp),
      average: segments.reduce((sum, s) => sum.map((v, i) => v + s[i] / 5), [0, 0, 0]),
    });
  }
  return { vertices: mesh.vertices, glow: glowVertices };
}
