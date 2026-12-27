import { expect, test } from '../dashboard.js';

const shown = (dashboard) =>
  dashboard
    .$('.effect.is-on')
    .evaluateAll((layers) => [...new Set(layers.map((layer) => layer.classList[1]))]);

test('the background follows the weather', async ({ dashboard }) => {
  await dashboard.open();
  expect(await shown(dashboard)).toEqual([]);
  await dashboard.setStates({ 'weather.home': 'rainy' });
  expect(await shown(dashboard)).toEqual(['haze', 'clouds', 'rain']);
  await dashboard.setStates({ 'weather.home': 'fog' });
  expect(await shown(dashboard)).toEqual(['haze', 'fog']);
  await dashboard.setStates({ 'weather.home': 'sunny' });
  expect(await shown(dashboard)).toEqual([]);
});

for (const { dim, animation } of [
  { dim: 0.5, animation: 'running' },
  { dim: 0.95, animation: 'paused' },
])
  test(`idle at night with dim ${dim}: ${animation}`, async ({ dashboard, page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await dashboard.open({ time: '2026-12-27T01:00:00', config: { idle_seconds: 10, night: { dim } } });
    await dashboard.setStates({ 'weather.home': 'rainy' });
    const state = () =>
      dashboard
        .$('.effect.rain i')
        .first()
        .evaluate((layer) => getComputedStyle(layer).animationPlayState);
    expect(await state()).toBe('running');
    await dashboard.wait(12);
    expect(await state()).toBe(animation);
  });

test('can be switched off', async ({ dashboard }) => {
  await dashboard.open({ config: { weather_effects: false } });
  await dashboard.setStates({ 'weather.home': 'pouring' });
  expect(await shown(dashboard)).toEqual([]);
});
