import { expect, test } from '../dashboard.js';

/** A tablet with 2400 x 1600 pixels, at the display scalings Android may use. */
const WALL_TABLETS = [
  { deviceScaleFactor: 1, viewport: { width: 2400, height: 1600 } },
  { deviceScaleFactor: 1.5, viewport: { width: 1600, height: 1067 } },
  { deviceScaleFactor: 2, viewport: { width: 1200, height: 800 } },
];
const innerSize = (dashboard) =>
  dashboard.card((card) => {
    const { clientWidth, clientHeight } = card.shadowRoot.querySelector('.stage');
    return [clientWidth, clientHeight];
  });
const visibleLabels = '.room-label:not(.is-covered, [hidden])';

for (const screen of WALL_TABLETS)
  test.describe(`wall tablet with ${screen.viewport.width} CSS pixels`, () => {
    test.use({ ...screen, isMobile: true });

    test('looks the same at every scaling, with every pixel of the screen', async ({ dashboard, page }) => {
      await dashboard.open();
      expect(await innerSize(dashboard)).toEqual([1200, 800]);
      const stage = await dashboard.$('.stage').boundingBox();
      expect(Math.round(stage.width)).toBe(screen.viewport.width);
      expect(Math.round(stage.height)).toBe(screen.viewport.height);
      expect(await dashboard.card((card) => card.scene.renderer.canvas.width)).toBe(2400);
      expect(
        await page.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          document.documentElement.scrollHeight - innerHeight,
        ]),
      ).toEqual([0, 0]);
    });

    test('taps and drags hit the right place', async ({ dashboard, page }) => {
      await dashboard.open();
      await page.mouse.click(...(await dashboard.pointOn(10.2, -5.6)));
      await dashboard.wait(0.5);
      expect((await dashboard.lastCall())[2].entity_id).toEqual(['light.buro_buro']);

      await dashboard.click('[data-tool=arrange]');
      await dashboard.click('[data-room=buero]');
      const handle = dashboard.$('.handle.is-lamp').first();
      const before = await handle.boundingBox();
      const middle = [before.x + before.width / 2, before.y + before.height / 2];
      await dashboard.drag(middle, [-50, 0]);
      const after = await handle.boundingBox();
      expect(Math.abs(after.x - before.x + 50)).toBeLessThan(4);
      expect(Math.abs(after.y - before.y)).toBeLessThan(4);
    });
  });

for (const [width, height] of [
  [960, 640],
  [800, 533],
])
  test(`the home stays large on a screen of ${width} x ${height}`, async ({ dashboard, page }) => {
    await page.setViewportSize({ width, height });
    await dashboard.open();
    const [left] = await dashboard.pointOn(0, 0);
    const [right] = await dashboard.pointOn(12, -6);
    expect(right - left).toBeGreaterThan(width * 0.4);
    await expect(dashboard.$(visibleLabels)).toHaveCount(7);
  });

test.describe('computer with a mouse', () => {
  test.use({ hasTouch: false, viewport: { width: 1920, height: 1080 } });

  test('keeps its sizes on a large screen', async ({ dashboard }) => {
    await dashboard.open();
    expect(await innerSize(dashboard)).toEqual([1920, 1080]);
  });
});

test('a phone keeps its sizes', async ({ dashboard, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await dashboard.open();
  expect(await innerSize(dashboard)).toEqual([390, 844]);
});

test('turning on a slow device lowers the resolution, standing still is sharp again', async ({
  dashboard,
}) => {
  await dashboard.open();
  const canvasWidth = () => dashboard.card((card) => card.scene.renderer.canvas.width);
  await dashboard.card((card) => {
    card.scene.motionQuality.level = 2;
    card.scene.motionQuality.changedAt = performance.now();
    card.scene.moveCamera({ yaw: 2 });
  });
  await dashboard.page.clock.runFor(40);
  expect(await canvasWidth()).toBe(832);
  await dashboard.wait(3);
  expect(await canvasWidth()).toBe(1280);
});
