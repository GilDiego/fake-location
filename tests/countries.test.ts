import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { COUNTRIES } from '../src/lib/countries.ts';

test('every country has a real code, point, time zone and locale', () => {
  const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
  expect(COUNTRIES.length).toBeGreaterThan(190);
  expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
  for (const { code, latitude, longitude, timeZone, locale } of COUNTRIES) {
    expect(names.of(code), code).toBeDefined();
    expect(Math.abs(latitude), code).toBeLessThanOrEqual(90);
    expect(Math.abs(longitude), code).toBeLessThanOrEqual(180);
    expect(() => new Intl.DateTimeFormat('en', { timeZone }), code).not.toThrow();
    expect(new Intl.Locale(locale).region, code).toBe(code);
    expect(existsSync(`node_modules/country-flag-icons/3x2/${code}.svg`), code).toBe(true);
  }
});
