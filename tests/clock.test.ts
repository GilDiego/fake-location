import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';
import { installClock } from '../src/lib/clock.ts';

// A separate realm with its own Date and Intl, so the test runner keeps its own.
function fake(timeZone: string, locale: string) {
  const realm = runInNewContext('globalThis') as typeof globalThis;
  installClock(realm, timeZone, locale);
  return realm;
}
const instant = Date.UTC(2026, 0, 15, 12, 30);

test('an instant reads as the faked wall clock', () => {
  const { Date: D, Intl: I } = fake('Asia/Tokyo', 'ja-JP');
  const date = new D(instant);
  expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getDay(), date.getHours(), date.getMinutes()]).toEqual([2026, 0, 15, 4, 21, 30]);
  expect(date.getTimezoneOffset()).toBe(-540);
  expect(date.toString()).toBe('Thu Jan 15 2026 21:30:00 GMT+0900 (Japan Standard Time)');
  expect(date.getTime()).toBe(instant);
  expect(new I.DateTimeFormat().resolvedOptions()).toMatchObject({ timeZone: 'Asia/Tokyo', locale: 'ja-JP' });
  expect(date.toLocaleTimeString()).toBe('21:30:00');
  // Libraries pass the options they did not get as undefined.
  expect(new I.DateTimeFormat(undefined, { timeZone: undefined }).resolvedOptions().timeZone).toBe('Asia/Tokyo');
  expect(new I.DateTimeFormat('en', { timeZone: 'UTC' }).resolvedOptions()).toMatchObject({ timeZone: 'UTC', locale: 'en' });
});

test('wall-clock input is read in the faked zone', () => {
  const { Date: D } = fake('Asia/Tokyo', 'ja-JP');
  expect(new D(2026, 0, 15, 21, 30).getTime()).toBe(instant);
  expect(new D('2026-01-15T21:30:00').getTime()).toBe(instant);
  expect(D.parse('January 15, 2026 21:30')).toBe(instant);
  expect(new D('2026-01-15T12:30:00Z').getTime()).toBe(instant);
  expect(new D('2026-01-15').getTime()).toBe(Date.UTC(2026, 0, 15));
  const date = new D(instant);
  date.setHours(0, 0, 0, 0);
  expect(date.getTime()).toBe(Date.UTC(2026, 0, 14, 15));
});

test('summer time follows the zone', () => {
  const { Date: D } = fake('Europe/Madrid', 'es-ES');
  expect(new D(2026, 0, 1).getTimezoneOffset()).toBe(-60);
  expect(new D(2026, 6, 1).getTimezoneOffset()).toBe(-120);
  // 02:30 does not exist the night the clocks jump.
  expect(new D(2026, 2, 29, 2, 30).getHours()).toBe(3);
});

test('Temporal tells the faked zone and time', () => {
  const { Date: D, Temporal: T } = fake('Asia/Tokyo', 'ja-JP') as typeof globalThis & {
    Temporal: { Now: { timeZoneId(): string; plainDateTimeISO(zone?: string): { hour: number }; zonedDateTimeISO(zone?: string): { timeZoneId: string } } };
  };
  expect(T.Now.timeZoneId()).toBe('Asia/Tokyo');
  expect(T.Now.zonedDateTimeISO().timeZoneId).toBe('Asia/Tokyo');
  expect(T.Now.zonedDateTimeISO('UTC').timeZoneId).toBe('UTC');
  const hour = new D().getHours();
  expect([hour, (hour + 1) % 24]).toContain(T.Now.plainDateTimeISO().hour);
});

test('dates keep working as dates', () => {
  const { Date: D } = fake('Asia/Kolkata', 'en-IN');
  expect(new D(instant) instanceof D).toBe(true);
  expect(new D(instant).constructor).toBe(D);
  expect(typeof D()).toBe('string');
  expect(new D('nonsense').toString()).toBe('Invalid Date');
  expect(new D(instant).toISOString()).toBe('2026-01-15T12:30:00.000Z');
});
