// Household writes: soft deletes, field-level patches, deterministic completions, sort keys, the completion event.
import { stableId } from '@/core/sync';
import { calendarDate, FixedClock, instant, timeZoneId } from '@/core/time';

import { changedChoreColumns, createHouseholdWrites, type Chore, type ChoreInput, type WriteDb } from '../repo';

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
function writes(db: WriteDb) {
  return createHouseholdWrites(db, {
    userId: 'alex',
    familyId: 'fam',
    timeZone: timeZoneId('Europe/Bucharest'),
    clock: new FixedClock(now),
    onCompleted,
  });
}

beforeEach(() => onCompleted.mockClear());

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
    ]);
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
    expect(calls[1]?.params).toEqual([id, 'fam', 'c1', '2027-03-15', 'alex', now, 'alex', now]);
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
      sql: 'UPDATE chore_completions SET deleted_at = ?, completed_by = ?, completed_at = ? WHERE id = ?',
      params: [null, 'alex', now, id],
    });
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('uncompleting soft-deletes the row (R19) without an event', async () => {
    const { db, calls } = fakeDb({ existing: { deleted_at: null } });
    await writes(db).setChoreCompleted('c1', day, false);
    expect(calls[1]).toEqual({ sql: 'UPDATE chore_completions SET deleted_at = ? WHERE id = ?', params: [now, id] });
    expect(onCompleted).not.toHaveBeenCalled();
  });
});

describe('lists and items', () => {
  it('creates a list at the end and adds items at the end of their list', async () => {
    const { db, calls } = fakeDb({ keys: [{ id: 'l0', sort_key: 'a0' }] });
    const w = writes(db);
    const listId = await w.createList(' Groceries ', 'shopping');
    const itemId = await w.addListItem(listId, ' Milk ');
    const inserts = calls.filter((c) => c.sql.startsWith('INSERT'));
    expect(inserts[0]?.params).toEqual([listId, 'fam', 'Groceries', 'shopping', 'a1', 'alex', now]);
    expect(inserts[1]?.params).toEqual([itemId, 'fam', listId, 'Milk', 'a1', 'alex', now]);
  });

  it('checks, unchecks, deletes and restores with plain patches', async () => {
    const { db, calls } = fakeDb();
    const w = writes(db);
    await w.setItemChecked('i1', true);
    await w.setItemChecked('i1', false);
    await w.deleteListItem('i1');
    await w.restoreListItem('i1');
    await w.renameList('l1', ' Food ');
    await w.deleteList('l1');
    await w.restoreList('l1');
    await w.assignListItem('i1', 'sam');
    await w.editListItem('i1', ' Oat milk ');
    expect(calls).toEqual([
      { sql: 'UPDATE list_items SET checked_at = ?, checked_by = ? WHERE id = ?', params: [now, 'alex', 'i1'] },
      { sql: 'UPDATE list_items SET checked_at = ?, checked_by = ? WHERE id = ?', params: [null, null, 'i1'] },
      { sql: 'UPDATE list_items SET deleted_at = ? WHERE id = ?', params: [now, 'i1'] },
      { sql: 'UPDATE list_items SET deleted_at = ? WHERE id = ?', params: [null, 'i1'] },
      { sql: 'UPDATE lists SET name = ? WHERE id = ?', params: ['Food', 'l1'] },
      { sql: 'UPDATE lists SET deleted_at = ? WHERE id = ?', params: [now, 'l1'] },
      { sql: 'UPDATE lists SET deleted_at = ? WHERE id = ?', params: [null, 'l1'] },
      { sql: 'UPDATE list_items SET assignee_user_id = ? WHERE id = ?', params: ['sam', 'i1'] },
      { sql: 'UPDATE list_items SET text = ? WHERE id = ?', params: ['Oat milk', 'i1'] },
    ]);
  });

  it('a move writes the moved row’s new sort key in one transaction', async () => {
    const { db, calls } = fakeDb();
    const rows = [
      { id: 'a', sort_key: 'a0' },
      { id: 'b', sort_key: 'a1' },
      { id: 'c', sort_key: 'a2' },
    ];
    await writes(db).moveListItem(rows, 2, 0);
    expect(calls).toEqual([{ sql: 'UPDATE list_items SET sort_key = ? WHERE id = ?', params: ['Zz', 'c'] }]);
    calls.length = 0;
    await writes(db).moveListItem(rows, 1, 1);
    expect(calls).toEqual([]);
  });

  it('chores: assign, delete, restore, move', async () => {
    const { db, calls } = fakeDb();
    const w = writes(db);
    await w.assignChore('c1', null);
    await w.deleteChore('c1');
    await w.restoreChore('c1');
    await w.moveChore([{ id: 'a', sort_key: 'a0' }, { id: 'b', sort_key: 'a1' }], 0, 1);
    expect(calls.map((c) => c.sql)).toEqual([
      'UPDATE chores SET assignee_user_id = ? WHERE id = ?',
      'UPDATE chores SET deleted_at = ? WHERE id = ?',
      'UPDATE chores SET deleted_at = ? WHERE id = ?',
      'UPDATE chores SET sort_key = ? WHERE id = ?',
    ]);
  });
});
