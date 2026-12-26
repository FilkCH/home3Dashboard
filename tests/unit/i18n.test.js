import assert from 'node:assert/strict';
import { test } from 'node:test';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { Formatter, textsFor } from '../../src/i18n/index.js';

const keysOf = (texts, path = '') =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'object' ? keysOf(value, `${path}${key}.`) : [`${path}${key} ${typeof value}`],
  );

test('both languages have the same texts', () => {
  assert.deepEqual(keysOf(de).sort(), keysOf(en).sort());
});

test('auto follows Home Assistant, unknown languages get English', () => {
  assert.equal(textsFor('auto', { locale: { language: 'de-CH' } }), de);
  assert.equal(textsFor('auto', { locale: { language: 'fr' } }), en);
  assert.equal(textsFor('en', { locale: { language: 'de' } }), en);
});

test('12-hour clock if the user set it in Home Assistant', () => {
  const evening = new Date(2026, 0, 1, 21, 5);
  assert.match(
    new Formatter(en, { locale: { language: 'en', time_format: '12' } }).time(evening),
    /09:05\s?pm/i,
  );
  assert.equal(new Formatter(en, { locale: { language: 'en', time_format: '24' } }).time(evening), '21:05');
});
