// Row ids (R18). Every synced row gets its id on the device, so writes are offline-safe and idempotent.
import { randomUUID } from 'expo-crypto';
import { v5 } from 'uuid';

/**
 * Ourfold's own UUIDv5 namespace. Fixed forever: changing it would change every deterministic id
 * (chore completions, milestone checks, cycle days) and break merging between devices.
 */
export const OURFOLD_NAMESPACE = '8930eee4-0496-433a-8707-523c105c9842';

/** A fresh random id (UUIDv4) for a new row. */
export function newId(): string {
  return randomUUID();
}

/**
 * A deterministic id (UUIDv5) for rows two people may create "at the same time", e.g.
 * `stableId('chore_completion', choreId, occurrenceDate)`. Both devices compute the same id, so the second
 * write merges instead of duplicating (§7). Parts are joined with a separator that can't appear in ids or dates.
 */
export function stableId(kind: string, ...parts: readonly string[]): string {
  if (kind.length === 0 || parts.length === 0) {
    throw new Error('stableId needs a kind and at least one part');
  }
  return v5([kind, ...parts].join('\u001f'), OURFOLD_NAMESPACE);
}
