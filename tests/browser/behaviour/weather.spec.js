import { expect, test } from '../dashboard.js';

const WEATHER = 'weather.home';

const expectWeather = async (dashboard) => {
  await expect(dashboard.$('.weather-now b')).toHaveText('3°');
  await expect(dashboard.$('.weather li')).toHaveCount(5);
};
const subscriptions = (dashboard) =>
  dashboard.page.evaluate(() => window.preview.homeAssistant.forecastSubscriptions.size);

test('weather that is unavailable at load comes back with its forecast', async ({ dashboard }) => {
  await dashboard.open({ states: { [WEATHER]: 'unavailable' } });
  await expect(dashboard.$('.weather')).toBeEmpty();
  await dashboard.setStates({ [WEATHER]: 'sunny' });
  await expectWeather(dashboard);
});

test('weather that does not exist at load appears with its forecast', async ({ dashboard }) => {
  await dashboard.open({ states: { [WEATHER]: null } });
  await expect(dashboard.$('.weather')).toBeEmpty();
  await dashboard.setStates({ [WEATHER]: 'sunny' });
  await expectWeather(dashboard);
});

test('the forecast is subscribed to again after an outage, and only once', async ({ dashboard }) => {
  await dashboard.open();
  await expectWeather(dashboard);
  await dashboard.setStates({ [WEATHER]: 'unavailable' });
  expect(await subscriptions(dashboard)).toBe(0);
  await dashboard.setStates({ [WEATHER]: 'cloudy' });
  await dashboard.setStates({ [WEATHER]: 'rainy' });
  await expectWeather(dashboard);
  expect(await subscriptions(dashboard)).toBe(2); // days and hours
});

test('no forecast subscription while the card is off the page', async ({ dashboard }) => {
  await dashboard.open();
  await dashboard.card((card) => {
    window.cardParent = card.parentNode;
    card.remove();
  });
  await dashboard.setStates({ [WEATHER]: 'cloudy' });
  expect(await subscriptions(dashboard)).toBe(0);
  await dashboard.card((card) => void window.cardParent.append(card));
  await dashboard.wait(1);
  expect(await subscriptions(dashboard)).toBe(2); // days and hours
  await expectWeather(dashboard);
});

test('warns before it rains, and not while it rains', async ({ dashboard }) => {
  await dashboard.open();
  const warning = dashboard.$('.rain-ahead');
  await expect(warning).toHaveText('Rain from 21:00');
  await dashboard.setStates({ [WEATHER]: 'rainy' });
  await expect(warning).toHaveCount(0);
  await expect(dashboard.$('.weather-now')).toContainText('Rain');
});
