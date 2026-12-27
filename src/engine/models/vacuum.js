import { MATERIAL, Mesh } from '../mesh.js';
import { insetPolygon } from '../polygon.js';

const BODY = [0.78, 0.8, 0.83];
const TURRET = [0.16, 0.19, 0.23];
const LINE = { width: 0.07, gap: 0.09, bottom: 0.018, top: 0.03 };
/** Bigger than the real 35 cm, otherwise it is hard to see from above. */
const RADIUS = 0.26;

/**
 * The robot vacuum and the outlines of the rooms it cleans.
 * @param {{ position: number[] | null, light: number[], outlines: { points: number[][], color: number[] }[] }} view
 */
export function buildVacuum({ position, light, outlines }) {
  const mesh = new Mesh();
  if (position) {
    const [x, z] = position;
    const body = [
      [RADIUS, 0.02],
      [RADIUS, 0.12],
      [RADIUS - 0.03, 0.15],
      [0, 0.15],
    ];
    const ring = [
      [0.1, 0.15],
      [0.1, 0.2],
    ];
    const lid = [
      [0.1, 0.2],
      [0, 0.2],
    ];
    mesh.lathe(x, z, 0, body, BODY, MATERIAL.PLAIN, 28);
    mesh.lathe(x, z, 0, ring, light, MATERIAL.GLOWING);
    mesh.lathe(x, z, 0, lid, TURRET);
  }
  for (const { points, color } of outlines) {
    const inner = insetPolygon(points, LINE.gap);
    inner.forEach(([ax, az], i) => {
      const [bx, bz] = inner[(i + 1) % inner.length];
      mesh.slab(ax, az, bx, bz, LINE.width, LINE.bottom, LINE.top, color, MATERIAL.GLOWING);
    });
  }
  return mesh.vertices;
}
