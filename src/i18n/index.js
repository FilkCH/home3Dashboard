import de from './de.js';
import en from './en.js';

/**
 * @param {'en' | 'de' | 'auto'} option auto follows Home Assistant
 * @param {object} hass
 */
export function textsFor(option, hass) {
  const language = option === 'auto' ? hass.locale?.language || hass.language || 'en' : option;
  return language.startsWith('de') ? de : en;
}

/** Formats numbers, times and dates like the user set them up in Home Assistant. */
export class Formatter {
  constructor(texts, hass) {
    const own = hass.locale?.language || '';
    this.locale = own.startsWith(texts.language) ? own : texts.locale;
    this.hour12 = hass.locale?.time_format === '12';
  }

  number(value, digits = 0) {
    return Number(value).toLocaleString(this.locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }

  time(date) {
    return date.toLocaleTimeString(this.locale, { hour: '2-digit', minute: '2-digit', hour12: this.hour12 });
  }

  date(date) {
    return date.toLocaleDateString(this.locale, { weekday: 'long', day: 'numeric', month: 'long' });
  }

  weekday(date) {
    return date.toLocaleDateString(this.locale, { weekday: 'short' }).replace('.', '');
  }
}
