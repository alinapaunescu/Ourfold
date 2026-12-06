// All SQL of the Calendar module (R13). Reads are watched queries parsed with zod (R14); writes go to the local
// database and upload in the background (§7): edits PATCH only the changed columns, deletes are soft (R19), and
// an occurrence's override row has a deterministic id so two parents changing the same occurrence merge.
import { useMemo } from 'react';
import { z } from 'zod';

import { parseRows, useParsedQuery, usePowerSync } from '@/core/db';
import { useModuleContext, type ModuleId } from '@/core/modules';
import { requestReplan } from '@/core/notifications';
import { parseReminders } from '@/core/notifications/reminders';
import { newId } from '@/core/sync';
import {
  addDays,
  parseCalendarDate,
  parseLocalDateTime,
  parseTimeZoneId,
  type Clock,
  type TimeZoneId,
} from '@/core/time';

import {
  changedOverrideColumns,
  newEventColumns,
  overrideColumnsOf,
  overrideId,
  planOccurrenceEdit,
  planSeriesEdit,
  type EventForm,
  type OverrideColumns,
} from './logic/edit';
import {
  expandEvents,
  isOccurrenceKey,
  type CalendarEvent,
  type DateWindow,
  type EventOverride,
  type Occurrence,
} from './logic/occurrences';

// ---------------------------------------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------------------------------------

// The values the server allows (migration 0015). 'household' is the module Chores and Lists split from (D4); the
// calendar only ever writes 'calendar', but an old row reads as Chores rather than being dropped.
const SOURCE_MODULES = [
  'calendar',
  'household',
  'infant',
  'development',
  'cycle',
  'pregnancy',
  'handoff',
  'fairshare',
] as const;
const sourceModule = z
  .enum(SOURCE_MODULES)
  .transform((value): ModuleId => (value === 'household' ? 'chores' : value));

const dateText = z.string().transform((value, ctx) => {
  const date = parseCalendarDate(value.slice(0, 10));
  if (date === null) {
    ctx.addIssue({ code: 'custom', message: 'date' });
    return z.NEVER;
  }
  return date;
});

const localText = z.string().transform((value, ctx) => {
  const local = parseLocalDateTime(value);
  if (local === null) {
    ctx.addIssue({ code: 'custom', message: 'local date-time' });
    return z.NEVER;
  }
  return local;
});

const zoneText = z.string().transform((value, ctx) => {
  const zone = parseTimeZoneId(value);
  if (zone === null) {
    ctx.addIssue({ code: 'custom', message: 'zone' });
    return z.NEVER;
  }
  return zone;
});

/** jsonb array of user ids, stored as text on the device (R20). */
const idsText = z.string().transform((value, ctx) => {
  try {
    const parsed = z.array(z.string()).safeParse(JSON.parse(value));
    if (parsed.success) return parsed.data;
  } catch {
    // fall through
  }
  ctx.addIssue({ code: 'custom', message: 'ids' });
  return z.NEVER;
});

const eventRow = z
  .object({
    id: z.string(),
    source_module: sourceModule,
    title: z.string(),
    notes: z.string().nullable(),
    location: z.string().nullable(),
    all_day: z.number().int(),
    start_date: dateText.nullable(),
    end_date: dateText.nullable(),
    dtstart_local: localText.nullable(),
    dtend_local: localText.nullable(),
    tzid: zoneText.nullable(),
    rrule: z.string().nullable(),
    attendee_user_ids: idsText,
    child_id: z.string().nullable(),
    color: z.string().nullable(),
    reminder_minutes: z.number().int().nullable(),
    // D7: nullish, for rows synced before migration 0018 reached this phone.
    whole_family: z.number().nullish(),
    reminders: z.string().nullish(),
  })
  .transform((row, ctx): CalendarEvent => {
    const base = {
      id: row.id,
      sourceModule: row.source_module,
      title: row.title,
      notes: row.notes,
      location: row.location,
      rrule: row.rrule,
      attendeeIds: row.attendee_user_ids,
      wholeFamily: row.whole_family === 1 || row.attendee_user_ids.length === 0,
      childId: row.child_id,
      color: row.color,
      // Broken JSON is logged and read as no reminders; the event still shows (R14).
      reminders: parseReminders(row.reminders, `event ${row.id}`),
      reminderMinutes: row.reminder_minutes,
    };
    if (row.all_day === 1 && row.start_date !== null) {
      const endDate = row.end_date !== null && row.end_date >= row.start_date ? row.end_date : row.start_date;
      return { ...base, timing: { kind: 'allDay', startDate: row.start_date, endDate } };
    }
    if (row.all_day === 0 && row.dtstart_local !== null && row.tzid !== null) {
      const endLocal =
        row.dtend_local !== null && row.dtend_local >= row.dtstart_local ? row.dtend_local : row.dtstart_local;
      return { ...base, timing: { kind: 'timed', startLocal: row.dtstart_local, endLocal, tzid: row.tzid } };
    }
    ctx.addIssue({ code: 'custom', message: 'timing' });
    return z.NEVER;
  });

const overrideRow = z
  .object({
    id: z.string(),
    event_id: z.string(),
    original_occurrence: z.string(),
    cancelled: z.number().int(),
    title: z.string().nullable(),
    notes: z.string().nullable(),
    location: z.string().nullable(),
    start_date: dateText.nullable(),
    end_date: dateText.nullable(),
    dtstart_local: localText.nullable(),
    dtend_local: localText.nullable(),
    attendee_user_ids: idsText.nullable(),
  })
  .transform(
    (row): EventOverride => ({
      id: row.id,
      eventId: row.event_id,
      originalOccurrence: row.original_occurrence,
      cancelled: row.cancelled === 1,
      title: row.title,
      notes: row.notes,
      location: row.location,
      startDate: row.start_date,
      endDate: row.end_date,
      startLocal: row.dtstart_local,
      endLocal: row.dtend_local,
      attendeeIds: row.attendee_user_ids,
    }),
  );

// ---------------------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------------------

const EVENT_COLUMNS = `id, source_module, title, notes, location, all_day, start_date, end_date, dtstart_local,
  dtend_local, tzid, rrule, attendee_user_ids, child_id, color, reminder_minutes, whole_family, reminders`;
const OVERRIDE_COLUMNS = `id, event_id, original_occurrence, cancelled, title, notes, location, start_date,
  end_date, dtstart_local, dtend_local, attendee_user_ids`;

/** Zones differ by up to 26 hours, so the date pre-filter is widened by two days on each side. */
const ZONE_SLACK_DAYS = 2;

/** Repeating events, and one-off events whose dates come near the window (the adapter filters exactly). */
const EVENTS_IN_WINDOW = `SELECT ${EVENT_COLUMNS} FROM calendar_events
  WHERE family_id = ? AND deleted_at IS NULL
    AND (rrule IS NOT NULL
      OR (coalesce(end_date, start_date, substr(dtend_local, 1, 10), substr(dtstart_local, 1, 10)) >= ?
          AND coalesce(start_date, substr(dtstart_local, 1, 10)) <= ?))
  ORDER BY id`;

const OVERRIDES_OF_FAMILY = `SELECT ${OVERRIDE_COLUMNS} FROM calendar_event_overrides
  WHERE family_id = ? AND deleted_at IS NULL ORDER BY id`;

function windowParams(familyId: string, window: DateWindow): string[] {
  return [familyId, addDays(window.from, -ZONE_SLACK_DAYS), addDays(window.to, ZONE_SLACK_DAYS)];
}

/** Every occurrence of the family's events in the window, with "This event" changes applied. */
export function useOccurrences(window: DateWindow): { occurrences: Occurrence[]; isLoading: boolean } {
  const { familyId } = useModuleContext();
  const events = useParsedQuery(eventRow, 'calendar_events', EVENTS_IN_WINDOW, windowParams(familyId, window));
  const overrides = useParsedQuery(overrideRow, 'calendar_event_overrides', OVERRIDES_OF_FAMILY, [familyId]);
  const { from, to, tz } = window;
  const occurrences = useMemo(
    () => expandEvents(events.rows, overrides.rows, { from, to, tz }),
    [events.rows, overrides.rows, from, to, tz],
  );
  return { occurrences, isLoading: events.isLoading || overrides.isLoading };
}

export function useEvent(eventId: string): { event: CalendarEvent | null; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    eventRow,
    'calendar_events',
    `SELECT ${EVENT_COLUMNS} FROM calendar_events WHERE id = ? AND deleted_at IS NULL`,
    [eventId],
  );
  return { event: rows[0] ?? null, isLoading };
}

/** The live override of one occurrence, if any. */
export function useOverride(
  eventId: string,
  key: string | null,
): { override: EventOverride | null; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    overrideRow,
    'calendar_event_overrides',
    `SELECT ${OVERRIDE_COLUMNS} FROM calendar_event_overrides WHERE id = ? AND deleted_at IS NULL`,
    [key === null ? '' : overrideId(eventId, key)],
  );
  return { override: rows[0] ?? null, isLoading };
}

/** The part of a PowerSync database the non-React reads use. */
export interface ReadDb {
  getAll<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

/** Occurrences for the reminder planner (outside React). */
export async function loadOccurrences(db: ReadDb, familyId: string, window: DateWindow): Promise<Occurrence[]> {
  const [events, overrides] = await Promise.all([
    db.getAll<unknown>(EVENTS_IN_WINDOW, windowParams(familyId, window)),
    db.getAll<unknown>(OVERRIDES_OF_FAMILY, [familyId]),
  ]);
  return expandEvents(
    parseRows(eventRow, events, 'calendar_events'),
    parseRows(overrideRow, overrides, 'calendar_event_overrides'),
    window,
  );
}

// ---------------------------------------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------------------------------------

/** The parts of a PowerSync transaction the writes use (structural, so tests can fake it). */
export interface WriteTx {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  getOptional<T>(sql: string, params?: unknown[]): Promise<T | null>;
}

export interface WriteDb extends Pick<WriteTx, 'execute'> {
  writeTransaction<T>(callback: (tx: WriteTx) => Promise<T>): Promise<T>;
}

export interface WriteDeps {
  userId: string;
  familyId: string;
  timeZone: TimeZoneId;
  clock: Clock;
  /** Called after every write (the app re-plans reminders). */
  onChanged: () => void;
}

async function update(
  db: Pick<WriteTx, 'execute'>,
  table: string,
  id: string,
  changes: Record<string, unknown>,
): Promise<void> {
  const columns = Object.keys(changes);
  if (columns.length === 0) return;
  await db.execute(`UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [
    ...columns.map((c) => changes[c] ?? null),
    id,
  ]);
}

type StoredOverride = { deleted_at: string | null } & Record<string, unknown>;

export function createCalendarWrites(db: WriteDb, deps: WriteDeps) {
  const { userId, familyId, timeZone, clock } = deps;

  /** Writes an occurrence's override row: insert, undelete or PATCH only what changed. */
  async function writeOverride(
    event: CalendarEvent,
    key: string,
    plan: (existing: EventOverride | null) => Partial<OverrideColumns> & { cancelled?: 0 | 1 },
  ): Promise<void> {
    if (event.rrule === null || !isOccurrenceKey(event, key)) throw new Error('not an occurrence');
    const id = overrideId(event.id, key);
    await db.writeTransaction(async (tx) => {
      const stored = await tx.getOptional<StoredOverride>(
        `SELECT ${OVERRIDE_COLUMNS}, deleted_at FROM calendar_event_overrides WHERE id = ?`,
        [id],
      );
      const live = stored !== null && stored.deleted_at === null;
      const existing = live ? (parseRows(overrideRow, [stored], 'calendar_event_overrides')[0] ?? null) : null;
      const target = { ...overrideColumnsOf(existing), cancelled: existing?.cancelled ? 1 : 0, ...plan(existing) };
      if (stored === null) {
        const now = clock.now();
        const columns = Object.keys(target);
        await tx.execute(
          `INSERT INTO calendar_event_overrides (id, family_id, event_id, original_occurrence, created_by, created_at,
             ${columns.join(', ')}) VALUES (?, ?, ?, ?, ?, ?, ${columns.map(() => '?').join(', ')})`,
          [id, familyId, event.id, key, userId, now, ...columns.map((c) => target[c as keyof typeof target] ?? null)],
        );
      } else if (!live) {
        await update(tx, 'calendar_event_overrides', id, { ...target, deleted_at: null });
      } else {
        const before = { ...overrideColumnsOf(existing), cancelled: existing?.cancelled ? 1 : 0 };
        const changes: Record<string, unknown> = changedOverrideColumns(before, target);
        if (before.cancelled !== target.cancelled) changes.cancelled = target.cancelled;
        await update(tx, 'calendar_event_overrides', id, changes);
      }
    });
  }

  return {
    async createEvent(form: EventForm): Promise<string> {
      const id = newId();
      const columns = newEventColumns(form, timeZone);
      const names = Object.keys(columns) as (keyof typeof columns)[];
      await db.execute(
        `INSERT INTO calendar_events (id, family_id, source_module, created_by, created_at, ${names.join(', ')})
         VALUES (?, ?, 'calendar', ?, ?, ${names.map(() => '?').join(', ')})`,
        [id, familyId, userId, clock.now(), ...names.map((name) => columns[name])],
      );
      deps.onChanged();
      return id;
    },

    /** "All events" (or a one-off event): PATCH the changed columns; drop per-occurrence changes if retimed. */
    async updateSeries(event: CalendarEvent, initial: EventForm, form: EventForm): Promise<void> {
      const plan = planSeriesEdit(event, initial, form, timeZone);
      await db.writeTransaction(async (tx) => {
        await update(tx, 'calendar_events', event.id, plan.changes);
        if (plan.resetOverrides) {
          await tx.execute(
            'UPDATE calendar_event_overrides SET deleted_at = ? WHERE event_id = ? AND deleted_at IS NULL',
            [clock.now(), event.id],
          );
        }
      });
      deps.onChanged();
    },

    /** "This event": store the change in the occurrence's override row. */
    async updateOccurrence(event: CalendarEvent, key: string, initial: EventForm, form: EventForm): Promise<void> {
      await writeOverride(event, key, (existing) =>
        planOccurrenceEdit(event, key, existing, initial, form, timeZone),
      );
      deps.onChanged();
    },

    /** Skips (or restores) one occurrence of a repeating event. */
    async setOccurrenceCancelled(event: CalendarEvent, key: string, cancelled: boolean): Promise<void> {
      await writeOverride(event, key, () => ({ cancelled: cancelled ? 1 : 0 }));
      deps.onChanged();
    },

    async deleteEvent(eventId: string): Promise<void> {
      await update(db, 'calendar_events', eventId, { deleted_at: clock.now() });
      deps.onChanged();
    },

    async restoreEvent(eventId: string): Promise<void> {
      await update(db, 'calendar_events', eventId, { deleted_at: null });
      deps.onChanged();
    },
  };
}

export type CalendarWrites = ReturnType<typeof createCalendarWrites>;

export function useCalendarWrites(): CalendarWrites {
  const db = usePowerSync();
  const { userId, familyId, timeZone, clock } = useModuleContext();
  return useMemo(
    () => createCalendarWrites(db, { userId, familyId, timeZone, clock, onChanged: requestReplan }),
    [db, userId, familyId, timeZone, clock],
  );
}

