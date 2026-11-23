import {
  calendarDate,
  expandDates,
  expandTimed,
  instant,
  instantToLocal,
  isValidRrule,
  localDateTime,
  nextDateOccurrence,
  TimeValueError,
  timeZoneId,
  type Override,
  type TimedSeries,
} from '../index';

const NY = timeZoneId('America/New_York');
const SYDNEY = timeZoneId('Australia/Sydney');
const d = (s: string) => calendarDate(s);
const range = (from: string, to: string) => ({ from: instant(from), to: instant(to) });

function weekly(dtstart: string, tz: typeof NY, rrule = 'FREQ=WEEKLY'): TimedSeries {
  return { dtstartLocal: localDateTime(dtstart), tzid: tz, rrule, durationMinutes: 60 };
}

describe('timed recurrence (floating wall-clock time)', () => {
  it('a weekly 09:00 event stays at 09:00 across spring-forward in New York', () => {
    const occ = expandTimed(
      weekly('2027-03-07T09:00', NY),
      range('2027-03-01T00:00Z', '2027-03-29T00:00Z'),
    );
    expect(occ.map((o) => instantToLocal(o.start, NY).localDateTime)).toEqual([
      '2027-03-07T09:00',
      '2027-03-14T09:00',
      '2027-03-21T09:00',
      '2027-03-28T09:00',
    ]);
    expect(occ[0]?.start).toBe('2027-03-07T14:00:00.000Z'); // EST
    expect(occ[1]?.start).toBe('2027-03-14T13:00:00.000Z'); // EDT
  });

  it('…and across fall-back in New York', () => {
    const occ = expandTimed(
      weekly('2027-10-31T09:00', NY),
      range('2027-10-30T00:00Z', '2027-11-15T00:00Z'),
    );
    expect(occ.map((o) => o.start)).toEqual([
      '2027-10-31T13:00:00.000Z',
      '2027-11-07T14:00:00.000Z',
      '2027-11-14T14:00:00.000Z',
    ]);
  });

  it("…and across both of Sydney's 2027 changes", () => {
    const autumn = expandTimed(
      weekly('2027-03-28T09:00', SYDNEY),
      range('2027-03-27T00:00Z', '2027-04-12T00:00Z'),
    );
    expect(autumn.map((o) => instantToLocal(o.start, SYDNEY).time)).toEqual([
      '09:00',
      '09:00',
      '09:00',
    ]);
    expect(autumn.map((o) => instantToLocal(o.start, SYDNEY).offsetMinutes)).toEqual([
      660, 600, 600,
    ]);
    const spring = expandTimed(
      weekly('2027-09-26T09:00', SYDNEY),
      range('2027-09-25T00:00Z', '2027-10-11T00:00Z'),
    );
    expect(spring.map((o) => instantToLocal(o.start, SYDNEY).offsetMinutes)).toEqual([
      600, 660, 660,
    ]);
  });

  it('an occurrence at 02:30 on the spring-forward day moves to 03:00', () => {
    const daily: TimedSeries = {
      dtstartLocal: localDateTime('2027-03-12T02:30'),
      tzid: NY,
      rrule: 'FREQ=DAILY',
      durationMinutes: 0,
    };
    const occ = expandTimed(daily, range('2027-03-13T00:00Z', '2027-03-16T00:00Z'));
    const spring = occ.find((o) => o.originalLocal === '2027-03-14T02:30');
    expect(spring?.start).toBe('2027-03-14T07:00:00.000Z');
    expect(instantToLocal(spring?.start ?? instant('1970-01-01T00:00Z'), NY).time).toBe('03:00');
  });

  it('COUNT and UNTIL (UNTIL is local wall time and inclusive)', () => {
    const counted = expandTimed(
      weekly('2027-03-07T09:00', NY, 'FREQ=DAILY;COUNT=3'),
      range('2027-01-01T00:00Z', '2028-01-01T00:00Z'),
    );
    expect(counted).toHaveLength(3);
    const until = expandTimed(
      weekly('2027-03-07T09:00', NY, 'RRULE:FREQ=WEEKLY;UNTIL=20270321T090000'),
      range('2027-01-01T00:00Z', '2028-01-01T00:00Z'),
    );
    expect(until.map((o) => o.originalLocal)).toEqual([
      '2027-03-07T09:00',
      '2027-03-14T09:00',
      '2027-03-21T09:00',
    ]);
  });

  it('a cancelled occurrence disappears; a modified one carries its changes', () => {
    const overrides = new Map<string, Override<{ title: string }>>([
      ['2027-03-14T09:00', { cancelled: true }],
      ['2027-03-21T09:00', { cancelled: false, changes: { title: 'Moved inside' } }],
    ]);
    const occ = expandTimed(
      weekly('2027-03-07T09:00', NY),
      range('2027-03-01T00:00Z', '2027-03-29T00:00Z'),
      overrides,
    );
    expect(occ.map((o) => o.originalLocal)).toEqual([
      '2027-03-07T09:00',
      '2027-03-21T09:00',
      '2027-03-28T09:00',
    ]);
    expect(occ[1]?.changes).toEqual({ title: 'Moved inside' });
    expect(occ[0]?.changes).toBeUndefined();
  });

  it('an overnight event that started before the range still shows', () => {
    const night: TimedSeries = {
      dtstartLocal: localDateTime('2027-06-01T22:00'),
      tzid: NY,
      rrule: 'FREQ=DAILY',
      durationMinutes: 240,
    };
    // 2027-06-02 00:00 to 12:00 New York time
    const occ = expandTimed(night, range('2027-06-02T04:00Z', '2027-06-02T16:00Z'));
    expect(occ.map((o) => o.originalLocal)).toEqual(['2027-06-01T22:00']);
    expect(occ[0]?.end).toBe('2027-06-02T06:00:00.000Z');
  });

  it('a one-off event and an empty range', () => {
    const once: TimedSeries = { ...weekly('2027-03-14T02:30', NY), rrule: null };
    expect(expandTimed(once, range('2027-03-14T00:00Z', '2027-03-15T00:00Z'))[0]?.start).toBe(
      '2027-03-14T07:00:00.000Z',
    );
    expect(expandTimed(once, range('2027-03-15T00:00Z', '2027-03-16T00:00Z'))).toEqual([]);
    expect(expandTimed(once, range('2027-03-16T00:00Z', '2027-03-15T00:00Z'))).toEqual([]);
  });

  it('rejects rules that carry their own DTSTART or TZID, or no FREQ', () => {
    expect(isValidRrule('FREQ=WEEKLY;BYDAY=MO,WE')).toBe(true);
    expect(isValidRrule('DTSTART:20270101T090000\nRRULE:FREQ=DAILY')).toBe(false);
    expect(isValidRrule('FREQ=DAILY;TZID=Europe/Bucharest')).toBe(false);
    expect(isValidRrule('BYDAY=MO')).toBe(false);
    expect(isValidRrule('not a rule')).toBe(false);
    expect(() =>
      expandTimed(
        weekly('2027-03-07T09:00', NY, 'nope'),
        range('2027-03-01T00:00Z', '2027-03-29T00:00Z'),
      ),
    ).toThrow(TimeValueError);
  });
});

describe('date-only recurrence (all-day events and chores)', () => {
  it('monthly on the 31st skips months without one (expected RFC 5545 behaviour)', () => {
    const occ = expandDates(
      { startDate: d('2027-01-31'), rrule: 'FREQ=MONTHLY;BYMONTHDAY=31' },
      { from: d('2027-01-01'), to: d('2027-12-31') },
    );
    expect(occ.map((o) => o.date)).toEqual([
      '2027-01-31',
      '2027-03-31',
      '2027-05-31',
      '2027-07-31',
      '2027-08-31',
      '2027-10-31',
      '2027-12-31',
    ]);
  });

  it('includes both ends of the range, and handles a leap day', () => {
    const occ = expandDates(
      { startDate: d('2028-02-27'), rrule: 'FREQ=DAILY' },
      { from: d('2028-02-28'), to: d('2028-03-01') },
    );
    expect(occ.map((o) => o.date)).toEqual(['2028-02-28', '2028-02-29', '2028-03-01']);
  });

  it('applies overrides by original date', () => {
    const overrides = new Map<string, Override<{ assignee: string }>>([
      ['2027-01-05', { cancelled: true }],
      ['2027-01-12', { cancelled: false, changes: { assignee: 'sam' } }],
    ]);
    const occ = expandDates(
      { startDate: d('2027-01-05'), rrule: 'FREQ=WEEKLY;COUNT=3' },
      { from: d('2027-01-01'), to: d('2027-01-31') },
      overrides,
    );
    expect(occ).toEqual([
      { date: '2027-01-12', changes: { assignee: 'sam' } },
      { date: '2027-01-19' },
    ]);
  });

  it('single dates and empty ranges', () => {
    const single = { startDate: d('2027-01-05'), rrule: null };
    expect(expandDates(single, { from: d('2027-01-01'), to: d('2027-01-31') })).toEqual([
      { date: '2027-01-05' },
    ]);
    expect(expandDates(single, { from: d('2027-02-01'), to: d('2027-02-28') })).toEqual([]);
    expect(expandDates(single, { from: d('2027-02-28'), to: d('2027-02-01') })).toEqual([]);
  });

  it('finds the next occurrence, or null when the series is over', () => {
    const series = { startDate: d('2027-01-05'), rrule: 'FREQ=WEEKLY;COUNT=3' };
    expect(nextDateOccurrence(series, d('2027-01-06'))).toBe('2027-01-12');
    expect(nextDateOccurrence(series, d('2027-01-12'))).toBe('2027-01-12');
    expect(nextDateOccurrence(series, d('2027-01-20'))).toBeNull();
    expect(nextDateOccurrence({ startDate: d('2027-01-05'), rrule: null }, d('2027-01-01'))).toBe(
      '2027-01-05',
    );
    expect(
      nextDateOccurrence({ startDate: d('2027-01-05'), rrule: null }, d('2027-01-06')),
    ).toBeNull();
  });
});
