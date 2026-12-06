// Bridge between CalendarDate and the native date picker, which only speaks JS `Date`.
// The picker is always run with timeZoneName 'UTC' (see src/ui/DateField), so a calendar day maps to UTC
// midnight and back without the device zone ever shifting it (R24).
import { MS_PER_DAY, fromEpochDay, toEpochDay, wallTimeFromMinutes, wallTimeToMinutes } from './calendarDate';
import type { CalendarDate, WallTime } from './types';

const MS_PER_MINUTE = 60_000;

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

/** The `Date` to hand to a time picker running in UTC for this wall-clock time (on 1970-01-01). */
export function wallTimeToPickerValue(time: WallTime): Date {
  return new Date(wallTimeToMinutes(time) * MS_PER_MINUTE);
}

/** The wall-clock time a UTC time picker selected (its date part is ignored). */
export function pickerValueToWallTime(value: Date): WallTime {
  const minutesOfDay = Math.floor((((value.getTime() % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY) / MS_PER_MINUTE);
  return wallTimeFromMinutes(minutesOfDay);
}

/** A wall-clock time for display in the user's locale, e.g. "9:00 AM" (en-US) or "09:00" (en-GB). */
export function formatWallTime(time: WallTime, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(
    wallTimeToPickerValue(time),
  );
}

/** A calendar day with its weekday, e.g. "Mon, Dec 7". The year is added when `withYear` is true. */
export function formatCalendarDateLong(date: CalendarDate, withYear = false, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' as const } : {}),
    timeZone: 'UTC',
  }).format(calendarDateToPickerValue(date));
}

/** A day as a heading, e.g. "Friday, December 4" (en-US) or "Friday 4 December" (en-GB). */
export function formatDayHeading(date: CalendarDate, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    calendarDateToPickerValue(date),
  );
}

/** A month as a heading, e.g. "December" or, with `withYear`, "December 2025" (en-US). */
export function formatMonthHeading(date: CalendarDate, withYear = false, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    ...(withYear ? { year: 'numeric' as const } : {}),
    timeZone: 'UTC',
  }).format(calendarDateToPickerValue(date));
}
