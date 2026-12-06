// Calendar contribution "Chores due": every dated chore occurrence in the visible range, as an all-day task (D6: a
// row with a checkbox) for its assignee, or for anyone. Ticking it on the calendar completes that occurrence.
// Chores overdue today (the chores module's own rules, the same as on Today) come too, marked `overdueSince`, so
// the calendar can list them under today's "To do". "Any time" chores have no date and don't appear.
// D7: a task due by a time carries that time; a task for a child is a baby item (kind 'baby'); a task someone gave
// the doer says who asked.
import { useMemo } from 'react';

import { useModuleContext, useToday, type CalendarItem, type CalendarRange } from '@/core/modules';
import type { CalendarDate } from '@/core/time';

import { dueInstant } from '../logic/asks';
import { occurrenceKey } from '../logic/completion';
import { occurrencesInRange } from '../logic/occurrences';
import { useChores, useChoresForDate, useChoreWrites, useCompletedKeys, type Chore } from '../repo';
import { useMemberDirectory } from './members';

export function useChoreCalendarItems(range: CalendarRange): CalendarItem[] {
  const { familyId, timeZone } = useModuleContext();
  const today = useToday(timeZone);
  const { rows } = useChores(familyId);
  const { keys } = useCompletedKeys(familyId, range.from);
  const { overdue } = useChoresForDate(today);
  const writes = useChoreWrites();
  const { byId } = useMemberDirectory();
  return useMemo(() => {
    const item = (chore: Chore, date: CalendarDate, done: boolean): CalendarItem => {
      const color = chore.assigneeUserId ? byId.get(chore.assigneeUserId)?.color : null;
      const due = dueInstant(chore, date, timeZone);
      return {
        id: `${chore.id}:${date}`,
        moduleId: 'chores',
        kind: chore.childId !== null ? 'baby' : 'task',
        title: chore.title,
        date,
        allDay: due === null,
        ...(due !== null ? { start: due } : {}),
        ...(chore.assignedBy !== null ? { askedBy: chore.assignedBy } : {}),
        done,
        setDone: (value) => writes.setChoreCompleted(chore.id, date, value),
        ...(color ? { color } : {}),
        ...(chore.assigneeUserId ? { memberIds: [chore.assigneeUserId] } : {}),
        href: `/chore/${chore.id}`,
      };
    };
    const late = new Map(overdue.map((entry) => [`${entry.chore.id}:${entry.date}`, entry]));
    const items = rows.flatMap((chore) =>
      occurrencesInRange(chore, range).map((date) => {
        const shown = item(chore, date, keys.has(occurrenceKey(chore.id, date)));
        const missed = late.get(shown.id);
        if (!missed) return shown;
        late.delete(shown.id);
        return { ...shown, overdueSince: missed.date };
      }),
    );
    // Overdue days before the visible range still belong under today's "To do".
    for (const entry of late.values())
      items.push({ ...item(entry.chore, entry.date, false), overdueSince: entry.date });
    return items;
  }, [rows, byId, range, keys, overdue, writes, timeZone]);
}
