// Calendar contribution "Chores due": every dated chore occurrence in the visible range, as an all-day item in
// the assignee's colour. "Any time" chores have no date and don't appear.
import { useMemo } from 'react';

import { useModuleContext, type CalendarItem, type CalendarRange } from '@/core/modules';

import { occurrencesInRange } from '../logic/occurrences';
import { useChores } from '../repo';
import { useMemberDirectory } from './members';

export function useChoreCalendarItems(range: CalendarRange): CalendarItem[] {
  const { familyId } = useModuleContext();
  const { rows } = useChores(familyId);
  const { byId } = useMemberDirectory();
  return useMemo(
    () =>
      rows.flatMap((chore) => {
        const color = chore.assigneeUserId ? byId.get(chore.assigneeUserId)?.color : null;
        return occurrencesInRange(chore, range).map(
          (date): CalendarItem => ({
            id: `${chore.id}:${date}`,
            moduleId: 'household',
            title: chore.title,
            date,
            allDay: true,
            ...(color ? { color } : {}),
            ...(chore.assigneeUserId ? { memberIds: [chore.assigneeUserId] } : {}),
            href: `/household/chore/${chore.id}`,
          }),
        );
      }),
    [rows, byId, range],
  );
}
