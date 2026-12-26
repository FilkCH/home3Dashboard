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
