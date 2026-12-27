import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stageScale } from '../../src/features/viewport/stage-scale.js';

const tablet = { narrow: false, touch: true };
const computer = { narrow: false, touch: false };

test('large tablets show everything larger', () => {
  assert.equal(stageScale(2400, 1600, tablet), 2);
  assert.equal(stageScale(1800, 1000, tablet), 1.25);
  assert.equal(stageScale(1200, 800, tablet), 1);
});

test('computers with a mouse keep their size', () => {
  assert.equal(stageScale(2400, 1600, computer), 1);
});

test('small landscape screens shrink a little, but stay usable with fingers', () => {
  assert.equal(stageScale(954, 660, computer), 0.9);
  assert.equal(stageScale(848, 600, tablet), 0.8);
  assert.equal(stageScale(844, 390, tablet), 0.75);
});

test('phones and upright tablets keep their size', () => {
  assert.equal(stageScale(390, 844, { narrow: true, touch: true }), 1);
  assert.equal(stageScale(740, 360, { narrow: true, touch: true }), 1);
  assert.equal(stageScale(1600, 2400, tablet), 1);
});
