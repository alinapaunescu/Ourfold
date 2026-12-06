// §8.6 recurrence tests through the calendar's own adapter (Phase 6 acceptance), plus overrides and zones.
import * as fc from 'fast-check';

import {
  addDays,
  calendarDate,
  instantToLocal,
  localDateTime,
  timeZoneId,
  type TimeZoneId,
} from '@/core/time';

import {
  expandEvent,
  expandEvents,
  isOccurrenceKey,
  occurrenceEnd,
  occurrenceStart,
  type CalendarEvent,
  type EventOverride,
  type Occurrence,
} from '../logic/occurrences';

const NY = timeZoneId('America/New_York');
const SYDNEY = timeZoneId('Australia/Sydney');
const BUCHAREST = timeZoneId('Europe/Bucharest');
const d = calendarDate;

function timed(start: string, end: string, tz: TimeZoneId, rrule: string | null = null): CalendarEvent {
  return {
    id: 'ev-1',
    sourceModule: 'calendar',
    title: 'Swimming',
    notes: null,
    location: null,
    timing: { kind: 'timed', startLocal: localDateTime(start), endLocal: localDateTime(end), tzid: tz },
    rrule,
    attendeeIds: [],
    wholeFamily: false,
    childId: null,
    color: null,
    reminders: [],
    reminderMinutes: null,
  };
}

function allDay(start: string, end: string, rrule: string | null = null): CalendarEvent {
  return { ...timed('2000-01-01T00:00', '2000-01-01T00:00', NY, rrule), timing: { kind: 'allDay', startDate: d(start), endDate: d(end) } };
}

function override(key: string, fields: Partial<EventOverride> = {}): EventOverride {
  return {
    id: `ov-${key}`,
    eventId: 'ev-1',
    originalOccurrence: key,
    cancelled: false,
    title: null,
    notes: null,
    location: null,
    startDate: null,
    endDate: null,
    startLocal: null,
    endLocal: null,
    attendeeIds: null,
    ...fields,
  };
}

const window = (from: string, to: string, tz: TimeZoneId) => ({ from: d(from), to: d(to), tz });
const localStarts = (occ: Occurrence[], tz: TimeZoneId) =>
  occ.map((o) => instantToLocal(occurrenceStart(o, tz), tz).localDateTime);

describe('§8.6 through the calendar adapter', () => {
  it('a weekly 09:00 event stays at 09:00 across spring-forward and fall-back in New York', () => {
    const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY');
    const spring = expandEvent(event, [], window('2027-03-01', '2027-03-21', NY));
    expect(localStarts(spring, NY)).toEqual(['2027-03-07T09:00', '2027-03-14T09:00', '2027-03-21T09:00']);
    const fall = expandEvent(event, [], window('2027-10-30', '2027-11-14', NY));
    expect(localStarts(fall, NY)).toEqual(['2027-10-31T09:00', '2027-11-07T09:00', '2027-11-14T09:00']);
    // The instants move by an hour with the clocks; the wall time doesn't.
    expect(fall.map((o) => (o.allDay ? '' : o.start))).toEqual([
      '2027-10-31T13:00:00.000Z',
      '2027-11-07T14:00:00.000Z',
      '2027-11-14T14:00:00.000Z',
    ]);
  });

  it('…and across both 2027 changes in Sydney', () => {
    const event = timed('2027-03-28T09:00', '2027-03-28T10:00', SYDNEY, 'FREQ=WEEKLY');
    expect(localStarts(expandEvent(event, [], window('2027-03-28', '2027-04-11', SYDNEY)), SYDNEY)).toEqual([
      '2027-03-28T09:00',
      '2027-04-04T09:00',
      '2027-04-11T09:00',
    ]);
    expect(localStarts(expandEvent(event, [], window('2027-09-26', '2027-10-10', SYDNEY)), SYDNEY)).toEqual([
      '2027-09-26T09:00',
      '2027-10-03T09:00',
      '2027-10-10T09:00',
    ]);
  });

  it('an event at 02:30 on the spring-forward day shifts to 03:00', () => {
    const event = timed('2027-03-12T02:30', '2027-03-12T03:00', NY, 'FREQ=DAILY');
    const occ = expandEvent(event, [], window('2027-03-14', '2027-03-14', NY));
    expect(occ.map((o) => o.key)).toEqual(['2027-03-14T02:30']);
    expect(localStarts(occ, NY)).toEqual(['2027-03-14T03:00']);
  });

  it('monthly on the 31st skips months without a 31st (RFC 5545, documented)', () => {
    const event = timed('2027-01-31T18:00', '2027-01-31T19:00', BUCHAREST, 'FREQ=MONTHLY');
    const occ = expandEvent(event, [], window('2027-01-01', '2027-06-30', BUCHAREST));
    expect(occ.map((o) => o.key)).toEqual(['2027-01-31T18:00', '2027-03-31T18:00', '2027-05-31T18:00']);
  });

  it('a cancelled single occurrence disappears and the others stay', () => {
    const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY');
    const occ = expandEvent(event, [override('2027-03-14T09:00', { cancelled: true })], window('2027-03-01', '2027-03-28', NY));
    expect(occ.map((o) => o.key)).toEqual(['2027-03-07T09:00', '2027-03-21T09:00', '2027-03-28T09:00']);
  });

  it('UNTIL (inclusive, local wall time) and COUNT', () => {
    const until = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY;UNTIL=20270321T090000');
    expect(expandEvent(until, [], window('2027-01-01', '2027-12-31', NY)).map((o) => o.key)).toEqual([
      '2027-03-07T09:00',
      '2027-03-14T09:00',
      '2027-03-21T09:00',
    ]);
    const count = allDay('2027-03-07', '2027-03-07', 'FREQ=DAILY;COUNT=3');
    expect(expandEvent(count, [], window('2027-01-01', '2027-12-31', NY)).map((o) => o.key)).toEqual([
      '2027-03-07',
      '2027-03-08',
      '2027-03-09',
    ]);
  });
});

describe('editing one occurrence', () => {
  const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY');

  it('changes only that occurrence (title, notes, attendees)', () => {
    const occ = expandEvent(
      event,
      [override('2027-03-14T09:00', { title: 'Swimming (Grandma)', attendeeIds: ['bob'] })],
      window('2027-03-01', '2027-03-21', NY),
    );
    expect(occ.map((o) => [o.key, o.title, o.attendeeIds, o.overridden])).toEqual([
      ['2027-03-07T09:00', 'Swimming', [], false],
      ['2027-03-14T09:00', 'Swimming (Grandma)', ['bob'], true],
      ['2027-03-21T09:00', 'Swimming', [], false],
    ]);
  });

  it('moves one occurrence in time, keeping its key and the series zone', () => {
    const moved = override('2027-03-14T09:00', {
      startLocal: localDateTime('2027-03-14T11:00'),
      endLocal: localDateTime('2027-03-14T12:30'),
    });
    const occ = expandEvent(event, [moved], window('2027-03-14', '2027-03-14', NY));
    expect(occ).toHaveLength(1);
    expect(occ[0]?.key).toBe('2027-03-14T09:00');
    expect(instantToLocal(occurrenceStart(occ[0]!, NY), NY).localDateTime).toBe('2027-03-14T11:00');
    expect(instantToLocal(occurrenceEnd(occ[0]!, NY), NY).localDateTime).toBe('2027-03-14T12:30');
  });

  it('finds an occurrence moved into the window from outside, and drops one moved out', () => {
    const intoWindow = override('2027-03-07T09:00', { startLocal: localDateTime('2027-03-16T09:00') });
    const outOfWindow = override('2027-03-14T09:00', { startLocal: localDateTime('2027-04-30T09:00') });
    const occ = expandEvent(event, [intoWindow, outOfWindow], window('2027-03-13', '2027-03-19', NY));
    expect(occ.map((o) => o.key)).toEqual(['2027-03-07T09:00']);
    // A moved occurrence without an end keeps the series' length.
    expect(instantToLocal(occurrenceEnd(occ[0]!, NY), NY).localDateTime).toBe('2027-03-16T10:00');
  });

  it('ignores overrides of other events and of slots that are not occurrences', () => {
    const other = { ...override('2027-03-14T09:00', { cancelled: true }), eventId: 'ev-2' };
    const bogus = override('2027-03-15T09:00', { startLocal: localDateTime('2027-03-15T10:00') });
    const occ = expandEvent(event, [other, bogus], window('2027-03-13', '2027-03-16', NY));
    expect(occ.map((o) => o.key)).toEqual(['2027-03-14T09:00']);
  });

  it('one-off events ignore overrides (they are edited directly)', () => {
    const once = timed('2027-03-14T09:00', '2027-03-14T10:00', NY);
    expect(expandEvent(once, [override('2027-03-14T09:00', { cancelled: true })], window('2027-03-14', '2027-03-14', NY))).toHaveLength(1);
  });

  it('never changes any other occurrence (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 30 }), fc.boolean(), (weekIndex, cancel) => {
        const series = timed('2027-01-03T09:00', '2027-01-03T10:00', NY, 'FREQ=WEEKLY');
        const range = window('2027-01-01', '2027-08-31', NY);
        const before = expandEvent(series, [], range);
        const target = before[weekIndex]!;
        const change = override(target.key, cancel ? { cancelled: true } : { title: 'Changed' });
        const after = expandEvent(series, [change], range);
        const untouched = (list: Occurrence[]) =>
          list.filter((o) => o.key !== target.key).map((o) => [o.key, o.title, occurrenceStart(o, NY)]);
        expect(untouched(after)).toEqual(untouched(before));
        expect(after.some((o) => o.key === target.key)).toBe(!cancel);
      }),
    );
  });
});

describe('all-day events', () => {
  it('a multi-day event overlapping the start of the window is included', () => {
    const holiday = allDay('2026-12-24', '2026-12-27');
    const occ = expandEvent(holiday, [], window('2026-12-26', '2026-12-31', NY));
    expect(occ).toHaveLength(1);
    expect(occ[0]).toMatchObject({ allDay: true, startDate: '2026-12-24', endDate: '2026-12-27' });
    expect(expandEvent(holiday, [], window('2026-12-28', '2026-12-31', NY))).toHaveLength(0);
  });

  it('a yearly birthday on the leap day only happens in leap years', () => {
    const birthday = allDay('2028-02-29', '2028-02-29', 'FREQ=YEARLY');
    expect(expandEvent(birthday, [], window('2028-01-01', '2033-12-31', NY)).map((o) => o.key)).toEqual([
      '2028-02-29',
      '2032-02-29',
    ]);
  });

  it('dates never shift with the viewer zone', () => {
    const holiday = allDay('2027-03-14', '2027-03-14');
    for (const tz of [NY, SYDNEY, timeZoneId('Pacific/Kiritimati'), timeZoneId('Pacific/Pago_Pago')]) {
      const occ = expandEvent(holiday, [], window('2027-03-14', '2027-03-14', tz));
      expect(occ.map((o) => (o.allDay ? o.startDate : null))).toEqual(['2027-03-14']);
    }
  });

  it('moves one occurrence to another day', () => {
    const weekly = allDay('2027-03-01', '2027-03-01', 'FREQ=WEEKLY');
    const occ = expandEvent(
      weekly,
      [override('2027-03-08', { startDate: d('2027-03-10'), endDate: d('2027-03-11') })],
      window('2027-03-07', '2027-03-12', NY),
    );
    expect(occ).toHaveLength(1);
    expect(occ[0]).toMatchObject({ key: '2027-03-08', startDate: '2027-03-10', endDate: '2027-03-11' });
  });
});

describe('time zones between devices (acceptance)', () => {
  it('an event made in Bucharest at 18:00 shows at 11:00 on a phone in New York', () => {
    const event = timed('2027-01-15T18:00', '2027-01-15T19:00', BUCHAREST);
    const seenInNewYork = expandEvent(event, [], window('2027-01-15', '2027-01-15', NY));
    expect(localStarts(seenInNewYork, NY)).toEqual(['2027-01-15T11:00']);
    const seenInBucharest = expandEvent(event, [], window('2027-01-15', '2027-01-15', BUCHAREST));
    expect(localStarts(seenInBucharest, BUCHAREST)).toEqual(['2027-01-15T18:00']);
  });

  it('a weekly Bucharest event keeps its Bucharest wall time, so New York sees it shift during their DST gap', () => {
    // The US moves clocks on 14 March 2027, Romania on 28 March: for two weeks the gap is 6 h instead of 7.
    const event = timed('2027-03-08T18:00', '2027-03-08T19:00', BUCHAREST, 'FREQ=WEEKLY');
    expect(localStarts(expandEvent(event, [], window('2027-03-08', '2027-03-29', NY)), NY)).toEqual([
      '2027-03-08T11:00',
      '2027-03-15T12:00',
      '2027-03-22T12:00',
      '2027-03-29T11:00',
    ]);
  });

  it('a late-evening event lands on the next local day east of its zone', () => {
    const event = timed('2027-06-01T22:30', '2027-06-01T23:30', NY);
    expect(expandEvent(event, [], window('2027-06-01', '2027-06-01', BUCHAREST))).toHaveLength(0);
    expect(localStarts(expandEvent(event, [], window('2027-06-02', '2027-06-02', BUCHAREST)), BUCHAREST)).toEqual([
      '2027-06-02T05:30',
    ]);
  });
});

describe('expandEvents and isOccurrenceKey', () => {
  it('sorts by start (all-day first on the same day) across events', () => {
    const a = { ...timed('2027-03-14T09:00', '2027-03-14T10:00', NY), id: 'a' };
    const b = { ...allDay('2027-03-14', '2027-03-14'), id: 'b' };
    const c = { ...timed('2027-03-14T08:00', '2027-03-14T08:30', NY), id: 'c' };
    expect(expandEvents([a, b, c], [], window('2027-03-14', addDays(d('2027-03-14'), 0), NY)).map((o) => o.event.id)).toEqual([
      'b',
      'c',
      'a',
    ]);
  });

  it('knows which keys are real occurrences', () => {
    const weekly = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY');
    expect(isOccurrenceKey(weekly, '2027-03-14T09:00')).toBe(true);
    expect(isOccurrenceKey(weekly, '2027-03-15T09:00')).toBe(false);
    expect(isOccurrenceKey(weekly, 'junk')).toBe(false);
    const daily = allDay('2027-03-07', '2027-03-07', 'FREQ=DAILY');
    expect(isOccurrenceKey(daily, '2027-03-09')).toBe(true);
    expect(isOccurrenceKey(daily, '2027-03-06')).toBe(false);
    expect(isOccurrenceKey(daily, 'junk')).toBe(false);
  });
});
