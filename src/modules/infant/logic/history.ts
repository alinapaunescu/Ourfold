// History (Phase 7 task 6): entries grouped by the viewer's local day, newest first, and the duplicate hints of
// §7 (the same thing logged by both parents within 3 minutes, via core/sync's rule).
import { DUPLICATE_WINDOW_MINUTES, isProbableDuplicate } from '@/core/sync';
import { instantToMillis, localDateOf, type CalendarDate, type TimeZoneId } from '@/core/time';

import type { CareEvent } from './timers';

export interface HistoryDay {
  date: CalendarDate;
  events: CareEvent[];
}

function newestFirst(a: CareEvent, b: CareEvent): number {
  return instantToMillis(b.startedAt) - instantToMillis(a.startedAt) || (a.id < b.id ? 1 : -1);
}

/** Entries grouped by the local day they started on in `tz`, newest day and entry first. */
export function groupByDay(events: readonly CareEvent[], tz: TimeZoneId): HistoryDay[] {
  const days = new Map<CalendarDate, CareEvent[]>();
  for (const event of [...events].sort(newestFirst)) {
    const date = localDateOf(event.startedAt, tz);
    days.set(date, [...(days.get(date) ?? []), event]);
  }
  return [...days.entries()].map(([date, list]) => ({ date, events: list }));
}

export interface DuplicatePair {
  /** Stable key for "keep both" (the two ids, sorted). */
  key: string;
  first: CareEvent;
  /** The one logged later (offered for removal). */
  second: CareEvent;
}

/** Probable duplicates: same child and type, started within 3 minutes, logged by different people. */
export function findDuplicates(events: readonly CareEvent[]): DuplicatePair[] {
  const sorted = [...events].sort((a, b) => -newestFirst(a, b));
  const pairs: DuplicatePair[] = [];
  const asLogged = (e: CareEvent) => ({
    id: e.id,
    childId: e.childId,
    type: e.type,
    startedAt: e.startedAt,
    loggedBy: e.loggedBy ?? '',
  });
  sorted.forEach((a, i) => {
    for (const b of sorted.slice(i + 1)) {
      if (
        instantToMillis(b.startedAt) - instantToMillis(a.startedAt) >
        DUPLICATE_WINDOW_MINUTES * 60_000
      )
        break;
      if (a.loggedBy === null || b.loggedBy === null) continue;
      if (isProbableDuplicate(asLogged(a), asLogged(b))) {
        pairs.push({ key: [a.id, b.id].sort().join('|'), first: a, second: b });
      }
    }
  });
  return pairs;
}
