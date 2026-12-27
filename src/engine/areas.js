/** Rectangles in the picture: [x0, y0, x1, y1] in pixels. */

export const around = (a, b) => [
  Math.min(a[0], b[0]),
  Math.min(a[1], b[1]),
  Math.max(a[2], b[2]),
  Math.max(a[3], b[3]),
];

/** Areas [x0, y0, x1, y1] that touch become one, so that nothing is drawn twice. Empty ones are left out. */
export function joinOverlapping(areas) {
  const joined = [];
  for (let area of areas) {
    if (area[0] >= area[2] || area[1] >= area[3]) continue;
    let i;
    const touches = (b) => area[0] < b[2] && b[0] < area[2] && area[1] < b[3] && b[1] < area[3];
    while ((i = joined.findIndex(touches)) >= 0) area = around(area, joined.splice(i, 1)[0]);
    joined.push(area);
  }
  return joined;
}
