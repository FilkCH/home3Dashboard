import { expect, test } from '../dashboard.js';

const FREE = 'sensor.systemmonitor_disk_free_srv_storage';
const CPU = 'sensor.systemmonitor_processor_use';
const status = (dashboard) => dashboard.$('.server-status span');
const isAlarm = (dashboard) => dashboard.card((card) => card.alarm.ringing);

test('storage warns from 50 GB', async ({ dashboard }) => {
  await dashboard.open();
  await expect(status(dashboard)).toHaveText('All good');
  await dashboard.setStates({ [FREE]: '46.66' }); // GiB, = 50.1 GB
  await expect(status(dashboard)).toHaveText('All good');
  await dashboard.setStates({ [FREE]: '46.56' }); // = 49.99 GB
  await expect(status(dashboard)).toHaveText('Storage low');
});

test('rows show temperature, load and storage, and keep their place without a sensor', async ({
  dashboard,
}) => {
  await dashboard.open();
  await expect(dashboard.$('.server-rows > *')).toHaveText([
    /CPU temp.*47 °C/,
    /CPU load.*23 %/,
    /Storage.*GB free/,
  ]);
  await dashboard.setStates({ [CPU]: 'unavailable' });
  await expect(dashboard.$('.server-rows > *').nth(1)).toHaveText(/CPU load.*–/);
});

test('load must be high for a minute before the alarm starts', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.setStates({ [CPU]: '97' });
  await dashboard.wait(30);
  expect(await isAlarm(dashboard)).toBe(false);
  await dashboard.wait(36);
  await expect(dashboard.$('.corner')).toHaveClass(/alarm/);
  await dashboard.setStates({ [CPU]: '12' });
  await expect(dashboard.$('.corner')).not.toHaveClass(/alarm/);
});

test('the sound system rests between the beeps', async ({ dashboard }) => {
  const sound = () => dashboard.card((card) => card.alarm.audio?.state);
  await dashboard.open({ time: '2026-12-26T14:00:00' });
  expect(await sound()).toBeUndefined();
  await dashboard.page.mouse.click(700, 60);
  await expect.poll(() => dashboard.card((card) => card.alarm.unlocked)).toBe(true);
  await expect.poll(sound).toBe('suspended');
  await dashboard.setStates({ [FREE]: '40' });
  expect(await dashboard.card((card) => card.alarm.lastBeepAt)).toBeGreaterThan(0);
  await expect.poll(() => dashboard.card((card) => card.alarm.beeping)).toBe(false);
  await expect.poll(sound).toBe('suspended');
});

test('without an alarm there is no sound system', async ({ dashboard }) => {
  await dashboard.open({ config: { server: false } });
  await dashboard.page.mouse.click(700, 60);
  expect(await dashboard.card((card) => !!card.alarm.audio)).toBe(false);
});

test.describe('beep', () => {
  let beeps;
  test.beforeEach(async ({ dashboard }) => {
    await dashboard.open({ time: '2026-12-26T14:00:00' });
    // counts instead of playing, tests have no speaker
    await dashboard.card((card) => {
      window.beeps = 0;
      card.alarm.beep = () => ++window.beeps > 0;
    });
    beeps = () => dashboard.page.evaluate(() => window.beeps);
  });

  test('at once and then every five minutes, until muted', async ({ dashboard }) => {
    await dashboard.setStates({ [FREE]: '40' });
    expect(await beeps()).toBe(1);
    await dashboard.wait(290);
    expect(await beeps()).toBe(1);
    await dashboard.wait(15);
    expect(await beeps()).toBe(2);

    await dashboard.click('[data-mute]');
    await dashboard.wait(900);
    expect(await beeps()).toBe(2);
    await expect(dashboard.$('.corner')).toHaveClass(/alarm/);
  });

  test('muting ends with the problem', async ({ dashboard }) => {
    await dashboard.setStates({ [FREE]: '40' });
    await dashboard.click('[data-mute]');
    await dashboard.setStates({ [FREE]: '400' });
    await dashboard.setStates({ [FREE]: '40' });
    expect(await beeps()).toBe(2);
  });

  test('silent at night, but it still blinks', async ({ dashboard }) => {
    await dashboard.setTime('2026-12-27T02:00:00');
    await dashboard.setStates({ [FREE]: '40' });
    await dashboard.wait(660);
    expect(await beeps()).toBe(0);
    await expect(dashboard.$('.corner')).toHaveClass(/alarm/);
    await dashboard.setTime('2026-12-27T07:00:00');
    expect(await beeps()).toBe(1);
  });
});
