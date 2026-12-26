// Fakes what the browser says about where it is: position and preferred language.
import type { Country } from './countries.ts';

export function installPlace(target: typeof globalThis, { latitude, longitude, locale }: Country): void {
  const language = locale.split('-')[0] ?? locale;
  const languages = Object.freeze([...new Set([locale, language, 'en'])]);
  Object.defineProperty(target.Navigator.prototype, 'language', { configurable: true, enumerable: true, get: () => locale });
  Object.defineProperty(target.Navigator.prototype, 'languages', { configurable: true, enumerable: true, get: () => languages });

  // Both only exist on secure pages.
  const Geolocation = (target as Partial<typeof globalThis>).Geolocation; // missing on http pages
  if (Geolocation) {
    const position = () => ({
      coords: { latitude, longitude, accuracy: 50, altitude: null, altitudeAccuracy: null, heading: null, speed: null },
      timestamp: Date.now(),
    });
    const answer = (success: PositionCallback) => {
      // The page only reads these fields, so a plain object stands for a GeolocationPosition.
      return target.setTimeout(() => success(position() as unknown as GeolocationPosition), 20);
    };
    Object.assign(Geolocation.prototype, {
      getCurrentPosition(success: PositionCallback) {
        answer(success);
      },
      // The position never moves, so a watch is one answer; its timer is its number.
      watchPosition: answer,
      clearWatch(watch: number) {
        target.clearTimeout(watch);
      },
    });
  }

  const Permissions = (target as Partial<typeof globalThis>).Permissions;
  if (Permissions) {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with .call below
    const query = Permissions.prototype.query;
    // "granted", because no real position is read.
    Permissions.prototype.query = async function (this: Permissions, descriptor: PermissionDescriptor) {
      const status = await query.call(this, descriptor);
      if (descriptor.name === 'geolocation') Object.defineProperty(status, 'state', { get: () => 'granted' });
      return status;
    };
  }
}
