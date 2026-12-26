import { expect, test } from '../dashboard.js';

const label = (dashboard) => dashboard.$('.sun-moon').getAttribute('aria-label');

test('sun by day, moon with its phase by night', async ({ dashboard }) => {
  await dashboard.open();
  expect(await label(dashboard)).toBe('Sun');
  await dashboard.setTime('2026-12-24T02:28:00');
  expect(await label(dashboard)).toBe('Full moon, 100 % lit');
  await dashboard.setTime('2026-12-17T22:00:00');
  expect(await label(dashboard)).toMatch(/^First quarter/);
});

test('follows the preview of the sun path', async ({ dashboard }) => {
  await dashboard.open();
  const box = await dashboard.$('.sun-path').boundingBox();
  await dashboard.drag([box.x + 150, box.y + 30], [110, 0], { release: false });
  expect(await label(dashboard)).toMatch(/lit$/);
});

test('makes room for the panel and can be switched off', async ({ dashboard }) => {
  await dashboard.open();
  await expect(dashboard.$('.sun-moon')).toBeVisible();
  await dashboard.click(dashboard.label('Büro').locator('.room-info'));
  await expect(dashboard.$('.sun-moon')).toBeHidden();
  await dashboard.card((card) => {
    card.roomPanel.close();
    card.setConfig({ sun_moon: false });
    card.tick();
  });
  await expect(dashboard.$('.sun-moon')).toBeHidden();
});
