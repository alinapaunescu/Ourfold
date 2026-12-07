// Chore writes: soft deletes, field-level patches, deterministic completions, sort keys, the completion event.
import { stableId } from '@/core/sync';
import { calendarDate, FixedClock, instant, timeZoneId, wallTime } from '@/core/time';

import { changedChoreColumns, createChoreWrites, type Chore, type ChoreInput, type WriteDb } from '../repo';

type Call = { sql: string; params: unknown[] };

function fakeDb(options: { existing?: { deleted_at: string | null } | null; keys?: { id: string; sort_key: string }[] } = {}) {
  const calls: Call[] = [];
  const record = async (sql: string, params: unknown[] = []) => {
    calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    return {};
  };
  const tx = {
    execute: record,
    async getOptional<T>(sql: string, params: unknown[] = []): Promise<T | null> {
      await record(sql, params);
      // Test double at the PowerSync boundary: the row shape the query selects.
      return (options.existing ?? null) as T | null;
    },
    async getAll<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      await record(sql, params);
      return (options.keys ?? []) as T[];
    },
  };
  const db: WriteDb = { execute: record, writeTransaction: async (callback) => callback(tx) };
  return { db, calls };
}

const now = instant('2027-03-17T10:00:00Z');
const onCompleted = jest.fn();
const onRemindersChanged = jest.fn();
function writes(db: WriteDb) {
  return createChoreWrites(db, {
    userId: 'alex',
    familyId: 'fam',
    timeZone: timeZoneId('Europe/Bucharest'),
    clock: new FixedClock(now),
    onCompleted,
    onRemindersChanged,
  });
}

beforeEach(() => {
  onCompleted.mockClear();
  onRemindersChanged.mockClear();
});

const input: ChoreInput = {
  title: '  Bins ',
  notes: '  ',
  assigneeUserId: 'sam',
  effort: 2,
  rrule: 'FREQ=WEEKLY;BYDAY=MO',
  startDate: calendarDate('2027-03-15'),
  dueDate: calendarDate('2027-03-20'),
};

const chore: Chore = {
  id: 'c1',
  title: 'Bins',
  notes: null,
  assigneeUserId: 'sam',
  effort: 2,
  rrule: 'FREQ=WEEKLY;BYDAY=MO',
  startDate: calendarDate('2027-03-15'),
  dueDate: null,
  sortKey: 'a0',
  sort_key: 'a0',
  assignedBy: 'alex',
  createdBy: 'alex',
  reminders: [],
  notifyWhenDone: false,
  notifyIfNotDoneBy: null,
  dueTime: null,
  childId: null,
};

describe('createChore', () => {
  it('inserts a family chore at the end, in the device zone, trimmed, without a due date when repeating', async () => {
    const { db, calls } = fakeDb({ keys: [{ id: 'x', sort_key: 'a0' }, { id: 'y', sort_key: 'a3' }] });
    const id = await writes(db).createChore(input);
    const insert = calls.find((c) => c.sql.startsWith('INSERT INTO chores'))!;
    expect(insert.params).toEqual([
      id,
      'fam',
      'Bins',
      null,
      'sam',
      2,
      'FREQ=WEEKLY;BYDAY=MO',
      '2027-03-15T00:00',
      'Europe/Bucharest',
      null,
      'a4',
      'alex',
      now,
      // Given to Sam by Alex: "asked by" Alex (D7). No due time, reminders, switches or child.
      'alex',
      null,
      '[]',
      0,
      null,
      null,
    ]);
    expect(onRemindersChanged).toHaveBeenCalledTimes(1);
  });

  it('stores reminders, the creator’s switches, a due time and a child; nobody "asked" for your own task', async () => {
    const { db, calls } = fakeDb();
    await writes(db).createChore({
      ...input,
      assigneeUserId: 'alex',
      dueTime: wallTime('18:00'),
      reminders: [{ kind: 'morning' }, { kind: '1h' }, { kind: 'at' }],
      notifyWhenDone: true,
      notifyIfNotDoneBy: wallTime('17:00'),
      childId: 'robin',
    });
    const insert = calls.find((c) => c.sql.startsWith('INSERT INTO chores'))!;
    expect(insert.params.slice(13)).toEqual([null, '18:00', '[{"kind":"morning"},{"kind":"1h"}]', 1, '17:00', 'robin']);
  });

  it('keeps the due date of a one-off', async () => {
    const { db, calls } = fakeDb();
    await writes(db).createChore({ ...input, rrule: null });
    const insert = calls.find((c) => c.sql.startsWith('INSERT INTO chores'))!;
    expect(insert.params[6]).toBeNull();
    expect(insert.params[9]).toBe('2027-03-20');
  });
});

describe('updateChore', () => {
  it('patches only the changed columns (field-level last-write-wins, §7)', async () => {
    const { db, calls } = fakeDb();
    await writes(db).updateChore(chore, { ...input, title: 'Recycling', dueDate: null });
    expect(calls).toEqual([{ sql: 'UPDATE chores SET title = ? WHERE id = ?', params: ['Recycling', 'c1'] }]);
  });

  it('giving it to someone else records you as "asked by"; taking it back clears it', async () => {
    const { db, calls } = fakeDb();
    await writes(db).updateChore({ ...chore, assigneeUserId: null, assignedBy: null }, { ...input, title: 'Bins', dueDate: null });
    await writes(db).updateChore(chore, { ...input, title: 'Bins', dueDate: null, assigneeUserId: 'alex' });
    expect(calls).toEqual([
      { sql: 'UPDATE chores SET assignee_user_id = ?, assigned_by = ? WHERE id = ?', params: ['sam', 'alex', 'c1'] },
      { sql: 'UPDATE chores SET assignee_user_id = ?, assigned_by = ? WHERE id = ?', params: ['alex', null, 'c1'] },
    ]);
  });

  it('patches reminders as JSON text', async () => {
    const { db, calls } = fakeDb();
    await writes(db).updateChore(chore, { ...input, title: 'Bins', dueDate: null, reminders: [{ kind: 'morning' }] });
    expect(calls).toEqual([
      { sql: 'UPDATE chores SET reminders = ? WHERE id = ?', params: ['[{"kind":"morning"}]', 'c1'] },
    ]);
  });

  it('writes nothing when nothing changed', async () => {
    const { db, calls } = fakeDb();
    await writes(db).updateChore(chore, { ...input, title: 'Bins', dueDate: null });
    expect(calls).toEqual([]);
  });

  it('changedChoreColumns compares every field', () => {
    const before = {
      title: 'a',
      notes: null,
      assignee_user_id: null,
      effort: 1,
      rrule: null,
      dtstart_local: '2027-03-15T00:00',
      due_date: null,
      due_time: null,
      reminders: '[]',
      notify_when_done: 0,
      notify_if_not_done_by: null,
      child_id: null,
    };
    expect(changedChoreColumns(before, { ...before, effort: 3, rrule: 'FREQ=DAILY' })).toEqual({
      effort: 3,
      rrule: 'FREQ=DAILY',
    });
  });
});

describe('setChoreCompleted', () => {
  const day = calendarDate('2027-03-15');
  const id = stableId('chore', 'c1', '2027-03-15');

  it('inserts the deterministic row and emits the event', async () => {
    const { db, calls } = fakeDb({ existing: null });
    await writes(db).setChoreCompleted('c1', day, true);
    expect(calls[0]).toEqual({ sql: 'SELECT deleted_at FROM chore_completions WHERE id = ?', params: [id] });
    expect(calls[1]?.sql).toMatch(/^INSERT INTO chore_completions/);
    expect(calls[1]?.params).toEqual([id, 'fam', 'c1', '2027-03-15', 'alex', now, 0, 'alex', now]);
    expect(onCompleted).toHaveBeenCalledWith('c1', day, 'alex');
  });

  it('is a no-op (and silent) when already completed, e.g. by the partner', async () => {
    const { db, calls } = fakeDb({ existing: { deleted_at: null } });
    await writes(db).setChoreCompleted('c1', day, true);
    expect(calls).toHaveLength(1);
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it('undeletes a previously uncompleted row', async () => {
    const { db, calls } = fakeDb({ existing: { deleted_at: '2027-03-15T09:00:00Z' } });
    await writes(db).setChoreCompleted('c1', day, true);
    expect(calls[1]).toEqual({
      sql: 'UPDATE chore_completions SET deleted_at = ?, completed_by = ?, completed_at = ?, skipped = ? WHERE id = ?',
      params: [null, 'alex', now, 0, id],
    });
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('a skip (D11) writes the same row with skipped = 1, and no completion event', async () => {
    const { db, calls } = fakeDb({ existing: null });
    expect(await writes(db).skipOccurrence('c1', day)).toBe('insert');
    expect(calls[1]?.params).toEqual([id, 'fam', 'c1', '2027-03-15', 'alex', now, 1, 'alex', now]);
    expect(onCompleted).not.toHaveBeenCalled();
    expect(onRemindersChanged).toHaveBeenCalledTimes(1);
  });

  it('a skip of an occurrence already closed (ticked or skipped) writes nothing', async () => {
    const { db, calls } = fakeDb({ existing: { deleted_at: null } });
    expect(await writes(db).skipOccurrence('c1', day)).toBe('none');
    expect(calls).toHaveLength(1);
    expect(onRemindersChanged).not.toHaveBeenCalled();
  });

  it('uncompleting soft-deletes the row (R19) without an event', async () => {
    const { db, calls } = fakeDb({ existing: { deleted_at: null } });
    await writes(db).setChoreCompleted('c1', day, false);
    expect(calls[1]).toEqual({ sql: 'UPDATE chore_completions SET deleted_at = ? WHERE id = ?', params: [now, id] });
    expect(onCompleted).not.toHaveBeenCalled();
  });
});

describe('chores', () => {
  it('assign, delete, restore, move', async () => {
    const { db, calls } = fakeDb();
    const w = writes(db);
    await w.assignChore('c1', null);
    await w.deleteChore('c1');
    await w.restoreChore('c1');
    await w.moveChore([{ id: 'a', sort_key: 'a0' }, { id: 'b', sort_key: 'a1' }], 0, 1);
    expect(calls.map((c) => c.sql)).toEqual([
      'UPDATE chores SET assignee_user_id = ?, assigned_by = ? WHERE id = ?',
      'UPDATE chores SET deleted_at = ? WHERE id = ?',
      'UPDATE chores SET deleted_at = ? WHERE id = ?',
      'UPDATE chores SET sort_key = ? WHERE id = ?',
    ]);
  });
});
