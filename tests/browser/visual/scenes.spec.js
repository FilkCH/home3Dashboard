import { expect, test } from '../dashboard.js';

/** Pictures of all important situations. Compared between two versions by scripts/compare.js */
const HIGH_NOON_JUNE = '2026-06-21T13:30:00';

const weather = (state) => (d) => d.setStates({ 'weather.home': state });
const openRoom = (d) => d.click(d.label('Büro').locator('.room-info'));
const arrangeRoom = async (d) => {
  await d.click('[data-tool=arrange]');
  await d.click('[data-room=buero]');
};
const phone = { width: 390, height: 844 };
const portrait = { width: 800, height: 1280 };

const SCENES = {
  day: {},
  june: { time: HIGH_NOON_JUNE },
  sunset: { time: '2026-12-26T16:10:00' },
  night: { time: '2026-12-26T22:00:00', prepare: weather('clear-night') },
  rain: { prepare: weather('rainy') },
  'room-panel': { prepare: openRoom },
  'adguard-menu': { prepare: (d) => d.click('[data-tool=adguard]') },
  'all-off': { prepare: (d) => d.click('[data-tool=off]') },
  arrange: { prepare: arrangeRoom },
  'arrange-selected': {
    prepare: async (d) => {
      await arrangeRoom(d);
      await d.click('.handle.is-furniture');
    },
  },
  rotated: { prepare: async (d) => d.drag(await d.pointOn(1.6, 4.6), [140, 40]) },
  'sun-preview': {
    prepare: async (d) => {
      const box = await d.$('.sun-path').boundingBox();
      await d.drag([box.x + box.width / 2, box.y + 30], [50, 0], { release: false });
    },
  },
  idle: { config: { idle_seconds: 10 }, prepare: (d) => d.wait(12) },
  'idle-night': { time: '2026-12-27T01:00:00', config: { idle_seconds: 10 }, prepare: (d) => d.wait(12) },
  alarm: { prepare: (d) => d.setStates({ 'sensor.systemmonitor_disk_free_srv_storage': '40' }) },
  'air-co2': { prepare: (d) => d.click('[data-tool=air]') },
  'air-temperature': {
    time: '2026-12-26T22:00:00',
    prepare: async (d) => {
      await d.click('[data-tool=air]');
      await d.click('[data-tool=air]');
    },
  },
  details: { prepare: (d) => d.click('.details-handle') },
  german: { config: { language: 'de' } },
  phone: { viewport: phone },
  'phone-room-panel': { viewport: phone, prepare: openRoom },
  portrait: { viewport: portrait },
  'portrait-room-panel': { viewport: portrait, prepare: openRoom },
  small: { viewport: { width: 1024, height: 768 } },
};

/** Without this, Chromium keeps old label layers whose letters differ by fractions of a pixel. */
function drawAfresh(card) {
  const style = document.createElement('style');
  style.textContent = '.room-label { will-change: auto !important }';
  card.shadowRoot.append(style);
  card.scene.requestFrame();
}

for (const [name, { viewport, prepare, ...options }] of Object.entries(SCENES))
  test(name, async ({ dashboard, page }) => {
    if (viewport) await page.setViewportSize(viewport);
    // cats never look the same twice
    await dashboard.open({ ...options, config: { cats: false, ...options.config } });
    await prepare?.(dashboard);
    await dashboard.wait(2);
    await dashboard.card(drawAfresh);
    await dashboard.wait(0.5);
    await expect(page).toHaveScreenshot(`${name}.png`, { animations: 'disabled', maxDiffPixels: 60 });
  });
