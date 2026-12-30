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
    undo: 'Rückgängig',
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

  airView: { label: 'Raumfarben', off: 'aus' },

  media: {
    previous: 'Zurück',
    next: 'Weiter',
    play: 'Wiedergabe',
    pause: 'Pause',
    nextPlayer: 'Nächstes Gerät',
    position: 'Position',
    volume: 'Lautstärke',
    louder: 'Lauter',
    quieter: 'Leiser',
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

  details: {
    open: 'Details anzeigen',
    title: 'Details',
    back: '3D-Ansicht',
    climate: 'Luft und Klima',
    tapRoom: 'Raum antippen für 7 Tage',
    lastDay: 'letzte 24 Stunden',
    lineAt: (value) => `Linie bei ${value}`,
    lowHigh: 'Tief, hoch',
    weather: 'Wetter',
    outdoorWeek: 'Draussen, 7 Tage',
    wind: 'Wind',
    sun: 'Sonne',
    rainChance: 'Regenwahrscheinlichkeit',
    rainAmount: 'Regen pro Stunde',
    noHourly: 'Dieser Wetterdienst hat keine Vorhersage nach Stunden.',
    today: 'Heute',
    lights: (count) =>
      count === 0 ? 'Alles ist aus' : count === 1 ? '1 Leuchte an' : `${count} Leuchten an`,
    lampsOf: (on, all) => `${on} von ${all}`,
    hoursToday: 'Stunden an, heute',
    hoursOn: 'Stunden an pro Tag',
    media: 'Medien',
    music: 'Musik',
    tracks: (count) => `${count} Lieder`,
    duration: (hours, minutes) => (hours ? `${hours} h ${minutes} min` : `${minutes} min`),
    nothingPlaying: 'Es läuft nichts.',
    nothingYet: 'Noch nichts abgespielt.',
    free: 'frei',
    sevenDays: '7 Tage',
    lowest: 'tiefster Wert',
    highest: 'höchster',
    average: 'Durchschnitt',
    loading: 'Lädt …',
    noHistory: 'Home Assistant hat dazu noch keinen Verlauf.',
  },

  trending: {
    button: 'Im Trend',
    title: 'Medien im Trend',
    today: 'Heute im Trend',
    topToday: 'Top 10 heute',
    movies: 'Filme',
    shows: 'Serien',
    seasons: (count) => (count === 1 ? '1 Staffel' : `${count} Staffeln`),
    rated: (rating) => `Bewertung ${rating}`,
    status: { requested: 'Angefragt', partial: 'Teilweise vorhanden', available: 'Vorhanden' },
    requestMovie: 'Film anfragen',
    requestShow: 'Serie anfragen',
    season: (number) => `Staffel ${number}`,
    chooseSeasons: 'Welche Staffeln?',
    all: 'Alle',
    requestSeasons: (numbers) =>
      numbers.length === 0
        ? 'Staffel wählen'
        : numbers.length === 1
          ? `Staffel ${numbers[0]} anfragen`
          : `${numbers.length} Staffeln anfragen`,
    cancel: 'Abbrechen',
    seeAll: 'Alle auf Seerr ansehen',
    errors: {
      unknown_command:
        'In Home Assistant läuft noch eine ältere Version der Integration Wohnung 3D. Kopiere ihren Ordner noch einmal und starte Home Assistant neu.',
      too_old: 'Dafür braucht es Seerr 3.2 oder neuer.',
      not_connected: 'Seerr ist in Home Assistant nicht eingerichtet.',
      cannot_connect: 'Seerr ist gerade nicht erreichbar.',
      refused: (reason) => `Seerr meldet: ${reason}`,
      unknown: 'Das hat nicht geklappt.',
    },
  },

  rain: {
    rain: 'Regen',
    snow: 'Schnee',
    from: (what, time) => `${what} ab ${time}`,
    soon: (what) => `Bald ${what}`,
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
