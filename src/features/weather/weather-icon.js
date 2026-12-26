const path = (className, d) => `<path class="${className}" d="${d}"/>`;

const CLOUD = path('cloud', 'M7 19h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 12.1 3.5 3.5 0 0 0 7 19z');
/** Cloud further up, leaves room for rain or snow. */
const HIGH_CLOUD = path(
  'cloud',
  'M7 15.5h10a3.8 3.8 0 0 0 .6-7.55A5.8 5.8 0 0 0 6.2 9 3.3 3.3 0 0 0 7 15.5z',
);
const BOLT = path('bolt', 'M12.8 13.2l-2.8 4.6h3.6l-2.4 4.4');
const WIND = path(
  'mist',
  'M3 9h11a2.6 2.6 0 1 0-2.6-2.6M3 13h16a2.6 2.6 0 1 1-2.6 2.6M3 17h7a2.2 2.2 0 1 1-2.2 2.2',
);

const ICONS = {
  sunny:
    '<circle class="sun-disc" cx="12" cy="12" r="4.4"/>' +
    path(
      'rays',
      'M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M5.4 18.6l1.5-1.5M17.1 6.9l1.5-1.5',
    ),
  'clear-night': path('moon', 'M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z'),
  cloudy: CLOUD,
  partlycloudy:
    '<circle class="sun-disc" cx="16.2" cy="7.8" r="3.6"/>' +
    path('rays', 'M16.2 1.6v1.2M22.4 7.8h-1.2M20.6 3.4l-.9.9M11.8 3.4l.9.9') +
    CLOUD,
  rainy: HIGH_CLOUD + path('rain', 'M9 18.2l-.9 2.6M13 18.2l-.9 2.6M17 18.2l-.9 2.6'),
  pouring: HIGH_CLOUD + path('rain', 'M7.6 17.6l-1.3 4M11 17.6l-1.3 4M14.4 17.6l-1.3 4M17.8 17.6l-1.3 4'),
  snowy: HIGH_CLOUD + path('snow', 'M8 18.6v.01M12 18.6v.01M16 18.6v.01M10 21.6v.01M14 21.6v.01'),
  'snowy-rainy':
    HIGH_CLOUD +
    path('rain', 'M9 18.2l-.9 2.6M16.6 18.2l-.9 2.6') +
    path('snow', 'M12.4 18.6v.01M12.4 21.6v.01'),
  hail: HIGH_CLOUD + path('snow', 'M8 18.8v.01M12 20.8v.01M16 18.8v.01'),
  lightning: HIGH_CLOUD + BOLT,
  'lightning-rainy': HIGH_CLOUD + BOLT + path('rain', 'M7.4 18.2l-.9 2.6M18 18.2l-.9 2.6'),
  fog: HIGH_CLOUD + path('mist', 'M5 18.6h14M7.5 21.6h9'),
  windy: WIND,
  'windy-variant': WIND,
};
const EXCLAMATION_MARK = path('rays', 'M12 4v10M12 19v.01');

/** @param {string} condition Home Assistant weather condition */
export const weatherIcon = (condition) =>
  `<svg class="weather-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[condition] || EXCLAMATION_MARK}</svg>`;
