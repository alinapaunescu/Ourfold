// All SQL of the Infant module (R13). Reads are watched queries parsed with zod (R14): a row whose type, times or
// data don't fit is logged by id and skipped. Writes go to the local database and upload in the background (§7):
// care entries are inserted once and edited with field PATCHes, a timer stops with a PATCH of ended_at (the server
// keeps the earliest stop), deletes are soft (R19).
//
// Instants come back from the server as 'YYYY-MM-DD hh:mm:ss.sssZ' and are written here as ISO 'T…Z', so SQL
// compares and orders them through julianday(), never as plain text.
import { useMemo } from 'react';
import { z } from 'zod';

import { useParsedQuery, usePowerSync } from '@/core/db';
import { events } from '@/core/events';
import { useModuleContext } from '@/core/modules';
import { newId } from '@/core/sync';
import {
  parseCalendarDate,
  parseInstant,
  parseTimeZoneId,
  type CalendarDate,
  type Clock,
  type Instant,
  type TimeZoneId,
} from '@/core/time';

import {
  isCareType,
  isTimerType,
  parseCareData,
  serializeCareData,
  type CareType,
  type Side,
  type TypedCareData,
} from './logic/dataSchemas';
import type { Measurement } from './logic/growth';
import { stoppedData, switchSide, type CareEvent, type MergeGroup } from './logic/timers';

// ---------------------------------------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------------------------------------

const careRow = z
  .object({
    id: z.string(),
    child_id: z.string(),
    type: z.string(),
    started_at: z.string(),
    ended_at: z.string().nullable(),
    logged_tz: z.string(),
    data: z.string().nullable(),
    logged_by: z.string().nullable(),
    edited_at: z.string().nullable(),
    stopped_by: z.string().nullable().optional(),
  })
  .transform((row, ctx): CareEvent => {
    const startedAt = parseInstant(row.started_at);
    const endedAt = row.ended_at === null ? null : parseInstant(row.ended_at);
    const editedAt = row.edited_at === null ? null : parseInstant(row.edited_at);
    const loggedTz = parseTimeZoneId(row.logged_tz);
    const typed = isCareType(row.type) ? parseCareData(row.type, row.data) : null;
    if (startedAt === null || loggedTz === null || typed === null) {
      ctx.addIssue({ code: 'custom', message: 'care event' });
      return z.NEVER;
    }
    if (
      (row.ended_at !== null && endedAt === null) ||
      (row.edited_at !== null && editedAt === null)
    ) {
      ctx.addIssue({ code: 'custom', message: 'care event times' });
      return z.NEVER;
    }
    return {
      ...typed,
      id: row.id,
      childId: row.child_id,
      startedAt,
      endedAt,
      loggedTz,
      loggedBy: row.logged_by,
      editedAt,
      stoppedBy: row.stopped_by ?? null,
    };
  });

const CARE_COLUMNS =
  'id, child_id, type, started_at, ended_at, logged_tz, data, logged_by, edited_at, stopped_by';

const dateText = z.string().transform((value, ctx): CalendarDate => {
  const date = parseCalendarDate(value.slice(0, 10));
  if (date === null) {
    ctx.addIssue({ code: 'custom', message: 'date' });
    return z.NEVER;
  }
  return date;
});

const growthRow = z
  .object({
    id: z.string(),
    child_id: z.string(),
    measured_on: dateText,
    weight_g: z.number().int().nullable(),
    length_mm: z.number().int().nullable(),
    head_mm: z.number().int().nullable(),
  })
  .transform((row): Measurement => ({
    id: row.id,
    childId: row.child_id,
    measuredOn: row.measured_on,
    weightG: row.weight_g,
    lengthMm: row.length_mm,
    headMm: row.head_mm,
  }));

const GROWTH_COLUMNS = 'id, child_id, measured_on, weight_g, length_mm, head_mm';

function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

// ---------------------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------------------

/**
 * The children's entries that started at or after `since`, plus every running timer, newest first. An empty
 * child list reads nothing.
 */
export function useCareEvents(childIds: readonly string[], since: Instant) {
  const ids = childIds.length > 0 ? childIds : [''];
  return useParsedQuery(
    careRow,
    'care_events',
    `SELECT ${CARE_COLUMNS} FROM care_events
      WHERE child_id IN (${placeholders(ids.length)}) AND deleted_at IS NULL
        AND (julianday(started_at) >= julianday(?) OR ended_at IS NULL)
      ORDER BY julianday(started_at) DESC, id`,
    [...ids, since],
  );
}

/** Every running timer of the family (the Today card shows them whichever child is selected). */
export function useRunningTimers(familyId: string) {
  return useParsedQuery(
    careRow,
    'care_events',
    `SELECT ${CARE_COLUMNS} FROM care_events
      WHERE family_id = ? AND ended_at IS NULL AND deleted_at IS NULL
      ORDER BY julianday(started_at), id`,
    [familyId],
  );
}

export function useCareEvent(id: string): { event: CareEvent | null; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    careRow,
    'care_events',
    `SELECT ${CARE_COLUMNS} FROM care_events WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  return { event: rows[0] ?? null, isLoading };
}

export function useMeasurements(childId: string) {
  return useParsedQuery(
    growthRow,
    'growth_measurements',
    `SELECT ${GROWTH_COLUMNS} FROM growth_measurements
      WHERE child_id = ? AND deleted_at IS NULL ORDER BY measured_on DESC, id`,
    [childId],
  );
}

export function useMeasurement(id: string): {
  measurement: Measurement | null;
  isLoading: boolean;
} {
  const { rows, isLoading } = useParsedQuery(
    growthRow,
    'growth_measurements',
    `SELECT ${GROWTH_COLUMNS} FROM growth_measurements WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  return { measurement: rows[0] ?? null, isLoading };
}

// ---------------------------------------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------------------------------------

/** The parts of a PowerSync transaction the writes use (structural, so tests can fake it). */
export interface WriteTx {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  getAll<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface WriteDb extends Pick<WriteTx, 'execute'> {
  writeTransaction<T>(callback: (tx: WriteTx) => Promise<T>): Promise<T>;
}

export interface WriteDeps {
  userId: string;
  familyId: string;
  timeZone: TimeZoneId;
  clock: Clock;
  /** Called after a new entry is written (the event bus in the app). */
  onLogged: (careEventId: string, childId: string, careType: CareType) => void;
}

/** A past entry from the editor, or an edit of one. */
export interface EntryInput {
  childId: string;
  value: TypedCareData;
  startedAt: Instant;
  /** null only for a timer type (it keeps running). Moments end when they start. */
  endedAt: Instant | null;
}

export interface MeasurementInput {
  childId: string;
  measuredOn: CalendarDate;
  weightG: number | null;
  lengthMm: number | null;
  headMm: number | null;
}

async function update(
  db: Pick<WriteTx, 'execute'>,
  table: string,
  id: string,
  changes: Record<string, unknown>,
): Promise<void> {
  const columns = Object.keys(changes);
  if (columns.length === 0) return;
  await db.execute(
    `UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
    [...columns.map((c) => changes[c] ?? null), id],
  );
}

function entryEnd(input: EntryInput): Instant | null {
  if (isTimerType(input.value.type)) return input.endedAt;
  return input.endedAt ?? input.startedAt;
}

export function createInfantWrites(db: WriteDb, deps: WriteDeps) {
  const { userId, familyId, timeZone, clock } = deps;

  async function insert(
    tx: Pick<WriteTx, 'execute'>,
    childId: string,
    value: TypedCareData,
    startedAt: Instant,
    endedAt: Instant | null,
  ): Promise<string> {
    const id = newId();
    await tx.execute(
      `INSERT INTO care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz, data, logged_by,
                                created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        familyId,
        childId,
        value.type,
        startedAt,
        endedAt,
        timeZone,
        serializeCareData(value),
        userId,
        userId,
        clock.now(),
      ],
    );
    return id;
  }

  function announce(ids: readonly { id: string; childId: string }[], type: CareType) {
    for (const { id, childId } of ids) deps.onLogged(id, childId, type);
  }

  return {
    /** Logs a moment (diaper, bottle, ...) for each child; returns the new ids. */
    async logMoment(
      childIds: readonly string[],
      value: TypedCareData,
      at?: Instant,
    ): Promise<string[]> {
      const when = at ?? clock.now();
      const written = await db.writeTransaction(async (tx) => {
        const rows: { id: string; childId: string }[] = [];
        for (const childId of childIds)
          rows.push({ id: await insert(tx, childId, value, when, when), childId });
        return rows;
      });
      announce(written, value.type);
      return written.map((row) => row.id);
    },

    /**
     * Starts a timer for each child. A child that already has a timer of this type running keeps it (§7: start
     * checks the local DB first); its id is returned as `existing`.
     *
     * `end`: running timers to stop at the same moment, in the same write (D8: a feed start ends a running sleep,
     * a sleep start ends a running feed). Only those of a child whose timer started here are stopped; they are
     * returned as `stopped`, with the data they had, for Undo (`undoStart`).
     */
    async startTimer(
      childIds: readonly string[],
      value: TypedCareData,
      at?: Instant,
      end: readonly CareEvent[] = [],
    ): Promise<{ started: string[]; existing: string[]; stopped: CareEvent[] }> {
      const when = at ?? clock.now();
      const result = await db.writeTransaction(async (tx) => {
        const started: { id: string; childId: string }[] = [];
        const existing: string[] = [];
        for (const childId of childIds) {
          const running = await tx.getAll<{ id: string }>(
            `SELECT id FROM care_events
              WHERE child_id = ? AND type = ? AND ended_at IS NULL AND deleted_at IS NULL LIMIT 1`,
            [childId, value.type],
          );
          const current = running[0];
          if (current) existing.push(current.id);
          else started.push({ id: await insert(tx, childId, value, when, null), childId });
        }
        const startedFor = new Set(started.map((row) => row.childId));
        const stopped = end.filter((event) => event.endedAt === null && startedFor.has(event.childId));
        for (const event of stopped) {
          await update(tx, 'care_events', event.id, {
            ended_at: when,
            data: serializeCareData(stoppedData(event, when)),
            stopped_by: userId,
          });
        }
        return { started, existing, stopped };
      });
      announce(result.started, value.type);
      return {
        started: result.started.map((row) => row.id),
        existing: result.existing,
        stopped: result.stopped,
      };
    },

    /** Undo of a start: the new timers go, the ones it stopped run again with their old data. One write. */
    async undoStart(started: readonly string[], stopped: readonly CareEvent[]): Promise<void> {
      const now = clock.now();
      await db.writeTransaction(async (tx) => {
        for (const id of started) await update(tx, 'care_events', id, { deleted_at: now });
        for (const event of stopped) {
          await update(tx, 'care_events', event.id, {
            ended_at: null,
            data: serializeCareData(event),
            stopped_by: null,
          });
        }
      });
    },

    /** Stops a running timer now (or at `at`, "Still going? Stop it at…"); returns what Undo needs. */
    async stopTimer(event: CareEvent, at?: Instant): Promise<{ endedAt: Instant }> {
      const endedAt = at ?? clock.now();
      await update(db, 'care_events', event.id, {
        ended_at: endedAt,
        data: serializeCareData(stoppedData(event, endedAt)),
        stopped_by: userId,
      });
      return { endedAt };
    },

    /** Undo of a stop: the timer runs again with the data it had. */
    async resumeTimer(event: CareEvent): Promise<void> {
      await update(db, 'care_events', event.id, {
        ended_at: null,
        data: serializeCareData(event),
        stopped_by: null,
      });
    },

    async switchSide(event: CareEvent, side: Side): Promise<void> {
      if (event.type !== 'breastfeed') return;
      const data = switchSide(event.data, side, event.startedAt, clock.now());
      await update(db, 'care_events', event.id, {
        data: serializeCareData({ type: 'breastfeed', data }),
      });
    },

    /** A past entry from the editor, for each child. */
    async createEntries(
      childIds: readonly string[],
      input: Omit<EntryInput, 'childId'>,
    ): Promise<string[]> {
      const written = await db.writeTransaction(async (tx) => {
        const rows: { id: string; childId: string }[] = [];
        for (const childId of childIds) {
          const entry = { ...input, childId };
          rows.push({
            id: await insert(tx, childId, entry.value, entry.startedAt, entryEnd(entry)),
            childId,
          });
        }
        return rows;
      });
      announce(written, input.value.type);
      return written.map((row) => row.id);
    },

    /**
     * Saves an edit: only changed columns. Changing the times also sets edited_at, which tells the server this
     * isn't a second timer stop (so a later end is kept).
     */
    async updateEntry(before: CareEvent, input: EntryInput): Promise<void> {
      const changes: Record<string, unknown> = {};
      const endedAt = entryEnd(input);
      if (input.childId !== before.childId) changes.child_id = input.childId;
      if (input.startedAt !== before.startedAt) changes.started_at = input.startedAt;
      if (endedAt !== before.endedAt) {
        changes.ended_at = endedAt;
        // Turning "Still running" off is a stop; on again, nobody has stopped it (the server stamps the same).
        if (before.endedAt === null || endedAt === null) changes.stopped_by = endedAt === null ? null : userId;
      }
      const data = serializeCareData(input.value);
      if (data !== serializeCareData(before)) changes.data = data;
      if ('started_at' in changes || 'ended_at' in changes) changes.edited_at = clock.now();
      await update(db, 'care_events', before.id, changes);
    },

    async deleteEntry(id: string): Promise<void> {
      await update(db, 'care_events', id, { deleted_at: clock.now() });
    },

    async restoreEntry(id: string): Promise<void> {
      await update(db, 'care_events', id, { deleted_at: null });
    },

    /** "Merge" two timers both parents started: keeps the earliest, deletes the others (§7). */
    async mergeTimers(group: MergeGroup): Promise<void> {
      const now = clock.now();
      await db.writeTransaction(async (tx) => {
        for (const event of group.remove)
          await update(tx, 'care_events', event.id, { deleted_at: now });
      });
    },

    async addMeasurement(input: MeasurementInput): Promise<string> {
      const id = newId();
      await db.execute(
        `INSERT INTO growth_measurements (id, family_id, child_id, measured_on, weight_g, length_mm, head_mm,
                                          created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          familyId,
          input.childId,
          input.measuredOn,
          input.weightG,
          input.lengthMm,
          input.headMm,
          userId,
          clock.now(),
        ],
      );
      return id;
    },

    async updateMeasurement(before: Measurement, input: MeasurementInput): Promise<void> {
      const changes: Record<string, unknown> = {};
      if (input.measuredOn !== before.measuredOn) changes.measured_on = input.measuredOn;
      if (input.weightG !== before.weightG) changes.weight_g = input.weightG;
      if (input.lengthMm !== before.lengthMm) changes.length_mm = input.lengthMm;
      if (input.headMm !== before.headMm) changes.head_mm = input.headMm;
      await update(db, 'growth_measurements', before.id, changes);
    },

    async deleteMeasurement(id: string): Promise<void> {
      await update(db, 'growth_measurements', id, { deleted_at: clock.now() });
    },

    async restoreMeasurement(id: string): Promise<void> {
      await update(db, 'growth_measurements', id, { deleted_at: null });
    },
  };
}

export type InfantWrites = ReturnType<typeof createInfantWrites>;

export function useInfantWrites(): InfantWrites {
  const db = usePowerSync();
  const { userId, familyId, timeZone, clock } = useModuleContext();
  return useMemo(
    () =>
      createInfantWrites(db, {
        userId,
        familyId,
        timeZone,
        clock,
        onLogged: (careEventId, childId, careType) =>
          events.emit({ type: 'infant.careEventLogged', careEventId, childId, careType }),
      }),
    [db, userId, familyId, timeZone, clock],
  );
}
