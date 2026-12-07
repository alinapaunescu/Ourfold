// All SQL of the Lists module (R13). Reads are watched queries parsed with zod (R14); writes go to the local
// database and upload in the background (§7): edits PATCH only the changed columns and deletes are soft (R19).
import { useMemo } from 'react';
import { z } from 'zod';

import { useParsedQuery, usePowerSync } from '@/core/db';
import { useModuleContext } from '@/core/modules';
import { keyAtEnd, keyAtStart, newId, planMove, sortByKey, type Ordered } from '@/core/sync';
import type { Clock } from '@/core/time';

// ---------------------------------------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------------------------------------

export const LIST_KINDS = ['todo', 'shopping', 'packing'] as const;
export type ListKind = (typeof LIST_KINDS)[number];

/** The order of the kind groups on the Lists screen (D11, ourfold-home.html). */
export const LIST_KIND_ORDER: readonly ListKind[] = ['shopping', 'todo', 'packing'];

const listRow = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(LIST_KINDS),
  sort_key: z.string(),
  open_count: z.number().int(),
  total_count: z.number().int(),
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
  /** Who added it (shown on the right, D11). */
  created_by: z.string().nullish(),
});
export type ListItem = z.infer<typeof listItemRow>;

// ---------------------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------------------

export function useLists(familyId: string) {
  return useParsedQuery(
    listRow,
    'lists',
    `SELECT l.id, l.name, l.kind, l.sort_key,
            (SELECT count(*) FROM list_items i
              WHERE i.list_id = l.id AND i.deleted_at IS NULL AND i.checked_at IS NULL) AS open_count,
            (SELECT count(*) FROM list_items i WHERE i.list_id = l.id AND i.deleted_at IS NULL) AS total_count
       FROM lists l WHERE l.family_id = ? AND l.deleted_at IS NULL ORDER BY l.sort_key, l.id`,
    [familyId],
  );
}

export function useList(listId: string): { list: FamilyList | null; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    listRow,
    'lists',
    `SELECT l.id, l.name, l.kind, l.sort_key, 0 AS open_count, 0 AS total_count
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
    `SELECT id, list_id, text, checked_at, checked_by, assignee_user_id, sort_key, created_by FROM list_items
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
  clock: Clock;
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

export function createListWrites(db: WriteDb, deps: WriteDeps) {
  const { userId, familyId, clock } = deps;

  async function moveRows(table: string, rows: readonly Ordered[], from: number, to: number) {
    const updates = planMove(rows, from, to);
    if (updates.length === 0) return;
    await db.writeTransaction(async (tx) => {
      for (const { id, sort_key } of updates) await update(tx, table, id, { sort_key });
    });
  }

  return {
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

    /** Adds an item at the top of the list, under the add field (D11: you see what you just typed). */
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
          [id, familyId, listId, text.trim(), keyAtStart(existing), userId, clock.now()],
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

    /** "Clear" (D11): soft-deletes the checked items, in one transaction. Returns their ids for Undo. */
    async clearChecked(items: readonly Pick<ListItem, 'id'>[]): Promise<string[]> {
      const now = clock.now();
      const ids = items.map((item) => item.id);
      if (ids.length === 0) return ids;
      await db.writeTransaction(async (tx) => {
        for (const id of ids) await update(tx, 'list_items', id, { deleted_at: now });
      });
      return ids;
    },

    /** Undo of "Clear": brings the items back, in one transaction. */
    async restoreListItems(ids: readonly string[]): Promise<void> {
      if (ids.length === 0) return;
      await db.writeTransaction(async (tx) => {
        for (const id of ids) await update(tx, 'list_items', id, { deleted_at: null });
      });
    },

    async moveListItem(rows: readonly Ordered[], from: number, to: number): Promise<void> {
      await moveRows('list_items', rows, from, to);
    },
  };
}

export type ListWrites = ReturnType<typeof createListWrites>;

export function useListWrites(): ListWrites {
  const db = usePowerSync();
  const { userId, familyId, clock } = useModuleContext();
  return useMemo(() => createListWrites(db, { userId, familyId, clock }), [db, userId, familyId, clock]);
}
