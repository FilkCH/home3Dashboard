/** Geometry on the floor plan. A polygon is a list of [x, z] points. */

/** Bounding box: [minX, minZ, maxX, maxZ] */
export function boundsOf(points) {
  const x = points.map((p) => p[0]);
  const z = points.map((p) => p[1]);
  return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)];
}

export function insidePolygon(x, z, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** Moves all edges of a polygon inwards by a distance in metres. */
export function insetPolygon(points, distance) {
  const area = points.reduce((sum, [ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length];
    return sum + ax * bz - bx * az;
  }, 0);
  const side = Math.sign(area) * distance;
  const normals = points.map(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length];
    const length = Math.hypot(bx - ax, bz - az);
    return [-(bz - az) / length, (bx - ax) / length];
  });
  return points.map(([x, z], i) => {
    const [ax, az] = normals[(i + points.length - 1) % points.length];
    const [bx, bz] = normals[i];
    const scale = side / (1 + ax * bx + az * bz);
    return [x + (ax + bx) * scale, z + (az + bz) * scale];
  });
}

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Splits a polygon into triangles by cutting off one corner after another ("ear clipping"). */
export function triangulate(points) {
  let area = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    area += a[0] * b[1] - b[0] * a[1];
  });
  const winding = Math.sign(area);
  const rest = points.map((_, i) => i);
  const triangles = [];
  let guard = 0;
  while (rest.length > 3 && guard++ < 500) {
    for (let i = 0; i < rest.length; i++) {
      const a = rest[(i + rest.length - 1) % rest.length];
      const b = rest[i];
      const c = rest[(i + 1) % rest.length];
      if (cross(points[a], points[b], points[c]) * winding <= 1e-9) continue;
      const edges = [
        [a, b],
        [b, c],
        [c, a],
      ];
      const containsOther = rest.some(
        (p) =>
          p !== a &&
          p !== b &&
          p !== c &&
          edges.every(([m, n]) => cross(points[m], points[n], points[p]) * winding >= 0),
      );
      if (containsOther) continue;
      triangles.push([a, b, c]);
      rest.splice(i, 1);
      break;
    }
  }
  triangles.push(rest);
  return triangles;
}
