// Completing a chore occurrence (§7): one row per chore + date, with a deterministic id, so two parents
// completing the same occurrence (even offline) write the same row and it merges instead of doubling.
import type { CalendarDate } from '@/core/time';
import { stableId } from '@/core/sync';

/** The completion row's id: the same on every device for this chore and occurrence date. */
export function completionId(choreId: string, occurrenceDate: CalendarDate): string {
  return stableId('chore', choreId, occurrenceDate);
}

/** The local completion row for an occurrence, if the device has one (live or soft-deleted). */
export interface ExistingCompletion {
  deleted_at: string | null;
}

export type CompletionWrite = 'insert' | 'undelete' | 'delete' | 'none';

/**
 * What to write to (un)complete an occurrence. Repeating the same action is a no-op, so a double tap or a
 * retried write never creates a second row or flips the state back.
 */
export function planCompletionWrite(
  existing: ExistingCompletion | null,
  completed: boolean,
): CompletionWrite {
  if (completed) {
    if (existing === null) return 'insert';
    return existing.deleted_at === null ? 'none' : 'undelete';
  }
  return existing !== null && existing.deleted_at === null ? 'delete' : 'none';
}

/** Key for looking up an occurrence's completion. */
export function occurrenceKey(choreId: string, occurrenceDate: CalendarDate): string {
  return `${choreId}|${occurrenceDate}`;
}
