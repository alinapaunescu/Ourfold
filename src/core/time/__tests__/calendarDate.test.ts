import * as fc from 'fast-check';

import {
  addDays,
  addMinutesLocal,
  addMonthsClamped,
  addYearsClamped,
  calendarDate,
  calendarDateFromParts,
  compareDates,
  diffDays,
  diffMinutesLocal,
  fromEpochDay,
  isoWeekday,
  localDateTime,
  maxDate,
  minDate,
  parseCalendarDate,
  parseLocalDateTime,
  parseWallTime,
  startOfWeek,
  TimeValueError,
  toEpochDay,
  wallTime,
  wallTimeFromMinutes,
  wholeMonthsBetween,
  type CalendarDate,
} from '../index';

const d = (s: string) => calendarDate(s);
const DAY = 86_400_000;

/** Any date from 1900 to 2200. */
const anyDate = fc
  .integer({ min: toEpochDay(d('1900-01-01')), max: toEpochDay(d('2200-12-31')) })
  .map(fromEpochDay);

describe('CalendarDate validation', () => {
  it.each(['2027-01-01', '2028-02-29', '2000-02-29', '1999-12-31'])('accepts %s', (s) => {
    expect(parseCalendarDate(s)).toBe(s);
  });

  it.each([
    '2027-02-29',
    '1900-02-29',
    '2027-13-01',
    '2027-00-10',
    '2027-04-31',
    '2027-2-1',
    '27-01-01',
    '',
  ])('rejects %j', (s) => {
    expect(parseCalendarDate(s)).toBeNull();
    expect(() => calendarDate(s)).toThrow(TimeValueError);
  });

  it('builds dates from parts and rejects impossible ones', () => {
    expect(calendarDateFromParts(2028, 2, 29)).toBe('2028-02-29');
    expect(() => calendarDateFromParts(2027, 2, 29)).toThrow(TimeValueError);
  });
});

describe('epoch days', () => {
  it.each([
    ['1970-01-01', 0],
    ['1969-12-31', -1],
    ['2000-01-01', 10_957],
    ['2028-02-29', 21_243],
  ])('%s is epoch day %i', (s, n) => {
    expect(toEpochDay(d(s))).toBe(n);
    expect(fromEpochDay(n)).toBe(s);
  });

  it('agrees with Date.UTC for every date (property)', () => {
    fc.assert(
      fc.property(anyDate, (date) => {
        const [y, m, day] = date.split('-').map(Number) as [number, number, number];
        expect(toEpochDay(date)).toBe(Date.UTC(y, m - 1, day) / DAY);
      }),
    );
  });

  it('round-trips (property)', () => {
    fc.assert(fc.property(anyDate, (date) => fromEpochDay(toEpochDay(date)) === date));
  });
});

describe('day arithmetic', () => {
  it.each([
    ['2027-12-31', 1, '2028-01-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2028-02-29', 1, '2028-03-01'],
    ['2027-02-28', 1, '2027-03-01'],
    ['2028-01-01', -1, '2027-12-31'],
  ])('%s + %i day = %s', (from, n, to) => {
    expect(addDays(d(from), n)).toBe(to);
  });

  it('diffDays is b − a, across a year boundary and a leap day', () => {
    expect(diffDays(d('2027-12-25'), d('2028-01-04'))).toBe(10);
    expect(diffDays(d('2028-03-01'), d('2028-02-28'))).toBe(-2);
  });

  it('diffDays(a, addDays(a, n)) === n (property)', () => {
    fc.assert(
      fc.property(anyDate, fc.integer({ min: -20_000, max: 20_000 }), (date, n) => {
        const later = toEpochDay(date) + n;
        fc.pre(later >= toEpochDay(d('0001-01-01')) && later <= toEpochDay(d('9999-12-31')));
        return diffDays(date, addDays(date, n)) === n;
      }),
    );
  });

  it('compareDates agrees with diffDays (property)', () => {
    fc.assert(
      fc.property(anyDate, anyDate, (a, b) => compareDates(a, b) === Math.sign(diffDays(b, a))),
    );
  });

  it('min/max pick the right date', () => {
    expect(minDate(d('2027-01-02'), d('2026-12-31'))).toBe('2026-12-31');
    expect(maxDate(d('2027-01-02'), d('2026-12-31'))).toBe('2027-01-02');
  });
});

describe('month arithmetic', () => {
  it.each([
    ['2027-01-31', 1, '2027-02-28'],
    ['2028-01-31', 1, '2028-02-29'],
    ['2027-03-31', -1, '2027-02-28'],
    ['2027-12-15', 1, '2028-01-15'],
    ['2027-01-15', -13, '2025-12-15'],
    ['2027-05-31', 1, '2027-06-30'],
  ])('%s + %i month = %s', (from, n, to) => {
    expect(addMonthsClamped(d(from), n)).toBe(to);
  });

  it('a leap-day birthday falls on Feb 28 in other years', () => {
    expect(addYearsClamped(d('2028-02-29'), 1)).toBe('2029-02-28');
    expect(addYearsClamped(d('2028-02-29'), 4)).toBe('2032-02-29');
  });

  it.each([
    ['2027-01-31', '2027-02-27', 0],
    ['2027-01-31', '2027-02-28', 1],
    ['2028-02-29', '2029-02-28', 12],
    ['2027-03-10', '2027-03-09', 0],
    ['2027-05-10', '2027-03-10', -2],
  ])('whole months from %s to %s = %i', (a, b, n) => {
    expect(wholeMonthsBetween(d(a), d(b))).toBe(n);
  });

  it('addMonthsClamped never lands past the end of the month (property)', () => {
    fc.assert(
      fc.property(anyDate, fc.integer({ min: -240, max: 240 }), (date, n) => {
        const result: CalendarDate = addMonthsClamped(date, n);
        return result.slice(8) <= date.slice(8) && parseCalendarDate(result) === result;
      }),
    );
  });
});

describe('weekday', () => {
  it.each([
    ['1970-01-01', 4],
    ['2027-03-14', 7],
    ['2027-03-15', 1],
    ['2028-02-29', 2],
  ])('%s is ISO weekday %i', (s, w) => {
    expect(isoWeekday(d(s))).toBe(w);
  });
});

describe('startOfWeek (D12)', () => {
  // 2026-12-07 is a Monday; 2026-12-06 a Sunday.
  it.each<[string, 'mon' | 'sun', string]>([
    ['2026-12-07', 'mon', '2026-12-07'],
    ['2026-12-13', 'mon', '2026-12-07'],
    ['2026-12-06', 'mon', '2026-11-30'],
    ['2026-12-06', 'sun', '2026-12-06'],
    ['2026-12-12', 'sun', '2026-12-06'],
    ['2026-12-07', 'sun', '2026-12-06'],
  ])('%s, weeks from %s → %s', (date, start, expected) => {
    expect(startOfWeek(calendarDate(date), start)).toBe(expected);
  });

  it('is always on the chosen weekday, at most 6 days back', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 40_000 }), fc.constantFrom<'mon' | 'sun'>('mon', 'sun'), (days, start) => {
        const date = addDays(calendarDate('1970-01-01'), days);
        const first = startOfWeek(date, start);
        expect(isoWeekday(first)).toBe(start === 'mon' ? 1 : 7);
        const back = diffDays(first, date);
        expect(back).toBeGreaterThanOrEqual(0);
        expect(back).toBeLessThanOrEqual(6);
      }),
    );
  });
});

describe('wall times and local date-times', () => {
  it('validates wall times', () => {
    expect(parseWallTime('00:00')).toBe('00:00');
    expect(parseWallTime('23:59')).toBe('23:59');
    expect(parseWallTime('24:00')).toBeNull();
    expect(parseWallTime('9:00')).toBeNull();
    expect(() => wallTime('12:60')).toThrow(TimeValueError);
    expect(wallTimeFromMinutes(570)).toBe('09:30');
    expect(() => wallTimeFromMinutes(1440)).toThrow(TimeValueError);
  });

  it('validates local date-times', () => {
    expect(parseLocalDateTime('2028-02-29T23:59')).toBe('2028-02-29T23:59');
    expect(parseLocalDateTime('2027-02-29T10:00')).toBeNull();
    expect(parseLocalDateTime('2027-03-14T02:30:00')).toBeNull();
    expect(parseLocalDateTime('2027-03-14T25:00')).toBeNull();
    expect(() => localDateTime('2027-03-14 02:30')).toThrow(TimeValueError);
  });

  it('does wall-clock arithmetic across midnight and year ends', () => {
    expect(addMinutesLocal(localDateTime('2027-12-31T22:00'), 240)).toBe('2028-01-01T02:00');
    expect(addMinutesLocal(localDateTime('2028-03-01T00:30'), -60)).toBe('2028-02-29T23:30');
    expect(
      diffMinutesLocal(localDateTime('2027-03-14T00:00'), localDateTime('2027-03-14T06:00')),
    ).toBe(360);
  });
});
