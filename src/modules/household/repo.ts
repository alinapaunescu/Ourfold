// All SQL of the Household module (R13). Reads are watched queries parsed with zod (R14); writes go to the local
// database and upload in the background (§7): edits PATCH only the changed columns, deletes are soft (R19), and
// a completion row's id is deterministic so two parents completing the same occurrence merge.
import { useMemo } from 'react';
import { z } from 'zod';

import { useParsedQuery, usePowerSync } from '@/core/db';
import { events } from '@/core/events';
import { useModuleContext } from '@/core/modules';
import { newId } from '@/core/sync';
import {
  addDays,
  combineLocal,
  parseCalendarDate,
  parseLocalDateTime,
  splitLocal,
  wallTime,
  type CalendarDate,
  type Clock,
  type TimeZoneId,
} from '@/core/time';

import { completionId, occurrenceKey, planCompletionWrite } from './logic/completion';
import { LOOKBACK_DAYS, planChores, type ChorePlan, type ChoreSchedule } from './logic/occurrences';
import { keyAtEnd, planMove, sortByKey, type Ordered } from './logic/order';

// ---------------------------------------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------------------------------------

const dateText = z.string().transform((value, ctx) => {
  const date = parseCalendarDate(value.slice(0, 10));
  if (date === null) {
    ctx.addIssue({ code: 'custom', message: 'date' });
    return z.NEVER;
  }
  return date;
});

const choreRow = z
  .object({
    id: z.string(),
    title: z.string(),
    notes: z.string().nullable(),
    assignee_user_id: z.string().nullable(),
    effort: z.number().int().min(1).max(3),
    rrule: z.string().nullable(),
    dtstart_local: z.string(),
    tzid: z.string().nullable(),
    due_date: dateText.nullable(),
    sort_key: z.string(),
  })
  .transform((row, ctx) => {
    const start = parseLocalDateTime(row.dtstart_local);
    if (start === null) {
      ctx.addIssue({ code: 'custom', message: 'dtstart_local' });
      return z.NEVER;
    }
    return {
      id: row.id,
      title: row.title,
      notes: row.notes,
      assigneeUserId: row.assignee_user_id,
      effort: row.effort,
      rrule: row.rrule,
      startDate: splitLocal(start).date,
      dueDate: row.due_date,
      sortKey: row.sort_key,
      sort_key: row.sort_key,
    };
  });
export type Chore = z.infer<typeof choreRow> & ChoreSchedule;

const completionRow = z.object({ chore_id: z.string(), occurrence_date: dateText });

export const LIST_KINDS = ['todo', 'shopping', 'packing'] as const;
export type ListKind = (typeof LIST_KINDS)[number];

const listRow = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(LIST_KINDS),
  sort_key: z.string(),
  open_count: z.number().int(),
});
export type FamilyList = z.infer<typeof listRow>;

const listItemRow = z.object({
  id: z.string(),
  list_id: z.string(),
  text: z.string(),
  checked_at: z.string().nullable(),
  checked_by: z.string().nullable(),
  assignee_user_id: z.string().nullable(),
  sort_key: z.string(),
});
export type ListItem = z.infer<typeof listItemRow>;

// ---------------------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------------------

const CHORE_COLUMNS =
  'id, title, notes, assignee_user_id, effort, rrule, dtstart_local, tzid, due_date, sort_key';

export function useChores(familyId: string) {
  return useParsedQuery(
    choreRow,
    'chores',
    `SELECT ${CHORE_COLUMNS} FROM chores
      WHERE family_id = ? AND deleted_at IS NULL ORDER BY sort_key, id`,
    [familyId],
  );
}

export function useChore(choreId: string): { chore: Chore | null; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    choreRow,
    'chores',
    `SELECT ${CHORE_COLUMNS} FROM chores WHERE id = ? AND deleted_at IS NULL`,
    [choreId],
  );
  return { chore: rows[0] ?? null, isLoading };
}

/**
 * Keys of completed occurrences the plan needs: everything from `since` on, plus every one-off chore's (one-offs
 * stay overdue until done, however long ago they were due).
 */
function useCompletedKeys(familyId: string, since: CalendarDate) {
  const { rows, isLoading } = useParsedQuery(
    completionRow,
    'chore_completions',
    `SELECT cc.chore_id, cc.occurrence_date FROM chore_completions cc
       JOIN chores c ON c.id = cc.chore_id
      WHERE cc.family_id = ? AND cc.deleted_at IS NULL AND (cc.occurrence_date >= ? OR c.rrule IS NULL)`,
    [familyId, since],
  );
  const keys = useMemo(
    () => new Set(rows.map((row) => occurrenceKey(row.chore_id, row.occurrence_date))),
    [rows],
  );
  return { keys, isLoading };
}

/** Overdue, due on `date`, upcoming and "any time" chores, with whether each occurrence is done. */
export function useChoresForDate(date: CalendarDate): ChorePlan<Chore> & { isLoading: boolean } {
  const { familyId } = useModuleContext();
  const chores = useChores(familyId);
  const completed = useCompletedKeys(familyId, addDays(date, -LOOKBACK_DAYS));
  const plan = useMemo(
    () => planChores(chores.rows, (id, day) => completed.keys.has(occurrenceKey(id, day)), date),
    [chores.rows, completed.keys, date],
  );
  return { ...plan, isLoading: chores.isLoading || completed.isLoading };
}

export function useLists(familyId: string) {
  return useParsedQuery(
    listRow,
    'lists',
    `SELECT l.id, l.name, l.kind, l.sort_key,
            (SELECT count(*) FROM list_items i
              WHERE i.list_id = l.id AND i.deleted_at IS NULL AND i.checked_at IS NULL) AS open_count
       FROM lists l WHERE l.family_id = ? AND l.deleted_at IS NULL ORDER BY l.sort_key, l.id`,
    [familyId],
  );
}

export function useList(listId: string): { list: FamilyList | null; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    listRow,
    'lists',
    `SELECT l.id, l.name, l.kind, l.sort_key, 0 AS open_count
       FROM lists l WHERE l.id = ? AND l.deleted_at IS NULL`,
    [listId],
  );
  return { list: rows[0] ?? null, isLoading };
}

/** A list's items: open ones in their order, then checked ones (also in order). */
export function useListItems(listId: string) {
  const result = useParsedQuery(
    listItemRow,
    'list_items',
    `SELECT id, list_id, text, checked_at, checked_by, assignee_user_id, sort_key FROM list_items
      WHERE list_id = ? AND deleted_at IS NULL ORDER BY sort_key, id`,
    [listId],
  );
  const split = useMemo(() => {
    const sorted = sortByKey(result.rows);
    return {
      open: sorted.filter((item) => item.checked_at === null),
      checked: sorted.filter((item) => item.checked_at !== null),
    };
  }, [result.rows]);
  return { ...split, isLoading: result.isLoading, error: result.error };
}

// ---------------------------------------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------------------------------------

/** The parts of a PowerSync transaction the writes use (structural, so tests can fake it). */
export interface WriteTx {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  getOptional<T>(sql: string, params?: unknown[]): Promise<T | null>;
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
  /** Called after a completion is written (the event bus in the app). */
  onCompleted: (choreId: string, occurrenceDate: CalendarDate, userId: string) => void;
}

export interface ChoreInput {
  title: string;
  notes: string | null;
  assigneeUserId: string | null;
  effort: 1 | 2 | 3;
  rrule: string | null;
  /** Start of a repeating chore; for a one-off, the day it was planned. */
  startDate: CalendarDate;
  /** One-off chores only: null = "any time". */
  dueDate: CalendarDate | null;
}

type ChoreColumns = {
  title: string;
  notes: string | null;
  assignee_user_id: string | null;
  effort: number;
  rrule: string | null;
  dtstart_local: string;
  due_date: string | null;
};

const MIDNIGHT = wallTime('00:00');

function choreColumns(input: ChoreInput): ChoreColumns {
  const notes = input.notes?.trim() ?? '';
  return {
    title: input.title.trim(),
    notes: notes.length > 0 ? notes : null,
    assignee_user_id: input.assigneeUserId,
    effort: input.effort,
    rrule: input.rrule,
    dtstart_local: combineLocal(input.startDate, MIDNIGHT),
    due_date: input.rrule === null ? input.dueDate : null,
  };
}

function beforeColumns(chore: Chore): ChoreColumns {
  return {
    title: chore.title,
    notes: chore.notes,
    assignee_user_id: chore.assigneeUserId,
    effort: chore.effort,
    rrule: chore.rrule,
    dtstart_local: combineLocal(chore.startDate, MIDNIGHT),
    due_date: chore.dueDate,
  };
}

/** Only the columns that changed, so concurrent edits of other fields both survive (§7, field-level LWW). */
export function changedChoreColumns(before: ChoreColumns, after: ChoreColumns): Partial<ChoreColumns> {
  const changes: Partial<ChoreColumns> = {};
  for (const key of Object.keys(after) as (keyof ChoreColumns)[]) {
    if (before[key] !== after[key]) Object.assign(changes, { [key]: after[key] });
  }
  return changes;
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

async function liveKeys(tx: WriteTx, sql: string, params: unknown[]): Promise<Ordered[]> {
  return tx.getAll<Ordered>(sql, params);
}

export function createHouseholdWrites(db: WriteDb, deps: WriteDeps) {
  const { userId, familyId, timeZone, clock } = deps;

  async function moveRows(table: string, rows: readonly Ordered[], from: number, to: number) {
    const updates = planMove(rows, from, to);
    if (updates.length === 0) return;
    await db.writeTransaction(async (tx) => {
      for (const { id, sort_key } of updates) await update(tx, table, id, { sort_key });
    });
  }

  return {
    async createChore(input: ChoreInput): Promise<string> {
      const id = newId();
      const columns = choreColumns(input);
      await db.writeTransaction(async (tx) => {
        const existing = await liveKeys(
          tx,
          'SELECT id, sort_key FROM chores WHERE family_id = ? AND deleted_at IS NULL',
          [familyId],
        );
        await tx.execute(
          `INSERT INTO chores (id, family_id, title, notes, assignee_user_id, effort, rrule, dtstart_local, tzid,
                               due_date, sort_key, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            familyId,
            columns.title,
            columns.notes,
            columns.assignee_user_id,
            columns.effort,
            columns.rrule,
            columns.dtstart_local,
            timeZone,
            columns.due_date,
            keyAtEnd(existing),
            userId,
            clock.now(),
          ],
        );
      });
      return id;
    },

    async updateChore(before: Chore, input: ChoreInput): Promise<void> {
      await update(db, 'chores', before.id, changedChoreColumns(beforeColumns(before), choreColumns(input)));
    },

    async assignChore(choreId: string, assigneeUserId: string | null): Promise<void> {
      await update(db, 'chores', choreId, { assignee_user_id: assigneeUserId });
    },

    async deleteChore(choreId: string): Promise<void> {
      await update(db, 'chores', choreId, { deleted_at: clock.now() });
    },

    async restoreChore(choreId: string): Promise<void> {
      await update(db, 'chores', choreId, { deleted_at: null });
    },

    async moveChore(rows: readonly Ordered[], from: number, to: number): Promise<void> {
      await moveRows('chores', rows, from, to);
    },

    /** Completes or uncompletes one occurrence. Idempotent; completing emits `household.choreCompleted`. */
    async setChoreCompleted(choreId: string, occurrenceDate: CalendarDate, completed: boolean): Promise<void> {
      const id = completionId(choreId, occurrenceDate);
      const write = await db.writeTransaction(async (tx) => {
        const existing = await tx.getOptional<{ deleted_at: string | null }>(
          'SELECT deleted_at FROM chore_completions WHERE id = ?',
          [id],
        );
        const plan = planCompletionWrite(existing, completed);
        const now = clock.now();
        if (plan === 'insert') {
          await tx.execute(
            `INSERT INTO chore_completions (id, family_id, chore_id, occurrence_date, completed_by, completed_at,
                                            created_by, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, familyId, choreId, occurrenceDate, userId, now, userId, now],
          );
        } else if (plan === 'undelete') {
          await update(tx, 'chore_completions', id, { deleted_at: null, completed_by: userId, completed_at: now });
        } else if (plan === 'delete') {
          await update(tx, 'chore_completions', id, { deleted_at: now });
        }
        return plan;
      });
      if (write === 'insert' || write === 'undelete') deps.onCompleted(choreId, occurrenceDate, userId);
    },

    async createList(name: string, kind: ListKind): Promise<string> {
      const id = newId();
      await db.writeTransaction(async (tx) => {
        const existing = await liveKeys(
          tx,
          'SELECT id, sort_key FROM lists WHERE family_id = ? AND deleted_at IS NULL',
          [familyId],
        );
        await tx.execute(
          `INSERT INTO lists (id, family_id, name, kind, sort_key, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, familyId, name.trim(), kind, keyAtEnd(existing), userId, clock.now()],
        );
      });
      return id;
    },

    async renameList(listId: string, name: string): Promise<void> {
      await update(db, 'lists', listId, { name: name.trim() });
    },

    async deleteList(listId: string): Promise<void> {
      await update(db, 'lists', listId, { deleted_at: clock.now() });
    },

    async restoreList(listId: string): Promise<void> {
      await update(db, 'lists', listId, { deleted_at: null });
    },

    async moveList(rows: readonly Ordered[], from: number, to: number): Promise<void> {
      await moveRows('lists', rows, from, to);
    },

    /** Adds an item at the end of the list. */
    async addListItem(listId: string, text: string): Promise<string> {
      const id = newId();
      await db.writeTransaction(async (tx) => {
        const existing = await liveKeys(
          tx,
          'SELECT id, sort_key FROM list_items WHERE list_id = ? AND deleted_at IS NULL',
          [listId],
        );
        await tx.execute(
          `INSERT INTO list_items (id, family_id, list_id, text, sort_key, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, familyId, listId, text.trim(), keyAtEnd(existing), userId, clock.now()],
        );
      });
      return id;
    },

    async editListItem(itemId: string, text: string): Promise<void> {
      await update(db, 'list_items', itemId, { text: text.trim() });
    },

    /** Checking twice changes nothing: the server keeps the first check (migration 0014). */
    async setItemChecked(itemId: string, checked: boolean): Promise<void> {
      await update(
        db,
        'list_items',
        itemId,
        checked ? { checked_at: clock.now(), checked_by: userId } : { checked_at: null, checked_by: null },
      );
    },

    async assignListItem(itemId: string, assigneeUserId: string | null): Promise<void> {
      await update(db, 'list_items', itemId, { assignee_user_id: assigneeUserId });
    },

    async deleteListItem(itemId: string): Promise<void> {
      await update(db, 'list_items', itemId, { deleted_at: clock.now() });
    },

    async restoreListItem(itemId: string): Promise<void> {
      await update(db, 'list_items', itemId, { deleted_at: null });
    },

    async moveListItem(rows: readonly Ordered[], from: number, to: number): Promise<void> {
      await moveRows('list_items', rows, from, to);
    },
  };
}

export type HouseholdWrites = ReturnType<typeof createHouseholdWrites>;

export function useHouseholdWrites(): HouseholdWrites {
  const db = usePowerSync();
  const { userId, familyId, timeZone, clock } = useModuleContext();
  return useMemo(
    () =>
      createHouseholdWrites(db, {
        userId,
        familyId,
        timeZone,
        clock,
        onCompleted: (choreId, occurrenceDate, completedBy) =>
          events.emit({ type: 'household.choreCompleted', choreId, occurrenceDate, userId: completedBy }),
      }),
    [db, userId, familyId, timeZone, clock],
  );
}
