import { expect, test } from '../dashboard.js';

const VACUUM = 'vacuum.dreame_x40';
const button = (d) => d.$('[data-tool=vacuum]');
const marker = (d) => d.$('.vacuum-marker');
const row = (d, name) => d.$('.vacuum-rooms button').filter({ hasText: name });
const openWithVacuum = async (d) => {
  await d.open();
  await d.page.evaluate(() => void window.preview.homeAssistant.addVacuum());
  await d.wait(0.5);
};
const vacuum = async (d, method, argument) => {
  await d.page.evaluate(([m, a]) => window.preview.homeAssistant.vacuum[m](a), [method, argument]);
  await d.wait(0.5);
};

test('without a vacuum nothing of it shows', async ({ dashboard }) => {
  await dashboard.open();
  await expect(button(dashboard)).toBeHidden();
  await expect(marker(dashboard)).toBeHidden();
  await dashboard.click('[data-tool=arrange]');
  await expect(dashboard.$('.vacuum-picker')).toBeHidden();
});

test('shows the room it cleans and follows it', async ({ dashboard }) => {
  await openWithVacuum(dashboard);
  await vacuum(dashboard, 'clean', [3, 8]);
  await expect(button(dashboard)).toHaveText('Büro');
  await expect(marker(dashboard)).toHaveAttribute('aria-label', 'Vacuum: Cleaning, Büro');
  const [x, z] = await dashboard.card((card) => card.vacuum.position);
  expect(x).toBeGreaterThan(7.2);
  expect(z).toBeLessThan(-3.6);

  // a room that the plan does not have: its name, but no made-up position
  await dashboard.wait(8);
  await expect(button(dashboard)).toHaveText('Reduit');
  await expect(marker(dashboard)).toBeHidden();
  await dashboard.wait(14);
  await expect(button(dashboard)).toHaveText('');
});

test('rooms chosen on the map and in the list are cleaned, lights stay as they are', async ({
  dashboard,
}) => {
  await openWithVacuum(dashboard);
  await dashboard.click(button(dashboard));
  await expect(dashboard.$('.vacuum-panel h2')).toHaveText('Vacuum');
  await dashboard.wait(2);
  await dashboard.page.mouse.click(...(await dashboard.pointOn(10.2, -5.6)));
  await dashboard.wait(0.3);
  await expect(row(dashboard, 'Büro')).toHaveAttribute('aria-pressed', 'true');
  await dashboard.click(dashboard.label('Flur').locator('.room-info'));
  await dashboard.click(row(dashboard, 'Kitchen'));
  await dashboard.click(row(dashboard, 'Kitchen'));
  expect(await dashboard.calls()).toEqual([]);

  await dashboard.click(dashboard.$('.vacuum-panel .primary'));
  expect(await dashboard.calls()).toEqual([
    ['dreame_vacuum', 'vacuum_clean_segment', { entity_id: VACUUM, segments: [3, 5] }],
  ]);
  await expect(row(dashboard, 'Büro')).toHaveText(/now/);
  await expect(row(dashboard, 'Flur')).toHaveText(/to do/);
  await expect(row(dashboard, 'Flur')).toBeDisabled();

  await dashboard.click('[data-vacuum=pause]');
  await expect(dashboard.$('[data-vacuum=start]')).toHaveText('Resume');
  await dashboard.click('[data-vacuum=return_to_base]');
  expect(await dashboard.lastCall()).toEqual(['vacuum', 'return_to_base', { entity_id: VACUUM }]);
});

test('a room the vacuum does not know explains itself', async ({ dashboard }) => {
  await openWithVacuum(dashboard);
  await dashboard.click(button(dashboard));
  await dashboard.click(dashboard.label('Balkon').locator('.room-info'));
  await expect(dashboard.$('.vacuum-message')).toHaveText(/does not know this room/);
  expect(await dashboard.calls()).toEqual([]);
});

test('a refused command shows the reason and keeps the chosen rooms', async ({ dashboard }) => {
  await openWithVacuum(dashboard);
  await dashboard.click(button(dashboard));
  await dashboard.click(row(dashboard, 'Büro'));
  await dashboard.card((card) => {
    card.hass.callService = () => Promise.reject({ message: 'Water tank is empty' });
  });
  await dashboard.click(dashboard.$('.vacuum-panel .primary'));
  await expect(dashboard.$('.vacuum-message')).toHaveText('That did not work. Water tank is empty');
  await expect(row(dashboard, 'Büro')).toHaveAttribute('aria-pressed', 'true');
});

test('panels replace each other, and Escape closes', async ({ dashboard }) => {
  await openWithVacuum(dashboard);
  await dashboard.click(button(dashboard));
  await dashboard.card((card) => card.roomPanel.open('buero'));
  await expect(dashboard.$('.vacuum-panel')).toBeHidden();
  await dashboard.card((card) => card.vacuum.open());
  await expect(dashboard.$('.panel:not(.vacuum-panel)')).toBeHidden();
  await button(dashboard).evaluate((b) =>
    b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  );
  await expect(dashboard.$('.vacuum-panel')).toBeHidden();
});

test('the vacuum room of a place is chosen in arrange mode and saved', async ({ dashboard }) => {
  await openWithVacuum(dashboard);
  await dashboard.click('[data-tool=arrange]');
  await dashboard.click('[data-room=buero]');
  const select = dashboard.$('.vacuum-picker select');
  await expect(select.locator('option').first()).toHaveText('Automatic: Büro');
  await select.selectOption({ label: 'Reduit' });
  await dashboard.wait(1);
  const saved = await dashboard.page.evaluate(() => window.preview.homeAssistant.storage.wohnung3d_layout);
  expect(saved.vac).toEqual({ buero: '8' });
  expect(await dashboard.card((card) => card.vacuum.roomIds.buero)).toBe('8');
});

test('the robot waits in front of its station', async ({ dashboard }) => {
  await openWithVacuum(dashboard);
  await dashboard.click('[data-tool=arrange]');
  await dashboard.click('[data-room=eingangsbereich]');
  await dashboard.$('[data-add=station]').click();
  await dashboard.wait(1);
  const [robot, station] = await dashboard.card((card) => [
    card.vacuum.position,
    card.home.positionOf(card.home.furniture.find((item) => item.type === 'station')),
  ]);
  expect(Math.hypot(robot[0] - station[0], robot[1] - station[1])).toBeLessThan(0.3);
});

test('without a connection it is not drawn and cannot be sent', async ({ dashboard }) => {
  await openWithVacuum(dashboard);
  await dashboard.setStates({ [VACUUM]: 'unavailable' });
  await expect(marker(dashboard)).toBeHidden();
  await dashboard.click(button(dashboard));
  await expect(dashboard.$('.vacuum-panel dd').first()).toHaveText('Unavailable');
  await expect(dashboard.$('.vacuum-panel footer button')).toHaveCount(0);
});
