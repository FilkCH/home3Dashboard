/**
 * Default furniture. Changes made in arrange mode override this list.
 *
 * type  entry in src/engine/models/furniture.js
 * u, v  center in the room, 0 to 1
 * w, d  width and depth in metres
 * rot   quarter turns
 */
export const DEFAULT_FURNITURE = [
  { id: 'sofa', type: 'cornerR', room: 'wohnzimmer', u: 0.3105, v: 0.475, w: 1.7, d: 2.7, rot: 0 },
  { id: 'tv', type: 'tv', room: 'wohnzimmer', u: 0.024, v: 0.475, w: 0.42, d: 1.9, rot: 0 },
  { id: 'tisch', type: 'table', room: 'wohnzimmer', u: 0.585, v: 0.42, w: 0.95, d: 1.9, rot: 0 },
  { id: 'desk1', type: 'desk', room: 'buero', u: 0.245, v: 0.085, w: 1.5, d: 0.72, rot: 0 },
  { id: 'desk2', type: 'desk', room: 'buero', u: 0.715, v: 0.085, w: 1.5, d: 0.72, rot: 0 },
  { id: 'bett', type: 'bed', room: 'schlafzimmer', u: 0.5, v: 0.68, w: 1.7, d: 2.05, rot: 0 },
];

/** Always there while the home has cats, also with an own list of furniture. Food is left, water right. */
export const CAT_BOWLS = { id: 'bowls', type: 'bowls', room: 'wohnzimmer', u: 0.67, v: 0.035, w: 0.62, d: 0.26, rot: 0 };
