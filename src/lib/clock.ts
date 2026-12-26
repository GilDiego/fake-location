/* eslint-disable @typescript-eslint/unbound-method -- the originals are kept to be called with .call */
// Makes one window (or frame) believe it is in another time zone and language.

// A date alone, in the ISO format, is in UTC.
const UTC_DATE = /^(\d{4}|[+-]\d{6})(-\d\d){0,2}$/;
const ISO_TIME = /^(\d{4}|[+-]\d{6})(-\d\d){0,2}T/i;
const HAS_ZONE = /\d(:\d\d){1,2}(\.\d+)?\s*([ap]m)?\s*(Z|[+-]\d{1,2}(:?\d\d)?)|\sZ$|\b(GMT|UTC|UT|[ECMP][SD]T)\b/i;
const DAY = 86_400_000;
const QUARTER = 900_000;
/** Since then, every zone changes its offset on a quarter of an hour (but Hebron, one night of 2011). */
const REGULAR_SINCE = Date.UTC(1980, 0);
const SETTERS = ['FullYear', 'Month', 'Date', 'Hours', 'Minutes', 'Seconds', 'Milliseconds'] as const;

export function installClock(target: typeof globalThis, timeZone: string, locale: string): void {
  const RealDate = target.Date;
  const proto = RealDate.prototype;
  const RealFormat = target.Intl.DateTimeFormat;
  const real = {
    parse: RealDate.parse,
    getTime: proto.getTime,
    setTime: proto.setTime,
    toLocaleString: proto.toLocaleString,
    toLocaleDateString: proto.toLocaleDateString,
    toLocaleTimeString: proto.toLocaleTimeString,
  };

  const fields = new RealFormat('en-US', {
    timeZone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  });
  const longName = new RealFormat('en-US', { timeZone, timeZoneName: 'long' });

  const readOffset = (time: number): number => {
    const parts = Object.fromEntries(fields.formatToParts(time).map(({ type, value }) => [type, value]));
    const year = parts.era === 'BC' ? 1 - Number(parts.year) : Number(parts.year);
    const wall = new RealDate(0);
    wall.setUTCFullYear(year, Number(parts.month) - 1, Number(parts.day));
    wall.setUTCHours(Number(parts.hour), Number(parts.minute), Number(parts.second), 0);
    return real.getTime.call(wall) - Math.floor(time / 1000) * 1000;
  };
  const known = new Map<number, number>();
  /** Milliseconds the faked zone is ahead of UTC at an instant. */
  const offset = (time: number): number => {
    if (time < REGULAR_SINCE) return readOffset(time);
    const quarter = Math.floor(time / QUARTER);
    let found = known.get(quarter);
    if (found === undefined) {
      found = readOffset(time);
      if (known.size > 5000) known.clear();
      known.set(quarter, found);
    }
    return found;
  };
  /** The instant at which the faked zone shows this wall-clock time. */
  const fromWall = (wall: number): number => {
    if (!Number.isFinite(wall) || Math.abs(wall) > 8.64e15 - DAY) return NaN;
    const before = offset(wall - DAY);
    const after = offset(wall + DAY);
    if (offset(wall - before) === before) return wall - before;
    return offset(wall - after) === after ? wall - after : wall - before;
  };
  const shifted = (date: Date): Date => {
    const time = real.getTime.call(date);
    return new RealDate(Number.isNaN(time) ? NaN : time + offset(time));
  };

  const replace = (owner: object, name: string, value: unknown): void => {
    Object.defineProperty(owner, name, { value, configurable: true, writable: true });
  };

  for (const unit of ['FullYear', 'Month', 'Date', 'Day', 'Hours', 'Minutes', 'Seconds', 'Milliseconds'] as const) {
    const read = proto[`getUTC${unit}`];
    replace(proto, `get${unit}`, function (this: Date) {
      return read.call(shifted(this));
    });
  }
  replace(proto, 'getYear', function (this: Date) {
    return shifted(this).getUTCFullYear() - 1900;
  });
  replace(proto, 'getTimezoneOffset', function (this: Date) {
    const time = real.getTime.call(this);
    return Number.isNaN(time) ? NaN : 0 - Math.trunc(offset(time) / 60_000);
  });
  for (const unit of SETTERS) {
    // Each setter takes its own list of numbers; one signature covers them all.
    const write = proto[`setUTC${unit}`] as (this: Date, ...values: number[]) => number;
    replace(proto, `set${unit}`, function (this: Date, ...values: number[]) {
      const invalid = Number.isNaN(real.getTime.call(this));
      const wall = invalid && unit === 'FullYear' ? new RealDate(0) : shifted(this);
      return real.setTime.call(this, fromWall(write.apply(wall, values)));
    });
  }

  replace(proto, 'setYear', function (this: Date, year: number) {
    const whole = Math.trunc(year);
    return this.setFullYear(whole >= 0 && whole <= 99 ? 1900 + whole : year);
  });

  const dateText = (date: Date): string => {
    const [day, number, month, year] = shifted(date).toUTCString().replace(',', '').split(' ');
    return `${day} ${month} ${number} ${year}`;
  };
  const timeText = (date: Date): string => {
    const time = real.getTime.call(date);
    const minutes = Math.trunc(offset(time) / 60_000);
    const pad = (value: number) => String(value).padStart(2, '0');
    const zone = `${minutes < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(minutes) / 60))}${pad(Math.abs(minutes) % 60)}`;
    const name = longName.formatToParts(time).find((part) => part.type === 'timeZoneName')?.value ?? timeZone;
    return `${shifted(date).toUTCString().split(' ')[4]} GMT${zone} (${name})`;
  };
  const text = (write: (date: Date) => string) =>
    function (this: Date) {
      return Number.isNaN(real.getTime.call(this)) ? 'Invalid Date' : write(this);
    };
  replace(proto, 'toDateString', text(dateText));
  replace(proto, 'toTimeString', text(timeText));
  replace(proto, 'toString', text((date) => `${dateText(date)} ${timeText(date)}`));

  /** The faked zone, unless the page asks for one: an undefined one counts as none. */
  const withZone = (options?: Intl.DateTimeFormatOptions | null): Intl.DateTimeFormatOptions | null => {
    if (options === null || options?.timeZone !== undefined) return options; // null: the browser throws, as it should
    // On top of the page's object, so what it inherits still counts.
    return Object.create(options === undefined ? null : (Object(options) as object), { timeZone: { value: timeZone, enumerable: true } }) as Intl.DateTimeFormatOptions;
  };
  /** The faked language, unless the page asks for one: an empty list counts as none. */
  const withLocale = <L>(locales: L): L | string => (locales === undefined || (Array.isArray(locales) && locales.length === 0) ? locale : locales);

  for (const name of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'] as const) {
    const write = real[name];
    replace(proto, name, function (this: Date, locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
      return write.call(this, withLocale(locales), withZone(options) as Intl.DateTimeFormatOptions); // null goes on to throw
    });
  }

  const parse = (value: string): number => {
    const given = String(value);
    const time = real.parse(given);
    if (Number.isNaN(time) || UTC_DATE.test(given) || HAS_ZONE.test(given.trim())) return time;
    // The browser would read it in the real zone: read it as UTC to get the wall clock, then in the faked zone.
    return fromWall(real.parse(ISO_TIME.test(given) ? `${given}Z` : `${given} GMT`));
  };
  const FakeDate = new Proxy(RealDate, {
    construct(Target, args: unknown[], NewTarget: new (...values: unknown[]) => object) {
      let values = args;
      if (args.length > 1) values = [fromWall(Reflect.apply(RealDate.UTC, RealDate, args) as number)];
      else if (typeof args[0] === 'string') values = [parse(args[0])];
      return Reflect.construct(Target, values, NewTarget) as object;
    },
    apply: () => new FakeDate().toString(),
  });
  replace(RealDate, 'parse', parse);
  replace(proto, 'constructor', FakeDate);
  replace(target, 'Date', FakeDate);

  interface Writes {
    toLocaleString(locales?: unknown, options?: unknown): string;
  }
  const translate = (owner: object, fix = (options: unknown): unknown => options): void => {
    const write = (owner as Writes).toLocaleString; // every owner passed here has it
    replace(owner, 'toLocaleString', function (this: unknown, locales?: unknown, options?: unknown) {
      return write.call(this as Writes, withLocale(locales), fix(options)); // a wrong "this" throws, as in the browser
    });
  };

  const intl = target.Intl;
  for (const name of ['DateTimeFormat', 'NumberFormat', 'Collator', 'PluralRules', 'RelativeTimeFormat', 'ListFormat', 'Segmenter', 'DisplayNames', 'DurationFormat'] as const) {
    // Only the arguments change, so the constructors are treated alike.
    const Real = (intl as unknown as Record<string, unknown>)[name] as (new (...values: unknown[]) => object) | undefined;
    if (!Real) continue;
    const fill = ([locales, options, ...rest]: unknown[]): unknown[] => [
      withLocale(locales),
      name === 'DateTimeFormat' ? withZone(options as Intl.DateTimeFormatOptions | undefined) : options, // what the page passed
      ...rest,
    ];
    const Fake = new Proxy(Real, {
      construct: (Target, args: unknown[], NewTarget: new (...values: unknown[]) => object) => Reflect.construct(Target, fill(args), NewTarget),
      apply: (Target, self, args: unknown[]) => Reflect.apply(Target as unknown as (...values: unknown[]) => unknown, self, fill(args)) as object,
    });
    replace(Real.prototype as object, 'constructor', Fake);
    replace(intl, name, Fake);
  }
  const now = (target as unknown as { Temporal?: { Now: Record<string, (zone?: unknown) => unknown> } }).Temporal?.Now; // missing in older browsers
  if (now) {
    replace(now, 'timeZoneId', () => timeZone);
    for (const name of ['zonedDateTimeISO', 'plainDateTimeISO', 'plainDateISO', 'plainTimeISO']) {
      const read = now[name];
      if (read) replace(now, name, (zone?: unknown) => read.call(now, zone ?? timeZone));
    }
  }

  const temporal = (target as unknown as { Temporal?: Record<string, { prototype: Writes } | undefined> }).Temporal;
  for (const name of ['Instant', 'ZonedDateTime', 'PlainDateTime', 'PlainDate', 'PlainTime', 'PlainYearMonth', 'PlainMonthDay', 'Duration']) {
    const owner = temporal?.[name]?.prototype;
    // Only an instant takes its zone from the browser.
    if (owner) translate(owner, name === 'Instant' ? (options) => withZone(options as Intl.DateTimeFormatOptions | undefined) : undefined); // what the page passed
  }
  translate(target.Number.prototype);
  translate(target.BigInt.prototype);
}
