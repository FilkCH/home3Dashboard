import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HomeModel } from '../../src/core/home-model.js';
import { mergeLayouts, sameLayout } from '../../src/core/merge-layouts.js';

const home = new HomeModel({}, {}, 'en');
const chair = (id, w = 0.5) => ({ id, type: 'chair', room: 'buero', u: 0.5, v: 0.5, w, d: 0.5, rot: 0 });
const merge = (base, local, saved) => mergeLayouts(home.snapshot(base), home.snapshot(local), saved);
const ids = (layout) => layout.furn.map((item) => item.id);

test('moves of different items are both kept, for the same item this device wins', () => {
  const base = { pos: { a: [0, 0, 0], b: [0, 0, 0], c: [0, 0, 0] } };
  const local = { pos: { ...base.pos, a: [1, 1, 0], c: [1, 1, 0] } };
  const saved = { pos: { ...base.pos, b: [0.5, 0.5, 0], c: [0.5, 0.5, 0] } };
  assert.deepEqual(merge(base, local, saved).pos, { a: [1, 1, 0], b: [0.5, 0.5, 0], c: [1, 1, 0] });
});

test('removed positions stay removed, on either device', () => {
  const base = { pos: { a: [0, 0, 0], b: [0, 0, 0], c: [0, 0, 0] } };
  const local = { pos: { b: [0, 0, 0], c: [0, 0, 0] } };
  const saved = { pos: { a: [0, 0, 0], c: [0, 0, 0] } };
  assert.deepEqual(merge(base, local, saved).pos, { c: [0, 0, 0] });
});

test('furniture added, resized and removed on two devices is combined', () => {
  const base = { pos: {}, furn: [chair('a'), chair('b'), chair('c')] };
  const local = { pos: {}, furn: [chair('a', 0.8), chair('b'), chair('mine')] };
  const saved = { pos: {}, furn: [chair('a'), chair('c'), chair('theirs')] };
  const merged = merge(base, local, saved);
  assert.deepEqual(ids(merged), ['a', 'theirs', 'mine']);
  assert.equal(merged.furn[0].w, 0.8);
});

test('the first own furniture on both devices keeps the default furniture', () => {
  const defaults = home.snapshot({ pos: {} }).furn;
  const local = { pos: {}, furn: [...defaults, chair('mine')] };
  const saved = { pos: {}, furn: [...defaults, chair('theirs')] };
  assert.deepEqual(ids(merge({ pos: {} }, local, saved)), [...ids({ furn: defaults }), 'theirs', 'mine']);
});

test('without own furniture the default list is not saved', () => {
  assert.deepEqual(merge({ pos: {} }, { pos: { a: [1, 1, 0] } }, { pos: {} }), {
    swap: false,
    pos: { a: [1, 1, 0] },
  });
});

test('swapped rooms and sensors of different rooms are combined', () => {
  const base = { swap: false, pos: {}, clim: { flur: { t: 'sensor.a', c: 'sensor.b' } } };
  const local = { ...base, clim: { flur: { t: undefined, c: 'sensor.b' }, bad: { t: '-' } } };
  const saved = { ...base, swap: true, clim: { flur: { t: 'sensor.a', c: 'sensor.new' } } };
  const merged = merge(base, local, saved);
  assert.equal(merged.swap, true);
  assert.deepEqual(merged.clim, { flur: { c: 'sensor.new' }, bad: { t: '-' } });
});

test('furniture of a type this version does not know is kept', () => {
  const base = { pos: {}, furn: [chair('a'), { id: 'new', type: 'from_a_newer_version', room: 'buero' }] };
  const local = { pos: {}, furn: [chair('a'), chair('mine')] };
  assert.deepEqual(ids(merge(base, local, base)), ['a', 'new', 'mine']);
});

test('the order of entries does not count as a change', () => {
  const a = home.snapshot({ pos: { a: [0, 0, 0], b: [1, 1, 0] }, furn: [chair('a'), chair('b')] });
  const b = home.snapshot({ pos: { b: [1, 1, 0], a: [0, 0, 0] }, furn: [chair('b'), chair('a')] });
  assert.ok(sameLayout(a, b));
  assert.ok(!sameLayout(a, { ...b, swap: true }));
});
