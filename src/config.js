/** Card options and their defaults. Documented for users in docs/options.md */
const DEFAULTS = {
  language: 'en',
  idle_seconds: 10,
  max_dpr: 2,
};

/** @param {object} config from the dashboard YAML */
export function readConfig(config) {
  // idle_minutes: 0 was the old way to switch idling off
  const legacy = config.idle_minutes === 0 ? { idle_seconds: 0 } : {};
  return { ...DEFAULTS, ...legacy, ...config };
}

/** Options that can be switched off as a whole: false, or an object with details. */
export const detailsOf = (option) => (option && typeof option === 'object' ? option : {});
