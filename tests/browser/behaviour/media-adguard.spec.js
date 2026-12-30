import { expect, test } from '../dashboard.js';

test('media buttons control the visible player', async ({ dashboard }) => {
  await dashboard.open();
  const title = dashboard.$('.track b');
  await dashboard.click('[data-media=next]');
  await expect(title).toHaveText('Sample track two');
  await dashboard.click('[data-media=play-pause]');
  expect(await dashboard.lastCall()).toEqual([
    'media_player',
    'media_pause',
    { entity_id: 'media_player.wohnzimmer' },
  ]);
  await dashboard.click('[data-media=next-player]');
  await expect(title).toHaveText('Sample film');
});

const SPEAKER = 'media_player.wohnzimmer';

test('the progress moves on and can be changed', async ({ dashboard }) => {
  await dashboard.open();
  const position = dashboard.$('.media .progress output').first();
  const seconds = async () => {
    const [m, s] = (await position.textContent()).split(':');
    return m * 60 + +s;
  };
  const before = await seconds();
  await dashboard.wait(10);
  expect(await seconds()).toBeGreaterThanOrEqual(before + 9);
  await dashboard.$('.media [data-media=seek]').fill('180');
  expect(await dashboard.lastCall()).toEqual([
    'media_player',
    'media_seek',
    { entity_id: SPEAKER, seek_position: 180 },
  ]);
  await dashboard.wait(4);
  expect(await seconds()).toBeGreaterThanOrEqual(182);

  // radio has no length
  await dashboard.setStates({ [SPEAKER]: { state: 'playing', attributes: { media_duration: null } } });
  await expect(dashboard.$('.media .progress')).toHaveCount(0);
});

test('the volume follows the finger, also when the next track starts', async ({ dashboard, page }) => {
  await dashboard.open();
  const slider = dashboard.$('.media [data-media=volume]');
  await expect(slider).toHaveValue('35');
  const box = await slider.boundingBox();
  await page.mouse.move(box.x + box.width * 0.35, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + 20, { steps: 5 });
  await dashboard.setStates({ [SPEAKER]: { state: 'playing', attributes: { media_title: 'Next one' } } });
  await page.mouse.move(box.x + box.width + 30, box.y + 20, { steps: 5 });
  await page.mouse.up();
  await dashboard.wait(3);
  expect(await dashboard.lastCall()).toEqual([
    'media_player',
    'volume_set',
    { entity_id: SPEAKER, volume_level: 1 },
  ]);
  expect((await dashboard.calls()).length).toBeLessThan(5);
  await expect(dashboard.$('.media .track b')).toHaveText('Next one');
  await expect(slider).toHaveValue('100');
});

test('a player that only knows louder and quieter gets two buttons', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.setStates({ [SPEAKER]: { state: 'playing', attributes: { supported_features: 1024 } } });
  await expect(dashboard.$('.media [data-media=seek]')).toBeDisabled();
  await dashboard.click('.media [data-media=louder]');
  expect(await dashboard.lastCall()).toEqual(['media_player', 'volume_up', { entity_id: SPEAKER }]);
  await dashboard.setStates({ [SPEAKER]: { state: 'playing', attributes: { supported_features: 1 } } });
  await expect(dashboard.$('.media .volume')).toHaveCount(0);
});

test('AdGuard pauses for a time and resumes', async ({ dashboard }) => {
  await dashboard.open();
  const button = dashboard.$('[data-tool=adguard]');
  await dashboard.click(button);
  await dashboard.click('[data-choice="00:30:00"]');
  expect(await dashboard.lastCall()).toEqual(['adguard', 'pause_protection', { duration: '00:30:00' }]);
  await expect(button).toHaveText('AdGuard paused until 13:00');
  await dashboard.click(button);
  await dashboard.click('[data-choice=resume]');
  await expect(button).toHaveText('AdGuard on');
});

test('widgets without entities disappear', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.page.evaluate(() => {
    const { homeAssistant } = window.preview;
    homeAssistant.states = Object.fromEntries(
      Object.entries(homeAssistant.states).filter(
        ([entity]) => !/adguard|media_|netatmo|weather|system/.test(entity),
      ),
    );
    homeAssistant.components = [];
    homeAssistant.onChange(homeAssistant.hass);
  });
  for (const selector of ['.media', '[data-tool=adguard]', '.server'])
    await expect(dashboard.$(selector)).toBeHidden();
  await expect(dashboard.$('.weather')).toBeEmpty();
});

test('everything can be switched off in the YAML', async ({ dashboard }) => {
  await dashboard.open({ config: { daylight: false, server: false, adguard: false, night: false } });
  for (const selector of ['.corner', '[data-tool=adguard]']) await expect(dashboard.$(selector)).toBeHidden();
});
