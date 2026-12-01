// The calendar's own events as a calendar source, so the Calendar tab shows them merged with every other
// enabled module's items (§5 "Calendar" surface).
import { useMemo } from 'react';

import { useModuleContext, type CalendarItem, type CalendarRange } from '@/core/modules';

import { occurrenceToItem } from '../logic/display';
import { useOccurrences } from '../repo';
import { useMemberDirectory } from './members';

export function useEventCalendarItems(range: CalendarRange): CalendarItem[] {
  const { timeZone } = useModuleContext();
  const { occurrences } = useOccurrences({ from: range.from, to: range.to, tz: timeZone });
  const { byId } = useMemberDirectory();
  return useMemo(
    () => occurrences.map((o) => occurrenceToItem(o, timeZone, (id) => byId.get(id)?.color ?? null)),
    [occurrences, timeZone, byId],
  );
}
