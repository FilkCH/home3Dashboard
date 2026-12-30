export default {
  language: 'en',
  locale: 'en-GB',

  tools: { allOff: 'All off', resetView: 'Reset view', arrange: 'Arrange' },
  noWebgl: 'This browser has no WebGL 2. The switches still work.',

  lights: {
    on: 'On',
    off: 'Off',
    notFound: 'Not found',
    unavailable: 'Unavailable',
    summary: (rooms) =>
      rooms === 0
        ? 'All lights are off'
        : rooms === 1
          ? 'Lights on in 1 room'
          : `Lights on in ${rooms} rooms`,
  },

  panel: {
    details: (room) => `${room}: details`,
    close: 'Close',
    wholeRoom: 'Whole room',
    brightness: 'Brightness',
    whiteTone: 'White tone',
    color: 'Color',
    scenes: 'Scenes',
    lamps: 'Lights',
  },

  arrange: {
    hint: 'Drag lights and furniture into place. Tap furniture or a light strip to change or rotate it.',
    swap: (a, b) => `Swap ${a} and ${b}`,
    undo: 'Undo',
    reset: 'Reset',
    done: 'Done',
    add: 'Add',
    width: 'Width',
    depth: 'Depth',
    rotate: 'Rotate',
    remove: 'Remove',
    smaller: 'smaller',
    larger: 'larger',
    saved: {
      system: 'Saved for all devices',
      user: 'Saved for this user',
      local: 'Saved in this browser only',
    },
  },

  climate: {
    temperature: 'Temperature',
    co2: 'CO₂',
    humidity: 'Humidity',
    openWindow: 'open a window',
    automatic: 'Automatic',
    none: 'None',
  },

  airView: { label: 'Room colors', off: 'off' },

  media: {
    previous: 'Previous',
    next: 'Next',
    play: 'Play',
    pause: 'Pause',
    nextPlayer: 'Next player',
    position: 'Position',
    volume: 'Volume',
    louder: 'Louder',
    quieter: 'Quieter',
  },

  adguard: {
    on: 'AdGuard on',
    paused: 'AdGuard paused',
    pausedUntil: (time) => `AdGuard paused until ${time}`,
    unavailable: 'AdGuard unavailable',
    pause: 'Pause ad blocking',
    durations: { '00:05:00': '5 minutes', '00:30:00': '30 minutes', '01:00:00': '1 hour' },
    openEnded: 'Until I turn it on',
    resume: 'Turn back on',
  },

  sun: {
    label: 'Path of the sun: drag to preview the light',
    daylight: (hours, minutes) => `${hours} h ${minutes} min of daylight`,
    preview: 'Preview',
  },

  sunMoon: {
    sun: 'Sun',
    moon: (phase, percent) => `${phase}, ${percent} % lit`,
    new: 'New moon',
    waxingCrescent: 'Waxing crescent',
    firstQuarter: 'First quarter',
    waxingGibbous: 'Waxing gibbous',
    full: 'Full moon',
    waningGibbous: 'Waning gibbous',
    lastQuarter: 'Last quarter',
    waningCrescent: 'Waning crescent',
  },

  server: {
    title: 'Server',
    allGood: 'All good',
    unavailable: 'Unavailable',
    stopped: (count) => `${count} stopped`,
    high: (name) => `${name} high`,
    storageLow: 'Storage low',
    muteAlarm: 'Mute alarm sound',
    notEnabled: 'not enabled',
    free: (amount) => `${amount} free`,
    rows: {
      cpu: 'CPU load',
      memory: 'Memory',
      disk: 'Disk',
      temperature: 'CPU temp',
      storage: 'Storage',
      network: 'Network',
      blocked: 'Blocked',
      containers: 'Containers',
    },
  },

  details: {
    open: 'Show details',
    title: 'Details',
    back: '3D view',
    climate: 'Air and climate',
    tapRoom: 'Tap a room for 7 days',
    lastDay: 'last 24 hours',
    lineAt: (value) => `line at ${value}`,
    lowHigh: 'Low, high',
    weather: 'Weather',
    outdoorWeek: 'Outdoors, 7 days',
    wind: 'Wind',
    sun: 'Sun',
    rainChance: 'Chance of rain',
    rainAmount: 'Rain per hour',
    noHourly: 'This weather service has no forecast by the hour.',
    today: 'Today',
    lights: (count) =>
      count === 0 ? 'All lights are off' : count === 1 ? '1 light on' : `${count} lights on`,
    lampsOf: (on, all) => `${on} of ${all}`,
    hoursToday: 'Hours on today',
    hoursOn: 'Hours on per day',
    media: 'Media',
    music: 'Music',
    tracks: (count) => `${count} songs`,
    duration: (hours, minutes) => (hours ? `${hours} h ${minutes} min` : `${minutes} min`),
    nothingPlaying: 'Nothing is playing.',
    nothingYet: 'Nothing played yet.',
    free: 'free',
    sevenDays: '7 days',
    lowest: 'lowest',
    highest: 'highest',
    average: 'average',
    loading: 'Loading …',
    noHistory: 'Home Assistant has no history for this yet.',
  },

  trending: {
    button: 'Trending',
    title: 'Trending media',
    today: 'Trending today',
    topToday: 'Top 10 today',
    movies: 'Movies',
    shows: 'Shows',
    seasons: (count) => (count === 1 ? '1 season' : `${count} seasons`),
    rated: (rating) => `Rated ${rating}`,
    status: { requested: 'Requested', partial: 'Partly in your library', available: 'In your library' },
    requestMovie: 'Request movie',
    requestShow: 'Request show',
    season: (number) => `Season ${number}`,
    chooseSeasons: 'Which seasons?',
    all: 'All',
    requestSeasons: (numbers) =>
      numbers.length === 0
        ? 'Choose a season'
        : numbers.length === 1
          ? `Request season ${numbers[0]}`
          : `Request ${numbers.length} seasons`,
    cancel: 'Cancel',
    seeAll: 'See all on Seerr',
    errors: {
      unknown_command:
        'Home Assistant still has an older version of the Wohnung 3D integration. Copy its folder again and restart Home Assistant.',
      too_old: 'This needs Seerr 3.2 or newer.',
      not_connected: 'Seerr is not set up in Home Assistant.',
      cannot_connect: 'Seerr cannot be reached right now.',
      refused: (reason) => `Seerr says: ${reason}`,
      unknown: 'That did not work.',
    },
  },

  rain: {
    rain: 'Rain',
    snow: 'Snow',
    from: (what, time) => `${what} from ${time}`,
    soon: (what) => `${what} soon`,
  },

  weather: {
    'clear-night': 'Clear night',
    cloudy: 'Cloudy',
    exceptional: 'Exceptional',
    fog: 'Fog',
    hail: 'Hail',
    lightning: 'Thunderstorm',
    'lightning-rainy': 'Thunderstorm with rain',
    partlycloudy: 'Partly cloudy',
    pouring: 'Heavy rain',
    rainy: 'Rain',
    snowy: 'Snow',
    'snowy-rainy': 'Sleet',
    sunny: 'Sunny',
    windy: 'Windy',
    'windy-variant': 'Windy',
  },
};
