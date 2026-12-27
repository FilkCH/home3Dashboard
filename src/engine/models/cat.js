import { MATERIAL, VERTEX_SIZE } from '../mesh.js';

const TURN = Math.PI * 2;
const PUPIL = [0.004, 0.004, 0.006];
/** Height of a lying cat's shadow above what it lies on, just above the room colors. */
const SHADOW_HEIGHT = 0.024;
const BALL = [0.75, 0.13, 0.07];
/** Radius of the toy ball in metres, a little larger than life so that it can be seen. */
export const BALL_RADIUS = 0.055;

const { cos, sin, hypot, max, min } = Math;
const blend = (a, b, amount) => a + (b - a) * amount;
const soft = (from, to, value) => {
  const t = min(1, max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const blendColor = (a, b, amount) => [
  blend(a[0], b[0], amount),
  blend(a[1], b[1], amount),
  blend(a[2], b[2], amount),
];

/**
 * Fur of a cat. Every function returns linear rgb.
 *   body(along, up)      along: 0 = rump, 1 = chest; up: -1 = belly, 1 = back
 *   head(front, up)      front: 1 = nose, -1 = neck
 *   leg(isFront, along)  along: 0 = body, 1 = paw
 *   tail(along)          along: 0 = body, 1 = tip
 */
export const FUR = {
  black: (() => {
    const fur = [0.017, 0.017, 0.021];
    const same = () => fur;
    return {
      body: same,
      head: same,
      leg: same,
      tail: same,
      muzzle: [0.022, 0.022, 0.027],
      nose: [0.008, 0.008, 0.01],
      ear: [0.032, 0.025, 0.028],
      eyes: [0.75, 0.62, 0.08],
    };
  })(),
  tabby: (() => {
    const gray = [0.1, 0.095, 0.091];
    const dark = [0.034, 0.031, 0.03];
    const white = [0.85, 0.83, 0.8];
    const stripes = (position) => blendColor(gray, dark, soft(-0.1, 0.5, sin(position)));
    return {
      body: (along, up) => {
        // white belly, going up at the chest
        const edge = blend(-0.62, 0.3, soft(0.6, 1, along));
        return blendColor(white, stripes(along * 34), soft(edge - 0.1, edge + 0.22, up));
      },
      head: (front, up) =>
        blendColor(stripes(front * 9 + 1), white, soft(0.05, 0.35, -up) * soft(-0.3, 0.3, front)),
      leg: (isFront, along) =>
        isFront
          ? blendColor(dark, white, soft(0.1, 0.3, along))
          : blendColor(gray, white, soft(0.35, 0.55, along)),
      tail: (along) => blendColor(stripes(along * 30), dark, soft(0.55, 0.85, along)),
      muzzle: white,
      nose: [0.5, 0.2, 0.19],
      ear: [0.24, 0.155, 0.135],
      eyes: [0.5, 0.58, 0.14],
    };
  })(),
};

/**
 * How a cat holds itself. Lengths in metres for a cat of size 1, angles in radians.
 *
 * hip, chest       height of the spine at the rump and at the chest
 * arch             how much the middle of the back is higher
 * bend             sideways curve of the spine, a curled up cat has a lot
 * roll             half a turn = on its back
 * neck             upwards angle of the neck
 * headYaw/Pitch    where the head looks, relative to the body
 * tail             upwards angle where the tail starts
 * tailCurl         how much it bends further up towards the tip
 * tailWrap         how much it bends sideways
 * puff             thickness of the tail
 * eyes             0 = closed
 * reach            front paws further forward
 * paw              one front paw lifted
 * air              legs hang freely instead of standing
 */
export const REST_POSE = {
  hip: 0.19,
  chest: 0.19,
  arch: 0.005,
  bend: 0,
  roll: 0,
  neck: 0.75,
  headYaw: 0,
  headPitch: 0,
  tail: 0.35,
  tailCurl: 0.9,
  tailWrap: 0,
  puff: 1,
  eyes: 1,
  reach: 0,
  paw: 0,
  air: 0,
};

const BODY_LENGTH = 0.31;
const BODY_RINGS = 14;
/** Thickness of the body from rump to chest: [position, half width, half height] */
const BODY_SHAPE = [
  [0, 0.012, 0.014],
  [0.04, 0.05, 0.055],
  [0.16, 0.073, 0.077],
  [0.4, 0.078, 0.08],
  [0.65, 0.07, 0.076],
  [0.85, 0.064, 0.074],
  [0.96, 0.046, 0.054],
  [1, 0.014, 0.018],
];
const LEG_LENGTH = 0.185;
const HEAD = [0.066, 0.058, 0.064];
/** Bigger than on a real cat, so that the face can be seen from afar. */
const HEAD_SIZE = 1.2;

function shapeAt(position) {
  const i = max(
    1,
    BODY_SHAPE.findIndex(([p]) => p >= position),
  );
  const [a, b] = [BODY_SHAPE[i - 1], BODY_SHAPE[i]];
  const t = (position - a[0]) / (b[0] - a[0]);
  return [blend(a[1], b[1], t), blend(a[2], b[2], t)];
}

/** Collects the triangles of everything that moves. The memory is used again for every frame. */
export class CatMesh {
  constructor() {
    this.data = new Float32Array(9000 * VERTEX_SIZE);
    this.reset();
  }

  reset() {
    this.length = 0;
  }

  get vertices() {
    return this.data.subarray(0, this.length);
  }

  /** @param {number[]} p position @param {number[]} n normal, both in the frame of the cat */
  #vertex(p, n, color, material) {
    if (this.length + VERTEX_SIZE > this.data.length) {
      const larger = new Float32Array(this.data.length * 2);
      larger.set(this.data);
      this.data = larger;
    }
    const { data, frame } = this;
    // roll around the spine, then turn to the heading
    const y = p[1] - frame.axis;
    const py = frame.axis + y * frame.cosRoll - p[2] * frame.sinRoll;
    const pz = y * frame.sinRoll + p[2] * frame.cosRoll;
    const ny = n[1] * frame.cosRoll - n[2] * frame.sinRoll;
    const nz = n[1] * frame.sinRoll + n[2] * frame.cosRoll;
    const wx = frame.x + (p[0] * frame.cos - pz * frame.sin) * frame.size;
    const wy = frame.y + py * frame.size;
    const wz = frame.z + (p[0] * frame.sin + pz * frame.cos) * frame.size;
    const { bounds } = this;
    bounds[0] = min(bounds[0], wx);
    bounds[1] = min(bounds[1], wy);
    bounds[2] = min(bounds[2], wz);
    bounds[3] = max(bounds[3], wx);
    bounds[4] = max(bounds[4], wy);
    bounds[5] = max(bounds[5], wz);
    let i = this.length;
    data[i++] = wx;
    data[i++] = wy;
    data[i++] = wz;
    data[i++] = n[0] * frame.cos - nz * frame.sin;
    data[i++] = ny;
    data[i++] = n[0] * frame.sin + nz * frame.cos;
    data[i++] = color[0];
    data[i++] = color[1];
    data[i++] = color[2];
    data[i++] = material;
    this.length = i;
  }

  /** Joins rings of { p, n, color } to a closed skin. */
  #skin(rings, material = MATERIAL.PLAIN) {
    for (let r = 1; r < rings.length; r++) {
      const [a, b] = [rings[r - 1], rings[r]];
      for (let s = 0; s < a.length; s++) {
        const t = (s + 1) % a.length;
        for (const v of [a[s], a[t], b[t], a[s], b[t], b[s]]) this.#vertex(v.p, v.n, v.color, material);
      }
    }
  }

  /**
   * Tube along a line of points { x, y, z, yaw }, where yaw is the sideways direction of the line.
   * @param {(i: number) => [number, number]} radii half width and half height
   * @param {(i: number, up: number) => number[]} colorOf
   */
  #tube(points, segments, radii, colorOf) {
    this.#skin(
      points.map((point, i) => {
        const from = points[max(0, i - 1)];
        const to = points[min(points.length - 1, i + 1)];
        const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
        const length = hypot(dx, dy, dz) || 1;
        const side = [-sin(point.yaw), 0, cos(point.yaw)];
        const up = [
          (-side[2] * dy) / length,
          (side[2] * dx - side[0] * dz) / length,
          (side[0] * dy) / length,
        ];
        const [width, height] = radii(i);
        return Array.from({ length: segments }, (_, s) => {
          const [c, u] = [cos((s / segments) * TURN), sin((s / segments) * TURN)];
          const n = [0, 1, 2].map((k) => side[k] * c + up[k] * u);
          return {
            p: [point.x, point.y, point.z].map((v, k) => v + side[k] * c * width + up[k] * u * height),
            n,
            color: colorOf(i, u),
          };
        });
      }),
    );
  }

  /** Ellipsoid that can look around. @param {(x, y, z) => number[]} place from its own axes to the cat's */
  #ball(place, turn, [rx, ry, rz], columns, rows, colorOf, material) {
    this.#skin(
      Array.from({ length: rows + 1 }, (_, r) => {
        const polar = (r / rows) * Math.PI;
        return Array.from({ length: columns }, (_, c) => {
          const angle = (c / columns) * TURN;
          const [x, y, z] = [cos(polar), sin(polar) * sin(angle), sin(polar) * cos(angle)];
          return { p: place(x * rx, y * ry, z * rz), n: turn(x, y, z), color: colorOf(x, y) };
        });
      }),
      material,
    );
  }

  /** Starts a new thing at a place. @returns {number[]} its bounds, filled while it is built */
  #begin({ x, y, z, heading = 0, size = 1, roll = 0, axis = 0 }) {
    this.frame = {
      ...{ x, y, z, size, axis },
      cos: cos(heading),
      sin: sin(heading),
      cosRoll: cos(roll),
      sinRoll: sin(roll),
    };
    this.bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    return this.bounds;
  }

  /**
   * @param {object} cat x, y, z, heading, size, slim, fur
   * @param {typeof REST_POSE} pose
   * @param {{ stride: number, step: number, breath: number, sway: number, paddle: number }} motion
   *   stride = length of the steps, step = where in a step (radians), sway = of the tail, paddle = of the legs in the air
   * @returns {number[]} bounds [x0, y0, z0, x1, y1, z1]
   */
  addCat(cat, pose, motion) {
    const { fur, slim } = cat;
    const free = max(pose.air, min(1, 1 - cos(pose.roll)));
    const bounds = this.#begin({ ...cat, roll: pose.roll, axis: (pose.hip + pose.chest) / 2 });

    /* Spine: an arc on the floor plan with its middle at the origin */
    const spine = [];
    // curled up it gets shorter and thicker, so that there is no hole in the middle
    const curled = soft(0.8, 2.6, Math.abs(pose.bend));
    const upright = Math.sqrt(max(0.3, 1 - ((pose.chest - pose.hip) / BODY_LENGTH) ** 2));
    const flat = upright * BODY_LENGTH * (1 - 0.2 * curled);
    let [px, pz] = [0, 0];
    for (let i = 0; i <= BODY_RINGS; i++) {
      const along = i / BODY_RINGS;
      const yaw = (along - 0.5) * pose.bend;
      if (i) {
        px += (cos(yaw) * flat) / BODY_RINGS;
        pz += (sin(yaw) * flat) / BODY_RINGS;
      }
      const y = blend(pose.hip, pose.chest, soft(0, 1, along)) + pose.arch * sin(along * Math.PI);
      spine.push({ x: px, y, z: pz, yaw });
    }
    const middle = spine[BODY_RINGS / 2];
    const [mx, mz] = [middle.x, middle.z];
    for (const point of spine) {
      point.x -= mx;
      point.z -= mz;
    }
    this.#tube(
      spine,
      10,
      (i) => {
        const [width, height] = shapeAt(i / BODY_RINGS);
        const breath = 1 + motion.breath * 0.05 * sin((i / BODY_RINGS) * Math.PI);
        return [
          width * blend(slim, 1, curled) * (1 + 0.3 * curled) * breath,
          height * blend(1, slim, 0.6) * breath,
        ];
      },
      (i, up) => fur.body(i / BODY_RINGS, up),
    );

    this.#addHead(fur, pose, spine[BODY_RINGS]);
    this.#addTail(fur, pose, motion, spine[0]);
    for (const isFront of [true, false])
      for (const side of [-1, 1]) this.#addLeg(fur, pose, motion, spine, isFront, side, slim, free);
    return bounds;
  }

  #addHead(fur, pose, chest) {
    const neckYaw = chest.yaw + pose.headYaw * 0.4 + pose.bend * 0.22;
    const reach = 0.092;
    const start = { ...chest, x: chest.x - cos(chest.yaw) * 0.035, z: chest.z - sin(chest.yaw) * 0.035 };
    const center = {
      x: chest.x + cos(neckYaw) * cos(pose.neck) * reach,
      y: max(HEAD[1] * HEAD_SIZE * 0.85, chest.y + sin(pose.neck) * reach + 0.02),
      z: chest.z + sin(neckYaw) * cos(pose.neck) * reach,
      yaw: neckYaw,
    };
    const half = { x: (start.x + center.x) / 2, y: (start.y + center.y) / 2, z: (start.z + center.z) / 2 };
    this.#tube(
      [start, { ...half, yaw: neckYaw }, center],
      8,
      (i) => [0.052 - i * 0.004, 0.054 - i * 0.005],
      (i, up) => fur.body(1, up),
    );

    const yaw = neckYaw + pose.headYaw * 0.6 + pose.bend * 0.12;
    const [cy, sy, cp, sp] = [cos(yaw), sin(yaw), cos(pose.headPitch), sin(pose.headPitch)];
    const turn = (x, y, z) => {
      const forward = x * cp - y * sp;
      return [forward * cy - z * sy, x * sp + y * cp, forward * sy + z * cy];
    };
    const place = (x, y, z) => {
      const [a, b, c] = turn(x * HEAD_SIZE, y * HEAD_SIZE, z * HEAD_SIZE);
      return [center.x + a, center.y + b, center.z + c];
    };
    this.#ball(place, turn, HEAD, 10, 8, (x, y) => fur.head(x, y));
    const at = (dx, dy, dz) => (x, y, z) => place(x + dx, y + dy, z + dz);
    this.#ball(at(0.052, -0.019, 0), turn, [0.026, 0.02, 0.03], 7, 5, () => fur.muzzle);
    this.#ball(at(0.076, -0.01, 0), turn, [0.006, 0.006, 0.008], 5, 3, () => fur.nose);
    for (const side of [-1, 1]) {
      this.#addEar(fur, place, turn, side);
      if (pose.eyes < 0.15) continue;
      const height = 0.0145 * pose.eyes;
      const eye = [0.053, 0.009, 0.026 * side];
      this.#ball(at(...eye), turn, [0.01, height, 0.0125], 7, 4, () => fur.eyes, MATERIAL.GLOWING);
      const pupil = [eye[0] + 0.0065, eye[1], eye[2] * 1.02];
      this.#ball(at(...pupil), turn, [0.005, height * 0.82, 0.0045], 5, 3, () => PUPIL);
    }
  }

  #addEar(fur, place, turn, side) {
    const tip = [-0.006, 0.108, 0.05 * side];
    const base = [
      [0.02, 0.045, 0.014 * side],
      [0.012, 0.03, 0.06 * side],
      [-0.03, 0.04, 0.038 * side],
    ];
    const outside = fur.head(-1, 1);
    const faces = [
      [base[0], base[1], fur.ear, [0.9, 0.2, 0.3 * side]],
      [base[1], base[2], outside, [-0.4, 0.3, 0.85 * side]],
      [base[2], base[0], outside, [-0.4, 0.3, -0.85 * side]],
    ];
    for (const [a, b, color, normal] of faces)
      for (const p of [a, b, tip]) this.#vertex(place(...p), turn(...normal), color, MATERIAL.PLAIN);
  }

  #addTail(fur, pose, motion, rump) {
    const RINGS = 10;
    const step = 0.034;
    const start = { x: rump.x + cos(rump.yaw) * 0.02, y: rump.y + 0.02, z: rump.z + sin(rump.yaw) * 0.02 };
    const points = [{ ...start, yaw: rump.yaw + Math.PI }];
    for (let i = 1; i <= RINGS; i++) {
      const along = i / RINGS;
      const last = points[i - 1];
      const yaw = rump.yaw + Math.PI + pose.tailWrap * along + motion.sway * along * along;
      const angle = pose.tail + pose.tailCurl * along;
      points.push({
        x: last.x + cos(yaw) * cos(angle) * step,
        y: max(0.018, last.y + sin(angle) * step),
        z: last.z + sin(yaw) * cos(angle) * step,
        yaw,
      });
    }
    const radius = (i) => (i === RINGS ? 0.004 : blend(0.021, 0.015, i / RINGS) * pose.puff);
    this.#tube(
      points,
      6,
      (i) => [radius(i), radius(i)],
      (i) => fur.tail(i / RINGS),
    );
  }

  #addLeg(fur, pose, motion, spine, isFront, side, slim, free) {
    const root = spine[isFront ? BODY_RINGS - 3 : 3];
    const [fx, fz] = [cos(root.yaw), sin(root.yaw)];
    const spread = 0.042 * slim * side;
    const hip = { x: root.x - fz * spread, y: root.y - 0.02, z: root.z + fx * spread };

    // a walking cat moves the paws on opposite corners together
    const step = motion.step + (side > 0 === isFront ? 0 : Math.PI);
    let forward = sin(step) * motion.stride * (1 - free);
    let height = max(0, cos(step)) * motion.stride * 0.55;
    if (isFront) forward += pose.reach + (side > 0 ? pose.paw * 0.09 : 0);
    else forward += max(0, 0.15 - root.y) * 0.5; // folded below a sitting cat
    if (isFront && side > 0) height += pose.paw * 0.13;
    const hanging = root.y - LEG_LENGTH * 0.82;
    const kick = free * (motion.paddle * sin(motion.step * 2 + side + (isFront ? 0 : 2)) * 0.05);
    const stretched = pose.air * (isFront ? 0.09 : -0.09);
    const foot = {
      x: hip.x + fx * (forward + kick + stretched),
      y: blend(height, hanging + Math.abs(kick), free) + 0.014,
      z: hip.z + fz * (forward + kick + stretched),
    };
    const bend = Math.sqrt(max(0, (LEG_LENGTH / 2) ** 2 - ((hip.y - foot.y) / 2) ** 2)) * 0.55;
    const bendTo = isFront ? -bend * 0.5 : bend;
    const at = (t, offset) => ({
      x: blend(hip.x, foot.x, t) + fx * offset,
      y: blend(hip.y, foot.y, t),
      z: blend(hip.z, foot.z, t) + fz * offset,
      yaw: root.yaw,
    });
    const points = [
      at(0, 0),
      at(0.38, bendTo),
      at(0.74, isFront ? 0 : -bend * 0.6),
      { ...foot, yaw: root.yaw },
      { ...foot, x: foot.x + fx * 0.034, z: foot.z + fz * 0.034, yaw: root.yaw },
      { ...foot, x: foot.x + fx * 0.04, z: foot.z + fz * 0.04, yaw: root.yaw },
    ];
    const radii = isFront ? [0.03, 0.026, 0.019, 0.021, 0.014, 0] : [0.05, 0.04, 0.02, 0.021, 0.014, 0];
    this.#tube(
      points,
      6,
      (i) => [radii[i] * slim * (i === 0 ? 0.7 : 1), radii[i]],
      (i) => fur.leg(isFront, i / 5),
    );
  }

  /** @param {{ x: number, y: number, z: number }} ball @returns {number[]} bounds */
  addBall(ball) {
    const bounds = this.#begin({ ...ball, y: ball.y + BALL_RADIUS });
    const same = (x, y, z) => [x, y, z];
    this.#ball(same, same, [BALL_RADIUS, BALL_RADIUS, BALL_RADIUS], 10, 7, () => BALL);
    return bounds;
  }

  /**
   * Soft dark spot on the ground. The shader's room colors in black do exactly that.
   * @param {number} strength 0 to 1
   */
  addShadow({ x, z, heading = 0 }, ground, length, width, strength) {
    const bounds = this.#begin({ x, y: ground + SHADOW_HEIGHT, z, heading });
    const SEGMENTS = 14;
    const black = [0, 0, 0];
    const at = (i, radius) => {
      const angle = (i / SEGMENTS) * TURN;
      return [cos(angle) * length * radius, 0, sin(angle) * width * radius];
    };
    for (let i = 0; i < SEGMENTS; i++) {
      const [a, b, c, d] = [at(i, 0.55), at(i + 1, 0.55), at(i, 1), at(i + 1, 1)];
      const inner = [0, strength, 0];
      const outer = black;
      this.#vertex(black, inner, black, MATERIAL.TINT);
      this.#vertex(a, inner, black, MATERIAL.TINT);
      this.#vertex(b, inner, black, MATERIAL.TINT);
      for (const [p, n] of [
        [a, inner],
        [c, outer],
        [d, outer],
        [a, inner],
        [d, outer],
        [b, inner],
      ])
        // prettier-ignore
        this.#vertex(p, n, black, MATERIAL.TINT);
    }
    return bounds;
  }
}
