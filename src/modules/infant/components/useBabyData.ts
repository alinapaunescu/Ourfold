// The data behind the infant cards: the selected baby's last week of entries and the family's running timers.
// `since` is the start of a local day, so it only changes at midnight (the watched query isn't re-created on every
// tick of the clock).
import { useMemo } from 'react';

import { useModuleContext } from '@/core/modules';
import { addDays, startOfLocalDay } from '@/core/time';

import type { CareEvent } from '../logic/timers';
import { useCareEvents, useRunningTimers } from '../repo';

/** How far back the cards look (last feed, wake window, medication intervals). */
export const RECENT_DAYS = 7;

export function useRecentSince(days: number = RECENT_DAYS) {
  const { clock, timeZone } = useModuleContext();
  const today = clock.today(timeZone);
  return useMemo(() => startOfLocalDay(addDays(today, -days), timeZone), [today, timeZone, days]);
}

export function useBabyData(childId: string | null): {
  events: CareEvent[];
  running: CareEvent[];
  isLoading: boolean;
} {
  const { familyId } = useModuleContext();
  const since = useRecentSince();
  const recent = useCareEvents(childId === null ? [] : [childId], since);
  const running = useRunningTimers(familyId);
  return {
    events: recent.rows,
    running: running.rows,
    isLoading: recent.isLoading || running.isLoading,
  };
}
