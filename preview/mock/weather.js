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
    attributes: {
      temperature: 3,
      temperature_unit: '°C',
      wind_speed: 12,
      wind_speed_unit: 'km/h',
      supported_features: 3,
    },
  },
});

const createDailyForecast = () =>
  DAYS.map(([condition, temperature, templow], i) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + i);
    return { datetime: date.toISOString(), condition, temperature, templow };
  });

/** Gets warmer until the afternoon, with rain in the middle of the period. */
const createHourlyForecast = () =>
  Array.from({ length: 48 }, (_, i) => {
    const date = new Date();
    date.setMinutes(0, 0, 0);
    date.setHours(date.getHours() + i);
    return {
      datetime: date.toISOString(),
      condition: 'cloudy',
      temperature: +(3 + 3 * Math.cos(((date.getHours() - 14) / 12) * Math.PI)).toFixed(1),
      precipitation_probability: Math.max(0, Math.round(80 - 9 * Math.abs(i - 12))),
    };
  });

export const createForecast = (type) => (type === 'hourly' ? createHourlyForecast() : createDailyForecast());
