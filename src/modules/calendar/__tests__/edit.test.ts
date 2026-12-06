import {
  calendarDate,
  instant,
  localDateTime,
  timeZoneId,
  wallTime,
  type TimeZoneId,
} from '@/core/time';

import {
  changedOverrideColumns,
  columnsOf,
  formForEvent,
  formForNew,
  newEventColumns,
  overrideColumnsOf,
  overrideId,
  planOccurrenceEdit,
  planSeriesEdit,
  validateForm,
  type EventForm,
} from '../logic/edit';
import { expandEvent, occurrenceAt, type CalendarEvent, type EventOverride } from '../logic/occurrences';

const NY = timeZoneId('America/New_York');
const BUCHAREST = timeZoneId('Europe/Bucharest');
const d = calendarDate;

function timed(start: string, end: string, tz: TimeZoneId, rrule: string | null = null): CalendarEvent {
  return {
    id: 'ev-1',
    sourceModule: 'calendar',
    title: 'Swimming',
    notes: 'Bring towels',
    location: null,
    timing: { kind: 'timed', startLocal: localDateTime(start), endLocal: localDateTime(end), tzid: tz },
    rrule,
    attendeeIds: ['bob', 'alice'],
    wholeFamily: false,
    childId: 'ada',
    color: null,
    reminders: [],
    reminderMinutes: 30,
  };
}

const allDay = (start: string, end: string, rrule: string | null = null): CalendarEvent => ({
  ...timed('2000-01-01T00:00', '2000-01-01T00:00', NY, rrule),
  timing: { kind: 'allDay', startDate: d(start), endDate: d(end) },
});

describe('new events', () => {
  it('start at the next full hour today, or 09:00 on another day; one hour long', () => {
    const now = instant('2027-03-17T14:20:00Z'); // 10:20 in New York
    expect(formForNew(d('2027-03-17'), null, now, NY)).toMatchObject({
      startDate: '2027-03-17',
      startTime: '11:00',
      endDate: '2027-03-17',
      endTime: '12:00',
      allDay: false,
      repeat: { kind: 'none' },
    });
    expect(formForNew(d('2027-03-20'), null, now, NY)).toMatchObject({ startTime: '09:00', endTime: '10:00' });
    // 23:40 → midnight tomorrow
    expect(formForNew(d('2027-03-17'), null, instant('2027-03-18T03:40:00Z'), NY)).toMatchObject({
      startDate: '2027-03-18',
      startTime: '00:00',
    });
    expect(formForNew(d('2027-03-20'), wallTime('15:30'), now, NY)).toMatchObject({
      startTime: '15:30',
      endTime: '16:30',
    });
  });

  it('are stored in the device zone as wall-clock time', () => {
    const form = { ...formForNew(d('2027-03-17'), wallTime('18:00'), instant('2027-03-17T10:00Z'), BUCHAREST), title: ' Dentist ' };
    expect(newEventColumns({ ...form, attendeeIds: ['b', 'a', 'b'], notes: '  ' }, BUCHAREST)).toEqual({
      title: 'Dentist',
      notes: null,
      location: null,
      all_day: 0,
      start_date: null,
      end_date: null,
      dtstart_local: '2027-03-17T18:00',
      dtend_local: '2027-03-17T19:00',
      tzid: 'Europe/Bucharest',
      rrule: null,
      attendee_user_ids: '["a","b"]',
      whole_family: 0,
      child_id: null,
      reminders: '[]',
      reminder_minutes: null,
    });
  });

  it('D7: nobody picked is stored as the whole family; reminders as JSON text', () => {
    const form = { ...formForNew(d('2027-03-17'), wallTime('18:00'), instant('2027-03-17T10:00Z'), BUCHAREST), title: 'Party' };
    const columns = newEventColumns({ ...form, reminders: [{ kind: '1h' }, { kind: 'morning' }] }, BUCHAREST);
    expect(columns.whole_family).toBe(1);
    expect(columns.reminders).toBe('[{"kind":"1h"},{"kind":"morning"}]');
  });

  it('all-day ones keep dates only, and a weekly repeat defaults to the start weekday', () => {
    const form: EventForm = {
      ...formForNew(d('2027-03-17'), null, instant('2027-03-01T00:00Z'), NY),
      title: 'Trip',
      allDay: true,
      endDate: d('2027-03-19'),
      repeat: { kind: 'weekly', days: [] },
    };
    expect(newEventColumns(form, NY)).toMatchObject({
      all_day: 1,
      start_date: '2027-03-17',
      end_date: '2027-03-19',
      dtstart_local: null,
      tzid: null,
      rrule: 'FREQ=WEEKLY;BYDAY=WE',
    });
  });

  it('validates the title and the order of start and end', () => {
    const form = { ...formForNew(d('2027-03-17'), wallTime('10:00'), instant('2027-03-01T00:00Z'), NY), title: 'x' };
    expect(validateForm(form)).toBeNull();
    expect(validateForm({ ...form, title: '  ' })).toBe('titleRequired');
    expect(validateForm({ ...form, endTime: wallTime('09:00') })).toBe('endBeforeStart');
    expect(validateForm({ ...form, endDate: d('2027-03-16') })).toBe('endBeforeStart');
    expect(validateForm({ ...form, allDay: true, endTime: wallTime('09:00') })).toBeNull();
  });
});

describe('the form for an existing event', () => {
  it('shows a Bucharest event in the viewer’s New York time', () => {
    const event = timed('2027-01-15T18:00', '2027-01-15T19:30', BUCHAREST);
    expect(formForEvent(event, null, NY)).toMatchObject({
      startDate: '2027-01-15',
      startTime: '11:00',
      endTime: '12:30',
      attendeeIds: ['alice', 'bob'],
      notes: 'Bring towels',
      location: '',
      reminderMinutes: 30,
    });
  });

  it('shows the opened occurrence with its own changes', () => {
    const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY');
    const override: EventOverride = {
      id: 'o',
      eventId: 'ev-1',
      originalOccurrence: '2027-03-14T09:00',
      cancelled: false,
      title: 'Swimming (Grandma)',
      notes: null,
      location: null,
      startDate: null,
      endDate: null,
      startLocal: localDateTime('2027-03-14T11:00'),
      endLocal: null,
      attendeeIds: null,
    };
    const occurrence = occurrenceAt(event, override, '2027-03-14T09:00');
    expect(formForEvent(event, occurrence, NY)).toMatchObject({
      title: 'Swimming (Grandma)',
      startDate: '2027-03-14',
      startTime: '11:00',
      endTime: '12:00',
    });
  });

  it('all-day events show their dates (and default times for switching to timed)', () => {
    expect(formForEvent(allDay('2027-12-24', '2027-12-26'), null, NY)).toMatchObject({
      allDay: true,
      startDate: '2027-12-24',
      endDate: '2027-12-26',
      startTime: '09:00',
    });
  });
});

describe('"All events" and one-off edits', () => {
  it('write only the fields changed since the form opened', () => {
    const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY;BYDAY=SU');
    const initial = formForEvent(event, null, NY);
    const plan = planSeriesEdit(event, initial, { ...initial, title: 'Swim club ', notes: '' }, NY);
    expect(plan).toEqual({ changes: { title: 'Swim club', notes: null }, resetOverrides: false });
    expect(planSeriesEdit(event, initial, initial, NY).changes).toEqual({});
  });

  it('keep the event’s zone when the time isn’t touched, even when viewed from another zone', () => {
    const event = timed('2027-01-15T18:00', '2027-01-15T19:00', BUCHAREST);
    const initial = formForEvent(event, null, NY);
    expect(planSeriesEdit(event, initial, { ...initial, location: 'Pool' }, NY).changes).toEqual({ location: 'Pool' });
  });

  it('move to the editor’s zone when the time is changed', () => {
    const event = timed('2027-01-15T18:00', '2027-01-15T19:00', BUCHAREST);
    const initial = formForEvent(event, null, NY); // 11:00–12:00 in New York
    const plan = planSeriesEdit(event, initial, { ...initial, startTime: wallTime('12:00'), endTime: wallTime('13:00') }, NY);
    expect(plan.changes).toEqual({
      dtstart_local: '2027-01-15T12:00',
      dtend_local: '2027-01-15T13:00',
      tzid: 'America/New_York',
    });
  });

  it('shift the whole series when edited from a later occurrence, and drop single-event changes', () => {
    const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY;BYDAY=SU');
    const third = expandEvent(event, [], { from: d('2027-03-21'), to: d('2027-03-21'), tz: NY })[0]!;
    const initial = formForEvent(event, third, NY);
    expect(initial.startDate).toBe('2027-03-21');
    // Moved from Sunday 09:00 to Monday 10:00 → the series starts a day later at 10:00, on Mondays.
    const plan = planSeriesEdit(
      event,
      initial,
      {
        ...initial,
        startDate: d('2027-03-22'),
        endDate: d('2027-03-22'),
        startTime: wallTime('10:00'),
        endTime: wallTime('11:00'),
        repeat: { kind: 'weekly', days: [1] },
      },
      NY,
    );
    expect(plan).toEqual({
      changes: {
        dtstart_local: '2027-03-08T10:00',
        dtend_local: '2027-03-08T11:00',
        rrule: 'FREQ=WEEKLY;BYDAY=MO',
      },
      resetOverrides: true,
    });
  });

  it('switch between all-day and timed', () => {
    const event = allDay('2027-12-24', '2027-12-24');
    const initial = formForEvent(event, null, NY);
    expect(planSeriesEdit(event, initial, { ...initial, allDay: false }, NY).changes).toEqual({
      all_day: 0,
      start_date: null,
      end_date: null,
      dtstart_local: '2027-12-24T09:00',
      dtend_local: '2027-12-24T10:00',
      tzid: 'America/New_York',
    });
  });

  it('a changed repeat rule drops single-event changes; other changes keep them', () => {
    const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY');
    const initial = formForEvent(event, null, NY);
    expect(planSeriesEdit(event, initial, { ...initial, repeat: { kind: 'daily' } }, NY)).toEqual({
      changes: { rrule: 'FREQ=DAILY' },
      resetOverrides: true,
    });
    expect(planSeriesEdit(event, initial, { ...initial, attendeeIds: ['alice'], childId: null, reminders: [{ kind: 'at' }] }, NY)).toEqual({
      // New reminders replace the old single one (D7).
      changes: { attendee_user_ids: '["alice"]', child_id: null, reminders: '[{"kind":"at"}]', reminder_minutes: null },
      resetOverrides: false,
    });
  });

  it('D7: the old single reminder stays until the reminders are edited; picking nobody means the whole family', () => {
    const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY);
    const initial = formForEvent(event, null, NY);
    expect(initial.reminderMinutes).toBe(30);
    expect(planSeriesEdit(event, initial, { ...initial, title: 'Swim' }, NY).changes).toEqual({ title: 'Swim' });
    expect(planSeriesEdit(event, initial, { ...initial, attendeeIds: [] }, NY).changes).toEqual({
      attendee_user_ids: '[]',
      whole_family: 1,
    });
    // Once an event has new reminders, the old value isn't shown.
    expect(formForEvent({ ...event, reminders: [{ kind: '1h' }] }, null, NY).reminderMinutes).toBeNull();
  });

  it('columnsOf round-trips the stored shape', () => {
    expect(columnsOf(allDay('2027-12-24', '2027-12-26'))).toMatchObject({ all_day: 1, start_date: '2027-12-24', tzid: null });
  });
});

describe('"This event" edits', () => {
  const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY');
  const key = '2027-03-14T09:00';
  const opened = () => formForEvent(event, occurrenceAt(event, null, key), NY);

  it('store only what differs from the series', () => {
    const initial = opened();
    expect(planOccurrenceEdit(event, key, null, initial, { ...initial, title: 'Swimming (Grandma)' }, NY)).toEqual({
      ...overrideColumnsOf(null),
      title: 'Swimming (Grandma)',
    });
  });

  it('moving it stores the new time in the series zone', () => {
    const bucharest = timed('2027-03-07T18:00', '2027-03-07T19:00', BUCHAREST, 'FREQ=WEEKLY');
    const k = '2027-03-14T18:00';
    const initial = formForEvent(bucharest, occurrenceAt(bucharest, null, k), NY); // 12:00 in New York (EDT)
    expect(initial.startTime).toBe('12:00');
    const plan = planOccurrenceEdit(bucharest, k, null, initial, { ...initial, startTime: wallTime('13:00'), endTime: wallTime('14:30') }, NY);
    expect(plan).toMatchObject({ dtstart_local: '2027-03-14T19:00', dtend_local: '2027-03-14T20:30' });
  });

  it('a field set back to the series value becomes null again, and untouched fields keep the row’s value', () => {
    const existing: EventOverride = {
      id: overrideId('ev-1', key),
      eventId: 'ev-1',
      originalOccurrence: key,
      cancelled: false,
      title: 'Swimming (Grandma)',
      notes: null,
      location: 'Lido',
      startDate: null,
      endDate: null,
      startLocal: localDateTime('2027-03-14T11:00'),
      endLocal: localDateTime('2027-03-14T12:00'),
      attendeeIds: null,
    };
    const initial = formForEvent(event, occurrenceAt(event, existing, key), NY);
    const after = planOccurrenceEdit(
      event,
      key,
      existing,
      initial,
      { ...initial, title: 'Swimming', startTime: wallTime('09:00'), endTime: wallTime('10:00'), attendeeIds: ['alice'] },
      NY,
    );
    expect(after).toEqual({
      title: null,
      notes: null,
      location: 'Lido',
      start_date: null,
      end_date: null,
      dtstart_local: null,
      dtend_local: null,
      attendee_user_ids: '["alice"]',
    });
    expect(changedOverrideColumns(overrideColumnsOf(existing), after)).toEqual({
      title: null,
      dtstart_local: null,
      dtend_local: null,
      attendee_user_ids: '["alice"]',
    });
  });

  it('clearing notes for one occurrence stores an empty string (null would mean “same as the series”)', () => {
    const initial = opened();
    expect(planOccurrenceEdit(event, key, null, initial, { ...initial, notes: '' }, NY).notes).toBe('');
  });

  it('moves an all-day occurrence by dates', () => {
    const weekly = allDay('2027-03-01', '2027-03-01', 'FREQ=WEEKLY');
    const initial = formForEvent(weekly, occurrenceAt(weekly, null, '2027-03-08'), NY);
    expect(
      planOccurrenceEdit(weekly, '2027-03-08', null, initial, { ...initial, startDate: d('2027-03-10'), endDate: d('2027-03-10') }, NY),
    ).toMatchObject({ start_date: '2027-03-10', end_date: '2027-03-10' });
    expect(planOccurrenceEdit(weekly, '2027-03-08', null, initial, initial, NY)).toEqual(overrideColumnsOf(null));
  });

  it('override ids are the same on every device and differ per occurrence', () => {
    expect(overrideId('ev-1', key)).toBe(overrideId('ev-1', key));
    expect(overrideId('ev-1', key)).not.toBe(overrideId('ev-1', '2027-03-21T09:00'));
  });
});

describe('occurrenceAt', () => {
  const event = timed('2027-03-07T09:00', '2027-03-07T10:00', NY, 'FREQ=WEEKLY');
  it('returns null for cancelled or unknown occurrences', () => {
    const cancelled: EventOverride = { ...overrideFixture('2027-03-14T09:00'), cancelled: true };
    expect(occurrenceAt(event, cancelled, '2027-03-14T09:00')).toBeNull();
    expect(occurrenceAt(event, null, '2027-03-15T09:00')).toBeNull();
    expect(occurrenceAt(allDay('2027-03-01', '2027-03-01', 'FREQ=DAILY'), null, '2027-02-01')).toBeNull();
  });
  it('a one-off event is its own occurrence whatever the key', () => {
    const once = timed('2027-03-07T09:00', '2027-03-07T10:00', NY);
    expect(occurrenceAt(once, null, 'anything')).toMatchObject({ key: '2027-03-07T09:00', allDay: false });
    expect(occurrenceAt(allDay('2027-03-01', '2027-03-02'), null, 'x')).toMatchObject({ startDate: '2027-03-01', endDate: '2027-03-02' });
  });
  it('applies a moved all-day occurrence', () => {
    const weekly = allDay('2027-03-01', '2027-03-02', 'FREQ=WEEKLY');
    const moved: EventOverride = { ...overrideFixture('2027-03-08'), startDate: d('2027-03-11'), endDate: null };
    expect(occurrenceAt(weekly, moved, '2027-03-08')).toMatchObject({ startDate: '2027-03-11', endDate: '2027-03-12' });
  });
});

function overrideFixture(key: string): EventOverride {
  return {
    id: 'o',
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
  };
}
