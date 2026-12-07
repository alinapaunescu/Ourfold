// Completing a chore occurrence (§7): one row per chore + date, with a deterministic id, so two parents
// completing the same occurrence (even offline) write the same row and it merges instead of doubling.
// D11: "Skip this time" writes the same row with skipped = 1, so a tick and a skip of one occurrence can never both
// exist. Whichever came first stays (here and on the server, migration 0021); undoing it reopens the occurrence.
// A skip closes the occurrence (no overdue row, no reminder) but is not a completion: it earns nobody credit, so
// Fair Share (Phase 13) and "Alex finished…" must ignore rows with skipped = 1.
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
 * What to write to close (tick or skip) or reopen an occurrence. Repeating the same action is a no-op, so a double
 * tap or a retried write never creates a second row or flips the state back. Closing an occurrence that is already
 * closed changes nothing, whichever way it was closed: the first tick or skip wins.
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

/** How an occurrence was closed, by whom and when (completed_at may be unreadable on a broken row). */
export interface ClosedOccurrence {
  choreId: string;
  date: CalendarDate;
  by: string | null;
  at: string | null;
  skipped: boolean;
}
