// Task reminders for the central scheduler (D7, "Reminders go to the doer"). Each phone plans only the reminders
// of tasks its own user does: their own, and "Anyone" tasks (both phones). A done occurrence has none, so the first
// tick of an Anyone task silences the other phone at its next re-plan (the completion syncs, and the scheduler
// re-plans on synced changes). Baby tasks are urgent: they still fire at night (Phase 12 sends an Anyone baby task
// only to the parent on duty; until then both get it). Pure and tested.
import type { ModuleNotificationRequest } from '@/core/modules';
import { reminderFireAt, type Reminder } from '@/core/notifications/reminders';
import {
  addDays,
  combineLocal,
  compareInstants,
  formatWallTime,
  localToInstant,
  type CalendarDate,
  type Instant,
  type TimeZoneId,
  type WallTime,
} from '@/core/time';

import { occurrencesInRange, type ChoreSchedule } from './occurrences';

/** How far ahead task reminders are planned; the app re-plans on launch, foreground and synced changes. */
export const TASK_REMINDER_HORIZON_DAYS = 14;

export interface RemindedChore extends ChoreSchedule {
  title: string;
  assigneeUserId: string | null;
  reminders: readonly Reminder[];
  dueTime: WallTime | null;
  childId: string | null;
  /** Who gave it (null: nobody, or yourself). A task from someone else is a 'task' notification (D12). */
  assignedBy?: string | null;
}

export interface TaskReminderText {
  /** Body for a task due by a time. */
  dueBy: (time: string) => string;
  /** Body for a task due any time that day. */
  today: () => string;
}

/** Whether this user does the task: theirs, or anyone's. Children never do tasks. */
export function isDoer(chore: Pick<RemindedChore, 'assigneeUserId'>, userId: string): boolean {
  return chore.assigneeUserId === null || chore.assigneeUserId === userId;
}

export function taskReminderRequests(
  chores: readonly RemindedChore[],
  isCompleted: (choreId: string, date: CalendarDate) => boolean,
  userId: string,
  today: CalendarDate,
  now: Instant,
  tz: TimeZoneId,
  text: TaskReminderText,
): ModuleNotificationRequest[] {
  const requests: ModuleNotificationRequest[] = [];
  const range = { from: today, to: addDays(today, TASK_REMINDER_HORIZON_DAYS) };
  for (const chore of chores) {
    if (chore.reminders.length === 0 || !isDoer(chore, userId)) continue;
    for (const date of occurrencesInRange(chore, range)) {
      if (isCompleted(chore.id, date)) continue;
      const due = chore.dueTime === null ? null : localToInstant(combineLocal(date, chore.dueTime), tz);
      chore.reminders.forEach((reminder, index) => {
        const fireAt = reminderFireAt(reminder, { date, at: due }, tz);
        if (fireAt === null || compareInstants(fireAt, now) <= 0) return;
        requests.push({
          id: `task:${chore.id}:${date}:${index}`,
          fireAt,
          title: chore.title,
          body: chore.dueTime === null ? text.today() : text.dueBy(formatWallTime(chore.dueTime)),
          url: `/chore/${chore.id}`,
          kind: chore.assignedBy != null && chore.assignedBy !== userId ? 'task' : 'reminder',
          ...(chore.childId !== null ? { urgent: true } : {}),
        });
      });
    }
  }
  return requests;
}
