export default {
  language: 'de',
  locale: 'de',

  tools: { allOff: 'Alles aus', resetView: 'Ansicht zurücksetzen', arrange: 'Einrichten' },
  noWebgl: 'Dieser Browser unterstützt kein WebGL 2. Die Schalter funktionieren trotzdem.',

  lights: {
    on: 'An',
    off: 'Aus',
    notFound: 'Nicht gefunden',
    unavailable: 'Nicht erreichbar',
    summary: (rooms) =>
      rooms === 0
        ? 'Alles ist aus'
        : rooms === 1
          ? 'In 1 Raum brennt Licht'
          : `In ${rooms} Räumen brennt Licht`,
  },

  panel: {
    details: (room) => `${room}: Details`,
    close: 'Schliessen',
    wholeRoom: 'Ganzer Raum',
    brightness: 'Helligkeit',
    whiteTone: 'Weisston',
    color: 'Farbe',
    scenes: 'Szenen',
    lamps: 'Leuchten',
  },

  arrange: {
    hint: 'Leuchten und Möbel an ihren Platz ziehen. Möbel oder Lichtstreifen antippen, um sie zu ändern oder zu drehen.',
    swap: (a, b) => `${a} und ${b} tauschen`,
    reset: 'Zurücksetzen',
    done: 'Fertig',
    add: 'Hinzufügen',
    width: 'Breite',
    depth: 'Tiefe',
    rotate: 'Drehen',
    remove: 'Entfernen',
    smaller: 'kleiner',
    larger: 'grösser',
    saved: {
      system: 'Für alle Geräte gespeichert',
      user: 'Für diesen Benutzer gespeichert',
      local: 'Nur in diesem Browser gespeichert',
    },
  },

  climate: {
    temperature: 'Temperatur',
    co2: 'CO₂',
    humidity: 'Feuchte',
    openWindow: 'lüften',
    automatic: 'Automatisch',
    none: 'Keiner',
  },

  media: {
    previous: 'Zurück',
    next: 'Weiter',
    play: 'Wiedergabe',
    pause: 'Pause',
    nextPlayer: 'Nächstes Gerät',
  },

  vacuum: {
    title: 'Saugroboter',
    status: 'Status',
    battery: 'Akku',
    rooms: 'Räume',
    room: 'Raum des Saugroboters',
    hint: 'Räume hier oder auf der Karte antippen.',
    noRooms:
      'Der Saugroboter meldet keine Räume, die zu dieser Wohnung passen. Im Einrichten-Modus zuordnen.',
    notAssigned: 'Der Saugroboter kennt diesen Raum nicht. Im Einrichten-Modus zuordnen.',
    now: 'jetzt',
    queued: 'folgt',
    cleanAll: 'Alles reinigen',
    cleanRooms: (count) => (count === 1 ? '1 Raum reinigen' : `${count} Räume reinigen`),
    pause: 'Pause',
    resume: 'Fortsetzen',
    dock: 'Zur Station',
    failed: (reason) => `Das hat nicht geklappt. ${reason}`.trim(),
    washing: 'Wäscht den Mopp',
    states: {
      cleaning: 'Reinigt',
      docked: 'An der Station',
      idle: 'Wartet',
      paused: 'Pausiert',
      returning: 'Fährt zurück',
      error: 'Braucht Hilfe',
      unavailable: 'Nicht erreichbar',
    },
  },

  adguard: {
    on: 'AdGuard aktiv',
    paused: 'AdGuard pausiert',
    pausedUntil: (time) => `AdGuard pausiert bis ${time}`,
    unavailable: 'AdGuard nicht erreichbar',
    pause: 'Werbeblocker pausieren',
    durations: { '00:05:00': '5 Minuten', '00:30:00': '30 Minuten', '01:00:00': '1 Stunde' },
    openEnded: 'Bis ich ihn einschalte',
    resume: 'Wieder einschalten',
  },

  sun: {
    label: 'Sonnenverlauf: ziehen, um das Licht zu sehen',
    daylight: (hours, minutes) => `${hours} h ${minutes} min Tageslicht`,
    preview: 'Vorschau',
  },

  sunMoon: {
    sun: 'Sonne',
    moon: (phase, percent) => `${phase}, ${percent} % beleuchtet`,
    new: 'Neumond',
    waxingCrescent: 'Zunehmende Sichel',
    firstQuarter: 'Erstes Viertel',
    waxingGibbous: 'Zunehmender Mond',
    full: 'Vollmond',
    waningGibbous: 'Abnehmender Mond',
    lastQuarter: 'Letztes Viertel',
    waningCrescent: 'Abnehmende Sichel',
  },

  server: {
    title: 'Server',
    allGood: 'Alles läuft',
    unavailable: 'Nicht erreichbar',
    stopped: (count) => `${count} gestoppt`,
    high: (name) => `${name} hoch`,
    storageLow: 'Speicher knapp',
    muteAlarm: 'Alarmton stumm',
    notEnabled: 'nicht aktiv',
    free: (amount) => `${amount} frei`,
    rows: {
      cpu: 'CPU-Last',
      memory: 'RAM',
      disk: 'Disk',
      temperature: 'CPU-Temp.',
      storage: 'Speicher',
      network: 'Netzwerk',
      blocked: 'Blockiert',
      containers: 'Container',
    },
  },

  weather: {
    'clear-night': 'Klare Nacht',
    cloudy: 'Bewölkt',
    exceptional: 'Aussergewöhnlich',
    fog: 'Nebel',
    hail: 'Hagel',
    lightning: 'Gewitter',
    'lightning-rainy': 'Gewitter mit Regen',
    partlycloudy: 'Teilweise bewölkt',
    pouring: 'Starkregen',
    rainy: 'Regen',
    snowy: 'Schnee',
    'snowy-rainy': 'Schneeregen',
    sunny: 'Sonnig',
    windy: 'Windig',
    'windy-variant': 'Windig',
  },
};
