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
import { useTranslation } from '@/core/i18n';
import { useModuleContext } from '@/core/modules';
import { newId } from '@/core/sync';
import {
  parseCalendarDate,
  parseInstant,
  localDateOf,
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
import {
  isNoteKind,
  kindsMatching,
  likeContains,
  weightSearchText,
  type ChildNote,
  type NoteKind,
} from './logic/notes';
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
// Notes (D10)
// ---------------------------------------------------------------------------------------------------------

const noteRow = z
  .object({
    id: z.string(),
    child_id: z.string(),
    kind: z.string(),
    text: z.string().nullable(),
    pinned: z.number().nullable(),
    measurement_id: z.string().nullable(),
    created_at: z.string(),
    created_by: z.string().nullable(),
    edited_by: z.string().nullable(),
    weight_g: z.number().int().nullable(),
    length_mm: z.number().int().nullable(),
    measured_on: z.string().nullable(),
  })
  .transform((row, ctx): ChildNote => {
    const createdAt = parseInstant(row.created_at);
    const measuredOn = row.measured_on === null ? null : parseCalendarDate(row.measured_on.slice(0, 10));
    if (!isNoteKind(row.kind) || createdAt === null || (row.measured_on !== null && measuredOn === null)) {
      ctx.addIssue({ code: 'custom', message: 'child note' });
      return z.NEVER;
    }
    return {
      id: row.id,
      childId: row.child_id,
      kind: row.kind,
      text: row.text ?? '',
      pinned: row.pinned === 1,
      measurementId: row.measurement_id,
      createdAt,
      createdBy: row.created_by,
      editedBy: row.edited_by,
      weightG: row.weight_g,
      lengthMm: row.length_mm,
      measuredOn,
    };
  });

/** What the Notes screen asks for: words to find, one kind, or only the pinned notes. */
export interface NoteSearch {
  query?: string;
  kind?: NoteKind | null;
  pinnedOnly?: boolean;
}

/**
 * The SQL of a child's notes, newest first, with the linked measurement's values (R13: search runs here, with
 * LIKE). A search matches the words, the kinds whose name contains it (`matchingKinds`, worked out in the
 * reader's language) and the weight or length as the list writes them ("4.87 kg", "56 cm").
 */
export function childNotesQuery(
  childId: string,
  search: NoteSearch,
  matchingKinds: readonly NoteKind[],
): { sql: string; params: unknown[] } {
  const where = ['n.child_id = ?', 'n.deleted_at IS NULL'];
  const params: unknown[] = [childId];
  if (search.pinnedOnly) where.push('n.pinned = 1');
  if (search.kind) {
    where.push('n.kind = ?');
    params.push(search.kind);
  }
  const query = search.query?.trim() ?? '';
  if (query !== '') {
    const words = likeContains(query);
    const numbers = likeContains(weightSearchText(query));
    const kinds = matchingKinds.length > 0 ? ` OR n.kind IN (${placeholders(matchingKinds.length)})` : '';
    where.push(
      `(n.text LIKE ? ESCAPE '\\'${kinds}
        OR (g.weight_g IS NOT NULL AND printf('%g kg', g.weight_g / 1000.0) LIKE ? ESCAPE '\\')
        OR (g.length_mm IS NOT NULL AND printf('%g cm', g.length_mm / 10.0) LIKE ? ESCAPE '\\'))`,
    );
    params.push(words, ...matchingKinds, numbers, numbers);
  }
  return {
    sql: `SELECT n.id, n.child_id, n.kind, n.text, n.pinned, n.measurement_id, n.created_at, n.created_by,
                 n.edited_by, g.weight_g, g.length_mm, g.measured_on
            FROM child_notes n
            LEFT JOIN growth_measurements g ON g.id = n.measurement_id AND g.deleted_at IS NULL
           WHERE ${where.join(' AND ')}
           ORDER BY julianday(n.created_at) DESC, n.id`,
    params,
  };
}

/** Parses rows of `childNotesQuery` (also used by the SQL tests). */
export function parseNoteRows(rows: readonly unknown[]): ChildNote[] {
  const parsed: ChildNote[] = [];
  for (const row of rows) {
    const result = noteRow.safeParse(row);
    if (result.success) parsed.push(result.data);
  }
  return parsed;
}

/** A child's notes, newest first, narrowed by a search, a kind or "pinned" (the Notes screen, the Baby tab). */
export function useChildNotes(childId: string, search: NoteSearch = {}) {
  const { t } = useTranslation();
  const kinds = kindsMatching(search.query ?? '', (kind) => t(`infant.notes.kinds.${kind}`));
  const { sql, params } = childNotesQuery(childId, search, kinds);
  return useParsedQuery(noteRow, 'child_notes', sql, params);
}

export function useChildNote(id: string): { note: ChildNote | null; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    noteRow,
    'child_notes',
    `SELECT n.id, n.child_id, n.kind, n.text, n.pinned, n.measurement_id, n.created_at, n.created_by,
            n.edited_by, g.weight_g, g.length_mm, g.measured_on
       FROM child_notes n
       LEFT JOIN growth_measurements g ON g.id = n.measurement_id AND g.deleted_at IS NULL
      WHERE n.id = ? AND n.deleted_at IS NULL`,
    [id],
  );
  return { note: rows[0] ?? null, isLoading };
}

const lastWeightRow = z
  .object({
    id: z.string(),
    measured_on: dateText,
    weight_g: z.number().int(),
    length_mm: z.number().int().nullable(),
    created_by: z.string().nullish(),
  })
  .transform((row) => ({
    id: row.id,
    measuredOn: row.measured_on,
    weightG: row.weight_g,
    lengthMm: row.length_mm,
    createdBy: row.created_by ?? null,
  }));

export type LastWeight = z.infer<typeof lastWeightRow>;

/** The child's newest weight, from a note or from Growth (they share one record): the Baby tab's Notes section. */
export function useLastWeight(childId: string): LastWeight | null {
  const { rows } = useParsedQuery(
    lastWeightRow,
    'growth_measurements',
    `SELECT id, measured_on, weight_g, length_mm, created_by FROM growth_measurements
      WHERE child_id = ? AND deleted_at IS NULL AND weight_g IS NOT NULL
      ORDER BY measured_on DESC, julianday(created_at) DESC, id LIMIT 1`,
    [childId],
  );
  return rows[0] ?? null;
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

/** A new note. A weight note carries its numbers, which become one growth measurement measured today. */
export interface NoteInput {
  childId: string;
  kind: NoteKind;
  text: string;
  pinned: boolean;
  measurement: { weightG: number | null; lengthMm: number | null } | null;
}

/** An edit of a note (the child stays). */
export type NoteEdit = Omit<NoteInput, 'childId'>;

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

  /** A weight note's measurement: measured today in this phone's zone. */
  async function insertMeasurement(
    tx: Pick<WriteTx, 'execute'>,
    childId: string,
    values: { weightG: number | null; lengthMm: number | null },
    now: Instant,
  ): Promise<string> {
    const id = newId();
    await tx.execute(
      `INSERT INTO growth_measurements (id, family_id, child_id, measured_on, weight_g, length_mm, head_mm,
                                        created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, familyId, childId, localDateOf(now, timeZone), values.weightG, values.lengthMm, null, userId, now],
    );
    return id;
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

    /**
     * Deletes a measurement, and the weight notes that are the same record (D10), in one write. Returns those
     * notes' ids for Undo.
     */
    async deleteMeasurement(id: string): Promise<{ noteIds: string[] }> {
      const now = clock.now();
      return db.writeTransaction(async (tx) => {
        const notes = await tx.getAll<{ id: string }>(
          'SELECT id FROM child_notes WHERE measurement_id = ? AND deleted_at IS NULL',
          [id],
        );
        await update(tx, 'growth_measurements', id, { deleted_at: now });
        for (const note of notes) await update(tx, 'child_notes', note.id, { deleted_at: now });
        return { noteIds: notes.map((note) => note.id) };
      });
    },

    async restoreMeasurement(id: string, noteIds: readonly string[] = []): Promise<void> {
      await db.writeTransaction(async (tx) => {
        await update(tx, 'growth_measurements', id, { deleted_at: null });
        for (const noteId of noteIds) await update(tx, 'child_notes', noteId, { deleted_at: null });
      });
    },

    // --- notes (D10) ---------------------------------------------------------------------------------------

    /**
     * Adds a note. A weight note writes one growth measurement (measured today, in this phone's zone) and the
     * note linked to it, in one transaction, so Growth and Notes always show the same record.
     */
    async addNote(input: NoteInput): Promise<{ noteId: string; measurementId: string | null }> {
      const now = clock.now();
      return db.writeTransaction(async (tx) => {
        const measurementId =
          input.kind === 'weight' && input.measurement
            ? await insertMeasurement(tx, input.childId, input.measurement, now)
            : null;
        const noteId = newId();
        await tx.execute(
          `INSERT INTO child_notes (id, family_id, child_id, kind, text, pinned, measurement_id, created_by,
                                    created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            noteId,
            familyId,
            input.childId,
            input.kind,
            input.text.trim(),
            input.pinned ? 1 : 0,
            measurementId,
            userId,
            now,
          ],
        );
        return { noteId, measurementId };
      });
    },

    /**
     * Saves an edit: only changed columns, plus edited_by ("edited by Sam") when the words, the kind or the
     * numbers change. A weight note's numbers update its measurement (or add one); a note that stops being a
     * weight note lets go of it, and the measurement stays in Growth. One transaction.
     */
    async updateNote(before: ChildNote, input: NoteEdit): Promise<void> {
      const now = clock.now();
      await db.writeTransaction(async (tx) => {
        const changes: Record<string, unknown> = {};
        let edited = false;
        const text = input.text.trim();
        if (text !== before.text) {
          changes.text = text;
          edited = true;
        }
        if (input.kind !== before.kind) {
          changes.kind = input.kind;
          edited = true;
        }
        if (input.pinned !== before.pinned) changes.pinned = input.pinned ? 1 : 0;

        if (input.kind === 'weight' && input.measurement) {
          const { weightG, lengthMm } = input.measurement;
          if (before.measurementId !== null && before.measuredOn !== null) {
            const values: Record<string, unknown> = {};
            if (weightG !== before.weightG) values.weight_g = weightG;
            if (lengthMm !== before.lengthMm) values.length_mm = lengthMm;
            if (Object.keys(values).length > 0) {
              await update(tx, 'growth_measurements', before.measurementId, values);
              edited = true;
            }
          } else {
            changes.measurement_id = await insertMeasurement(tx, before.childId, input.measurement, now);
            edited = true;
          }
        } else if (input.kind !== 'weight' && before.measurementId !== null) {
          changes.measurement_id = null;
        }

        if (edited) changes.edited_by = userId;
        await update(tx, 'child_notes', before.id, changes);
      });
    },

    /** Pins a note to the top, or unpins it. Pinning isn't an edit (no "edited by"). */
    async setNotePinned(id: string, pinned: boolean): Promise<void> {
      await update(db, 'child_notes', id, { pinned: pinned ? 1 : 0 });
    },

    /** Deletes a note, and a weight note's measurement with it (one record), in one write. */
    async deleteNote(note: ChildNote): Promise<void> {
      const now = clock.now();
      await db.writeTransaction(async (tx) => {
        await update(tx, 'child_notes', note.id, { deleted_at: now });
        if (note.measurementId !== null && note.measuredOn !== null)
          await update(tx, 'growth_measurements', note.measurementId, { deleted_at: now });
      });
    },

    /** Undo of a delete: the note, and its measurement, come back. */
    async restoreNote(note: ChildNote): Promise<void> {
      await db.writeTransaction(async (tx) => {
        await update(tx, 'child_notes', note.id, { deleted_at: null });
        if (note.measurementId !== null && note.measuredOn !== null)
          await update(tx, 'growth_measurements', note.measurementId, { deleted_at: null });
      });
    },

    /** Undo of an add: the new note and its measurement go. */
    async undoAddNote(added: { noteId: string; measurementId: string | null }): Promise<void> {
      const now = clock.now();
      await db.writeTransaction(async (tx) => {
        await update(tx, 'child_notes', added.noteId, { deleted_at: now });
        if (added.measurementId !== null)
          await update(tx, 'growth_measurements', added.measurementId, { deleted_at: now });
      });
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
