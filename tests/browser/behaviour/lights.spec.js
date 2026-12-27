import { expect, test } from '../dashboard.js';

/** A spot on the floor of each room that no label covers. */
const SPOTS = {
  'light.buro_buro': [10.2, -5.6],
  'light.schlafzimmer_schlafzimmer': [7.7, -1.2],
  'light.eingangsbereich_eingangsbereich': [5.6, -3.6],
  'light.wohnzimmer_wohnzimmer': [1.6, 4.6],
  'light.balkon_balkon': [9.5, 6.5],
};

test('tapping the floor of a room switches it', async ({ dashboard }) => {
  await dashboard.open();
  for (const [entity, spot] of Object.entries(SPOTS)) {
    await dashboard.page.mouse.click(...(await dashboard.pointOn(...spot)));
    await dashboard.wait(0.5);
    expect(await dashboard.lastCall()).toMatchObject(['light', expect.any(String), { entity_id: [entity] }]);
  }
});

test('turning the map and tapping rooms without lights switch nothing', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.page.mouse.click(...(await dashboard.pointOn(4.2, -6)));
  await dashboard.drag(await dashboard.pointOn(1.6, 4.6), [120, 20]);
  expect(await dashboard.calls()).toEqual([]);
});

test('holding a room opens its details without switching it', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.page.mouse.move(...(await dashboard.pointOn(10.2, -5.6)));
  await dashboard.page.mouse.down();
  await dashboard.wait(0.6);
  await dashboard.page.mouse.up();
  await expect(dashboard.$('.panel h2')).toHaveText('Büro');
  expect(await dashboard.calls()).toEqual([]);
});

test('sliders, single lamps and scenes in the room panel', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.click(dashboard.label('Büro').locator('.room-info'));

  await dashboard.$('.slider-brightness input').fill('40');
  await dashboard.wait(1);
  expect(await dashboard.lastCall()).toEqual([
    'light',
    'turn_on',
    { entity_id: ['light.buro_buro'], brightness_pct: 40 },
  ]);

  await dashboard.$('.lamp-name').nth(3).click();
  await dashboard.$('.slider-hue input').fill('200');
  await dashboard.wait(1);
  const [, , data] = await dashboard.lastCall();
  expect(data.hs_color).toEqual([200, 90]);
  expect(data.entity_id).not.toEqual(['light.buro_buro']);

  await dashboard.$('.scenes button').nth(2).click();
  await dashboard.wait(0.3);
  expect(await dashboard.lastCall()).toEqual(['scene', 'turn_on', { entity_id: 'scene.buro_nachtlicht' }]);
});

test('a slider that returns to where it began follows the lights again', async ({ dashboard, page }) => {
  await dashboard.open();
  await dashboard.click(dashboard.label('Büro').locator('.room-info'));
  const slider = dashboard.$('.slider-brightness input');
  const before = await slider.inputValue();
  const box = await slider.boundingBox();
  const start = box.x + (box.width * before) / 100;
  await page.mouse.move(start, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(start - 60, box.y + 20, { steps: 4 });
  for (let x = start - 20; (await slider.inputValue()) !== before; x++) await page.mouse.move(x, box.y + 20);
  await page.mouse.up();
  await dashboard.wait(2);
  expect(await dashboard.card((card) => card.roomPanel.dragging)).toBe(false);
  await dashboard.setStates({ 'light.buro_buro': { state: 'on', attributes: { brightness: 51 } } });
  await expect(slider).toHaveValue('20');
});

test('a gradient lamp with fewer segments than usual is drawn', async ({ dashboard }) => {
  const missing = [3, 4, 5].map((i) => `light.wohnzimmer_signe_gradient_links_segment_${i}`);
  await dashboard.open({ states: Object.fromEntries(missing.map((entity) => [entity, null])) });
  const colors = await dashboard.card((card) => {
    const lamp = card.home.lamps.find((l) => l.segments.length === 2);
    return card.scene.currentColors[lamp.id];
  });
  expect(colors).toHaveLength(5);
  await dashboard.click('[data-tool=off]');
  await dashboard.wait(1);
  await expect(dashboard.$('.lights-summary')).toHaveText('All lights are off');
});

test('all off', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.click('[data-tool=off]');
  await dashboard.wait(1);
  await expect(dashboard.$('.lights-summary')).toHaveText('All lights are off');
  await expect(dashboard.$('[data-tool=off]')).toBeDisabled();
});

test('unavailable rooms cannot be switched', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.setStates({ 'light.balkon_balkon': 'unavailable' });
  await expect(dashboard.label('Balkon').locator('small')).toHaveText('Unavailable');
  await expect(dashboard.label('Balkon').locator('.rocker')).toBeDisabled();
});

test('switches still work without WebGL', async ({ dashboard, page }) => {
  await page.addInitScript(() => (HTMLCanvasElement.prototype.getContext = () => null));
  await dashboard.open();
  await expect(dashboard.$('.error')).toBeVisible();
  await dashboard.$('.rocker').first().click();
  expect(await dashboard.calls()).toHaveLength(1);
});
