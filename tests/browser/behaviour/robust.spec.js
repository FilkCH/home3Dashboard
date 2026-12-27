import { expect, test } from '../dashboard.js';

test('a mistake in one feature does not stop the others', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.card((card) => {
    card.clock.update = card.climate.update = () => {
      throw new Error('broken');
    };
  });
  await dashboard.click('[data-tool=off]');
  await expect(dashboard.$('.lights-summary')).toHaveText('All lights are off');
  expect(dashboard.errors.length).toBeGreaterThan(0);
  dashboard.errors.length = 0; // these were on purpose
});

test('the home is only drawn again when something in it changed', async ({ dashboard }) => {
  await dashboard.open({ config: { cats: false } });
  await dashboard.card((card) => {
    window.pictures = 0;
    const { renderer } = card.scene;
    const draw = renderer.draw.bind(renderer);
    renderer.draw = () => {
      window.pictures++;
      draw();
    };
  });
  const pictures = () => dashboard.page.evaluate(() => window.pictures);
  const sensor = await dashboard.card((card) => card.climate.sensors.buero.temperature);
  await dashboard.setStates({ [sensor]: '19.3' });
  await expect(dashboard.label('Büro').locator('.climate')).toContainText('19.3°');
  expect(await pictures()).toBe(0);

  await dashboard.click('[data-tool=air]');
  await dashboard.click('[data-tool=air]');
  await dashboard.wait(3);
  const colored = await pictures();
  await dashboard.setStates({ [sensor]: '25.8' });
  expect(await pictures()).toBeGreaterThan(colored);
});
