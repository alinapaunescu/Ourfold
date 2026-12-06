// All SQL of the Chores module (R13). Reads are watched queries parsed with zod (R14); writes go to the local
// database and upload in the background (§7): edits PATCH only the changed columns, deletes are soft (R19), and
// a completion row's id is deterministic so two parents completing the same occurrence merge.
import { useMemo } from 'react';
import { z } from 'zod';

import { parseRows, useParsedQuery, usePowerSync } from '@/core/db';
import { events } from '@/core/events';
import { useModuleContext } from '@/core/modules';
import { requestReplan } from '@/core/notifications';
import {
  normalizeReminders,
  parseReminders,
  serializeReminders,
  type Reminder,
} from '@/core/notifications/reminders';
import { keyAtEnd, newId, planMove, type Ordered } from '@/core/sync';
import {
  addDays,
  combineLocal,
  parseCalendarDate,
  parseLocalDateTime,
  parseWallTime,
  splitLocal,
  wallTime,
  type CalendarDate,
  type Clock,
  type TimeZoneId,
  type WallTime,
} from '@/core/time';

import { completionId, occurrenceKey, planCompletionWrite } from './logic/completion';
import { LOOKBACK_DAYS, planChores, type ChorePlan, type ChoreSchedule } from './logic/occurrences';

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

/** An 'HH:mm' column: anything else reads as none. */
const timeText = z
  .string()
  .nullish()
  .transform((value): WallTime | null => (value ? parseWallTime(value) : null));

// The D7 columns are nullish: a row synced before migration 0018 reached this phone has none of them.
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
    assigned_by: z.string().nullish(),
    created_by: z.string().nullish(),
    reminders: z.string().nullish(),
    notify_when_done: z.number().nullish(),
    notify_if_not_done_by: timeText,
    due_time: timeText,
    child_id: z.string().nullish(),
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
      /** Who gave it to the doer (null: they took it themselves, or it's for anyone). */
      assignedBy: row.assigned_by ?? null,
      createdBy: row.created_by ?? null,
      /** Broken JSON is logged and read as no reminders; the chore still shows (R14). */
      reminders: parseReminders(row.reminders, `chore ${row.id}`),
      notifyWhenDone: row.notify_when_done === 1,
      notifyIfNotDoneBy: row.notify_if_not_done_by,
      /** "By 18:00" on the day; null = any time that day. */
      dueTime: row.due_time,
      /** A baby task: the child it is for (children never do a task). */
      childId: row.child_id ?? null,
    };
  });
export type Chore = z.infer<typeof choreRow> & ChoreSchedule;

const completionRow = z.object({ chore_id: z.string(), occurrence_date: dateText });

// ---------------------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------------------

const CHORE_COLUMNS =
  'id, title, notes, assignee_user_id, effort, rrule, dtstart_local, tzid, due_date, sort_key, assigned_by, ' +
  'created_by, reminders, notify_when_done, notify_if_not_done_by, due_time, child_id';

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
export function useCompletedKeys(familyId: string, since: CalendarDate) {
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

/** Who completed occurrences from `since` on, and when: the creator's "Alex finished…" line (D7). */
const completionByRow = z.object({
  id: z.string(),
  chore_id: z.string(),
  completed_by: z.string(),
  completed_at: z.string(),
});

export function useCompletionsSince(familyId: string, since: CalendarDate) {
  return useParsedQuery(
    completionByRow,
    'chore_completions',
    `SELECT id, chore_id, completed_by, completed_at FROM chore_completions
      WHERE family_id = ? AND deleted_at IS NULL AND occurrence_date >= ?`,
    [familyId, since],
  );
}

const choreIdRow = z.object({ chore_id: z.string() });

/** Chores someone has ticked at least once (any occurrence): "Sam asked you…" stops at the first tick. */
export function useEverCompletedChoreIds(familyId: string): ReadonlySet<string> {
  const { rows } = useParsedQuery(
    choreIdRow,
    'chore_completions',
    'SELECT DISTINCT chore_id FROM chore_completions WHERE family_id = ? AND deleted_at IS NULL',
    [familyId],
  );
  return useMemo(() => new Set(rows.map((row) => row.chore_id)), [rows]);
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

/** The parts of a PowerSync database the reminder planner reads (structural, so tests can fake it). */
export interface ReadDb {
  getAll<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

/** Every live chore and the completed occurrence keys from `since` on (the scheduler's read, outside React). */
export async function loadChoresForReminders(
  db: ReadDb,
  familyId: string,
  since: CalendarDate,
): Promise<{ chores: Chore[]; completed: Set<string> }> {
  const [chores, completions] = await Promise.all([
    db.getAll<unknown>(
      `SELECT ${CHORE_COLUMNS} FROM chores WHERE family_id = ? AND deleted_at IS NULL ORDER BY sort_key, id`,
      [familyId],
    ),
    db.getAll<unknown>(
      `SELECT chore_id, occurrence_date FROM chore_completions
        WHERE family_id = ? AND deleted_at IS NULL AND occurrence_date >= ?`,
      [familyId, since],
    ),
  ]);
  return {
    chores: parseRows(choreRow, chores, 'chores'),
    completed: new Set(
      parseRows(completionRow, completions, 'chore_completions').map((row) =>
        occurrenceKey(row.chore_id, row.occurrence_date),
      ),
    ),
  };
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
  /** Called after anything that changes this phone's reminders (the notification re-plan in the app). */
  onRemindersChanged?: () => void;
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
  /** "By 18:00" on the day; null = any time that day. */
  dueTime?: WallTime | null;
  reminders?: readonly Reminder[];
  /** The creator's switches (D7): "Tell me when it's done", "If it's not done by …, tell me". */
  notifyWhenDone?: boolean;
  notifyIfNotDoneBy?: WallTime | null;
  /** A baby task's child. */
  childId?: string | null;
}

type ChoreColumns = {
  title: string;
  notes: string | null;
  assignee_user_id: string | null;
  effort: number;
  rrule: string | null;
  dtstart_local: string;
  due_date: string | null;
  due_time: string | null;
  reminders: string;
  notify_when_done: number;
  notify_if_not_done_by: string | null;
  child_id: string | null;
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
    due_time: input.dueTime ?? null,
    reminders: serializeReminders(input.reminders ?? []),
    notify_when_done: input.notifyWhenDone === true ? 1 : 0,
    notify_if_not_done_by: input.notifyIfNotDoneBy ?? null,
    child_id: input.childId ?? null,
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
    due_time: chore.dueTime,
    reminders: serializeReminders(normalizeReminders(chore.reminders)),
    notify_when_done: chore.notifyWhenDone ? 1 : 0,
    notify_if_not_done_by: chore.notifyIfNotDoneBy,
    child_id: chore.childId,
  };
}

/** "Asked by": you, when you give the task to someone else; nobody when it's yours or anyone's (D7). */
export function assignedByFor(assigneeUserId: string | null, userId: string): string | null {
  return assigneeUserId !== null && assigneeUserId !== userId ? userId : null;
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

export function createChoreWrites(db: WriteDb, deps: WriteDeps) {
  const { userId, familyId, timeZone, clock } = deps;
  const remindersChanged = () => deps.onRemindersChanged?.();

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
                               due_date, sort_key, created_by, created_at, assigned_by, due_time, reminders,
                               notify_when_done, notify_if_not_done_by, child_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
            assignedByFor(columns.assignee_user_id, userId),
            columns.due_time,
            columns.reminders,
            columns.notify_when_done,
            columns.notify_if_not_done_by,
            columns.child_id,
          ],
        );
      });
      remindersChanged();
      return id;
    },

    async updateChore(before: Chore, input: ChoreInput): Promise<void> {
      const changes: Record<string, unknown> = changedChoreColumns(beforeColumns(before), choreColumns(input));
      if ('assignee_user_id' in changes) changes.assigned_by = assignedByFor(input.assigneeUserId, userId);
      await update(db, 'chores', before.id, changes);
      remindersChanged();
    },

    async assignChore(choreId: string, assigneeUserId: string | null): Promise<void> {
      await update(db, 'chores', choreId, {
        assignee_user_id: assigneeUserId,
        assigned_by: assignedByFor(assigneeUserId, userId),
      });
      remindersChanged();
    },

    async deleteChore(choreId: string): Promise<void> {
      await update(db, 'chores', choreId, { deleted_at: clock.now() });
      remindersChanged();
    },

    async restoreChore(choreId: string): Promise<void> {
      await update(db, 'chores', choreId, { deleted_at: null });
      remindersChanged();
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
      if (write !== 'none') remindersChanged();
    },

  };
}

export type ChoreWrites = ReturnType<typeof createChoreWrites>;

export function useChoreWrites(): ChoreWrites {
  const db = usePowerSync();
  const { userId, familyId, timeZone, clock } = useModuleContext();
  return useMemo(
    () =>
      createChoreWrites(db, {
        userId,
        familyId,
        timeZone,
        clock,
        onCompleted: (choreId, occurrenceDate, completedBy) =>
          events.emit({ type: 'household.choreCompleted', choreId, occurrenceDate, userId: completedBy }),
        onRemindersChanged: requestReplan,
      }),
    [db, userId, familyId, timeZone, clock],
  );
}
