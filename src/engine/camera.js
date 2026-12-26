const FIELD_OF_VIEW = Math.tan(0.24);
const NEAR = 0.5;
const FAR = 120;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Orbit camera that always frames the whole home, or a focused room, inside a screen area. */
export class Camera {
  /** @param {number[][]} homePoints corner points of the home */
  constructor(homePoints) {
    this.homePoints = homePoints;
    this.yaw = 0;
    this.pitch = 0.9;
    this.zoom = 1;
    this.pan = [0, 0];
    /** 0 = whole home, 1 = only the focused room */
    this.focus = 0;
    this.focusPoints = null;
    /** free screen area as fractions: x, y, width, height */
    this.rect = [0, 0, 1, 1];
    this.view = null;
    this.matrix = null;
  }

  /** Recalculates all matrices for a canvas of the given CSS size. */
  update(width, height) {
    this.width = width;
    this.height = height;
    const aspect = width / Math.max(1, height);
    const [cosYaw, sinYaw] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    const [cosPitch, sinPitch] = [Math.cos(this.pitch), Math.sin(this.pitch)];
    const forward = [-sinYaw * cosPitch, -sinPitch, -cosYaw * cosPitch];
    const right = [cosYaw, 0, -sinYaw];
    const up = [-sinYaw * sinPitch, cosPitch, -cosYaw * sinPitch];

    let frame = this.#frame(this.homePoints, forward, right, up, aspect);
    if (this.focusPoints && this.focus > 0) {
      const room = this.#frame(this.focusPoints, forward, right, up, aspect);
      const blend = (a, b) => a + (b - a) * this.focus;
      frame = {
        center: frame.center.map((v, i) => blend(v, room.center[i])),
        distance: blend(frame.distance, room.distance * 1.15),
        middle: frame.middle.map((v, i) => blend(v, room.middle[i])),
      };
    }

    const distance = frame.distance / this.zoom;
    const eye = frame.center.map((v, i) => v - forward[i] * distance);
    // shift moves the picture into the free screen area
    const shift = [
      this.rect[0] * 2 + this.rect[2] - 1 - frame.middle[0] * this.zoom + this.pan[0],
      1 - (this.rect[1] * 2 + this.rect[3]) - frame.middle[1] * this.zoom + this.pan[1],
    ];

    const scaleX = 1 / (FIELD_OF_VIEW * aspect);
    const scaleY = 1 / FIELD_OF_VIEW;
    const depthScale = (FAR + NEAR) / (FAR - NEAR);
    const depthOffset = (-2 * FAR * NEAR) / (FAR - NEAR);
    const row = (axis, scale, offset) => [
      ...axis.map((v, i) => v * scale + forward[i] * offset),
      -dot(axis, eye) * scale - dot(forward, eye) * offset,
    ];
    const rowX = row(right, scaleX, shift[0]);
    const rowY = row(up, scaleY, shift[1]);
    const rowW = [...forward, -dot(forward, eye)];
    const rowZ = rowW.map((v, i) => v * depthScale + (i === 3 ? depthOffset : 0));

    this.view = { rowX, rowY, rowW, eye, forward, right, up, shift, aspect };
    this.matrix = new Float32Array([0, 1, 2, 3].flatMap((i) => [rowX[i], rowY[i], rowZ[i], rowW[i]]));
  }

  /** Finds the distance at which all points just fit into the free screen area. */
  #frame(points, forward, right, up, aspect) {
    const center = [0, 0, 0];
    for (const p of points) p.forEach((v, i) => (center[i] += v / points.length));
    let distance = 30;
    let box;
    for (let pass = 0; pass < 6; pass++) {
      box = [9, 9, -9, -9];
      for (const p of points) {
        const q = [p[0] - center[0], p[1] - center[1], p[2] - center[2]];
        const depth = dot(q, forward) + distance;
        const x = dot(q, right) / (depth * FIELD_OF_VIEW * aspect);
        const y = dot(q, up) / (depth * FIELD_OF_VIEW);
        box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
      }
      const fill = Math.max((box[2] - box[0]) / (2 * this.rect[2]), (box[3] - box[1]) / (2 * this.rect[3]));
      distance = Math.max(4, distance * fill);
    }
    return { center, distance, middle: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] };
  }

  /** World position to CSS pixels on the canvas. */
  project(x, y, z) {
    const apply = (row) => row[0] * x + row[1] * y + row[2] * z + row[3];
    const w = apply(this.view.rowW);
    return [
      ((apply(this.view.rowX) / w + 1) / 2) * this.width,
      ((1 - apply(this.view.rowY) / w) / 2) * this.height,
    ];
  }

  /** CSS pixels to the [x, z] position at a given height, or null above the horizon. */
  floorAt(pixelX, pixelY, height = 0) {
    const { shift, aspect, forward, right, up, eye } = this.view;
    const x = ((pixelX / this.width) * 2 - 1 - shift[0]) * FIELD_OF_VIEW * aspect;
    const y = (1 - (pixelY / this.height) * 2 - shift[1]) * FIELD_OF_VIEW;
    const ray = [0, 1, 2].map((i) => forward[i] + right[i] * x + up[i] * y);
    if (ray[1] > -0.01) return null;
    const t = (height - eye[1]) / ray[1];
    return [eye[0] + ray[0] * t, eye[2] + ray[2] * t];
  }
}
