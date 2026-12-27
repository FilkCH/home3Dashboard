import { expect, test } from '../dashboard.js';

const BUTTON = '[data-tool=air]';
const LEGEND = '.air-legend';

/** Color of a floor as [r, g, b], null = its own look */
const floorColor = (dashboard, roomId) =>
  dashboard.card((card, id) => {
    const tint = card.scene.tints.get(card.home.outlineOf(id));
    return tint ? tint.color.map(Math.round) : null;
  }, roomId);
const isNeutral = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) < 30;

test('the button goes from CO₂ to temperature to off', async ({ dashboard }) => {
  await dashboard.open();
  await expect(dashboard.$(LEGEND)).toBeHidden();
  expect(await floorColor(dashboard, 'buero')).toBeNull();
  await dashboard.click(BUTTON);
  await expect(dashboard.$(LEGEND)).toContainText('CO₂');
  await dashboard.click(BUTTON);
  await expect(dashboard.$(LEGEND)).toContainText('Temperature');
  await dashboard.click(BUTTON);
  await expect(dashboard.$(LEGEND)).toBeHidden();
  expect(await floorColor(dashboard, 'buero')).toBeNull();
});

test('floors follow their sensors and stay neutral without one', async ({ dashboard }) => {
  const sensor = 'sensor.netatmo_schlafzimmer_carbon_dioxide';
  await dashboard.open();
  await dashboard.click(BUTTON);
  let [red, green] = await floorColor(dashboard, 'schlafzimmer');
  expect(green).toBeGreaterThan(red);
  await dashboard.setStates({ [sensor]: '2100' });
  [red, green] = await floorColor(dashboard, 'schlafzimmer');
  expect(red).toBeGreaterThan(green);
  await dashboard.setStates({ [sensor]: 'unavailable' });
  expect(isNeutral(await floorColor(dashboard, 'schlafzimmer'))).toBe(true);
  expect(isNeutral(await floorColor(dashboard, 'flur'))).toBe(true);
});

test('the dot on the sign changes at the same values as the floor', async ({ dashboard }) => {
  await dashboard.open();
  const dot = dashboard.label('Schlafzimmer').locator('.status');
  for (const [ppm, level] of [
    ['999', 'good'],
    ['1000', 'mid'],
    ['1499', 'mid'],
    ['1500', 'bad'],
  ]) {
    await dashboard.setStates({ 'sensor.netatmo_schlafzimmer_carbon_dioxide': ppm });
    await expect(dot).toHaveClass(new RegExp(`level-${level}`));
  }
});

test('stays on when idle and after a reload', async ({ dashboard, page }) => {
  await dashboard.open({ config: { idle_seconds: 10 } });
  await dashboard.click(BUTTON);
  await dashboard.wait(12);
  await expect(dashboard.$('.stage')).toHaveClass(/idle/);
  await expect(dashboard.$(LEGEND)).toBeVisible();
  await page.reload();
  await dashboard.wait(3);
  await expect(dashboard.$(LEGEND)).toContainText('CO₂');
  expect(await floorColor(dashboard, 'buero')).not.toBeNull();
});

test('swapped rooms take their color along', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.click(BUTTON);
  const before = await floorColor(dashboard, 'buero');
  await dashboard.click('[data-tool=arrange]');
  await dashboard.click('[data-arrange=swap]');
  expect(await floorColor(dashboard, 'buero')).toEqual(before);
});

test('the button skips what nobody measures and hides without sensors', async ({ dashboard }) => {
  await dashboard.open();
  const remove = (kind) =>
    dashboard.card((card, k) => {
      const { homeAssistant } = window.preview;
      const sensors = Object.keys(card.hass.states).filter(
        (e) => e.startsWith('sensor.netatmo') && e.endsWith(k),
      );
      homeAssistant.setStates(Object.fromEntries(sensors.map((entity) => [entity, null])));
    }, kind);
  await remove('carbon_dioxide');
  await dashboard.click(BUTTON);
  await expect(dashboard.$(LEGEND)).toContainText('Temperature');
  await remove('temperature');
  await expect(dashboard.$(BUTTON)).toBeHidden();
  await expect(dashboard.$(LEGEND)).toBeHidden();
});
