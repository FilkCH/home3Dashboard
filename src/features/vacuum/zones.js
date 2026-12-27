import { boundsOf, insidePolygon } from '../../engine/polygon.js';

const STEP = 0.2;
const WALL_GAP = 0.4;
const LABEL_GAP = 1.5;
/** Direction on the floor towards the viewer in the starting view, see Scene.resetCamera. */
const TO_VIEWER = [0.83, 0.56];
/** A wall hides about this much of the floor behind it. */
const WALL_SHADOW = 1;

/**
 * Outline of a place as [x, z] points. Two places on the same floor, like kitchen and living room,
 * share it by their zones, but only if the vacuum knows both.
 */
export function zoneOf(home, placeId, usedIds) {
  const place = home.place(placeId);
  const shared = usedIds.some((id) => id !== placeId && home.place(id).floor === place.floor);
  return place.zone && shared ? place.zone : home.outlineOf(placeId);
}

/** The place at a point, only among those the vacuum knows. */
export const placeAt = (home, [x, z], usedIds) =>
  usedIds.find((id) => insidePolygon(x, z, zoneOf(home, id, usedIds))) || null;

/** A free spot in a place that is easy to see: beside the label, not behind furniture or a wall. */
export function freeSpot(home, placeId, outline) {
  const [x0, z0, x1, z1] = boundsOf(outline);
  const label = home.place(placeId).labelAt || [(x0 + x1) / 2, (z0 + z1) / 2];
  const height = (x, z) => home.surfaceHeight(placeId, x, z);
  let best = { score: -Infinity, spot: label };
  for (let x = x0 + STEP; x < x1; x += STEP)
    for (let z = z0 + STEP; z < z1; z += STEP) {
      if (!insidePolygon(x, z, outline)) continue;
      const nearby = [-0.3, 0, 0.3].flatMap((dx) => [-0.3, 0, 0.3].map((dz) => height(x + dx, z + dz)));
      const [dx, dz] = [x - label[0], z - label[1]];
      const depth = dx * TO_VIEWER[0] + dz * TO_VIEWER[1];
      const sideways = dx * TO_VIEWER[1] - dz * TO_VIEWER[0];
      const towardsViewer = (metres) => [x + TO_VIEWER[0] * metres, z + TO_VIEWER[1] * metres];
      let score = 3 * Math.min(1, distanceToEdge([x, z], outline) / WALL_GAP);
      score -= Math.abs(Math.abs(depth) - LABEL_GAP) + 0.3 * Math.abs(sideways);
      if (height(x, z) > 0.05) score -= 20;
      if (Math.max(...nearby) > 0.05) score -= 10;
      if (height(...towardsViewer(0.6)) > 0.3) score -= 1;
      if (!insidePolygon(...towardsViewer(WALL_SHADOW), outline)) score -= 1;
      if (score > best.score + 1e-9) best = { score, spot: [x, z] };
    }
  return best.spot;
}

function distanceToEdge([x, z], points) {
  return Math.min(
    ...points.map(([ax, az], i) => {
      const [bx, bz] = points[(i + 1) % points.length];
      const [dx, dz] = [bx - ax, bz - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - ax - t * dx, z - az - t * dz);
    }),
  );
}
