import * as fc from 'fast-check';

import {
  compareBySortKey,
  isProbableDuplicate,
  newId,
  sortKeyBetween,
  stableId,
  type LoggedEvent,
} from '@/core/sync';
import { addMinutes, instant } from '@/core/time';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('ids', () => {
  it('newId returns distinct v4 UUIDs', () => {
    const a = newId();
    const b = newId();
    expect(a).toMatch(UUID_RE);
    expect(a[14]).toBe('4');
    expect(a).not.toBe(b);
  });

  it('stableId is deterministic, version 5, and sensitive to every part', () => {
    const id = stableId('chore_completion', 'c1', '2027-03-28');
    expect(id).toMatch(UUID_RE);
    expect(id[14]).toBe('5');
    expect(stableId('chore_completion', 'c1', '2027-03-28')).toBe(id);
    expect(stableId('chore_completion', 'c1', '2027-03-29')).not.toBe(id);
    expect(stableId('milestone_check', 'c1', '2027-03-28')).not.toBe(id);
  });

  it('stableId pins the namespace (changing it would break merging)', () => {
    // Computed independently with Node's `uuid` v5 and the same namespace.
    expect(stableId('chore_completion', 'chore-1', '2027-03-28')).toBe(
      '26c94643-1483-5143-a5d8-aede925f419d',
    );
  });

  it('stableId does not confuse part boundaries', () => {
    expect(stableId('x', 'ab', 'c')).not.toBe(stableId('x', 'a', 'bc'));
  });

  it('stableId rejects missing parts', () => {
    expect(() => stableId('x')).toThrow();
    expect(() => stableId('', 'a')).toThrow();
  });
});

describe('sort keys', () => {
  it('creates keys at the ends and between', () => {
    const first = sortKeyBetween(null, null);
    const after = sortKeyBetween(first, null);
    const before = sortKeyBetween(null, first);
    const middle = sortKeyBetween(first, after);
    expect(before < first && first < middle && middle < after).toBe(true);
  });

  it('always sorts strictly between its neighbours (property)', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 40 }), (moves) => {
        // Repeatedly insert at the front or between the first two keys.
        const keys = [sortKeyBetween(null, null)];
        for (const atFront of moves) {
          const a = keys[0]!;
          const next = atFront ? sortKeyBetween(null, a) : sortKeyBetween(a, keys[1] ?? null);
          keys.splice(atFront ? 0 : 1, 0, next);
        }
        for (let i = 1; i < keys.length; i += 1) expect(keys[i - 1]! < keys[i]!).toBe(true);
      }),
    );
  });

  it('breaks ties by id', () => {
    const rows = [
      { sort_key: 'a1', id: 'b' },
      { sort_key: 'a0', id: 'z' },
      { sort_key: 'a1', id: 'a' },
    ];
    expect([...rows].sort(compareBySortKey).map((r) => r.id)).toEqual(['z', 'a', 'b']);
    expect(compareBySortKey(rows[0]!, rows[0]!)).toBe(0);
  });
});

describe('isProbableDuplicate', () => {
  const t0 = instant('2027-03-28T03:02:00.000Z');
  const base: LoggedEvent = { id: '1', childId: 'robin', type: 'bottle', startedAt: t0, loggedBy: 'alex' };

  it.each<[string, Partial<LoggedEvent>, boolean]>([
    ['other parent, 2 min later', { id: '2', loggedBy: 'sam', startedAt: addMinutes(t0, 2) }, true],
    ['other parent, exactly 3 min earlier', { id: '2', loggedBy: 'sam', startedAt: addMinutes(t0, -3) }, true],
    ['other parent, 4 min later', { id: '2', loggedBy: 'sam', startedAt: addMinutes(t0, 4) }, false],
    ['same parent twice', { id: '2', startedAt: addMinutes(t0, 1) }, false],
    ['different child', { id: '2', loggedBy: 'sam', childId: 'kit' }, false],
    ['different type', { id: '2', loggedBy: 'sam', type: 'diaper' }, false],
    ['the same row', { loggedBy: 'sam' }, false],
  ])('%s', (_name, change, expected) => {
    expect(isProbableDuplicate(base, { ...base, ...change })).toBe(expected);
  });

  it('is symmetric (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: -10, max: 10 }), fc.boolean(), (minutes, sameLogger) => {
        const other: LoggedEvent = {
          ...base,
          id: '2',
          loggedBy: sameLogger ? 'alex' : 'sam',
          startedAt: addMinutes(t0, minutes),
        };
        expect(isProbableDuplicate(base, other)).toBe(isProbableDuplicate(other, base));
      }),
    );
  });
});
