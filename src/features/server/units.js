const KIBI = 1024;

/** Units as Home Assistant writes them, in lower case, as gigabytes. */
const GIGABYTES = {
  b: 1e-9,
  kb: 1e-6,
  mb: 1e-3,
  gb: 1,
  tb: 1e3,
  pb: 1e6,
  kib: KIBI / 1e9,
  mib: KIBI ** 2 / 1e9,
  gib: KIBI ** 3 / 1e9,
  tib: KIBI ** 4 / 1e9,
};

const BYTES_PER_SECOND = {
  'bit/s': 0.125,
  'kbit/s': 125,
  'mbit/s': 125e3,
  'gbit/s': 125e6,
  'b/s': 1,
  'kb/s': 1e3,
  'mb/s': 1e6,
  'gb/s': 1e9,
  'kib/s': KIBI,
  'mib/s': KIBI ** 2,
  'gib/s': KIBI ** 3,
};

export const toGigabytes = (value, unit = 'GB') => value * (GIGABYTES[unit.toLowerCase()] ?? 1);
export const toBytesPerSecond = (value, unit = 'B/s') => value * (BYTES_PER_SECOND[unit.toLowerCase()] ?? 1);
