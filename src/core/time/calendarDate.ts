// Calendar dates, wall-clock times and local date-times: pure integer arithmetic, no Date objects and no
// time zones (R24). Epoch-day conversion uses Howard Hinnant's days_from_civil / civil_from_days.
import {
  TimeValueError,
  type CalendarDate,
  type EpochDay,
  type LocalDateTime,
  type WallTime,
} from './types';

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 1440;
export const MS_PER_DAY = 86_400_000;

export type DateParts = { year: number; month: number; day: number };

const pad2 = (n: number) => String(n).padStart(2, '0');
const pad4 = (n: number) => String(n).padStart(4, '0');

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export function daysInMonth(year: number, month: number): number {
  if (month === 2 && isLeapYear(year)) return 29;
  return MONTH_DAYS[month - 1] ?? 0;
}

function isValidParts(year: number, month: number, day: number): boolean {
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    year >= 1 &&
    year <= 9999 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

// ---------------------------------------------------------------------------------------------------
// CalendarDate
// ---------------------------------------------------------------------------------------------------

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Returns the date, or null when `input` isn't a real 'YYYY-MM-DD' date. */
export function parseCalendarDate(input: string): CalendarDate | null {
  const m = DATE_RE.exec(input);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return isValidParts(year, month, day) ? (input as CalendarDate) : null;
}

/** Validating constructor. Throws TimeValueError for '2027-02-29', '2027-2-1', etc. */
export function calendarDate(input: string): CalendarDate {
  const date = parseCalendarDate(input);
  if (date === null) throw new TimeValueError('CalendarDate', input);
  return date;
}

export function calendarDateFromParts(year: number, month: number, day: number): CalendarDate {
  if (!isValidParts(year, month, day)) {
    throw new TimeValueError('CalendarDate', `${year}-${month}-${day}`);
  }
  return `${pad4(year)}-${pad2(month)}-${pad2(day)}` as CalendarDate;
}

export function datePartsOf(date: CalendarDate): DateParts {
  return {
    year: Number(date.slice(0, 4)),
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10)),
  };
}

export function toEpochDay(date: CalendarDate): EpochDay {
  const { year, month, day } = datePartsOf(date);
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146_097 + doe - 719_468;
}

export function fromEpochDay(epochDay: EpochDay): CalendarDate {
  const z = epochDay + 719_468;
  const era = Math.floor(z / 146_097);
  const doe = z - era * 146_097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36_524) - Math.floor(doe / 146_096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp + (mp < 10 ? 3 : -9);
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return calendarDateFromParts(year, month, day);
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return fromEpochDay(toEpochDay(date) + days);
}

/** Whole days from `a` to `b` (b − a). Positive when b is later. */
export function diffDays(a: CalendarDate, b: CalendarDate): number {
  return toEpochDay(b) - toEpochDay(a);
}

/** -1, 0 or 1. 'YYYY-MM-DD' strings sort correctly, so this is a plain comparison. */
export function compareDates(a: CalendarDate, b: CalendarDate): -1 | 0 | 1 {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function minDate(a: CalendarDate, b: CalendarDate): CalendarDate {
  return a <= b ? a : b;
}

export function maxDate(a: CalendarDate, b: CalendarDate): CalendarDate {
  return a >= b ? a : b;
}

/** Adds months, clamping the day to the target month: Jan 31 + 1 month = Feb 28 (or 29). */
export function addMonthsClamped(date: CalendarDate, months: number): CalendarDate {
  const { year, month, day } = datePartsOf(date);
  const index = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(index / 12);
  const targetMonth = index - targetYear * 12 + 1;
  return calendarDateFromParts(
    targetYear,
    targetMonth,
    Math.min(day, daysInMonth(targetYear, targetMonth)),
  );
}

/** Adds years with the same clamping: 2028-02-29 + 1 year = 2029-02-28. */
export function addYearsClamped(date: CalendarDate, years: number): CalendarDate {
  return addMonthsClamped(date, years * 12);
}

/** Completed calendar months from `a` to `b` (negative when b is earlier), e.g. for "3 months old". */
export function wholeMonthsBetween(a: CalendarDate, b: CalendarDate): number {
  if (b < a) {
    const back = wholeMonthsBetween(b, a);
    return back === 0 ? 0 : -back; // avoid -0
  }
  const pa = datePartsOf(a);
  const pb = datePartsOf(b);
  let months = (pb.year - pa.year) * 12 + (pb.month - pa.month);
  if (addMonthsClamped(a, months) > b) months -= 1;
  return months;
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: CalendarDate): number {
  const mod = (((toEpochDay(date) + 3) % 7) + 7) % 7; // 1970-01-01 was a Thursday
  return mod + 1;
}

/** The first day of the week holding `date`, for a week that starts on Monday or on Sunday (Settings, D12). */
export function startOfWeek(date: CalendarDate, weekStart: 'mon' | 'sun'): CalendarDate {
  const weekday = isoWeekday(date); // 1 = Monday … 7 = Sunday
  const back = weekStart === 'mon' ? weekday - 1 : weekday % 7;
  return addDays(date, -back);
}

// ---------------------------------------------------------------------------------------------------
// WallTime and LocalDateTime
// ---------------------------------------------------------------------------------------------------

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const LOCAL_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/;

export function parseWallTime(input: string): WallTime | null {
  return TIME_RE.test(input) ? (input as WallTime) : null;
}

export function wallTime(input: string): WallTime {
  const time = parseWallTime(input);
  if (time === null) throw new TimeValueError('WallTime', input);
  return time;
}

export function wallTimeToMinutes(time: WallTime): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

export function wallTimeFromMinutes(minutes: number): WallTime {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= MINUTES_PER_DAY) {
    throw new TimeValueError('WallTime', String(minutes));
  }
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}` as WallTime;
}

export function parseLocalDateTime(input: string): LocalDateTime | null {
  const m = LOCAL_RE.exec(input);
  if (!m || parseCalendarDate(m[1] ?? '') === null || parseWallTime(m[2] ?? '') === null) {
    return null;
  }
  return input as LocalDateTime;
}

export function localDateTime(input: string): LocalDateTime {
  const ldt = parseLocalDateTime(input);
  if (ldt === null) throw new TimeValueError('LocalDateTime', input);
  return ldt;
}

export function combineLocal(date: CalendarDate, time: WallTime): LocalDateTime {
  return `${date}T${time}` as LocalDateTime;
}

export function splitLocal(ldt: LocalDateTime): { date: CalendarDate; time: WallTime } {
  return { date: ldt.slice(0, 10) as CalendarDate, time: ldt.slice(11, 16) as WallTime };
}

/**
 * The wall time read as if it were UTC, in milliseconds. Only for arithmetic on wall-clock values
 * (and for rrule's floating mode). Never treat the result as a real moment in time.
 */
export function localToFakeUtcMs(ldt: LocalDateTime): number {
  const { date, time } = splitLocal(ldt);
  return toEpochDay(date) * MS_PER_DAY + wallTimeToMinutes(time) * MS_PER_MINUTE;
}

/** Inverse of localToFakeUtcMs, truncated to the minute. */
export function fakeUtcMsToLocal(ms: number): LocalDateTime {
  const totalMinutes = Math.floor(ms / MS_PER_MINUTE);
  const epochDay = Math.floor(totalMinutes / MINUTES_PER_DAY);
  const minuteOfDay = totalMinutes - epochDay * MINUTES_PER_DAY;
  return combineLocal(fromEpochDay(epochDay), wallTimeFromMinutes(minuteOfDay));
}

/** Wall-clock arithmetic: 22:00 + 240 minutes = 02:00 the next day, whatever DST does. */
export function addMinutesLocal(ldt: LocalDateTime, minutes: number): LocalDateTime {
  return fakeUtcMsToLocal(localToFakeUtcMs(ldt) + minutes * MS_PER_MINUTE);
}

/** Wall-clock minutes from `a` to `b` (b − a), ignoring DST. Use durationMinutes for real elapsed time. */
export function diffMinutesLocal(a: LocalDateTime, b: LocalDateTime): number {
  return (localToFakeUtcMs(b) - localToFakeUtcMs(a)) / MS_PER_MINUTE;
}
