import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MotionQuality } from '../../src/scene/motion-quality.js';

/** Moves the view for some frames and returns the last share of the resolution and the time. */
function move(quality, start, interval, frames = 60) {
  let now = start;
  let share;
  for (let i = 0; i < frames; i++) share = quality.nextFrame((now += interval));
  return [share, now];
}

test('a fast device keeps the full resolution', () => {
  assert.equal(move(new MotionQuality(), 0, 16.7, 1000)[0], 1);
  assert.equal(move(new MotionQuality(), 0, 8.3, 1000)[0], 1);
});

test('a slow device gets fewer pixels, but never less than half', () => {
  assert.equal(move(new MotionQuality(), 0, 40, 11)[0], 0.8);
  assert.equal(move(new MotionQuality(), 0, 40, 500)[0], 0.5);
});

test('lowers only as far as needed and remembers it for the next movement', () => {
  const quality = new MotionQuality();
  const [, now] = move(quality, 0, 40, 11);
  assert.equal(move(quality, now, 18)[0], 0.8);
  assert.equal(move(quality, now + 5000, 18)[0], 0.8);
});

test('tries a sharper picture again after a minute', () => {
  const quality = new MotionQuality();
  const [, now] = move(quality, 0, 40, 11);
  assert.equal(move(quality, now + 70000, 18)[0], 1);
});

test('pauses between movements are not slow frames', () => {
  const quality = new MotionQuality();
  for (let i = 0; i < 50; i++) assert.equal(quality.nextFrame(i * 2000), 1);
  let now = 200000;
  for (let i = 0; i < 100; i++) assert.equal(quality.nextFrame((now += i % 5 ? 17 : 400)), 1);
});
