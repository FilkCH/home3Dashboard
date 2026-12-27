import { clamp } from '../../core/math.js';
import { FUR } from '../../engine/models/cat.js';
import { POSES } from './poses.js';

const TURN = Math.PI * 2;
export const SPEED = { walk: 0.6, trot: 1.2, run: 2.7 };
/** Corners of a way are rounded over this distance in metres. */
const LOOK_AHEAD = 0.18;

const { atan2, cos, exp, hypot, max, min, PI, sin } = Math;

/** Shortest turn from one direction to another, -π to π. */
const angleBetween = (from, to) => ((((to - from + PI) % TURN) + TURN) % TURN) - PI;

/**
 * One cat: where it is, how it holds itself and what it is doing.
 *
 * What it does is a routine, a generator function that runs a little further on every step.
 * `yield` waits for the next step and returns the seconds until then.
 */
export class Cat {
  /** @param {{ id: string, fur: string, size: number, slim: number }} look */
  constructor({ id, fur, size, slim }, random) {
    Object.assign(this, { id, size, slim, random, fur: FUR[fur] });
    [this.x, this.y, this.z, this.heading] = [0, 0, 0, random() * TURN];
    this.speed = 0;
    this.poseName = 'sit';
    this.pose = { ...POSES.sit };
    /** small changes on top of the pose, for example a nodding head */
    this.gesture = {};
    this.motion = { stride: 0, step: 0, breath: 0, sway: 0, paddle: 0 };
    this.time = random() * 100;
    /** the furniture it is on, null = on the floor */
    this.perch = null;
    /** sleeping or idling: may be woken up, or asked to play */
    this.resting = false;
    this.asleep = false;
    /** in the middle of a jump, which has to end first */
    this.airborne = false;
    this.routine = null;
    this.nextRoutine = null;
  }

  get position() {
    return [this.x, this.z];
  }

  distanceTo([x, z]) {
    return hypot(x - this.x, z - this.z);
  }

  /** Stops what it is doing and does this instead, after landing if it is jumping. */
  start(routine) {
    this.nextRoutine = routine;
    if (!this.airborne) this.#change();
  }

  #change() {
    this.routine = this.nextRoutine;
    this.nextRoutine = null;
    this.resting = this.asleep = false;
    this.gesture = {};
    this.speed = 0;
    this.motion.paddle = 0;
  }

  /** @param {number} seconds since the last step */
  update(seconds) {
    if (this.nextRoutine && !this.airborne) this.#change();
    if (this.routine?.next(seconds).done) this.routine = null;
    this.#move(seconds);
  }

  get isBusy() {
    return !!(this.routine || this.nextRoutine);
  }

  #move(seconds) {
    this.time += seconds;
    const target = { ...POSES[this.poseName], ...this.gesture };
    // everything flows softly from one pose into the next, jumps are quicker
    const pace = 1 - exp(-seconds * (this.airborne || this.speed > SPEED.trot ? 14 : 6));
    for (const key of Object.keys(target)) this.pose[key] += (target[key] - this.pose[key]) * pace;

    const { motion } = this;
    const stride = this.airborne ? 0 : min(0.075, this.speed * 0.09);
    motion.stride += (stride - motion.stride) * (1 - exp(-seconds * 12));
    motion.step += this.speed ? (TURN * this.speed * seconds) / (4 * max(0.045, stride) * this.size) : 0;
    if (motion.paddle) motion.step += seconds * 7;
    motion.breath = sin(this.time * (this.asleep ? 1.5 : 2.6));
    motion.sway = this.asleep ? 0 : sin(this.time * 1.3) * 0.5 + sin(this.time * 0.47) * 0.3;
  }

  /** The pose as it is drawn: a running cat stretches and bends with every leap. */
  get shownPose() {
    const { pose, motion } = this;
    if (this.speed <= SPEED.trot || this.airborne) return pose;
    const swing = sin(motion.step);
    return {
      ...pose,
      arch: 0.022 + 0.024 * swing,
      hip: pose.hip + 0.018 * swing,
      chest: pose.chest - 0.018 * swing,
    };
  }

  /** Puts it somewhere at once, for the start. */
  place(x, z, { perch = null, pose = 'sit', heading = this.heading } = {}) {
    Object.assign(this, { x, z, perch, heading, y: perch?.height || 0, poseName: pose, speed: 0 });
    this.pose = { ...POSES[pose] };
  }

  /* ---- Building blocks for routines ---- */

  *wait(seconds, each) {
    for (let time = 0; time < seconds;) {
      each?.(time, seconds);
      time += yield;
    }
  }

  /** Stays like this, ready to be woken up. */
  *rest(pose, seconds, each) {
    this.poseName = pose;
    this.resting = true;
    this.asleep = !POSES[pose].eyes;
    yield* this.wait(seconds, each);
    this.resting = this.asleep = false;
  }

  /** @param {number} seconds @param {(time: number) => void} [each] */
  *hold(pose, seconds, each) {
    this.poseName = pose;
    yield* this.wait(seconds, each);
  }

  #turn(to, seconds, rate) {
    const difference = angleBetween(this.heading, to);
    this.heading += clamp(difference, -rate * seconds, rate * seconds);
    return Math.abs(angleBetween(this.heading, to));
  }

  *turnTo(heading, pose = 'stand') {
    this.poseName = pose;
    // small steps on the spot
    for (let time = 0; time < 2;) {
      const seconds = yield;
      time += seconds;
      this.motion.step += seconds * 8;
      if (this.#turn(heading, seconds, 4.5) < 0.05) return;
    }
  }

  *face([x, z], pose) {
    yield* this.turnTo(atan2(z - this.z, x - this.x), pose);
  }

  /**
   * Follows a way.
   * @param {number[][] | null} way [x, z] points, the first one is where it stands
   * @param {number} pace in metres per second
   * @param {() => boolean} [until] ends earlier
   */
  *follow(way, pace, until = () => false) {
    if (!way || way.length < 2) return;
    const lengths = way.slice(1).map((p, i) => hypot(p[0] - way[i][0], p[1] - way[i][1]));
    const total = lengths.reduce((sum, v) => sum + v, 0);
    const at = (distance) => {
      let rest = clamp(distance, 0, total);
      let i = 0;
      while (i < lengths.length - 1 && rest > lengths[i]) rest -= lengths[i++];
      const t = lengths[i] ? rest / lengths[i] : 1;
      return [0, 1].map((k) => way[i][k] + (way[i + 1][k] - way[i][k]) * t);
    };
    // between a little before and a little ahead, which rounds the corners
    const rounded = (distance) => {
      const reach = min(LOOK_AHEAD, distance, total - distance);
      const [a, b] = [at(distance - reach), at(distance + reach)];
      const middle = at(distance);
      return [0, 1].map((k) => (a[k] + b[k]) / 4 + middle[k] / 2);
    };
    this.poseName = pace > SPEED.trot ? 'run' : 'walk';
    for (let gone = 0; gone < total && !until();) {
      const seconds = yield;
      const ahead = rounded(min(total, gone + 0.12));
      const turned = this.#turn(
        atan2(ahead[1] - this.z, ahead[0] - this.x),
        seconds,
        pace > SPEED.trot ? 11 : 5,
      );
      const slowEnd = clamp((total - gone) / 0.25, 0.35, 1);
      const wanted = pace * slowEnd * max(0.08, 1 - turned / 1.3);
      this.speed += (wanted - this.speed) * (1 - exp(-seconds * 9));
      gone = min(total, gone + this.speed * seconds);
      [this.x, this.z] = rounded(gone);
    }
    this.speed = 0;
    this.poseName = 'stand';
  }

  /** Backwards without turning around. */
  *stepBack([x, z]) {
    const from = this.position;
    yield* this.wait(0.4, (time) => {
      const t = min(1, (time + 0.03) / 0.4);
      this.x = from[0] + (x - from[0]) * t;
      this.z = from[1] + (z - from[1]) * t;
      this.motion.step -= 0.3;
    });
  }

  /** @param {number[]} to [x, z] @param {number} height of the landing @param {number} lift extra height in the air */
  *jump([x, z], height, lift = 0.16) {
    const from = [this.x, this.y, this.z];
    const distance = this.distanceTo([x, z]);
    if (distance > 0.05) yield* this.face([x, z], 'crouch');
    yield* this.hold('crouch', 0.28);
    this.airborne = true;
    this.poseName = 'leap';
    const time = 0.3 + distance * 0.16 + Math.abs(height - this.y) * 0.25;
    for (let t = 0; t < 1;) {
      t = min(1, t + (yield) / time);
      this.x = from[0] + (x - from[0]) * t;
      this.z = from[2] + (z - from[2]) * t;
      // goes up first, so that it clears the edge
      const rise = height > from[1] ? sin((t * PI) / 2) : 1 - cos((t * PI) / 2);
      this.y = from[1] + (height - from[1]) * rise + 4 * lift * t * (1 - t);
      this.gesture = { hip: 0.18 + (t - 0.5) * 0.06, chest: 0.2 + (0.5 - t) * 0.12 };
    }
    this.gesture = {};
    this.y = height;
    this.airborne = false;
    yield* this.hold('crouch', 0.12);
    this.poseName = 'stand';
  }
}
