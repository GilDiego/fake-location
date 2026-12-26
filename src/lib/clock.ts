/* eslint-disable @typescript-eslint/unbound-method -- the originals are kept to be called with .call */
// Makes one window (or frame) believe it is in another time zone and language.

const UTC_DATE = /^\d{4}(-\d\d){0,2}$/;
const HAS_ZONE = /\d:\d\d(:\d\d(\.\d+)?)?\s*(Z|[+-]\d\d(:?\d\d)?)|\b(GMT|UTC|UT|[ECMP][SD]T)\b/i;
const DAY = 86_400_000;
const SETTERS = ['FullYear', 'Month', 'Date', 'Hours', 'Minutes', 'Seconds', 'Milliseconds'] as const;

export function installClock(target: typeof globalThis, timeZone: string, locale: string): void {
  const RealDate = target.Date;
  const proto = RealDate.prototype;
  const RealFormat = target.Intl.DateTimeFormat;
  const real = {
    parse: RealDate.parse,
    getTime: proto.getTime,
    setTime: proto.setTime,
    getTimezoneOffset: proto.getTimezoneOffset,
    toLocaleString: proto.toLocaleString,
    toLocaleDateString: proto.toLocaleDateString,
    toLocaleTimeString: proto.toLocaleTimeString,
  };

  const fields = new RealFormat('en-US', {
    timeZone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  });
  const longName = new RealFormat('en-US', { timeZone, timeZoneName: 'long' });

  /** Milliseconds the faked zone is ahead of UTC at an instant. */
  const offset = (time: number): number => {
    const parts = Object.fromEntries(fields.formatToParts(time).map(({ type, value }) => [type, value]));
    const year = parts.era === 'BC' ? 1 - Number(parts.year) : Number(parts.year);
    const wall = new RealDate(0);
    wall.setUTCFullYear(year, Number(parts.month) - 1, Number(parts.day));
    wall.setUTCHours(Number(parts.hour), Number(parts.minute), Number(parts.second), 0);
    return real.getTime.call(wall) - Math.floor(time / 1000) * 1000;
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
    return Number.isNaN(time) ? NaN : -Math.round(offset(time) / 60_000);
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

  const dateText = (date: Date): string => {
    const [day, number, month, year] = shifted(date).toUTCString().replace(',', '').split(' ');
    return `${day} ${month} ${number} ${year}`;
  };
  const timeText = (date: Date): string => {
    const time = real.getTime.call(date);
    const minutes = Math.round(offset(time) / 60_000);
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
  const withZone = (options?: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions => ({ ...options, timeZone: options?.timeZone ?? timeZone });

  for (const name of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'] as const) {
    const write = real[name];
    replace(proto, name, function (this: Date, locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
      return write.call(this, locales ?? locale, withZone(options));
    });
  }

  const parse = (value: string): number => {
    const time = real.parse(value);
    const trimmed = String(value).trim();
    if (Number.isNaN(time) || UTC_DATE.test(trimmed) || HAS_ZONE.test(trimmed)) return time;
    // The browser read it as a time in the real zone: take the wall clock back and read it in the faked one.
    return fromWall(time - real.getTimezoneOffset.call(new RealDate(time)) * 60_000);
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

  const intl = target.Intl;
  for (const name of ['DateTimeFormat', 'NumberFormat', 'Collator', 'PluralRules', 'RelativeTimeFormat', 'ListFormat', 'Segmenter', 'DisplayNames'] as const) {
    // Only the arguments change, so the constructors are treated alike.
    const Real = intl[name] as unknown as (new (...values: unknown[]) => object) | undefined;
    if (!Real) continue;
    const fill = ([locales, options, ...rest]: unknown[]): unknown[] => [
      locales ?? locale,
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
  const now = (target as { Temporal?: { Now: Record<string, (zone?: unknown) => unknown> } }).Temporal?.Now; // missing in older browsers
  if (now) {
    replace(now, 'timeZoneId', () => timeZone);
    for (const name of ['zonedDateTimeISO', 'plainDateTimeISO', 'plainDateISO', 'plainTimeISO']) {
      const read = now[name];
      if (read) replace(now, name, (zone?: unknown) => read.call(now, zone ?? timeZone));
    }
  }

  const numberText = target.Number.prototype.toLocaleString;
  replace(target.Number.prototype, 'toLocaleString', function (this: number, locales?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions) {
    return numberText.call(this, locales ?? locale, options);
  });
}
