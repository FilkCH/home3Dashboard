import { GLAZING, WINDOWS } from '#apartment';
import { toWorld } from './nav-map.js';

/** How far a cat jumps, in metres on the floor plan. */
const JUMP_REACH = 1.8;
/** Free floor in front of a jump, so that the head is not inside the sofa. */
const RUN_UP = 0.45;
/** From the middle of a cat of size 1 to its mouth. */
const MOUTH = 0.27;
const FLAT = 0.03;

/**
 * Sofas, beds and rugs to lie on.
 * @returns {{ id: string, x: number, z: number, height: number, approach: number[] }[]} approach = place on the floor to jump from
 */
export function findPerches(home, nav) {
  return home.furniture.flatMap((item) => {
    const [x, z, quarterTurns] = home.positionOf(item);
    return (item.perches || []).flatMap(([u, v, height], i) => {
      const point = toWorld(item, [x, z, (quarterTurns * Math.PI) / 2], u, v);
      const perch = { id: `${item.id} ${i}`, x: point[0], z: point[1], height };
      if (height < FLAT) return nav.isFree(...point) ? [{ ...perch, approach: point }] : [];
      const approach = approachOf(nav, perch);
      return approach ? [{ ...perch, approach }] : [];
    });
  });
}

/** Closest place on the floor from which a cat can jump there, and back. */
export function approachOf(nav, { x, z, height }) {
  const canJump = (point) => nav.canJump(point, [x, z], height);
  const hasRunUp = ([px, pz]) => {
    const share = RUN_UP / Math.max(RUN_UP, Math.hypot(x - px, z - pz));
    return nav.isFree(px + (x - px) * share, pz + (z - pz) * share);
  };
  return (
    nav.nearest([x, z], JUMP_REACH, (point) => canJump(point) && hasRunUp(point)) ||
    nav.nearest([x, z], JUMP_REACH, canJump)
  );
}

/** Food and water: where the bowl is and which way it can be reached. */
export function findBowls(home) {
  const item = home.furniture.find(({ type }) => type === 'bowls');
  if (!item) return null;
  const [x, z, quarterTurns] = home.positionOf(item);
  const angle = (quarterTurns * Math.PI) / 2;
  const at = (u) => ({
    point: toWorld(item, [x, z, angle], u, 0.5),
    sides: [angle - Math.PI / 2, angle + Math.PI / 2],
  });
  return { food: at(0.24), water: at(0.76) };
}

/** Where a cat of this size stands to eat, or null if everything around is blocked. */
export function placeAtBowl(nav, { point, sides }, size) {
  for (const heading of sides) {
    const reach = MOUTH * size;
    const place = [point[0] - Math.cos(heading) * reach, point[1] - Math.sin(heading) * reach];
    if (nav.isFree(...place)) return { place, heading };
  }
  return null;
}

/** Places to look outside from: { place, heading } */
export function findWindows(nav) {
  const windows = WINDOWS.map(({ opening: [x0, z0, x1, z1], outside }) => ({
    middle: [(x0 + x1) / 2, (z0 + z1) / 2],
    heading: Math.atan2(outside[1], outside[0]),
  }));
  // the glazing runs from left to right with the outside on its south side
  for (const [x0, z0, x1, z1] of GLAZING)
    windows.push({ middle: [(x0 + x1) / 2, (z0 + z1) / 2], heading: Math.atan2(x1 - x0, -(z1 - z0)) });
  return windows
    .map(({ middle, heading }) => ({
      place: [middle[0] - Math.cos(heading) * 0.55, middle[1] - Math.sin(heading) * 0.55],
      heading,
    }))
    .filter(({ place }) => nav.isFree(...place));
}
