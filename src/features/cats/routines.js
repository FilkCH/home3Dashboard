import { SPEED } from './cat.js';
import { approachOf, placeAtBowl } from './places.js';

const TURN = Math.PI * 2;
/** Distance between two cats of size 1 that play with each other, middle to middle. */
const PLAY_DISTANCE = 0.25;

/**
 * Everything cats do, as generator functions, see Cat.
 * `world` is the Cats feature: nav, perches, bowls, windows, ball, random(), otherThan(cat), isBedtime.
 */

const between = (world, from, to) => from + world.random() * (to - from);
const pick = (world, list) => list[Math.floor(world.random() * list.length)];

/** Chooses from { name: weight }. */
export function pickWeighted(random, weights) {
  let rest = random() * Object.values(weights).reduce((sum, v) => sum + v, 0);
  for (const [name, weight] of Object.entries(weights)) if ((rest -= weight) < 0) return name;
  return Object.keys(weights).at(-1);
}

/* ---- Getting around ---- */

/** Down from furniture, before going anywhere. */
export function* getDown(cat, world) {
  if (cat.y <= 0.03) {
    cat.y = 0;
    cat.perch = null;
    return;
  }
  const from = { x: cat.x, z: cat.z, height: cat.y };
  yield* cat.jump(approachOf(world.nav, from) || world.nav.nearest(cat.position) || cat.position, 0, 0.08);
  cat.perch = null;
}

function* goTo(cat, world, point, pace = SPEED.walk, until) {
  yield* getDown(cat, world);
  const other = world.otherThan(cat);
  const avoid = other && !other.speed && other.y < 0.03 ? [other.position] : [];
  yield* cat.follow(world.nav.path(cat.position, point, avoid), pace, until);
}

function* goToPerch(cat, world, perch, pace) {
  if (cat.perch?.id === perch.id) return;
  yield* goTo(cat, world, perch.approach, pace);
  // claimed on the way, so that the other cat takes another one
  if (world.otherThan(cat)?.perch?.id === perch.id) return;
  cat.perch = perch;
  if (perch.height > 0.03) yield* cat.jump([perch.x, perch.z], perch.height);
  yield* cat.turnTo(world.roomyHeading(cat, perch));
}

/** A free place to lie: next to the other sleeping cat if it likes, on furniture or on the floor. */
function choosePerch(cat, world, onFurniture = 0.75) {
  const taken = world.otherThan(cat)?.perch;
  const free = world.perches.filter(({ id }) => id !== taken?.id);
  if (!free.length || world.random() > onFurniture) return null;
  const nextToOther = taken && free.filter(({ x, z }) => Math.hypot(x - taken.x, z - taken.z) < 1);
  return pick(world, nextToOther?.length && world.random() < 0.4 ? nextToOther : free);
}

function* goToRestingPlace(cat, world, onFurniture) {
  const perch = choosePerch(cat, world, onFurniture);
  if (perch) yield* goToPerch(cat, world, perch);
  else {
    const point = world.nav.randomPoint(world.random, (p) => world.isRoomy(p));
    if (!point) return;
    yield* goTo(cat, world, point);
    yield* cat.turnTo(world.roomyHeading(cat, cat));
  }
}

/** Straight to bed, or to a place on the floor in a home without sofas and beds. */
function* goToNearestPerch(cat, world) {
  const taken = world.otherThan(cat)?.perch;
  const free = world.perches.filter(({ id }) => id !== taken?.id);
  const steps = ({ approach }) => {
    const way = world.nav.path(cat.position, approach) || [];
    return way.reduce(
      (sum, p, i) => (i ? sum + Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) : 0),
      0,
    );
  };
  const [nearest] = free.map((perch) => ({ perch, steps: steps(perch) })).sort((a, b) => a.steps - b.steps);
  if (nearest) yield* goToPerch(cat, world, nearest.perch, SPEED.trot);
  else yield* goToRestingPlace(cat, world, 0);
}

/* ---- A quiet day ---- */

function* stretch(cat) {
  yield* cat.hold('stretch', 1.6);
  yield* cat.hold('stand', 0.4);
}

const lookAround = (cat, world) => {
  let [next, yaw] = [0, 0];
  return (time) => {
    if (time >= next) [next, yaw] = [time + between(world, 1.2, 4), between(world, -0.9, 0.9)];
    cat.gesture = { headYaw: yaw };
  };
};

export function* nap(cat, world) {
  yield* goToRestingPlace(cat, world);
  yield* cat.rest('loaf', between(world, 3, 8), lookAround(cat, world));
  cat.gesture = {};
  yield* cat.rest(pick(world, ['curl', 'curl', 'sprawl', 'doze']), between(world, 35, 100));
  yield* cat.rest('loaf', 2);
  yield* stretch(cat);
}

/** Through the night, now and then in another position. */
export function* sleepUntilMorning(cat, world) {
  if (!cat.perch) yield* goToNearestPerch(cat, world);
  yield* cat.rest('loaf', 2);
  while (world.isBedtime)
    yield* cat.rest(pick(world, ['curl', 'curl', 'sprawl', 'doze']), between(world, 240, 900));
  yield* cat.rest('loaf', between(world, 2, 20));
  yield* stretch(cat);
}

export function* sit(cat, world) {
  if (world.random() < 0.5) yield* goToRestingPlace(cat, world, 0.4);
  yield* cat.rest(pick(world, ['sit', 'sit', 'loaf']), between(world, 8, 20), lookAround(cat, world));
}

export function* groom(cat, world) {
  yield* cat.rest('sit', 1.5);
  yield* cat.rest('groom', between(world, 6, 12), (time) => {
    const lick = Math.sin(time * 7);
    cat.gesture = { headPitch: -0.55 + lick * 0.22, paw: 0.95 + lick * 0.12 };
  });
}

export function* wander(cat, world) {
  for (let i = between(world, 1, 3.5); i > 0; i--) {
    const point = world.nav.randomPoint(world.random, (p) => world.isRoomy(p));
    if (!point) return;
    yield* goTo(cat, world, point, world.random() < 0.3 ? SPEED.trot : SPEED.walk);
    yield* cat.hold('stand', between(world, 0.4, 1.8), lookAround(cat, world));
    cat.gesture = {};
  }
}

export function* watchOutside(cat, world) {
  const window = pick(world, world.windows);
  if (!window) return;
  yield* goTo(cat, world, window.place);
  yield* cat.turnTo(window.heading);
  yield* cat.rest('sit', between(world, 12, 28), lookAround(cat, world));
}

function* useBowl(cat, world, bowl, seconds, speed) {
  const spot = bowl && placeAtBowl(world.nav, bowl, cat.size);
  if (!spot) return;
  yield* goTo(cat, world, spot.place);
  yield* cat.turnTo(spot.heading);
  yield* cat.hold('eat', seconds, (time) => {
    cat.gesture = { headPitch: -0.75 + 0.1 * Math.sin(time * speed) };
  });
  cat.gesture = {};
  yield* cat.hold('stand', 0.8);
}

export const eat = (cat, world) => useBowl(cat, world, world.bowls?.food, between(world, 7, 13), 9);
export const drink = (cat, world) => useBowl(cat, world, world.bowls?.water, between(world, 4, 8), 15);

/* ---- Playing alone ---- */

export function* playWithBall(cat, world) {
  const { ball } = world;
  for (let round = Math.round(between(world, 3, 6)); round > 0; round--) {
    const reached = () => cat.distanceTo([ball.x, ball.z]) < 0.34 * cat.size;
    for (let attempt = 0; attempt < 4 && !reached(); attempt++)
      yield* goTo(cat, world, [ball.x, ball.z], round % 2 ? SPEED.run : SPEED.trot, reached);
    if (!reached()) return;
    yield* cat.face([ball.x, ball.z], 'crouch');
    yield* wiggle(cat, between(world, 0.3, 1));
    yield* cat.hold('crouch', 0.16, () => (cat.gesture = { paw: 1, reach: 0.08 }));
    ball.kick();
    cat.gesture = {};
    yield* cat.hold('crouch', between(world, 0.2, 0.7));
  }
  yield* cat.rest('sit', between(world, 2, 5));
}

/** Getting ready to pounce. */
const wiggle = (cat, seconds) =>
  cat.hold('crouch', seconds, (time) => {
    cat.gesture = { bend: Math.sin(time * 17) * 0.22, hip: 0.15 };
  });

export function* zoomies(cat, world) {
  yield* getDown(cat, world);
  for (let i = 0; i < 3; i++) {
    const point = world.nav.randomPoint(world.random, (p) => {
      const distance = cat.distanceTo(p);
      return distance > 1.5 && distance < 5;
    });
    if (point) yield* goTo(cat, world, point, SPEED.run);
  }
  yield* cat.hold('crouch', 0.5);
}

function* chaseTail(cat, world) {
  yield* getDown(cat, world);
  const direction = world.random() < 0.5 ? 1 : -1;
  cat.gesture = { bend: 1.7 * direction, headYaw: 0.8 * direction, tailWrap: -1.6 * direction };
  for (let turned = 0; turned < TURN * 3;) {
    cat.poseName = 'walk';
    const seconds = yield;
    cat.speed = SPEED.trot;
    cat.heading += 7 * seconds * direction;
    turned += 7 * seconds;
  }
  cat.speed = 0;
  cat.gesture = {};
  // dizzy
  yield* cat.hold('sit', 1.6, (time) => (cat.gesture = { headYaw: Math.sin(time * 7) * 0.5, neck: 0.8 }));
}

function* rollOver(cat, world) {
  yield* getDown(cat, world);
  yield* cat.hold('loaf', 0.4);
  cat.motion.paddle = 1;
  yield* cat.hold('onBack', 4, (time) => {
    cat.gesture = { roll: Math.PI + Math.sin(time * 3.2) * 0.55, bend: Math.sin(time * 3.2) * 0.6 };
  });
  cat.motion.paddle = 0;
  cat.gesture = {};
  yield* cat.hold('stand', 0.6);
}

/** Straight up into the air with a thick tail, then away. */
function* startle(cat, world) {
  yield* cat.jump(cat.position, cat.y, 0.42);
  yield* cat.hold('arch', 1.3);
  yield* zoomies(cat, world);
}

function* pounce(cat, world) {
  yield* getDown(cat, world);
  for (let i = 0; i < 3; i++) {
    const target = world.nav.randomPoint(world.random, (p) => {
      const distance = cat.distanceTo(p);
      return distance > 0.6 && distance < 1.3 && world.nav.isClear(cat.position, p);
    });
    if (!target) break;
    yield* cat.face(target, 'crouch');
    yield* wiggle(cat, 0.7);
    cat.gesture = {};
    yield* cat.jump(target, 0, 0.3);
  }
}

const ANTICS = { startle, chaseTail, rollOver, pounce, zoomies };

/** After a touch: wakes up and does something funny. */
export function* antics(cat, world, name = pick(world, Object.keys(ANTICS))) {
  cat.poseName = cat.y > 0.03 ? 'loaf' : 'sit';
  yield* cat.wait(between(world, 0.15, 0.5));
  yield* ANTICS[name](cat, world);
  yield* cat.rest('sit', between(world, 1.5, 3), lookAround(cat, world));
}

/* ---- Playing together: two routines that watch each other ---- */

/** One runs, the other follows on the same way. They end up tumbling over each other. */
export function chase(world, runner, chaser) {
  const shared = { trail: [], over: false, meeting: null };
  return [run(), follow()];

  function* run() {
    yield* getDown(runner, world);
    // wait until the other one is close
    yield* runner.hold('crouch', 0.3);
    for (let time = 0; time < 9 && runner.distanceTo(chaser.position) > 1;) time += yield;
    for (let i = 0; i < 4; i++) {
      const point = world.nav.randomPoint(world.random, (p) => {
        const distance = runner.distanceTo(p);
        // away from the other one, not past it
        // the last place needs space for two
        const fits = i < 3 || world.isRoomy(p);
        return fits && distance > 2 && distance < 6 && chaser.distanceTo(p) > distance;
      });
      if (!point) continue;
      yield* goTo(runner, world, point, SPEED.run);
    }
    shared.over = true;
    yield* tumble(world, runner, chaser, shared, true);
  }

  function* follow() {
    yield* getDown(chaser, world);
    const isClose = () => chaser.distanceTo(runner.position) < 0.75;
    for (let time = 0; time < 40 && !(shared.over && isClose());) {
      if (isClose()) {
        chaser.poseName = 'crouch';
        time += yield;
        continue;
      }
      const started = chaser.time;
      // the way changes all the time, because the other one keeps running
      yield* chaser.follow(
        world.nav.path(chaser.position, runner.position),
        SPEED.run * 0.94,
        () => isClose() || chaser.time - started > 0.6,
      );
      time += Math.max(0.03, chaser.time - started);
      if (chaser.time === started) yield;
    }
    yield* tumble(world, chaser, runner, shared, false);
  }
}

/** One on its back, the other above it, and then the other way round. */
function* tumble(world, cat, other, shared, startsBelow) {
  shared.arrived = (shared.arrived || 0) + 1;
  cat.poseName = 'crouch';
  for (let time = 0; time < 6 && shared.arrived < 2;) time += yield;
  if (shared.arrived < 2 || cat.distanceTo(other.position) > 1.2) return;
  const distance = PLAY_DISTANCE * (cat.size + other.size);
  yield* cat.face(other.position, 'crouch');
  if (!startsBelow) yield* closeIn(cat, world, other, distance);
  else yield* cat.hold('crouch', 0.5);
  for (const below of [startsBelow, !startsBelow]) {
    cat.motion.paddle = below ? 1 : 0;
    yield* cat.hold(below ? 'onBack' : 'box', 2.6, (time) => {
      const swing = Math.sin(time * 9);
      cat.gesture = below
        ? { roll: Math.PI + Math.sin(time * 5) * 0.4, bend: 0.4 * Math.sin(time * 5) }
        : { paw: 0.6 + swing * 0.6, chest: 0.24 + swing * 0.035, headPitch: -0.5 };
    });
    cat.motion.paddle = 0;
    cat.gesture = {};
    yield* cat.hold('crouch', 0.5);
  }
  if (!world.isBedtime) yield* groom(cat, world);
}

/** The last steps up to the other cat, or back if it is too close. Looks at it afterwards. */
function* closeIn(cat, world, other, distance) {
  const start = cat.position;
  const away = cat.distanceTo(other.position);
  if (away < 0.01) return;
  const target = [0, 1].map((k) => other.position[k] + ((start[k] - other.position[k]) * distance) / away);
  if (away > distance) yield* cat.follow([start, target], SPEED.walk);
  else if (world.nav.isFree(...target)) yield* cat.stepBack(target);
  yield* cat.face(other.position, 'crouch');
}

/** They meet, sniff each other, and one washes the other. */
export function cuddle(world, host, guest) {
  const shared = { ready: false };
  return [wait(), visit()];

  function* wait() {
    yield* getDown(host, world);
    host.poseName = 'sit';
    for (let time = 0; time < 25 && !shared.ready;) time += yield;
    if (!shared.ready) return;
    yield* host.face(guest.position, 'sit');
    yield* host.rest('sit', 2.5);
    yield* host.rest('loaf', 9, () => (host.gesture = { headPitch: -0.2, eyes: 0.25 }));
  }

  function* visit() {
    yield* goTo(guest, world, host.position, SPEED.trot, () => guest.distanceTo(host.position) < 0.8);
    yield* guest.face(host.position);
    yield* closeIn(guest, world, host, 0.24 * (guest.size + host.size));
    shared.ready = true;
    yield* guest.hold('stand', 2.5, (time) => (guest.gesture = { neck: 0.5 + 0.1 * Math.sin(time * 4) }));
    yield* guest.rest('sit', 8, (time) => {
      guest.gesture = { neck: 0.35, headPitch: -0.45 + 0.2 * Math.sin(time * 6) };
    });
    guest.gesture = {};
  }
}
