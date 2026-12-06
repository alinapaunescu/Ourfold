// The repo's writes against a recording stand-in for the PowerSync database (R30: only the DB boundary is faked).
import { FixedClock, instant, localDateTime, timeZoneId, wallTime, calendarDate } from '@/core/time';

import { formForEvent, formForNew, overrideId } from '../logic/edit';
import type { CalendarEvent } from '../logic/occurrences';
import { createCalendarWrites, loadOccurrences, type WriteDb } from '../repo';

const NY = timeZoneId('America/New_York');
const clock = new FixedClock(instant('2027-03-10T15:00:00Z'));

function fakeDb(stored: Record<string, unknown> | null = null) {
  const calls: { sql: string; params: unknown[] }[] = [];
  const record = async (sql: string, params: unknown[] = []) => {
    calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    return {};
  };
  const tx = {
    execute: record,
    getOptional: async <T,>(sql: string, params?: unknown[]) => {
      await record(sql, params);
      return stored as T | null;
    },
  };
  const db: WriteDb = { execute: record, writeTransaction: async (cb) => cb(tx) };
  return { db, calls };
}

const weekly: CalendarEvent = {
  id: 'ev-1',
  sourceModule: 'calendar',
  title: 'Swimming',
  notes: null,
  location: null,
  timing: {
    kind: 'timed',
    startLocal: localDateTime('2027-03-07T09:00'),
    endLocal: localDateTime('2027-03-07T10:00'),
    tzid: NY,
  },
  rrule: 'FREQ=WEEKLY',
  attendeeIds: [],
  wholeFamily: false,
  childId: null,
  color: null,
  reminders: [],
  reminderMinutes: null,
};

function writes(stored: Record<string, unknown> | null = null) {
  const fake = fakeDb(stored);
  const onChanged = jest.fn();
  const api = createCalendarWrites(fake.db, { userId: 'alice', familyId: 'fam', timeZone: NY, clock, onChanged });
  return { ...fake, api, onChanged };
}

describe('calendar writes', () => {
  it('creates an event in the device zone and asks for a reminder re-plan', async () => {
    const { api, calls, onChanged } = writes();
    const form = { ...formForNew(calendarDate('2027-03-12'), wallTime('18:00'), clock.now(), NY), title: 'Dentist' };
    const id = await api.createEvent(form);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.sql).toMatch(/^INSERT INTO calendar_events \(id, family_id, source_module, created_by, created_at, title,/);
    expect(calls[0]?.params.slice(0, 4)).toEqual([id, 'fam', 'alice', '2027-03-10T15:00:00.000Z']);
    expect(calls[0]?.params).toEqual(expect.arrayContaining(['Dentist', '2027-03-12T18:00', 'America/New_York']));
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('“All events” patches only changed columns; a retimed series soft-deletes its overrides', async () => {
    const { api, calls } = writes();
    const initial = formForEvent(weekly, null, NY);
    await api.updateSeries(weekly, initial, { ...initial, title: 'Swim club' });
    expect(calls).toEqual([{ sql: 'UPDATE calendar_events SET title = ? WHERE id = ?', params: ['Swim club', 'ev-1'] }]);

    calls.length = 0;
    await api.updateSeries(weekly, initial, { ...initial, startTime: wallTime('10:00'), endTime: wallTime('11:00') });
    expect(calls.map((c) => c.sql)).toEqual([
      'UPDATE calendar_events SET dtstart_local = ?, dtend_local = ? WHERE id = ?',
      'UPDATE calendar_event_overrides SET deleted_at = ? WHERE event_id = ? AND deleted_at IS NULL',
    ]);
  });

  it('“This event” inserts the override row with the deterministic id', async () => {
    const { api, calls } = writes(null);
    const key = '2027-03-14T09:00';
    const initial = formForEvent(weekly, null, NY);
    await api.updateOccurrence(weekly, key, initial, { ...initial, title: 'Swimming (Grandma)' });
    const insert = calls.find((c) => c.sql.startsWith('INSERT'));
    expect(insert?.sql).toMatch(/^INSERT INTO calendar_event_overrides \(id, family_id, event_id, original_occurrence/);
    expect(insert?.params.slice(0, 4)).toEqual([overrideId('ev-1', key), 'fam', 'ev-1', key]);
    expect(insert?.params).toContain('Swimming (Grandma)');
  });

  it('cancelling an occurrence that already has a live override patches only `cancelled`', async () => {
    const key = '2027-03-14T09:00';
    const stored = {
      id: overrideId('ev-1', key),
      event_id: 'ev-1',
      original_occurrence: key,
      cancelled: 0,
      title: 'Swimming (Grandma)',
      notes: null,
      location: null,
      start_date: null,
      end_date: null,
      dtstart_local: null,
      dtend_local: null,
      attendee_user_ids: null,
      deleted_at: null,
    };
    const { api, calls } = writes(stored);
    await api.setOccurrenceCancelled(weekly, key, true);
    expect(calls.at(-1)).toEqual({
      sql: 'UPDATE calendar_event_overrides SET cancelled = ? WHERE id = ?',
      params: [1, overrideId('ev-1', key)],
    });
  });

  it('a soft-deleted override row is undeleted with the new values (same id, no duplicate)', async () => {
    const key = '2027-03-14T09:00';
    const { api, calls } = writes({ deleted_at: '2027-03-01T00:00:00Z', cancelled: 0 });
    await api.setOccurrenceCancelled(weekly, key, true);
    const last = calls.at(-1);
    expect(last?.sql).toMatch(/^UPDATE calendar_event_overrides SET .*cancelled = \?, deleted_at = \? WHERE id = \?$/);
    expect(last?.params.slice(-3)).toEqual([1, null, overrideId('ev-1', key)]);
  });

  it('refuses overrides for keys that are not occurrences, and for one-off events', async () => {
    const { api } = writes();
    await expect(api.setOccurrenceCancelled(weekly, '2027-03-15T09:00', true)).rejects.toThrow('not an occurrence');
    await expect(api.setOccurrenceCancelled({ ...weekly, rrule: null }, '2027-03-07T09:00', true)).rejects.toThrow();
  });

  it('deletes softly and restores', async () => {
    const { api, calls } = writes();
    await api.deleteEvent('ev-1');
    await api.restoreEvent('ev-1');
    expect(calls).toEqual([
      { sql: 'UPDATE calendar_events SET deleted_at = ? WHERE id = ?', params: ['2027-03-10T15:00:00.000Z', 'ev-1'] },
      { sql: 'UPDATE calendar_events SET deleted_at = ? WHERE id = ?', params: [null, 'ev-1'] },
    ]);
  });
});

describe('loadOccurrences', () => {
  it('parses rows (skipping invalid ones) and applies overrides', async () => {
    const eventRows = [
      {
        id: 'ev-1',
        source_module: 'calendar',
        title: 'Swimming',
        notes: null,
        location: null,
        all_day: 0,
        start_date: null,
        end_date: null,
        dtstart_local: '2027-03-07T09:00',
        dtend_local: '2027-03-07T10:00',
        tzid: 'America/New_York',
        rrule: 'FREQ=WEEKLY',
        attendee_user_ids: '["bob"]',
        child_id: null,
        color: null,
        reminder_minutes: 15,
      },
      {
        id: 'holiday',
        source_module: 'calendar',
        title: 'Holiday',
        notes: null,
        location: null,
        all_day: 1,
        start_date: '2027-03-15',
        end_date: null,
        dtstart_local: null,
        dtend_local: null,
        tzid: null,
        rrule: null,
        attendee_user_ids: '[]',
        child_id: null,
        color: null,
        reminder_minutes: null,
      },
      { id: 'broken', source_module: 'calendar', title: 'x', all_day: 0, attendee_user_ids: 'oops' },
    ];
    const overrideRows = [
      {
        id: 'o1',
        event_id: 'ev-1',
        original_occurrence: '2027-03-14T09:00',
        cancelled: 1,
        title: null,
        notes: null,
        location: null,
        start_date: null,
        end_date: null,
        dtstart_local: null,
        dtend_local: null,
        attendee_user_ids: null,
      },
    ];
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const db = {
      getAll: async <T,>(sql: string): Promise<T[]> =>
        (sql.includes('FROM calendar_event_overrides') ? overrideRows : eventRows) as T[],
    };
    const occ = await loadOccurrences(db, 'fam', {
      from: calendarDate('2027-03-13'),
      to: calendarDate('2027-03-22'),
      tz: NY,
    });
    expect(occ.map((o) => [o.event.id, o.key, o.attendeeIds])).toEqual([
      ['holiday', '2027-03-15', []],
      ['ev-1', '2027-03-21T09:00', ['bob']],
    ]);
    expect(warn).toHaveBeenCalledWith('skipped invalid row', 'calendar_events', 'broken');
    warn.mockRestore();
  });
});
