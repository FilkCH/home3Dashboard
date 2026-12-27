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

  media: {
    previous: 'Previous',
    next: 'Next',
    play: 'Play',
    pause: 'Pause',
    nextPlayer: 'Next player',
  },

  vacuum: {
    title: 'Vacuum',
    status: 'Status',
    battery: 'Battery',
    rooms: 'Rooms',
    room: 'Vacuum room',
    hint: 'Tap rooms here or on the map.',
    noRooms: 'The vacuum has not reported any rooms that match this home. Assign them in arrange mode.',
    notAssigned: 'The vacuum does not know this room. Assign it in arrange mode.',
    now: 'now',
    queued: 'to do',
    cleanAll: 'Clean everything',
    cleanRooms: (count) => (count === 1 ? 'Clean 1 room' : `Clean ${count} rooms`),
    pause: 'Pause',
    resume: 'Resume',
    dock: 'To the station',
    failed: (reason) => `That did not work. ${reason}`.trim(),
    washing: 'Washing the mop',
    states: {
      cleaning: 'Cleaning',
      docked: 'At the station',
      idle: 'Waiting',
      paused: 'Paused',
      returning: 'On its way back',
      error: 'Needs help',
      unavailable: 'Unavailable',
    },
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
