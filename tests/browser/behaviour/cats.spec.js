import { expect, test } from '../dashboard.js';

// the other tests ask for reduced motion, which keeps the cats still
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'no-preference' }));

const cats = (dashboard) =>
  dashboard.card((card) => card.cats.cats.map(({ x, z, resting, asleep }) => ({ x, z, resting, asleep })));
/** Both cats lie down at once, so that a test does not depend on chance. */
const layDown = (dashboard) =>
  dashboard.card((card) => {
    for (const cat of card.cats.cats) cat.start(cat.rest('curl', 1000));
  });

test('a touch wakes the cats and still does what it is meant for', async ({ dashboard }) => {
  await dashboard.open();
  await layDown(dashboard);
  await dashboard.wait(1);
  expect((await cats(dashboard)).every((cat) => cat.asleep)).toBe(true);

  await dashboard.page.touchscreen.tap(...(await dashboard.pointOn(1.6, 4.6)));
  await dashboard.wait(0.5);
  expect((await cats(dashboard)).some((cat) => cat.asleep)).toBe(false);
  expect(await dashboard.calls()).toHaveLength(1);
});

test('a touch on the dimmed screen at night wakes them too, then they sleep again', async ({ dashboard }) => {
  await dashboard.open({ time: '2026-12-27T01:00:00', config: { idle_seconds: 10 } });
  await dashboard.wait(12);
  expect((await cats(dashboard)).every((cat) => cat.resting)).toBe(true);
  await dashboard.page.touchscreen.tap(...(await dashboard.pointOn(1.6, 4.6)));
  await dashboard.wait(0.5);
  expect((await cats(dashboard)).some((cat) => cat.asleep)).toBe(false);
  await dashboard.wait(60); // enough for every way to bed, see the unit test
  expect((await cats(dashboard)).every((cat) => cat.asleep)).toBe(true);
});

test('drawing only around the cats gives the same picture as drawing everything', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.card((card) => card.cats.playTogether('chase'));
  for (let i = 0; i < 4; i++) {
    await dashboard.wait(1.7);
    // in one go, because the clock keeps running and the sun must not move between the two pictures
    const same = await dashboard.card((card) => {
      const { renderer } = card.scene;
      clearTimeout(card.cats.timer);
      renderer.drawMoving();
      const small = renderer.canvas.toDataURL();
      renderer.draw();
      return renderer.canvas.toDataURL() === small;
    });
    expect(same).toBe(true);
    await dashboard.card((card) => card.cats.connect());
  }
});

test('the whole home is not drawn again while only the cats move', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.card((card) => {
    const { renderer } = card.scene;
    window.full = window.small = 0;
    const { draw, drawMoving } = renderer;
    renderer.draw = () => (window.full++, draw.call(renderer));
    renderer.drawMoving = () => (window.small++, drawMoving.call(renderer));
    card.cats.playTogether('chase');
  });
  await dashboard.wait(3);
  const [full, small] = await dashboard.page.evaluate(() => [window.full, window.small]);
  expect(small).toBeGreaterThan(50);
  expect(full).toBeLessThan(3);
});

test('news from Home Assistant do not disturb them', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.setStates({ 'light.buro_pilzlampe': 'off', 'weather.home': 'rainy' });
  await dashboard.wait(2);
  for (const { x, z } of await cats(dashboard)) expect(Number.isFinite(x + z)).toBe(true);
});

test('they pause behind the details page', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.click('.details-handle');
  await dashboard.wait(1);
  const time = () => dashboard.card((card) => card.cats.cats[0].time);
  const before = await time();
  await dashboard.wait(5);
  expect(await time()).toBe(before);
  await dashboard.click('.details-back');
  await dashboard.wait(2);
  expect(await time()).toBeGreaterThan(before);
});

test('they stay still with reduced motion, and can be switched off', async ({ dashboard, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await dashboard.open();
  const before = await cats(dashboard);
  await dashboard.wait(30);
  expect(await cats(dashboard)).toEqual(before);
});

test('cats: false', async ({ dashboard }) => {
  await dashboard.open({ config: { cats: false } });
  expect(await cats(dashboard)).toEqual([]);
  expect(await dashboard.card((card) => card.home.furniture.some(({ id }) => id === 'bowls'))).toBe(false);
});
