/** The picture of the TV lies this far in front of the panel, so that both do not flicker. */
const GAP = 0.006;
const LIGHT_DISTANCE = 0.2;

/**
 * Where the screen of the first TV in the home is.
 * @param {import('../../core/home-model.js').HomeModel} home
 * @returns {{ roomId: string, corners: number[][], normal: number[], aspect: number, lightPoints: number[][] } | null}
 *   corners from the bottom left, counterclockwise, as seen from the sofa
 */
export function findScreen(home) {
  const item = home.furniture.find((piece) => piece.screen);
  if (!item) return null;
  const [x, z, quarterTurns] = home.positionOf(item);
  const angle = (quarterTurns * Math.PI) / 2;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const place = (px, pz) => [x + px * cos - pz * sin, z + px * sin + pz * cos];

  const [front, z0, z1, bottom, top] = item.screen;
  const across = (front - 0.5) * item.w + GAP;
  const [right, left] = [z0, z1].map((v) => (v - 0.5) * item.d);
  const corner = (along, height) => {
    const [cx, cz] = place(across, along);
    return [cx, height, cz];
  };
  return {
    roomId: item.room,
    corners: [corner(left, bottom), corner(right, bottom), corner(right, top), corner(left, top)],
    normal: [cos, 0, sin],
    aspect: (left - right) / (top - bottom),
    lightPoints: [0.2, 0.5, 0.8].map((t) => place(across + LIGHT_DISTANCE, right + (left - right) * t)),
  };
}

/** Two triangles with position and place in the picture: [x, y, z, u, v] per corner. */
export function buildScreen({ corners }) {
  const picture = [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ];
  return [0, 1, 2, 0, 2, 3].flatMap((i) => [...corners[i], ...picture[i]]);
}
