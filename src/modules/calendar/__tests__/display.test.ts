import type { CalendarItem } from '@/core/modules';
import { calendarDate, instant, localDateTime, timeZoneId, wallTime, type TimeZoneId } from '@/core/time';

import {
  ANYONE,
  applyFilters,
  eventHref,
  itemColors,
  itemDays,
  itemsByDay,
  monthMarks,
  nextUp,
  nextUpRank,
  occurrenceToItem,
} from '../logic/display';
import { expandEvents, type CalendarEvent } from '../logic/occurrences';
import { reminderRequests } from '../logic/reminders';

const NY = timeZoneId('America/New_York');
const BUCHAREST = timeZoneId('Europe/Bucharest');
const d = calendarDate;
const colors: Record<string, string> = { alice: '#111111', bob: '#222222' };
const colorOf = (id: string) => colors[id] ?? null;

function event(id: string, fields: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id,
    sourceModule: 'calendar',
    title: id,
    notes: null,
    location: null,
    timing: {
      kind: 'timed',
      startLocal: localDateTime('2027-03-17T09:00'),
      endLocal: localDateTime('2027-03-17T10:00'),
      tzid: NY,
    },
    rrule: null,
    attendeeIds: [],
    wholeFamily: false,
    childId: null,
    color: null,
    reminders: [],
    reminderMinutes: null,
    ...fields,
  };
}

const item = (fields: Partial<CalendarItem>): CalendarItem => ({
  id: 'i',
  moduleId: 'calendar',
  title: 'Item',
  date: d('2027-03-17'),
  allDay: true,
  ...fields,
});

const occurrencesOf = (events: CalendarEvent[], tz: TimeZoneId, from = '2027-03-16', to = '2027-03-19') =>
  expandEvents(events, [], { from: d(from), to: d(to), tz });

describe('occurrenceToItem', () => {
  it('maps a timed occurrence to the viewer’s day, with a single attendee’s colour', () => {
    const [o] = occurrencesOf([event('a', { attendeeIds: ['bob'] })], BUCHAREST);
    expect(occurrenceToItem(o!, BUCHAREST, colorOf)).toEqual({
      id: 'a|2027-03-17T09:00',
      moduleId: 'calendar',
      kind: 'event',
      title: 'a',
      date: '2027-03-17',
      allDay: false,
      start: '2027-03-17T13:00:00.000Z',
      end: '2027-03-17T14:00:00.000Z',
      color: '#222222',
      memberIds: ['bob'],
      href: '/calendar/event/a',
    });
  });

  it('links repeating occurrences with their key, and keeps multi-day all-day ranges', () => {
    const repeating = event('r', {
      rrule: 'FREQ=DAILY',
      timing: { kind: 'allDay', startDate: d('2027-03-17'), endDate: d('2027-03-18') },
      color: '#ABCDEF',
    });
    const [o] = occurrencesOf([repeating], NY, '2027-03-17', '2027-03-17');
    expect(occurrenceToItem(o!, NY, colorOf)).toEqual({
      id: 'r|2027-03-17',
      moduleId: 'calendar',
      kind: 'event',
      title: 'r',
      date: '2027-03-17',
      endDate: '2027-03-18',
      allDay: true,
      color: '#ABCDEF',
      href: '/calendar/event/r?occurrence=2027-03-17',
    });
    expect(eventHref('x', '2027-03-14T09:00')).toBe('/calendar/event/x?occurrence=2027-03-14T09%3A00');
  });
});

describe('days and dots', () => {
  it('a timed item covers the local days it touches; ending at midnight doesn’t touch the next day', () => {
    expect(itemDays(item({ allDay: false, start: instant('2027-03-17T22:00:00Z'), end: instant('2027-03-18T04:00:00Z') }), timeZoneId('UTC'))).toEqual([
      '2027-03-17',
      '2027-03-18',
    ]);
    expect(itemDays(item({ allDay: false, start: instant('2027-03-17T22:00:00Z'), end: instant('2027-03-18T00:00:00Z') }), timeZoneId('UTC'))).toEqual([
      '2027-03-17',
    ]);
    expect(itemDays(item({ endDate: d('2027-03-19') }), NY)).toEqual(['2027-03-17', '2027-03-18', '2027-03-19']);
  });

  it('groups items per day within the range', () => {
    const days = itemsByDay(
      [item({ id: 'a', endDate: d('2027-03-20') }), item({ id: 'b', date: d('2027-03-18') })],
      d('2027-03-18'),
      d('2027-03-19'),
      NY,
    );
    expect([...days.entries()].map(([day, list]) => [day, list.map((i) => i.id)])).toEqual([
      ['2027-03-18', ['a', 'b']],
      ['2027-03-19', ['a']],
    ]);
  });

  it('dots: one per member colour, de-duplicated and capped at four', () => {
    expect(itemColors(item({ memberIds: ['alice', 'bob', 'ghost'] }), colorOf, '#000000')).toEqual(['#111111', '#222222']);
    expect(itemColors(item({ color: '#333333' }), colorOf, '#000000')).toEqual(['#333333']);
    expect(itemColors(item({}), colorOf, '#000000')).toEqual(['#000000']);
    const marks = monthMarks(
      [
        item({ id: '1', memberIds: ['alice'] }),
        item({ id: '2', memberIds: ['alice', 'bob'] }),
        item({ id: '3', color: '#333333' }),
        item({ id: '4', color: '#444444' }),
        item({ id: '5', color: '#555555' }),
      ],
      d('2027-03-01'),
      d('2027-03-31'),
      NY,
      colorOf,
      '#000000',
    );
    expect(marks['2027-03-17']?.dots.map((dot) => dot.color)).toEqual(['#111111', '#222222', '#333333', '#444444']);
  });
});

describe('filters', () => {
  const items = [
    item({ id: 'alice', memberIds: ['alice'] }),
    item({ id: 'bob', memberIds: ['bob'] }),
    item({ id: 'family' }),
    item({ id: 'chore', moduleId: 'chores', memberIds: ['bob'] }),
  ];
  it('no filter shows everything', () => {
    expect(applyFilters(items, { members: [], modules: [] })).toHaveLength(4);
  });
  // D6 (ourfold-calendar.html) changed this: whole-family items used to stay under any member filter; now they come
  // with the "Anyone" chip.
  it('a member filter keeps that member’s items; “Anyone” keeps the whole family’s', () => {
    expect(applyFilters(items, { members: ['alice'], modules: [] }).map((i) => i.id)).toEqual(['alice']);
    expect(applyFilters(items, { members: [ANYONE], modules: [] }).map((i) => i.id)).toEqual(['family']);
    expect(applyFilters(items, { members: ['bob', ANYONE], modules: [] }).map((i) => i.id)).toEqual(['bob', 'family', 'chore']);
  });
  it('a source filter keeps only those modules; both combine', () => {
    expect(applyFilters(items, { members: [], modules: ['chores'] }).map((i) => i.id)).toEqual(['chore']);
    expect(applyFilters(items, { members: ['alice'], modules: ['chores'] })).toEqual([]);
  });
});

describe('Next up', () => {
  const now = instant('2027-03-17T13:30:00Z'); // 09:30 in New York
  const events = [
    event('ended', { timing: { kind: 'timed', startLocal: localDateTime('2027-03-17T08:00'), endLocal: localDateTime('2027-03-17T09:00'), tzid: NY } }),
    event('running', { timing: { kind: 'timed', startLocal: localDateTime('2027-03-17T09:00'), endLocal: localDateTime('2027-03-17T10:00'), tzid: NY } }),
    event('holiday', { timing: { kind: 'allDay', startDate: d('2027-03-18'), endDate: d('2027-03-18') } }),
    event('lunch', { timing: { kind: 'timed', startLocal: localDateTime('2027-03-17T12:00'), endLocal: localDateTime('2027-03-17T13:00'), tzid: NY } }),
    event('dinner', { timing: { kind: 'timed', startLocal: localDateTime('2027-03-18T19:00'), endLocal: localDateTime('2027-03-18T20:00'), tzid: NY } }),
    event('later', { timing: { kind: 'timed', startLocal: localDateTime('2027-03-19T09:00'), endLocal: localDateTime('2027-03-19T10:00'), tzid: NY } }),
  ];

  it('lists the next three of today and tomorrow that haven’t ended', () => {
    const list = nextUp(occurrencesOf(events, NY), now, NY);
    expect(list.map((o) => o.event.id)).toEqual(['running', 'lunch', 'holiday']);
    expect(nextUp(occurrencesOf(events, NY), now, NY, 10).map((o) => o.event.id)).toEqual([
      'running',
      'lunch',
      'holiday',
      'dinner',
    ]);
  });

  it('is coming up (tier 3) with a timed event within 3 hours, else good to know (4); hidden with nothing', () => {
    const running = nextUp(occurrencesOf(events, NY), now, NY);
    expect(nextUpRank(running, now, NY)).toEqual({ tier: 3, soonest: instant('2027-03-17T13:00:00Z') });
    const lunch = nextUp(occurrencesOf([events[3]!], NY), now, NY); // 12:00, in 2 h 30
    expect(nextUpRank(lunch, now, NY)).toEqual({ tier: 3, soonest: instant('2027-03-17T16:00:00Z') });
    expect(nextUpRank(lunch, instant('2027-03-17T12:59:00Z'), NY)?.tier).toBe(4); // 08:59: 3 h 01 away
    const dinner = nextUp(occurrencesOf([events[4]!], NY), now, NY); // tomorrow 19:00
    expect(nextUpRank(dinner, now, NY)?.tier).toBe(4);
    const allDayOnly = nextUp(occurrencesOf([events[2]!], NY), now, NY);
    expect(nextUpRank(allDayOnly, now, NY)?.tier).toBe(4);
    expect(nextUpRank([], now, NY)).toBeNull();
  });
});

describe('reminders', () => {
  const text = { timed: (time: string) => `at ${time}`, allDay: (date: string) => `on ${date}` };
  const now = instant('2027-03-17T12:00:00Z');

  it('fire before the start, only on attendees’ phones (everyone when nobody is picked)', () => {
    const events = [
      event('mine', { attendeeIds: ['alice'], reminderMinutes: 30 }),
      event('theirs', { attendeeIds: ['bob'], reminderMinutes: 30 }),
      event('family', { reminderMinutes: 0, rrule: 'FREQ=DAILY' }),
      event('silent'),
    ];
    const requests = reminderRequests(occurrencesOf(events, NY, '2027-03-17', '2027-03-18'), 'alice', now, NY, text);
    expect(requests.map((r) => [r.id, r.fireAt, r.url])).toEqual([
      ['event:family:2027-03-17T09:00', '2027-03-17T13:00:00.000Z', '/calendar/event/family?occurrence=2027-03-17T09%3A00'],
      ['event:mine:2027-03-17T09:00', '2027-03-17T12:30:00.000Z', '/calendar/event/mine'],
      ['event:family:2027-03-18T09:00', '2027-03-18T13:00:00.000Z', '/calendar/event/family?occurrence=2027-03-18T09%3A00'],
    ]);
    expect(requests[1]?.title).toBe('mine');
    expect(requests[1]?.body).toMatch(/^at 9:00/);
  });

  it('skip reminders whose time has passed; all-day ones count from midnight in the phone’s zone', () => {
    const late = event('late', { reminderMinutes: 1440 });
    expect(reminderRequests(occurrencesOf([late], NY, '2027-03-17', '2027-03-17'), 'alice', now, NY, text)).toEqual([]);
    const trip = event('trip', {
      reminderMinutes: -540,
      timing: { kind: 'allDay', startDate: d('2027-03-18'), endDate: d('2027-03-18') },
    });
    const [request] = reminderRequests(occurrencesOf([trip], NY, '2027-03-18', '2027-03-18'), 'alice', now, NY, text);
    expect(request?.fireAt).toBe('2027-03-18T13:00:00.000Z'); // 09:00 in New York
    expect(request?.body).toBe('on Thu, Mar 18');
  });

  it('D7: up to two reminders per event, each with its own id; the old value is ignored once there are new ones', () => {
    const swim = event('swim', {
      attendeeIds: ['alice'],
      reminders: [{ kind: '1h' }, { kind: 'time', time: wallTime('08:30') }],
      reminderMinutes: 1440,
      timing: { kind: 'timed', startLocal: localDateTime('2027-03-18T10:00'), endLocal: localDateTime('2027-03-18T11:00'), tzid: NY },
    });
    const requests = reminderRequests(occurrencesOf([swim], NY, '2027-03-18', '2027-03-18'), 'alice', now, NY, text);
    expect(requests.map((r) => [r.id, r.fireAt])).toEqual([
      ['event:swim:2027-03-18T10:00', '2027-03-18T13:00:00.000Z'], // 09:00, an hour before
      ['event:swim:2027-03-18T10:00:1', '2027-03-18T12:30:00.000Z'], // 08:30 on the day
    ]);
    expect(reminderRequests(occurrencesOf([swim], NY, '2027-03-18', '2027-03-18'), 'bob', now, NY, text)).toEqual([]);
  });

  it('D7: all-day events skip "1 hour before" and "at the time"; "morning of" is 09:00 that day', () => {
    const trip = event('trip', {
      reminders: [{ kind: 'at' }, { kind: 'morning' }],
      timing: { kind: 'allDay', startDate: d('2027-03-18'), endDate: d('2027-03-18') },
    });
    const requests = reminderRequests(occurrencesOf([trip], NY, '2027-03-18', '2027-03-18'), 'alice', now, NY, text);
    expect(requests.map((r) => r.fireAt)).toEqual(['2027-03-18T13:00:00.000Z']);
    expect(requests.every((r) => r.urgent !== true)).toBe(true);
  });
});
