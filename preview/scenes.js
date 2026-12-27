/**
 * Ready-made situations for the preview. Every scene starts from the normal state.
 *
 * time     "HH:MM", default: now
 * weather  Home Assistant condition, default: sunny
 * size     [width, height] of a device in pixels, default: whole window
 * apply    further changes to the simulated home or the card
 */
const setAll = (homeAssistant, pattern, state) => {
  const entities = Object.keys(homeAssistant.states).filter((entity) => pattern.test(entity));
  homeAssistant.setStates(Object.fromEntries(entities.map((entity) => [entity, state])));
};

export const SCENES = {
  Now: {},
  Day: { time: '12:30' },
  Sunset: { time: '16:10' },
  Night: { time: '21:30', weather: 'clear-night' },
  Clouds: { time: '12:30', weather: 'cloudy' },
  Rain: { time: '12:30', weather: 'rainy' },
  Snow: { time: '12:30', weather: 'snowy' },
  Fog: { time: '09:30', weather: 'fog' },
  Storm: { time: '19:00', weather: 'lightning-rainy' },
  Idle: { time: '12:30', apply: ({ card }) => card.idle.rest() },
  'Idle at night': { time: '01:00', weather: 'clear-night', apply: ({ card }) => card.idle.rest() },
  Alarm: {
    apply: ({ homeAssistant }) =>
      homeAssistant.setStates({ 'sensor.systemmonitor_disk_free_srv_storage': '40' }),
  },
  'Sensors offline': { apply: ({ homeAssistant }) => setAll(homeAssistant, /netatmo/, 'unavailable') },
  'Server offline': { apply: ({ homeAssistant }) => setAll(homeAssistant, /systemmonitor/, 'unavailable') },
  'All lights off': { time: '21:30', apply: ({ homeAssistant }) => setAll(homeAssistant, /^light\./, 'off') },
  Vacuum: {
    time: '12:30',
    apply: ({ homeAssistant }) => homeAssistant.addVacuum().clean([3, 4, 5, 1, 2]),
  },
  'Choose vacuum rooms': {
    time: '12:30',
    apply: ({ card, homeAssistant }) => {
      homeAssistant.addVacuum();
      card.vacuum.open();
    },
  },
  Arrange: { time: '12:30', apply: ({ card }) => card.arrange.setActive(true) },
  Phone: { size: [390, 760] },
  Portrait: { size: [800, 1180] },
};
