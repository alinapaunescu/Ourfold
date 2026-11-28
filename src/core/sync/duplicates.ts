// Duplicate hints for care events (§7): two parents logging the same thing at once creates two rows.
// The app never merges them silently; it asks ("You and Alex both logged a feed at 3:02. Keep both?").
import { instantToMillis, type Instant } from '@/core/time';

export interface LoggedEvent {
  id: string;
  childId: string;
  type: string;
  startedAt: Instant;
  loggedBy: string;
}

/** Events closer together than this (inclusive) count as a probable duplicate. */
export const DUPLICATE_WINDOW_MINUTES = 3;

/**
 * True when `a` and `b` look like the same real-world event logged twice: same child and type, started
 * within 3 minutes of each other, by different people. One person logging twice is deliberate.
 */
export function isProbableDuplicate(a: LoggedEvent, b: LoggedEvent): boolean {
  if (a.id === b.id) return false;
  if (a.childId !== b.childId || a.type !== b.type) return false;
  if (a.loggedBy === b.loggedBy) return false;
  const gapMs = Math.abs(instantToMillis(a.startedAt) - instantToMillis(b.startedAt));
  return gapMs <= DUPLICATE_WINDOW_MINUTES * 60_000;
}
