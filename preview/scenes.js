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

/** A wide picture like those of films and series. */
const FILM_COVER = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#2b1b5a"/><stop offset="1" stop-color="#ff8a5c"/></linearGradient>
    <rect width="640" height="360" fill="url(#sky)"/>
    <circle cx="430" cy="205" r="62" fill="#ffe2a0"/>
    <path d="M0 290l130-130 110 100 90-70 140 110 90-60 80 60v60H0z" fill="#1b1440"/>
  </svg>`,
)}`;
const playOnTv = (attributes, state = 'playing') => ({
  apply: ({ homeAssistant }) => homeAssistant.setStates({ 'media_player.tv': { state, attributes } }),
});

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
  'Air CO₂': { time: '12:30', apply: ({ card }) => card.airView.show('co2') },
  'Air temperature': {
    time: '21:30',
    weather: 'clear-night',
    apply: ({ card }) => card.airView.show('temperature'),
  },
  Alarm: {
    apply: ({ homeAssistant }) =>
      homeAssistant.setStates({ 'sensor.systemmonitor_disk_free_srv_storage': '40' }),
  },
  'Sensors offline': { apply: ({ homeAssistant }) => setAll(homeAssistant, /netatmo/, 'unavailable') },
  'Server offline': { apply: ({ homeAssistant }) => setAll(homeAssistant, /systemmonitor/, 'unavailable') },
  'All lights off': { time: '21:30', apply: ({ homeAssistant }) => setAll(homeAssistant, /^light\./, 'off') },
  'TV film': { time: '20:15', ...playOnTv({ entity_picture: FILM_COVER }) },
  'TV paused': { time: '20:15', ...playOnTv({ entity_picture: FILM_COVER }, 'paused') },
  'TV without cover': { time: '20:15', ...playOnTv({ media_series_title: 'Sample series' }) },
  'Cats play': { time: '12:30', apply: ({ card }) => card.cats.playTogether('chase') },
  'Nothing playing': {
    time: '20:15',
    apply: ({ homeAssistant }) => setAll(homeAssistant, /^media_player\./, 'off'),
  },
  Trending: { apply: ({ card }) => card.trending.open() },
  Details: { apply: ({ card }) => card.details.open() },
  Arrange: { time: '12:30', apply: ({ card }) => card.arrange.setActive(true) },
  Phone: { size: [390, 760] },
  Portrait: { size: [800, 1180] },
};
