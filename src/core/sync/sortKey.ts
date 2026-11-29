// Sort keys for reorderable lists (§7 "Reordering"). Fractional indexing lets two parents reorder offline:
// both moves apply, and equal keys fall back to sorting by id.
import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';

/**
 * A key that sorts strictly between `before` and `after` (either may be null for the start/end of the list).
 * Throws if `before` is not smaller than `after`.
 */
export function sortKeyBetween(before: string | null, after: string | null): string {
  return generateKeyBetween(before, after);
}

/** `count` ascending keys strictly between `before` and `after`, e.g. to re-key a run of tied rows. */
export function sortKeysBetween(before: string | null, after: string | null, count: number): string[] {
  return generateNKeysBetween(before, after, count);
}

/** Comparator for rows with a sort key: by key, then by id so ties are stable on every device. */
export function compareBySortKey(
  a: { sort_key: string; id: string },
  b: { sort_key: string; id: string },
): number {
  if (a.sort_key !== b.sort_key) return a.sort_key < b.sort_key ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}
