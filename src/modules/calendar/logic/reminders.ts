// Event reminders for the central scheduler (Phase 4 task 6, D7). Up to two per event ("morning of", "1 hour
// before", "at the time", "a set time"), on the phones of the people going: the attendees, or everyone for a
// whole-family event. An event that only has an old single reminder (before D7) keeps it until its reminders are
// edited. Event reminders are never urgent: at night they wait until 07:00 (plan.ts). Pure and tested.
import type { ModuleNotificationRequest } from '@/core/modules';
import { reminderFireAt, type Reminder } from '@/core/notifications/reminders';
import {
  addMinutes,
  compareInstants,
  formatCalendarDateLong,
  formatWallTime,
  instantToLocal,
  localDateOf,
  type Instant,
  type TimeZoneId,
} from '@/core/time';

import { eventHref } from './display';
import { occurrenceStart, type Occurrence } from './occurrences';

/** How far ahead reminders are scheduled; the app re-plans on every launch, foreground and synced change. */
export const REMINDER_HORIZON_DAYS = 14;

export interface ReminderText {
  /** Body for a timed event, given its local start time. */
  timed: (time: string) => string;
  /** Body for an all-day event, given its first day. */
  allDay: (date: string) => string;
}

/** Whether this user is going: an attendee, or anyone for a whole-family event. */
export function isGoing(occurrence: Occurrence, userId: string): boolean {
  return occurrence.attendeeIds.length === 0 || occurrence.attendeeIds.includes(userId);
}

/** When each of the occurrence's reminders fires (null where a kind doesn't apply, e.g. "1 hour before" all-day). */
function fireTimes(occurrence: Occurrence, start: Instant, tz: TimeZoneId): (Instant | null)[] {
  const { event } = occurrence;
  if (event.reminders.length === 0) {
    return event.reminderMinutes === null ? [] : [addMinutes(start, -event.reminderMinutes)];
  }
  const item = occurrence.allDay
    ? { date: occurrence.startDate, at: null }
    : { date: localDateOf(start, tz), at: start };
  return event.reminders.map((reminder: Reminder) => reminderFireAt(reminder, item, tz));
}

export function reminderRequests(
  occurrences: readonly Occurrence[],
  userId: string,
  now: Instant,
  tz: TimeZoneId,
  text: ReminderText,
): ModuleNotificationRequest[] {
  const requests: ModuleNotificationRequest[] = [];
  for (const occurrence of occurrences) {
    if (!isGoing(occurrence, userId)) continue;
    const start = occurrenceStart(occurrence, tz);
    const body = occurrence.allDay
      ? text.allDay(formatCalendarDateLong(occurrence.startDate))
      : text.timed(formatWallTime(instantToLocal(start, tz).time));
    const { event } = occurrence;
    fireTimes(occurrence, start, tz).forEach((fireAt, index) => {
      if (fireAt === null || compareInstants(fireAt, now) <= 0) return;
      requests.push({
        // The first keeps the pre-D7 id, so an already scheduled reminder isn't moved needlessly.
        id: index === 0 ? `event:${event.id}:${occurrence.key}` : `event:${event.id}:${occurrence.key}:${index}`,
        fireAt,
        title: occurrence.title,
        body,
        url: eventHref(event.id, event.rrule === null ? null : occurrence.key),
      });
    });
  }
  return requests;
}
