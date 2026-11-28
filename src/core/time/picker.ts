// Bridge between CalendarDate and the native date picker, which only speaks JS `Date`.
// The picker is always run with timeZoneName 'UTC' (see src/ui/DateField), so a calendar day maps to UTC
// midnight and back without the device zone ever shifting it (R24).
import { MS_PER_DAY, fromEpochDay, toEpochDay } from './calendarDate';
import type { CalendarDate } from './types';

/** The `Date` to hand to a picker running in UTC for this calendar day. */
export function calendarDateToPickerValue(date: CalendarDate): Date {
  return new Date(toEpochDay(date) * MS_PER_DAY);
}

/** The calendar day a UTC picker selected. Any time of day within that UTC day maps to the same date. */
export function pickerValueToCalendarDate(value: Date): CalendarDate {
  return fromEpochDay(Math.floor(value.getTime() / MS_PER_DAY));
}

/** A calendar day for display, e.g. "Feb 29, 2028" in en-US. Formatted in UTC so the device zone can't shift it. */
export function formatCalendarDate(date: CalendarDate, locale?: string): string {
  // Explicit fields rather than `dateStyle`, which older Hermes Intl builds don't support.
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(
    calendarDateToPickerValue(date),
  );
}
