// Reordering with fractional sort keys (§7 "Reordering"). A move rewrites only the moved row's sort_key, so two
// parents reordering offline both keep their moves and every device sorts the merged rows the same way (by key,
// then id). When the new neighbours share a key (both parents once added at the end at the same time), there is
// no key between them; then the tied run around the slot is re-keyed, which still converges.
import { compareBySortKey, sortKeyBetween, sortKeysBetween } from '@/core/sync';

export interface Ordered {
  id: string;
  sort_key: string;
}

export interface SortKeyUpdate {
  id: string;
  sort_key: string;
}

export function sortByKey<T extends Ordered>(rows: readonly T[]): T[] {
  return [...rows].sort(compareBySortKey);
}

/** The key for a new row at the end of a list. */
export function keyAtEnd(rows: readonly Ordered[]): string {
  const sorted = sortByKey(rows);
  return sortKeyBetween(sorted.at(-1)?.sort_key ?? null, null);
}

/** The key for a new row at the start of a list. */
export function keyAtStart(rows: readonly Ordered[]): string {
  const sorted = sortByKey(rows);
  return sortKeyBetween(null, sorted[0]?.sort_key ?? null);
}

/**
 * The writes that move the row at `from` to index `to` of the sorted list (indexes in the list as shown).
 * Usually one update; more when ties around the slot must be re-keyed. Nothing for a no-op move.
 */
export function planMove(rows: readonly Ordered[], from: number, to: number): SortKeyUpdate[] {
  const sorted = sortByKey(rows);
  const moving = sorted[from];
  if (moving === undefined || from === to || to < 0 || to >= sorted.length) return [];

  const rest = sorted.filter((_, index) => index !== from);
  const before = rest[to - 1] ?? null;
  const after = rest[to] ?? null;
  if (before === null || after === null || before.sort_key < after.sort_key) {
    return [{ id: moving.id, sort_key: sortKeyBetween(before?.sort_key ?? null, after?.sort_key ?? null) }];
  }

  // Tie: re-key the run of rows sharing `before`'s key, with the moved row in its place, between the nearest
  // distinct keys on either side.
  const tiedKey = before.sort_key;
  let start = to - 1;
  while (start > 0 && rest[start - 1]?.sort_key === tiedKey) start -= 1;
  let end = to;
  while (end < rest.length - 1 && rest[end + 1]?.sort_key === tiedKey) end += 1;
  const lower = rest[start - 1]?.sort_key ?? null;
  const upper = rest[end + 1]?.sort_key ?? null;
  const run = [...rest.slice(start, to), moving, ...rest.slice(to, end + 1)];
  const keys = sortKeysBetween(lower, upper, run.length);
  return run.flatMap((row, index) => {
    const sortKey = keys[index];
    return sortKey === undefined ? [] : [{ id: row.id, sort_key: sortKey }];
  });
}

/** Applies updates to a copy of the rows (what the local database does), for tests and optimistic UI. */
export function applyUpdates<T extends Ordered>(rows: readonly T[], updates: readonly SortKeyUpdate[]): T[] {
  const byId = new Map(updates.map((update) => [update.id, update.sort_key]));
  return sortByKey(rows.map((row) => (byId.has(row.id) ? { ...row, sort_key: byId.get(row.id) ?? row.sort_key } : row)));
}
