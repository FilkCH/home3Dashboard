import { CATS } from '#apartment';
import { detailsOf } from '../../config.js';
import { Feature } from '../../core/feature.js';
import { BALL_RADIUS, CatMesh } from '../../engine/models/cat.js';
import { isBetween, toMinutes } from '../night/night.js';
import { Cat } from './cat.js';
import { NavMap } from './nav-map.js';
import { findBowls, findPerches, findWindows } from './places.js';
import * as routines from './routines.js';

const DEFAULTS = { sleep_from: '00:00', sleep_to: '06:00' };
/** Pictures per second, as few as it takes. */
const PACE = { moving: 30, resting: 12, asleep: 4, asleepAtNight: 1 };
/** How often to look whether there is something to do again, while nobody can see the cats. */
const HIDDEN_PAUSE = 500;
/** Longest step at once in seconds. After a pause the cats simply go on where they were. */
const LONGEST_STEP = 0.1;
const LONGEST_SLEEPING_STEP = 1.2;
const LAYOUT_DELAY = 300;

/** What a cat likes to do by day, and how much. */
const LIKES = { nap: 3, sit: 2.5, groom: 1.5, wander: 3.5, watchOutside: 1.5, eat: 1.2, drink: 1, playWithBall: 2, zoomies: 1, together: 2.5 }; // prettier-ignore

/** Two cats that live in the 3D view. They only draw their own surroundings again, not the whole home. */
export class Cats extends Feature {
  constructor(card) {
    super(card);
    this.random = Math.random;
    this.cats = [];
    this.mesh = new CatMesh();
    this.shadows = new CatMesh();
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
  }

  init() {
    if (this.config.cats === false || !this.scene.renderer) return;
    this.cats = CATS.map((look) => new Cat(look, () => this.random()));
    this.#learnLayout();
    this.#createBall();
    this.#settle();
    this.#show();
    // before the dashboard itself handles the touch, and without taking it away
    this.$('.stage').addEventListener('pointerdown', (event) => this.#touched(event), { capture: true });
  }

  connect() {
    if (!this.cats.length) return;
    this.lastStep = performance.now();
    this.#schedule(0);
  }

  disconnect() {
    clearTimeout(this.timer);
    clearTimeout(this.layoutTimer);
  }

  /** Without movement the cats only change places between day and night. */
  tick() {
    if (!this.cats.length || !this.calm.matches || this.settledAtBedtime === this.isBedtime) return;
    this.#settle();
    this.#show();
    this.scene.requestSmallFrame();
  }

  get isBedtime() {
    const { sleep_from, sleep_to } = { ...DEFAULTS, ...detailsOf(this.config.cats) };
    const now = this.card.now();
    return isBetween(now.getHours() * 60 + now.getMinutes(), toMinutes(sleep_from), toMinutes(sleep_to));
  }

  otherThan(cat) {
    return this.cats.find((other) => other !== cat);
  }

  /** Enough space to lie down, so not in a doorway. */
  isRoomy([x, z]) {
    const around = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 4);
    return around.every((angle) => this.nav.isFree(x + Math.cos(angle) * 0.4, z + Math.sin(angle) * 0.4));
  }

  /** A direction to lie in at this place, without the tail in a backrest or the nose in a wall. */
  roomyHeading(cat, { x, z, height = 0 }) {
    const fits = (heading) =>
      [0.4, -0.5].every((reach) => {
        const [dx, dz] = [Math.cos(heading), Math.sin(heading)].map((v) => v * reach * cat.size);
        return this.nav.canJump([x, z], [x + dx, z + dz], height);
      });
    const headings = Array.from({ length: 12 }, () => this.random() * Math.PI * 2);
    return headings.find(fits) ?? headings[0];
  }

  /* ---- The home ---- */

  /** Call after lamps or furniture moved. While something is dragged, the cats wait for the end. */
  layoutChanged() {
    if (!this.cats.length) return;
    clearTimeout(this.layoutTimer);
    this.layoutTimer = setTimeout(() => {
      this.#learnLayout();
      for (const cat of this.cats) this.#findFooting(cat);
      if (!this.nav.isFree(this.ball.x, this.ball.z))
        [this.ball.x, this.ball.z] = this.nav.nearest([this.ball.x, this.ball.z]) || [
          this.ball.x,
          this.ball.z,
        ];
      this.#show();
      this.scene.requestSmallFrame();
    }, LAYOUT_DELAY);
  }

  #learnLayout() {
    this.nav = new NavMap(this.home);
    this.perches = findPerches(this.home, this.nav);
    this.windows = findWindows(this.nav);
    this.bowls = findBowls(this.home);
  }

  /** The sofa below a cat may be gone, or a table may stand where it was. */
  #findFooting(cat) {
    const same = ({ x, z, height }) => Math.hypot(x - cat.x, z - cat.z) < 0.02 && height === cat.y;
    const perch = this.perches.find(same);
    if (cat.perch && perch) {
      cat.perch = perch;
      return;
    }
    if (!cat.perch && !cat.isBusy) return;
    cat.airborne = false;
    const [x, z] = this.nav.nearest(cat.position) || cat.position;
    if (cat.y > 0 || !this.nav.isFree(...cat.position)) Object.assign(cat, { x, z });
    Object.assign(cat, { y: 0, perch: null });
    cat.start(null);
  }

  #createBall() {
    const [x, z] = this.nav.randomPoint(this.random, (p) => this.isRoomy(p)) || [0, 0];
    this.ball = { x, y: 0, z, way: null, kick: () => this.#kickBall() };
  }

  #kickBall() {
    const { ball } = this;
    const from = [ball.x, ball.z];
    const to = this.nav.randomPoint(this.random, (p) => {
      const distance = Math.hypot(p[0] - ball.x, p[1] - ball.z);
      return distance > 0.7 && distance < 2.8 && this.nav.isClear(from, p);
    });
    if (to)
      ball.way = { from, to, time: 0, duration: 0.7 + Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.35 };
  }

  #rollBall(seconds) {
    const { ball } = this;
    if (!ball.way) return;
    const { way } = ball;
    way.time = Math.min(way.duration, way.time + seconds);
    const t = way.time / way.duration;
    const gone = 1 - (1 - t) ** 2;
    [ball.x, ball.z] = [0, 1].map((k) => way.from[k] + (way.to[k] - way.from[k]) * gone);
    ball.y = Math.abs(Math.sin(t * Math.PI * 3)) * 0.12 * (1 - t) ** 2;
    if (t === 1) ball.way = null;
  }

  /* ---- What the cats do ---- */

  /** Puts the cats somewhere at once: asleep at night, otherwise as if they had been there all the time. */
  #settle() {
    this.settledAtBedtime = this.isBedtime;
    const perches = [...this.perches].sort(() => this.random() - 0.5);
    this.cats.forEach((cat, i) => {
      const perch = perches[i];
      const pose = this.isBedtime ? 'curl' : i ? 'sit' : 'loaf';
      const point = perch
        ? [perch.x, perch.z]
        : this.nav.randomPoint(this.random, (p) => this.isRoomy(p)) || cat.position;
      const heading = this.roomyHeading(cat, perch || { x: point[0], z: point[1] });
      cat.place(...point, { perch, pose, heading });
    });
  }

  #chooseRoutine(cat) {
    if (this.isBedtime) {
      cat.start(routines.sleepUntilMorning(cat, this));
      return;
    }
    const other = this.otherThan(cat);
    const { together, ...alone } = LIKES;
    const likes = other?.resting && !other.airborne ? { ...alone, together } : alone;
    delete likes[cat.lastRoutine]; // something else than before
    const name = routines.pickWeighted(this.random, likes);
    cat.lastRoutine = name;
    if (name === 'together') this.playTogether(this.random() < 0.7 ? 'chase' : 'cuddle', cat);
    else cat.start(routines[name](cat, this));
  }

  /** @param {'chase' | 'cuddle'} game */
  playTogether(game = 'chase', cat = this.cats[0]) {
    const other = this.otherThan(cat);
    const both = [other, cat]; // the one that was resting runs away, or stays where it is
    routines[game](this, ...both).forEach((routine, i) => both[i].start(routine));
  }

  #touched(event) {
    const elsewhere = event.composedPath().some((node) => node.classList?.contains('details'));
    if (elsewhere || this.card.arrange.active || this.calm.matches) return;
    this.wakeUp();
  }

  /** Cats that sleep or idle do something funny for a few seconds. */
  wakeUp() {
    const resting = this.cats.filter((cat) => cat.resting && !cat.airborne);
    if (!resting.length) return;
    if (resting.length === 2 && this.random() < 0.3) this.playTogether('chase', resting[0]);
    else for (const cat of resting) cat.start(routines.antics(cat, this));
    this.#schedule(0);
  }

  /* ---- Drawing ---- */

  #schedule(delay) {
    clearTimeout(this.timer);
    if (this.calm.matches && delay === 0) delay = HIDDEN_PAUSE;
    this.timer = setTimeout(() => this.#step(), delay);
  }

  /** The details page covers the picture, or the night is near black. */
  get #hidden() {
    return this.scene.paused || document.hidden || (this.card.idle.active && this.#stageHas('near-black'));
  }

  #stageHas(name) {
    return this.$('.stage').classList.contains(name);
  }

  #step() {
    const now = performance.now();
    const elapsed = (now - this.lastStep) / 1000;
    this.lastStep = now;
    if (this.#hidden || this.calm.matches) {
      this.#schedule(HIDDEN_PAUSE);
      return;
    }
    const allAsleep = this.cats.every((cat) => cat.asleep);
    this.live(Math.min(elapsed, allAsleep ? LONGEST_SLEEPING_STEP : LONGEST_STEP));
    this.#show();
    this.scene.requestSmallFrame();
    this.#schedule(1000 / this.#pace);
  }

  get #pace() {
    if (this.ball.way || this.cats.some((cat) => !cat.resting)) return PACE.moving;
    if (this.cats.some((cat) => !cat.asleep)) return PACE.resting;
    return this.card.idle.active && this.#stageHas('night') ? PACE.asleepAtNight : PACE.asleep;
  }

  /** Lets some time pass for the cats. */
  live(seconds) {
    for (const cat of this.cats) {
      if (!cat.isBusy) this.#chooseRoutine(cat);
      cat.update(seconds);
    }
    this.#rollBall(seconds);
  }

  /** Hands the cats to the renderer. They appear with the next picture. */
  #show() {
    const { mesh, shadows, ball } = this;
    mesh.reset();
    shadows.reset();
    const bounds = this.cats.map((cat) => {
      const pose = cat.shownPose;
      const body = mesh.addCat(cat, pose, cat.motion);
      // a curled up cat is round
      const round = Math.min(1, Math.abs(pose.bend) / 2.5);
      const ground = cat.airborne ? 0 : cat.y;
      const strength = 0.6 / (1 + Math.max(0, cat.y - ground) * 3);
      const shadow = shadows.addShadow(
        cat,
        ground,
        (0.26 - 0.06 * round) * cat.size,
        (0.12 + 0.08 * round) * cat.size,
        strength,
      );
      return joinBoxes(body, shadow);
    });
    const toy = mesh.addBall(ball);
    bounds.push(joinBoxes(toy, shadows.addShadow(ball, 0, BALL_RADIUS * 1.3, BALL_RADIUS * 1.3, 0.5)));
    const { renderer } = this.scene;
    renderer.setModel('cats', mesh.vertices);
    renderer.setModel('catShadows', shadows.vertices);
    renderer.movingBounds = bounds;
  }
}

const joinBoxes = (a, b) => a.map((v, i) => (i < 3 ? Math.min(v, b[i]) : Math.max(v, b[i])));
