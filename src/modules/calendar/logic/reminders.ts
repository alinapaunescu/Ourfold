// Event reminders for the central scheduler (Phase 4 task 6). A reminder is a series setting: it fires on the
// phones of the event's attendees, or of everyone when the event is for the whole family. Pure and tested.
import type { ModuleNotificationRequest } from '@/core/modules';
import {
  addMinutes,
  compareInstants,
  formatCalendarDateLong,
  formatWallTime,
  instantToLocal,
  type Instant,
  type TimeZoneId,
} from '@/core/time';

import { eventHref } from './display';
import { occurrenceStart, type Occurrence } from './occurrences';

/** How far ahead reminders are scheduled; the app re-plans on every launch and foreground. */
export const REMINDER_HORIZON_DAYS = 14;

export interface ReminderText {
  /** Body for a timed event, given its local start time. */
  timed: (time: string) => string;
  /** Body for an all-day event, given its first day. */
  allDay: (date: string) => string;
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
    const minutes = occurrence.event.reminderMinutes;
    if (minutes === null) continue;
    const forMe = occurrence.attendeeIds.length === 0 || occurrence.attendeeIds.includes(userId);
    if (!forMe) continue;
    const start = occurrenceStart(occurrence, tz);
    const fireAt = addMinutes(start, -minutes);
    if (compareInstants(fireAt, now) <= 0) continue;
    const body = occurrence.allDay
      ? text.allDay(formatCalendarDateLong(occurrence.startDate))
      : text.timed(formatWallTime(instantToLocal(start, tz).time));
    const { event } = occurrence;
    requests.push({
      id: `event:${event.id}:${occurrence.key}`,
      fireAt,
      title: occurrence.title,
      body,
      url: eventHref(event.id, event.rrule === null ? null : occurrence.key),
    });
  }
  return requests;
}
