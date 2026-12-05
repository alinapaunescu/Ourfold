// The time bands Today follows (D5, ourfold-today.html): morning 06–11, day 11–18, evening 18–22, night 22–06,
// read from the wall clock in the family's zone, so a DST night is still "night" at 03:30 either side of the jump.
// Sunday evening (17:00–21:00) is its own moment for the week ahead. Pure (R23).
import { isoWeekday, wallTimeToMinutes } from './calendarDate';
import type { Instant, TimeZoneId } from './types';
import { instantToLocal } from './zones';

export type DayPart = 'morning' | 'day' | 'evening' | 'night';

const HOUR = 60;

/** Which band the wall clock in `tz` is in at `value`. Each band includes its start and excludes its end. */
export function dayPart(value: Instant, tz: TimeZoneId): DayPart {
  const minutes = wallTimeToMinutes(instantToLocal(value, tz).time);
  if (minutes >= 6 * HOUR && minutes < 11 * HOUR) return 'morning';
  if (minutes >= 11 * HOUR && minutes < 18 * HOUR) return 'day';
  if (minutes >= 18 * HOUR && minutes < 22 * HOUR) return 'evening';
  return 'night';
}

/** Sunday from 17:00 up to 21:00 on the wall clock in `tz`. */
export function isSundayEvening(value: Instant, tz: TimeZoneId): boolean {
  const local = instantToLocal(value, tz);
  const minutes = wallTimeToMinutes(local.time);
  return isoWeekday(local.date) === 7 && minutes >= 17 * HOUR && minutes < 21 * HOUR;
}
