/** [condition, highest, lowest temperature] from today on */
const DAYS = [
  ['cloudy', 5, 0],
  ['rainy', 6, 2],
  ['snowy', 1, -3],
  ['partlycloudy', 3, -2],
  ['sunny', 4, -4],
  ['fog', 2, -1],
  ['cloudy', 3, 0],
];

export const createWeather = () => ({
  'weather.home': {
    entity_id: 'weather.home',
    state: 'sunny',
    attributes: { temperature: 3, temperature_unit: '°C', supported_features: 3 },
  },
});

export const createForecast = () =>
  DAYS.map(([condition, temperature, templow], i) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + i);
    return { datetime: date.toISOString(), condition, temperature, templow };
  });
