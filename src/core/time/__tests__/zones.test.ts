import * as fc from 'fast-check';

import {
  addMinutes,
  calendarDate,
  compareInstants,
  deviceTimeZone,
  diffMinutesLocal,
  durationMinutes,
  FixedClock,
  fromEpochDay,
  instant,
  instantFromMillis,
  instantToLocal,
  instantToMillis,
  localDateOf,
  localDateTime,
  localDayRange,
  localToInstant,
  offsetMinutesAt,
  parseInstant,
  parseTimeZoneId,
  startOfLocalDay,
  systemClock,
  TimeValueError,
  timeZoneId,
  toEpochDay,
  wallTimeFromMinutes,
  combineLocal,
} from '../index';

const NY = timeZoneId('America/New_York');
const BUCHAREST = timeZoneId('Europe/Bucharest');
const SYDNEY = timeZoneId('Australia/Sydney');
const KIRITIMATI = timeZoneId('Pacific/Kiritimati');
const PAGO_PAGO = timeZoneId('Pacific/Pago_Pago');
const UTC = timeZoneId('UTC');
const ZONES = [NY, BUCHAREST, SYDNEY, KIRITIMATI, PAGO_PAGO, UTC];

const ms = (s: string) => instantToMillis(instant(s));

describe('Instant parsing', () => {
  it.each([
    ['2027-03-14T07:00:00Z', '2027-03-14T07:00:00.000Z'],
    ['2027-03-14T07:00Z', '2027-03-14T07:00:00.000Z'],
    ['2027-03-14 07:00:00.123456+00', '2027-03-14T07:00:00.123Z'],
    ['2027-03-14T09:00:00+02:00', '2027-03-14T07:00:00.000Z'],
    ['2027-03-14T02:00:00-0500', '2027-03-14T07:00:00.000Z'],
    ['2027-12-31T23:30:00-01:00', '2028-01-01T00:30:00.000Z'],
  ])('%s → %s', (input, expected) => {
    expect(parseInstant(input)).toBe(expected);
  });

  it.each([
    '2027-02-29T00:00Z',
    '2027-03-14T24:00Z',
    '2027-03-14T07:00',
    '2027-03-14T07:00+25:00',
    'nope',
  ])('rejects %j', (input) => {
    expect(parseInstant(input)).toBeNull();
    expect(() => instant(input)).toThrow(TimeValueError);
  });

  it('rejects non-finite milliseconds', () => {
    expect(() => instantFromMillis(Number.NaN)).toThrow(TimeValueError);
  });

  it('adds minutes, measures durations and compares', () => {
    const a = instant('2027-03-14T05:00:00Z');
    const b = addMinutes(a, 90);
    expect(b).toBe('2027-03-14T06:30:00.000Z');
    expect(durationMinutes(a, b)).toBe(90);
    expect(durationMinutes(b, a)).toBe(-90);
    expect(compareInstants(a, b)).toBe(-1);
    expect(compareInstants(b, a)).toBe(1);
    expect(compareInstants(a, a)).toBe(0);
  });
});

describe('TimeZoneId', () => {
  it('accepts IANA names and rejects unknown ones', () => {
    expect(parseTimeZoneId('Europe/Bucharest')).toBe('Europe/Bucharest');
    expect(parseTimeZoneId('Mars/Olympus_Mons')).toBeNull();
    expect(parseTimeZoneId('')).toBeNull();
    expect(() => timeZoneId('Nowhere')).toThrow(TimeValueError);
  });

  it('reports the runtime zone (the test:tz zone when set)', () => {
    const expected = process.env.OURFOLD_EXPECTED_TZ;
    if (expected) expect(deviceTimeZone()).toBe(expected);
    else expect(parseTimeZoneId(deviceTimeZone())).not.toBeNull();
  });
});

describe('UTC offsets', () => {
  it.each([
    [NY, '2027-01-15T12:00:00Z', -300],
    [NY, '2027-07-15T12:00:00Z', -240],
    [BUCHAREST, '2027-01-15T12:00:00Z', 120],
    [BUCHAREST, '2027-07-15T12:00:00Z', 180],
    [SYDNEY, '2027-01-15T12:00:00Z', 660],
    [SYDNEY, '2027-07-15T12:00:00Z', 600],
    [KIRITIMATI, '2027-07-15T12:00:00Z', 840],
    [PAGO_PAGO, '2027-07-15T12:00:00Z', -660],
    [UTC, '2027-07-15T12:00:00Z', 0],
  ])('%s at %s is %i minutes', (tz, at, offset) => {
    expect(offsetMinutesAt(ms(at), tz)).toBe(offset);
  });
});

describe('instant → local', () => {
  it.each([
    [NY, '2027-03-14T06:59:00Z', '2027-03-14T01:59'],
    [NY, '2027-03-14T07:00:00Z', '2027-03-14T03:00'],
    [NY, '2027-11-07T05:30:00Z', '2027-11-07T01:30'],
    [NY, '2027-11-07T06:30:00Z', '2027-11-07T01:30'],
    [BUCHAREST, '2027-03-28T01:00:00Z', '2027-03-28T04:00'],
    [BUCHAREST, '2027-10-31T00:30:00Z', '2027-10-31T03:30'],
    [SYDNEY, '2027-10-02T16:00:00Z', '2027-10-03T03:00'],
    [SYDNEY, '2027-04-03T15:30:00Z', '2027-04-04T02:30'],
    [KIRITIMATI, '2027-12-31T10:00:00Z', '2028-01-01T00:00'],
    [PAGO_PAGO, '2028-01-01T10:59:00Z', '2027-12-31T23:59'],
  ])('%s: %s reads %s', (tz, at, local) => {
    expect(instantToLocal(instant(at), tz).localDateTime).toBe(local);
  });

  it('gives the local calendar day', () => {
    const at = instant('2028-02-29T10:30:00Z');
    expect(localDateOf(at, KIRITIMATI)).toBe('2028-03-01');
    expect(localDateOf(at, PAGO_PAGO)).toBe('2028-02-28');
    expect(localDateOf(at, UTC)).toBe('2028-02-29');
  });
});

describe('local → instant (2027 DST transitions)', () => {
  it.each([
    // spring forward: the missing local time moves forward to the first valid minute
    [NY, '2027-03-14T02:30', '2027-03-14T07:00:00.000Z'],
    [NY, '2027-03-14T02:00', '2027-03-14T07:00:00.000Z'],
    [BUCHAREST, '2027-03-28T03:30', '2027-03-28T01:00:00.000Z'],
    [SYDNEY, '2027-10-03T02:30', '2027-10-02T16:00:00.000Z'],
    // fall back: the repeated local time resolves to the earlier instant
    [NY, '2027-11-07T01:30', '2027-11-07T05:30:00.000Z'],
    [BUCHAREST, '2027-10-31T03:30', '2027-10-31T00:30:00.000Z'],
    [SYDNEY, '2027-04-04T02:30', '2027-04-03T15:30:00.000Z'],
    // ordinary times and zones without DST
    [NY, '2027-03-14T03:00', '2027-03-14T07:00:00.000Z'],
    [KIRITIMATI, '2028-02-29T00:00', '2028-02-28T10:00:00.000Z'],
    [PAGO_PAGO, '2027-12-31T23:00', '2028-01-01T10:00:00.000Z'],
    [UTC, '2028-02-29T12:00', '2028-02-29T12:00:00.000Z'],
  ])('%s: %s happens at %s', (tz, local, expected) => {
    expect(localToInstant(localDateTime(local), tz)).toBe(expected);
  });

  // Kiritimati moved from UTC−10 to UTC+14 at local 1994-12-31T00:00: that whole day never happened there.
  it.each([
    ['1994-12-30T23:59', '1994-12-31T09:59:00.000Z', '1994-12-30T23:59'],
    ['1994-12-31T00:00', '1994-12-31T10:00:00.000Z', '1995-01-01T00:00'],
    ['1994-12-31T12:00', '1994-12-31T10:00:00.000Z', '1995-01-01T00:00'],
    ['1994-12-31T23:59', '1994-12-31T10:00:00.000Z', '1995-01-01T00:00'],
    ['1995-01-01T00:00', '1994-12-31T10:00:00.000Z', '1995-01-01T00:00'],
  ])('Kiritimati’s skipped day: %s happens at %s and reads %s', (local, expected, reads) => {
    const at = localToInstant(localDateTime(local), KIRITIMATI);
    expect(at).toBe(expected);
    expect(instantToLocal(at, KIRITIMATI).localDateTime).toBe(reads);
  });

  it('a skipped local day has no length', () => {
    const skipped = localDayRange(calendarDate('1994-12-31'), KIRITIMATI);
    expect(durationMinutes(skipped.start, skipped.end)).toBe(0);
  });

  it('measures real elapsed time across a DST change', () => {
    const start = localToInstant(localDateTime('2027-03-14T00:00'), NY);
    const end = localToInstant(localDateTime('2027-03-14T06:00'), NY);
    expect(durationMinutes(start, end)).toBe(300); // the clock skipped an hour
    const fallStart = localToInstant(localDateTime('2027-11-07T00:00'), NY);
    const fallEnd = localToInstant(localDateTime('2027-11-07T06:00'), NY);
    expect(durationMinutes(fallStart, fallEnd)).toBe(420);
  });

  it('local days are 23 or 25 hours long on DST days', () => {
    const spring = localDayRange(calendarDate('2027-03-14'), NY);
    expect(spring.start).toBe('2027-03-14T05:00:00.000Z');
    expect(durationMinutes(spring.start, spring.end)).toBe(23 * 60);
    const fall = localDayRange(calendarDate('2027-04-04'), SYDNEY);
    expect(durationMinutes(fall.start, fall.end)).toBe(25 * 60);
    expect(startOfLocalDay(calendarDate('2028-01-01'), KIRITIMATI)).toBe(
      '2027-12-31T10:00:00.000Z',
    );
  });
});

describe('engines without Intl formatToParts (older Hermes)', () => {
  it('falls back to parsing format() and gets the same offsets', () => {
    const proto = Intl.DateTimeFormat.prototype;
    const original = Object.getOwnPropertyDescriptor(proto, 'formatToParts');
    Object.defineProperty(proto, 'formatToParts', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      expect(offsetMinutesAt(ms('2027-07-15T12:00:00Z'), BUCHAREST)).toBe(180);
      expect(offsetMinutesAt(ms('2027-01-15T12:00:00Z'), NY)).toBe(-300);
      expect(localToInstant(localDateTime('2027-03-14T02:30'), NY)).toBe(
        '2027-03-14T07:00:00.000Z',
      );
      expect(instantToLocal(instant('2027-12-31T10:00:00Z'), KIRITIMATI).localDateTime).toBe(
        '2028-01-01T00:00',
      );
    } finally {
      if (original) Object.defineProperty(proto, 'formatToParts', original);
    }
  });
});

describe('properties (all test zones)', () => {
  const anyMinuteInstant = fc
    .integer({ min: ms('1990-01-01T00:00Z') / 60_000, max: ms('2060-01-01T00:00Z') / 60_000 })
    .map((minutes) => instantFromMillis(minutes * 60_000));
  const anyLocal = fc
    .tuple(
      fc.integer({
        min: toEpochDay(calendarDate('1990-01-01')),
        max: toEpochDay(calendarDate('2060-01-01')),
      }),
      fc.integer({ min: 0, max: 1439 }),
    )
    .map(([day, minute]) => combineLocal(fromEpochDay(day), wallTimeFromMinutes(minute)));
  const anyZone = fc.constantFrom(...ZONES);

  it('local → instant → local returns the same wall time, never a later instant', () => {
    fc.assert(
      fc.property(anyMinuteInstant, anyZone, (at, tz) => {
        const local = instantToLocal(at, tz).localDateTime;
        const back = localToInstant(local, tz);
        return instantToLocal(back, tz).localDateTime === local && compareInstants(back, at) <= 0;
      }),
      { numRuns: 300 },
    );
  });

  // The bound is the clock jump at the resolved instant, not a fixed hour: zones have skipped more than a DST
  // hour (Kiritimati skipped all of 1994-12-31, a 24 h jump, which once failed a fixed "≤ 60 min" bound).
  it('a local time only ever moves forward, onto a jump, by at most that jump', () => {
    fc.assert(
      fc.property(anyLocal, anyZone, (local, tz) => {
        const at = localToInstant(local, tz);
        const shifted = instantToLocal(at, tz).localDateTime;
        const moved = diffMinutesLocal(local, shifted);
        const atMs = instantToMillis(at);
        const jump = offsetMinutesAt(atMs, tz) - offsetMinutesAt(atMs - 60_000, tz);
        return moved === 0 || (jump > 0 && moved > 0 && moved <= jump);
      }),
      { numRuns: 300 },
    );
  });
});

describe('Clock', () => {
  it('FixedClock gives "today" per zone and only moves when told', () => {
    const clock = new FixedClock('2027-01-01T10:30:00Z');
    expect(clock.today(KIRITIMATI)).toBe('2027-01-02');
    expect(clock.today(PAGO_PAGO)).toBe('2026-12-31');
    expect(clock.today(NY)).toBe('2027-01-01');
    clock.advanceMinutes(14 * 60);
    expect(clock.now()).toBe('2027-01-02T00:30:00.000Z');
    expect(clock.today(NY)).toBe('2027-01-01');
    clock.set('2028-02-29T12:00:00Z');
    expect(clock.today(UTC)).toBe('2028-02-29');
  });

  it('systemClock returns valid values', () => {
    const now = systemClock.now();
    expect(parseInstant(now)).toBe(now);
    expect(calendarDate(systemClock.today(UTC))).toBeTruthy();
  });
});
