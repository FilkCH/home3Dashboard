import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HomeModel } from '../../src/core/home-model.js';
import { joinOverlapping } from '../../src/engine/areas.js';
import { Cats } from '../../src/features/cats/cats.js';
import { NavMap } from '../../src/features/cats/nav-map.js';

const STEP = 1 / 30;
globalThis.matchMedia = () => ({ matches: false });

/** The same sequence on every run. */
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** The cats without a picture. */
function create({ time = '2026-12-26T12:00:00', seed = 1, config = {} } = {}) {
  const home = new HomeModel({}, config, 'en');
  const stage = { addEventListener() {}, classList: { contains: () => false } };
  const card = {
    config,
    home,
    clock: new Date(time),
    now: () => card.clock,
    scene: { renderer: { setModel() {} }, requestSmallFrame() {} },
    shadowRoot: { querySelector: () => stage },
    idle: { active: false },
    arrange: { active: false },
  };
  const cats = new Cats(card);
  cats.random = seeded(seed);
  cats.init();
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += STEP) {
      cats.live(STEP);
      each(t);
    }
  };
  return { cats, card, home, run };
}

test('every room indoors can be reached, the balcony cannot', () => {
  const nav = new NavMap(new HomeModel({}, {}, 'en'));
  const livingRoom = [5.8, 0.6];
  for (const room of [
    [9, -5],
    [8, -3],
    [4.5, -4],
    [5.8, -1.2],
    [4, -1.2],
    [4, -5.6],
    [6.5, -6],
  ])
    // prettier-ignore
    assert.ok(nav.path(livingRoom, room), `way to ${room}`);
  assert.equal(nav.isFree(7, 6), false);
});

test('ways lead around walls and furniture', () => {
  const nav = new NavMap(new HomeModel({}, {}, 'en'));
  const way = nav.path([1.3, 4.5], [8, -3]);
  assert.ok(way.length > 2);
  for (let i = 1; i < way.length; i++) assert.ok(nav.isClear(way[i - 1], way[i]));
});

test('an afternoon: the cats do everything, and never walk through walls or furniture', () => {
  const { cats, run } = create();
  const seen = new Set();
  let blocked = 0;
  let steps = 0;
  run(3 * 3600, () => {
    for (const cat of cats.cats) {
      seen.add(cat.lastRoutine).add(cat.poseName);
      assert.ok(Object.values(cat.pose).every(Number.isFinite) && Number.isFinite(cat.x + cat.y + cat.z));
      if (cat.y > 0 || cat.airborne) continue;
      steps++;
      if (!cats.nav.isFree(...cat.position)) blocked++;
    }
  });
  for (const name of [
    'nap',
    'sit',
    'groom',
    'wander',
    'watchOutside',
    'eat',
    'drink',
    'playWithBall',
    'zoomies',
    'together',
  ])
    // prettier-ignore
    assert.ok(seen.has(name), name);
  for (const pose of ['curl', 'eat', 'onBack', 'box', 'run', 'leap']) assert.ok(seen.has(pose), pose);
  // rounding a corner may touch the edge of the free space, which has a margin
  assert.ok(blocked / steps < 0.01, `${blocked} of ${steps}`);
});

test('they never lie on the same place', () => {
  const { cats, run } = create({ seed: 5 });
  run(3600, () => {
    const [a, b] = cats.cats;
    if (a.asleep && b.asleep) assert.ok(a.distanceTo(b.position) > 0.3);
  });
});

test('asleep from midnight to six', () => {
  const { cats, card, run } = create({ time: '2026-12-26T23:50:00', seed: 3 });
  run(60);
  card.clock = new Date('2026-12-27T00:00:00');
  run(300);
  run(1800, () => assert.ok(cats.cats.every((cat) => cat.resting)));
  assert.ok(cats.cats.every((cat) => cat.asleep));
  card.clock = new Date('2026-12-27T06:00:00');
  run(1000);
  assert.ok(cats.cats.some((cat) => cat.lastRoutine));
});

test('the hours of sleep can be changed', () => {
  const config = { cats: { sleep_from: '22:00' } };
  assert.equal(create({ time: '2026-12-26T22:30:00', config }).cats.isBedtime, true);
  assert.equal(create({ time: '2026-12-26T22:30:00' }).cats.isBedtime, false);
});

test('a touch wakes them at night, a little later they sleep again', () => {
  for (let seed = 1; seed < 60; seed++) {
    const { cats, run } = create({ time: '2026-12-27T02:00:00', seed });
    run(20);
    assert.ok(cats.cats.every((cat) => cat.asleep));
    cats.wakeUp();
    cats.disconnect(); // time only passes in run()
    run(0.2);
    assert.ok(cats.cats.every((cat) => !cat.asleep));
    let calmAfter = 0;
    run(120, (t) => {
      if (!cats.cats.every((cat) => cat.asleep)) calmAfter = t;
    });
    assert.ok(calmAfter > 4 && calmAfter < 50, `seed ${seed}: ${calmAfter} seconds`);
  }
});

test('a touch leaves cats alone that are busy', () => {
  const { cats, run } = create();
  cats.playTogether('chase');
  run(3);
  const routines = cats.cats.map((cat) => cat.routine);
  cats.wakeUp();
  cats.disconnect(); // time only passes in run()
  run(0.1);
  assert.deepEqual(
    cats.cats.map((cat) => cat.routine),
    routines,
  );
});

test('when the bed is removed, the sleeping cat lands on the floor', () => {
  const { cats, home, run } = create({ time: '2026-12-27T02:00:00' });
  run(5);
  home.furniture = home.furniture.filter((item) => item.type === 'bowls');
  const { setTimeout: original } = globalThis;
  globalThis.setTimeout = (callback) => callback();
  cats.layoutChanged();
  globalThis.setTimeout = original;
  run(60);
  for (const cat of cats.cats) {
    assert.equal(cat.y, 0);
    assert.ok(cats.nav.isFree(...cat.position));
    assert.ok(cat.asleep);
  }
});

test('without cats nothing runs', () => {
  const { cats } = create({ config: { cats: false } });
  assert.equal(cats.cats.length, 0);
  cats.connect();
  cats.layoutChanged();
  assert.equal(cats.timer, undefined);
});

test('areas that touch are drawn once', () => {
  assert.deepEqual(
    joinOverlapping([
      [0, 0, 10, 10],
      [20, 20, 30, 30],
      [5, 5, 22, 22],
      [50, 50, 50, 60],
    ]),
    [[0, 0, 30, 30]],
  );
});
