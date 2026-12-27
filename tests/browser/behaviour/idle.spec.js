import { readFileSync } from 'node:fs';
import { expect, test } from '../dashboard.js';

const { version } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'));

const isIdle = (dashboard) => dashboard.card((card) => card.idle.active);
const veil = (dashboard) =>
  dashboard.$('.night-veil').evaluate((element) => getComputedStyle(element).opacity);

test('idle ten seconds after the last touch, the first touch only wakes', async ({ dashboard }) => {
  await dashboard.open({ config: { idle_seconds: 10 } });
  await dashboard.page.mouse.click(700, 60);
  await dashboard.wait(9);
  expect(await isIdle(dashboard)).toBe(false);
  await dashboard.wait(2);
  expect(await isIdle(dashboard)).toBe(true);
  await expect(dashboard.label('Büro').locator('.rocker')).toBeHidden();
  await expect(dashboard.label('Büro').locator('.climate')).toBeVisible();

  const spot = await dashboard.pointOn(1.6, 4.6);
  await dashboard.page.touchscreen.tap(...spot);
  await dashboard.wait(1);
  expect(await isIdle(dashboard)).toBe(false);
  expect(await dashboard.calls()).toEqual([]);
  await dashboard.page.touchscreen.tap(...spot);
  await dashboard.wait(1);
  expect(await dashboard.calls()).toHaveLength(1);
});

test('the sun preview stays while the finger is down and ends when idle', async ({ dashboard }) => {
  await dashboard.open({ config: { idle_seconds: 10 } });
  const box = await dashboard.$('.sun-path').boundingBox();
  await dashboard.drag([box.x + 150, box.y + 30], [30, 0], { release: false });
  await dashboard.wait(25);
  await expect(dashboard.$('.sun-path p')).toContainText('Preview');
  await dashboard.page.mouse.up();
  await dashboard.wait(9);
  await expect(dashboard.$('.sun-path p')).toContainText('Preview');
  await dashboard.wait(2);
  await expect(dashboard.$('.sun-path p')).toContainText('of daylight');
});

test('darker at night only when idle, bright again in the morning', async ({ dashboard }) => {
  await dashboard.open({ time: '2026-12-27T01:00:00', config: { idle_seconds: 10 } });
  expect(await veil(dashboard)).toBe('0');
  await dashboard.wait(12);
  await expect.poll(() => veil(dashboard)).toBe('0.5');
  await expect(dashboard.$('.weather')).toBeVisible();
  await dashboard.setTime('2026-12-27T07:00:00');
  await expect.poll(() => veil(dashboard)).toBe('0');
});

test('near black at night with a high dim, only the clock stays', async ({ dashboard }) => {
  const night = { dim: 0.95 };
  await dashboard.open({ time: '2026-12-27T01:00:00', config: { idle_seconds: 10, night } });
  await dashboard.wait(12);
  await expect.poll(() => veil(dashboard)).toBe('0.95');
  await expect(dashboard.$('.weather')).toBeHidden();
  await expect(dashboard.$('time')).toBeVisible();
});

test('arrange mode ends by itself, but much later than everything else', async ({ dashboard }) => {
  await dashboard.open({ config: { idle_seconds: 10 } });
  await dashboard.click('[data-tool=arrange]');
  await dashboard.wait(280);
  await expect(dashboard.$('.arrange-bar')).toBeVisible();
  await dashboard.click('[data-room=buero]');
  await dashboard.$('.handle.is-lamp').first().press('ArrowRight');
  await dashboard.wait(290);
  await expect(dashboard.$('.arrange-bar')).toBeVisible();
  await dashboard.wait(15);
  await expect(dashboard.$('.arrange-bar')).toBeHidden();
  expect(await dashboard.card((card) => card.idle.active)).toBe(true);
  expect(Object.keys(await dashboard.card((card) => card.home.layout.pos))).toHaveLength(1);
});

test('after arranging, the dashboard goes idle as usual', async ({ dashboard }) => {
  await dashboard.open({ config: { idle_seconds: 10 } });
  await dashboard.click('[data-tool=arrange]');
  await dashboard.click('[data-arrange=done]');
  await dashboard.wait(11);
  expect(await dashboard.card((card) => card.idle.active)).toBe(true);
});

test('shows its version', async ({ dashboard }) => {
  await dashboard.open();
  await expect(dashboard.$('.version')).toHaveText(version);
});
