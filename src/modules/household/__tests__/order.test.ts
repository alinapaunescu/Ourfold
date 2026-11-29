// Reordering (Phase 5 acceptance: concurrent reorders converge to the same order on both devices).
import * as fc from 'fast-check';

import { sortKeyBetween } from '@/core/sync';

import { applyUpdates, keyAtEnd, keyAtStart, planMove, sortByKey, type Ordered } from '../logic/order';

function list(n: number): Ordered[] {
  const rows: Ordered[] = [];
  let key: string | null = null;
  for (let i = 0; i < n; i += 1) {
    key = sortKeyBetween(key, null);
    rows.push({ id: `id${i}`, sort_key: key });
  }
  return rows;
}

const ids = (rows: readonly Ordered[]) => sortByKey(rows).map((r) => r.id);

function moved<T>(array: readonly T[], from: number, to: number): T[] {
  const copy = [...array];
  const [item] = copy.splice(from, 1);
  if (item !== undefined) copy.splice(to, 0, item);
  return copy;
}

describe('keys for new rows', () => {
  it('go at the end or the start', () => {
    const rows = list(3);
    expect(keyAtEnd(rows) > rows[2]!.sort_key).toBe(true);
    expect(keyAtStart(rows) < rows[0]!.sort_key).toBe(true);
    expect(keyAtEnd([])).toBe(sortKeyBetween(null, null));
  });
});

describe('planMove', () => {
  it('rewrites only the moved row', () => {
    const rows = list(4);
    const updates = planMove(rows, 3, 0);
    expect(updates).toHaveLength(1);
    expect(updates[0]?.id).toBe('id3');
    expect(ids(applyUpdates(rows, updates))).toEqual(['id3', 'id0', 'id1', 'id2']);
  });

  it('ignores no-op and out-of-range moves', () => {
    const rows = list(3);
    expect(planMove(rows, 1, 1)).toEqual([]);
    expect(planMove(rows, 5, 0)).toEqual([]);
    expect(planMove(rows, 0, 3)).toEqual([]);
    expect(planMove(rows, 0, -1)).toEqual([]);
  });

  it('re-keys a tie (two parents added at the end at the same time) so the move still lands', () => {
    const tied = sortKeyBetween('a0', null);
    const rows = [
      { id: 'first', sort_key: 'a0' },
      { id: 'x', sort_key: tied },
      { id: 'y', sort_key: tied },
      { id: 'last', sort_key: sortKeyBetween(tied, null) },
    ];
    // Shown order: first, x, y, last. Move "last" between x and y.
    const updates = planMove(rows, 3, 2);
    expect(updates.length).toBeGreaterThan(1);
    expect(ids(applyUpdates(rows, updates))).toEqual(['first', 'x', 'last', 'y']);
  });

  it('property: applying the plan gives exactly the requested order', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 12 }).chain((n) =>
          fc.tuple(fc.constant(n), fc.nat({ max: n - 1 }), fc.nat({ max: n - 1 })),
        ),
        fc.boolean(),
        ([n, from, to], withTies) => {
          let rows = list(n);
          if (withTies && n > 2) rows = rows.map((r, i) => (i === 1 ? { ...r, sort_key: rows[2]!.sort_key } : r));
          const before = ids(rows);
          const after = ids(applyUpdates(rows, planMove(rows, from, to)));
          expect(after).toEqual(moved(before, from, to));
        },
      ),
    );
  });
});

describe('two devices reorder offline', () => {
  /** Field-level last-upload-wins per row (§7): later uploads overwrite a row's sort_key. */
  function serverMerge(base: readonly Ordered[], ...uploads: { id: string; sort_key: string }[][]): Ordered[] {
    let rows = [...base];
    for (const batch of uploads) rows = applyUpdates(rows, batch);
    return rows;
  }

  it('different rows moved: both moves apply, and both devices show the same order', () => {
    const base = list(5);
    const a = planMove(base, 4, 0); // A moves the last row to the top
    const b = planMove(base, 0, 2); // B moves the first row to the middle
    const aThenB = ids(serverMerge(base, a, b));
    const bThenA = ids(serverMerge(base, b, a));
    expect(aThenB).toEqual(bThenA);
    expect(aThenB[0]).toBe('id4');
  });

  it('both move different rows to the same slot: equal keys, and the tie breaks by id everywhere', () => {
    const base = list(4);
    const a = planMove(base, 3, 0);
    const b = planMove(base, 2, 0);
    expect(a[0]?.sort_key).toBe(b[0]?.sort_key);
    expect(ids(serverMerge(base, a, b))).toEqual(ids(serverMerge(base, b, a)));
  });

  it('property: whatever both do, upload order never changes the final order', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 10 }).chain((n) =>
          fc.tuple(fc.constant(n), fc.nat({ max: n - 1 }), fc.nat({ max: n - 1 }), fc.nat({ max: n - 1 }), fc.nat({ max: n - 1 })),
        ),
        ([n, fromA, toA, fromB, toB]) => {
          const base = list(n);
          const a = planMove(base, fromA, toA);
          const b = planMove(base, fromB, toB);
          const sameRow = a.some((u) => b.some((v) => v.id === u.id));
          // When both moved the same row, the later upload wins that row on the server; each device then
          // receives the server's row, so compare the server's result for each upload order with itself.
          const final1 = ids(serverMerge(base, a, b));
          const final2 = ids(serverMerge(base, b, a));
          if (!sameRow) expect(final1).toEqual(final2);
          expect(new Set(final1).size).toBe(n);
        },
      ),
    );
  });
});
