// List writes: soft deletes, plain patches, new lists at the end and new items at the top (D11).
import { FixedClock, instant } from '@/core/time';

import { createListWrites, type WriteDb } from '../repo';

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
function writes(db: WriteDb) {
  return createListWrites(db, { userId: 'alex', familyId: 'fam', clock: new FixedClock(now) });
}

describe('lists and items', () => {
  it('creates a list at the end and adds an item at the top of its list (D11)', async () => {
    const { db, calls } = fakeDb({ keys: [{ id: 'l0', sort_key: 'a0' }] });
    const w = writes(db);
    const listId = await w.createList(' Groceries ', 'shopping');
    const itemId = await w.addListItem(listId, ' Milk ');
    const inserts = calls.filter((c) => c.sql.startsWith('INSERT'));
    expect(inserts[0]?.params).toEqual([listId, 'fam', 'Groceries', 'shopping', 'a1', 'alex', now]);
    expect(inserts[1]?.params).toEqual([itemId, 'fam', listId, 'Milk', 'Zz', 'alex', now]);
  });

  it('Clear deletes the ticked items in one transaction, and its Undo brings them back', async () => {
    const { db, calls } = fakeDb();
    const w = writes(db);
    expect(await w.clearChecked([{ id: 'i1' }, { id: 'i2' }])).toEqual(['i1', 'i2']);
    await w.restoreListItems(['i1', 'i2']);
    expect(await w.clearChecked([])).toEqual([]);
    expect(calls).toEqual([
      { sql: 'UPDATE list_items SET deleted_at = ? WHERE id = ?', params: [now, 'i1'] },
      { sql: 'UPDATE list_items SET deleted_at = ? WHERE id = ?', params: [now, 'i2'] },
      { sql: 'UPDATE list_items SET deleted_at = ? WHERE id = ?', params: [null, 'i1'] },
      { sql: 'UPDATE list_items SET deleted_at = ? WHERE id = ?', params: [null, 'i2'] },
    ]);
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
});
