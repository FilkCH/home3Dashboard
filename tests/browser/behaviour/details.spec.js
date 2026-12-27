import { expect, test } from '../dashboard.js';

const isOpen = (dashboard) => dashboard.card((card) => card.details.isOpen);
const yaw = (dashboard) => dashboard.card((card) => card.scene.cameraState.yaw);
const open = async (dashboard) => {
  await dashboard.click('.details-handle');
  await dashboard.wait(1);
};
const swipe = (dashboard, [x, y], dx) => dashboard.drag([x, y], [dx, 4]);

test('pulling the handle opens the page, turning the home does not', async ({ dashboard }) => {
  await dashboard.open();
  const before = await yaw(dashboard);
  await dashboard.drag(await dashboard.pointOn(1.6, 4.6), [-300, 0]);
  expect(await isOpen(dashboard)).toBe(false);
  expect(await yaw(dashboard)).not.toBe(before);

  const turned = await yaw(dashboard);
  const box = await dashboard.$('.details-handle').boundingBox();
  const grip = [box.x + box.width - 8, box.y + box.height / 2];
  // pulled a bit and pushed back
  await dashboard.page.mouse.move(...grip);
  await dashboard.page.mouse.down();
  await dashboard.page.mouse.move(grip[0] - 200, grip[1], { steps: 5 });
  await dashboard.wait(1);
  await expect(dashboard.$('[data-card=climate] .chart-line').first()).toBeAttached();
  await dashboard.page.mouse.move(grip[0] - 60, grip[1], { steps: 5 });
  await dashboard.page.mouse.up();
  await dashboard.wait(1);
  expect(await isOpen(dashboard)).toBe(false);
  await swipe(dashboard, grip, -700);
  await dashboard.wait(1);
  expect(await isOpen(dashboard)).toBe(true);
  await expect(dashboard.$('.details')).toBeVisible();
  expect(await yaw(dashboard)).toBe(turned);
});

test('a swipe to the right, the button and Escape go back', async ({ dashboard }) => {
  await dashboard.open();
  for (const back of [
    () => swipe(dashboard, [300, 300], 600),
    () => dashboard.click('.details-back'),
    () => dashboard.page.keyboard.press('Escape'),
  ]) {
    await open(dashboard);
    expect(await isOpen(dashboard)).toBe(true);
    await back();
    await dashboard.wait(1);
    await expect(dashboard.$('.details')).toBeHidden();
  }
  // the swipe started on a room and must not have opened it
  expect(await dashboard.card((card) => card.details.week.content)).toBe(null);
});

for (const size of [
  { width: 1200, height: 800 },
  { width: 390, height: 844 },
])
  test(`with a finger at ${size.width} × ${size.height}`, async ({ dashboard, page }) => {
    await page.setViewportSize(size);
    await dashboard.open();
    const session = await page.context().newCDPSession(page);
    const touch = (type, x, y) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const slide = async ([x, y], dx) => {
      await touch('touchStart', x, y);
      for (let i = 1; i <= 8; i++) await touch('touchMove', x + (dx * i) / 8, y + i / 2);
      await touch('touchEnd');
      await dashboard.wait(1);
    };
    const handle = await dashboard.$('.details-handle').boundingBox();
    await slide([size.width - 12, handle.y + handle.height / 2], -size.width * 0.6);
    expect(await isOpen(dashboard)).toBe(true);
    const row = await dashboard.$('[data-week="climate:buero"]').boundingBox();
    await slide([60, row.y + row.height / 2], size.width * 0.6);
    expect(await isOpen(dashboard)).toBe(false);
    expect(await dashboard.card((card) => card.details.week.content)).toBe(null);
  });

test('the 3D view rests while covered and is right afterwards', async ({ dashboard }) => {
  await dashboard.open();
  const spot = await dashboard.pointOn(1.6, 4.6);
  await open(dashboard);
  expect(await dashboard.card((card) => card.scene.paused)).toBe(true);
  await dashboard.page.setViewportSize({ width: 1200, height: 800 });
  await dashboard.page.setViewportSize({ width: 1280, height: 800 });
  await dashboard.wait(1);
  await dashboard.click('.details-back');
  await dashboard.wait(2);
  expect(await dashboard.card((card) => card.scene.paused)).toBe(false);
  const after = await dashboard.pointOn(1.6, 4.6);
  expect(Math.hypot(after[0] - spot[0], after[1] - spot[1])).toBeLessThan(2);
});

test('returns to the 3D view after a minute, then goes idle', async ({ dashboard }) => {
  await dashboard.open({ config: { idle_seconds: 10 } });
  await open(dashboard);
  await dashboard.wait(50);
  expect(await isOpen(dashboard)).toBe(true);
  await dashboard.wait(12);
  await expect(dashboard.$('.details')).toBeHidden();
  expect(await dashboard.card((card) => card.idle.active)).toBe(true);

  // the handle works with the first touch
  await open(dashboard);
  expect(await isOpen(dashboard)).toBe(true);
});

test('returns without going idle when idling is off, or stays when asked to', async ({ dashboard }) => {
  await dashboard.open({ config: { idle_seconds: 0, details: { return_seconds: 20 } } });
  await open(dashboard);
  await dashboard.wait(22);
  expect(await isOpen(dashboard)).toBe(false);
  expect(await dashboard.card((card) => card.idle.active)).toBe(false);
  await dashboard.card((card) => card.setConfig({ ...card.config, details: { return_seconds: 0 } }));
  await open(dashboard);
  await dashboard.wait(300);
  expect(await isOpen(dashboard)).toBe(true);
});

test('shows values, curves and what ran today', async ({ dashboard }) => {
  await dashboard.open();
  await open(dashboard);
  const card = (name) => dashboard.$(`[data-card=${name}]`);
  await expect(card('climate').locator('button.climate-row')).toHaveCount(5);
  const office = card('climate').locator('[data-week="climate:buero"]');
  await expect(office).toContainText('1,284 ppm');
  await expect(office.locator('.chart-line')).toHaveCount(2);
  await expect(card('weather').locator('.hours-rain i')).toHaveCount(24);
  await expect(card('weather').locator('.days li')).toHaveCount(6);
  await expect(card('lights').locator('.light-row')).toHaveCount(6);
  await expect(card('media').locator('.plays')).toContainText('Sample film');
  await expect(card('server').locator('.server-rows')).toContainText('Memory');

  await dashboard.setStates({ 'sensor.netatmo_buro_carbon_dioxide': '555' });
  await expect(office).toContainText('555 ppm');
});

test('music can be paused here too', async ({ dashboard }) => {
  await dashboard.open();
  await open(dashboard);
  await dashboard.click('.details [data-media="play-pause"]');
  expect((await dashboard.lastCall()).slice(0, 2)).toEqual(['media_player', 'media_pause']);
  await expect(dashboard.$('.details [data-media="play-pause"]')).toHaveAttribute('aria-label', 'Play');
});

test('position and volume can be changed here too, without closing the page', async ({ dashboard }) => {
  await dashboard.open();
  await open(dashboard);
  const box = await dashboard.$('.details [data-media=volume]').boundingBox();
  await dashboard.drag([box.x + 2, box.y + box.height / 2], [box.width - 4, 0]);
  const [, service, { volume_level: level }] = await dashboard.lastCall();
  expect([service, level > 0.9]).toEqual(['volume_set', true]);
  expect(await dashboard.card((card) => card.details.isOpen)).toBe(true);
  await dashboard.$('.details [data-media=seek]').fill('200');
  expect((await dashboard.lastCall())[2].seek_position).toBe(200);
});

test('seven days of a room, lights, media and server', async ({ dashboard }) => {
  await dashboard.open();
  await open(dashboard);
  for (const [week, content, count] of [
    ['climate:buero', '.plot', 3],
    ['lights:buero', '.columns li', 7],
    ['media:', '.week-content section', 7],
    ['server:', '.plot', 4],
  ]) {
    await dashboard.click(`[data-week="${week}"]`);
    await expect(dashboard.$(`.week ${content}`)).toHaveCount(count);
    await dashboard.click('.week-close');
    await expect(dashboard.$('.week')).toBeHidden();
  }

  await dashboard.click('[data-week="climate:buero"]');
  const plot = await dashboard.$('.plot').first().boundingBox();
  await dashboard.drag([plot.x + 100, plot.y + 30], [200, 0], { release: false });
  await expect(dashboard.$('.plot output').first()).toContainText('°');
  await dashboard.page.mouse.up();
  expect(await isOpen(dashboard)).toBe(true);
  // back one step at a time
  await dashboard.page.keyboard.press('Escape');
  await expect(dashboard.$('.week')).toBeHidden();
  expect(await isOpen(dashboard)).toBe(true);
});

test('works without history and without an hourly forecast', async ({ dashboard }) => {
  await dashboard.open({
    states: { 'weather.home': { state: 'sunny', attributes: { supported_features: 1 } } },
  });
  await dashboard.page.evaluate(() => {
    const { homeAssistant, card } = window.preview;
    const { hass } = homeAssistant;
    card.hass = { ...hass, callWS: () => Promise.reject(new Error('not allowed')) };
  });
  await open(dashboard);
  await expect(dashboard.$('[data-card=climate]')).toContainText('22.6°');
  await expect(dashboard.$('[data-card=weather]')).toContainText('no forecast by the hour');
  await dashboard.click('[data-week="server:"]');
  await expect(dashboard.$('.week')).toContainText('no history');
});

test('details: false hides the handle, arranging and a room panel too', async ({ dashboard }) => {
  await dashboard.open();
  await expect(dashboard.$('.details-handle')).toBeVisible();
  await dashboard.click('[data-tool=arrange]');
  await expect(dashboard.$('.details-handle')).toBeHidden();
  await dashboard.card((card) => card.arrange.setActive(false));
  await dashboard.wait(1);
  await dashboard.click(dashboard.label('Büro').locator('.room-info'));
  await expect(dashboard.$('.details-handle')).toBeHidden();
  await dashboard.card((card) => card.roomPanel.close());
  await dashboard.card((card) => card.setConfig({ details: false }));
  await dashboard.wait(6);
  await expect(dashboard.$('.details-handle')).toBeHidden();
});

for (const [width, height] of [
  [960, 640],
  [1200, 800],
  [1600, 1067],
])
  test(`fits ${width} × ${height} without scrolling or cutting anything off`, async ({ dashboard, page }) => {
    await page.setViewportSize({ width, height });
    await dashboard.open();
    await open(dashboard);
    const cut = await dashboard.card((card) =>
      [...card.shadowRoot.querySelectorAll('.detail-card, .plays, .details-page')]
        .filter((e) => e.scrollHeight > e.clientHeight + 1)
        .map((e) => e.dataset.card || e.className),
    );
    expect(cut).toEqual([]);
  });
