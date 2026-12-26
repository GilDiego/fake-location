import { installClock } from '../lib/clock.ts';
import { findCountry } from '../lib/countries.ts';
import { installPlace } from '../lib/place.ts';

// Runs inside the page, before its scripts, after c/<code>.js left the country here.
export default defineUnlistedScript(() => {
  const scope = globalThis as { __fakeCountry?: string };
  const country = findCountry(scope.__fakeCountry ?? '');
  delete scope.__fakeCountry;
  if (!country) return;
  installClock(globalThis, country.timeZone, country.locale);
  installPlace(globalThis, country);
});
