import { expect, test } from '../dashboard.js';

const layout = (dashboard) => dashboard.card((card) => card.home.layout);

test.beforeEach(async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.click('[data-tool=arrange]');
  await dashboard.click('[data-room=buero]');
});

test('dragging a lamp moves and saves it', async ({ dashboard }) => {
  const box = await dashboard.page.locator('.handle.is-lamp').first().boundingBox();
  await dashboard.drag([box.x + 22, box.y + 22], [-60, 30]);
  await dashboard.wait(1);
  await expect(dashboard.$('.save-status')).toHaveText('Saved for all devices');
  const saved = await dashboard.page.evaluate(() => window.preview.homeAssistant.storage.wohnung3d_layout);
  expect(Object.keys(saved.pos)).toHaveLength(1);
  expect(saved).toEqual(await layout(dashboard));
});

test('furniture can be added, resized, rotated and removed', async ({ dashboard }) => {
  await dashboard.click('[data-add=chair]');
  const size = dashboard.$('.stepper:not(.rotation) output').first();
  const before = parseInt(await size.textContent());
  await dashboard.click('[data-change="w:1"]');
  await expect(size).toHaveText(`${before + 10} cm`);

  await dashboard.click('[data-change="turn:90"]');
  await expect(dashboard.$('.rotation output')).toHaveText('90°');
  await dashboard.click('[data-change="turn:1"]');
  await expect(dashboard.$('.rotation output')).toHaveText('91°');

  const chairs = async () =>
    (await layout(dashboard)).furn.filter((item) => item.id.startsWith('chair_')).length;
  expect(await chairs()).toBe(1);
  await dashboard.click('[data-change=remove]');
  expect(await chairs()).toBe(0);
});

test('a climate sensor can be chosen by hand', async ({ dashboard }) => {
  await dashboard.click('[data-room=flur]');
  await dashboard.$('.sensor-picker select').first().selectOption('sensor.netatmo_balkon_temperature');
  await dashboard.click('[data-arrange=done]');
  await expect(dashboard.label('Flur').locator('.climate')).toHaveText('2.7°');
  expect((await layout(dashboard)).clim).toEqual({ flur: { t: 'sensor.netatmo_balkon_temperature' } });
});

test('a layout saved by version 21 still loads', async ({ dashboard, page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'wohnung3d_layout',
      JSON.stringify({
        swap: true,
        pos: { desk1: [0.2, 0.3, 1] },
        furn: [{ id: 'desk1', type: 'desk', room: 'buero', u: 0.5, v: 0.5, w: 1.6, d: 0.8, rot: 0 }],
        clim: { flur: { t: 'sensor.netatmo_buro_temperature' } },
      }),
    ),
  );
  await page.reload();
  await dashboard.wait(3);
  const loaded = await layout(dashboard);
  expect([loaded.swap, loaded.pos.desk1, loaded.furn.length]).toEqual([true, [0.2, 0.3, 1], 1]);
  await expect(dashboard.label('Flur').locator('.climate')).toHaveText('22.6°');
});
