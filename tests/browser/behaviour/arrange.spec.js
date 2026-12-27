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

test('undo goes back step by step, also for rooms and sensors', async ({ dashboard, page }) => {
  const undo = dashboard.$('[data-arrange=undo]');
  await expect(undo).toBeDisabled();
  const steps = [await dashboard.card((card) => card.home.snapshot())];
  const remember = async () => {
    await dashboard.wait(1);
    steps.push(await dashboard.card((card) => card.home.snapshot()));
    expect(steps.at(-1)).not.toEqual(steps.at(-2));
  };
  const lamp = await dashboard.$('.handle.is-lamp').first().boundingBox();
  await dashboard.drag([lamp.x + 22, lamp.y + 22], [-60, 30]);
  await remember();
  await dashboard.click('[data-add=chair]');
  await remember();
  await dashboard.click('[data-change="turn:90"]');
  await remember();
  await dashboard.click('[data-change=remove]');
  await remember();
  await dashboard.$('.sensor-picker select').first().selectOption('-');
  await remember();
  await dashboard.click('[data-arrange=swap]');
  await remember();
  await dashboard.click('[data-arrange=reset]');
  await remember();

  while (steps.length > 1) {
    steps.pop();
    await undo.click();
    await dashboard.wait(1);
    const now = await dashboard.card((card) => card.home.snapshot());
    const byId = (a, b) => (a.id < b.id ? -1 : 1);
    now.furn.sort(byId);
    steps.at(-1).furn.sort(byId);
    expect(now).toMatchObject({ swap: steps.at(-1).swap, pos: steps.at(-1).pos, furn: steps.at(-1).furn });
    expect(now.clim.buero?.t).toBe(steps.at(-1).clim.buero?.t);
  }
  await expect(undo).toBeDisabled();
  const saved = await page.evaluate(() => window.preview.homeAssistant.storage.wohnung3d_layout);
  expect(saved.pos).toEqual({});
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

test.describe('two devices', () => {
  const stored = (page) =>
    page.evaluate(() => structuredClone(window.preview.homeAssistant.storage.wohnung3d_layout));

  /** Opens a second card on the same Home Assistant, in arrange mode in the same room. */
  test.beforeEach(async ({ dashboard, page }) => {
    await page.evaluate(() => {
      const { card, homeAssistant } = window.preview;
      const second = document.createElement('wohnung-3d-card');
      second.id = 'second';
      second.setConfig(window.previewConfig);
      second.hass = homeAssistant.hass;
      card.id = 'first';
      card.parentElement.append(second);
    });
    await dashboard.wait(1);
    await page.evaluate(() => {
      const { arrange } = document.querySelector('#second');
      arrange.setActive(true);
      arrange.selectRoom('buero');
    });
    await dashboard.wait(1);
  });

  const positions = (page, id) =>
    page.evaluate((i) => structuredClone(document.querySelector(i).home.layout.pos), id);

  test('moves on both are kept', async ({ dashboard, page }) => {
    await page.locator('#first .handle.is-lamp').nth(0).press('ArrowRight');
    await dashboard.wait(1);
    const first = await stored(page);
    expect(Object.keys(first.pos)).toHaveLength(1);

    await page.locator('#second .handle.is-lamp').nth(1).press('ArrowLeft');
    await dashboard.wait(1);
    const both = await stored(page);
    expect(Object.keys(both.pos)).toHaveLength(2);
    expect(both.pos).toMatchObject(first.pos);
    // the second card also shows the move of the first one
    expect(await positions(page, '#second')).toEqual(both.pos);
    await expect(page.locator('#second .handle.is-lamp').nth(1)).toBeFocused();

    // the first card has not seen the second move yet and must not undo it
    await page.locator('#first .handle.is-furniture').first().press('ArrowDown');
    await dashboard.wait(1);
    expect(Object.keys((await stored(page)).pos)).toHaveLength(3);
    expect((await stored(page)).pos).toMatchObject(both.pos);
  });

  test('a change appears on the other device at once', async ({ dashboard, page }) => {
    await page.evaluate(() => document.querySelector('#second').arrange.setActive(false));
    await page.locator('#first .handle.is-lamp').first().press('ArrowRight');
    await dashboard.wait(1);
    const saved = (await stored(page)).pos;
    expect(Object.keys(saved)).toHaveLength(1);
    expect(await positions(page, '#second')).toEqual(saved);
    // and stops when the card is gone
    const watching = () => page.evaluate(() => window.preview.homeAssistant.storageSubscriptions.size);
    expect(await watching()).toBe(4);
    await page.evaluate(() => document.querySelector('#second').remove());
    await dashboard.wait(1);
    expect(await watching()).toBe(2);
  });

  test('undo takes back the own change and keeps those of the other device', async ({ dashboard, page }) => {
    await page.locator('#first .handle.is-lamp').nth(0).press('ArrowRight');
    await dashboard.wait(1);
    const own = Object.keys((await stored(page)).pos);
    await page.locator('#second .handle.is-lamp').nth(1).press('ArrowRight');
    await page.locator('#second .handle.is-lamp').nth(2).press('ArrowRight');
    await dashboard.wait(1);
    await page.locator('#first [data-arrange=undo]').click();
    await dashboard.wait(1);
    const left = (await stored(page)).pos;
    expect(Object.keys(left)).toHaveLength(2);
    expect(left).not.toHaveProperty(own[0]);
    expect(await positions(page, '#second')).toEqual(left);
    await expect(page.locator('#first [data-arrange=undo]')).toBeDisabled();
  });

  test('without live changes, opening arrange mode shows what the other device saved', async ({
    dashboard,
    page,
  }) => {
    await page.evaluate(() => {
      const second = document.querySelector('#second');
      second.arrange.setActive(false);
      second.arrange.disconnect(); // like a Home Assistant that does not report changes
    });
    await page.locator('#first .handle.is-lamp').first().press('ArrowRight');
    await dashboard.wait(1);
    expect(await positions(page, '#second')).toEqual({});
    await page.evaluate(() => document.querySelector('#second').arrange.setActive(true));
    await dashboard.wait(1);
    expect(await positions(page, '#second')).toEqual((await stored(page)).pos);
  });

  test('a change from the other device does not interrupt a drag', async ({ dashboard, page }) => {
    await page.locator('#first .handle.is-lamp').nth(1).press('ArrowRight');
    await dashboard.wait(1);
    await page.locator('#second .handle.is-lamp').nth(2).press('ArrowRight');
    await page.evaluate(() => {
      const handle = document.querySelector('#second').shadowRoot.querySelector('.handle.is-lamp');
      handle.classList.add('is-dragged');
      window.draggedHandle = handle;
    });
    await dashboard.wait(2);
    expect(await page.evaluate(() => window.draggedHandle.isConnected)).toBe(true);
    await page.evaluate(() => window.draggedHandle.classList.remove('is-dragged'));
    await dashboard.wait(1);
    expect(Object.keys((await stored(page)).pos)).toHaveLength(2);
  });

  test('without the right to save for all users, own moves survive a reload and others are added', async ({
    dashboard,
    page,
  }) => {
    await page.locator('#first .handle.is-lamp').nth(0).press('ArrowRight');
    await dashboard.wait(1);
    // the second card belongs to a user who may not save for all
    await page.evaluate(() => {
      const second = document.querySelector('#second');
      const { hass } = second;
      window.guest = {
        ...hass,
        callWS: (message) => {
          if (message.type === 'frontend/set_system_data') throw new Error('unauthorized');
          return hass.callWS(message);
        },
      };
      second.hass = window.guest;
    });
    await page.locator('#second .handle.is-lamp').nth(1).press('ArrowRight');
    await dashboard.wait(1);
    await expect(page.locator('#second .save-status')).toHaveText('Saved for this user');
    expect(Object.keys((await stored(page)).pos)).toHaveLength(1);

    // someone else changes the version for all users
    await page.evaluate(() => {
      const { storage } = window.preview.homeAssistant;
      storage.wohnung3d_layout = { ...storage.wohnung3d_layout, swap: true };
    });
    await page.evaluate(() => {
      const second = document.querySelector('#second');
      const again = document.createElement('wohnung-3d-card');
      again.setConfig(window.previewConfig);
      again.hass = window.guest;
      second.replaceWith(again);
      again.id = 'second';
    });
    await dashboard.wait(1);
    expect(Object.keys(await positions(page, '#second'))).toHaveLength(2);
    expect(await page.evaluate(() => document.querySelector('#second').home.layout.swap)).toBe(true);
  });

  test('without the right to save for all users, moves stay on the screen', async ({ dashboard, page }) => {
    await page.locator('#first .handle.is-lamp').nth(0).press('ArrowRight');
    await dashboard.wait(1);
    await page.evaluate(() => {
      const second = document.querySelector('#second');
      const { hass } = second;
      second.hass = {
        ...hass,
        callWS: (message) => {
          if (message.type === 'frontend/set_system_data') throw new Error('unauthorized');
          return hass.callWS(message);
        },
      };
    });
    for (const index of [1, 2]) {
      await page.locator('#second .handle.is-lamp').nth(index).press('ArrowRight');
      await dashboard.wait(1);
    }
    expect(Object.keys(await positions(page, '#second'))).toHaveLength(3);
  });
});
