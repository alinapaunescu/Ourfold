// Instants, IANA time zones, and conversion between instants and local wall time.
//
// Offsets come straight from Intl.DateTimeFormat (formatToParts, falling back to format()), the most widely
// supported route on Hermes. No library sits in between. DST rules (execution_plan.md §8.2):
//   * a local time that doesn't exist (spring forward) moves FORWARD to the first valid minute,
//   * a local time that happens twice (fall back) resolves to the EARLIER of the two instants.
import {
  calendarDateFromParts,
  combineLocal,
  fakeUtcMsToLocal,
  localToFakeUtcMs,
  MS_PER_DAY,
  splitLocal,
  toEpochDay,
} from './calendarDate';
import {
  TimeValueError,
  type CalendarDate,
  type Instant,
  type LocalDateTime,
  type TimeZoneId,
  type WallTime,
} from './types';

const MS_PER_MINUTE = 60_000;

// ---------------------------------------------------------------------------------------------------
// Instant
// ---------------------------------------------------------------------------------------------------

// Accepts what Postgres, PostgREST and PowerSync produce: 'T' or space, optional seconds and fraction,
// 'Z' or a numeric offset. Always normalised to 'YYYY-MM-DDTHH:mm:ss.sssZ'.
const INSTANT_RE =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}(?::?\d{2})?)$/;

export function instantFromMillis(ms: number): Instant {
  if (!Number.isFinite(ms)) throw new TimeValueError('Instant', String(ms));
  return new Date(ms).toISOString() as Instant;
}

export function instantToMillis(instant: Instant): number {
  return Date.parse(instant);
}

export function parseInstant(input: string): Instant | null {
  const m = INSTANT_RE.exec(input);
  if (!m) return null;
  const [, y, mo, d, h, mi, s = '0', frac = '0', zone = 'Z'] = m;
  let date: CalendarDate;
  try {
    date = calendarDateFromParts(Number(y), Number(mo), Number(d));
  } catch {
    return null;
  }
  const hours = Number(h);
  const minutes = Number(mi);
  const seconds = Number(s);
  if (hours > 23 || minutes > 59 || seconds > 59) return null;

  let offsetMinutes = 0;
  if (zone !== 'Z') {
    const digits = zone.slice(1).replace(':', '');
    const oh = Number(digits.slice(0, 2));
    const om = Number(digits.slice(2, 4) || '0');
    if (oh > 23 || om > 59) return null;
    offsetMinutes = (zone.startsWith('-') ? -1 : 1) * (oh * 60 + om);
  }
  const ms =
    toEpochDay(date) * MS_PER_DAY +
    ((hours * 60 + minutes - offsetMinutes) * 60 + seconds) * 1000 +
    Number(frac.padEnd(3, '0').slice(0, 3));
  return instantFromMillis(ms);
}

/** Validating constructor; also normalises any accepted format to the canonical one. */
export function instant(input: string): Instant {
  const value = parseInstant(input);
  if (value === null) throw new TimeValueError('Instant', input);
  return value;
}

export function addMinutes(value: Instant, minutes: number): Instant {
  return instantFromMillis(instantToMillis(value) + minutes * MS_PER_MINUTE);
}

/** Real elapsed whole minutes from `a` to `b` (b − a). DST-safe because instants are UTC. */
export function durationMinutes(a: Instant, b: Instant): number {
  return Math.trunc((instantToMillis(b) - instantToMillis(a)) / MS_PER_MINUTE);
}

export function compareInstants(a: Instant, b: Instant): -1 | 0 | 1 {
  const d = instantToMillis(a) - instantToMillis(b);
  return d < 0 ? -1 : d > 0 ? 1 : 0;
}

// ---------------------------------------------------------------------------------------------------
// TimeZoneId and offsets
// ---------------------------------------------------------------------------------------------------

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(tz: string): Intl.DateTimeFormat {
  let formatter = formatters.get(tz);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(tz, formatter);
  }
  return formatter;
}

export function parseTimeZoneId(input: string): TimeZoneId | null {
  if (input.trim() === '') return null;
  try {
    formatterFor(input);
    return input as TimeZoneId;
  } catch {
    return null;
  }
}

export function timeZoneId(input: string): TimeZoneId {
  const tz = parseTimeZoneId(input);
  if (tz === null) throw new TimeValueError('TimeZoneId', input);
  return tz;
}

/** The zone the device is set to, falling back to UTC if the runtime can't say. */
export function deviceTimeZone(): TimeZoneId {
  const resolved = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  return parseTimeZoneId(resolved) ?? ('UTC' as TimeZoneId);
}

type WallFields = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function wallFields(ms: number, tz: TimeZoneId): WallFields {
  const formatter = formatterFor(tz);
  const date = new Date(ms);
  if (typeof formatter.formatToParts === 'function') {
    const parts = formatter.formatToParts(date);
    const read = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((p) => p.type === type)?.value);
    return {
      year: read('year'),
      month: read('month'),
      day: read('day'),
      hour: read('hour') % 24, // some engines print midnight as 24
      minute: read('minute'),
      second: read('second'),
    };
  }
  // en-US: "MM/DD/YYYY, HH:mm:ss"
  const m = /(\d{2})\/(\d{2})\/(\d{4}),? (\d{2}):(\d{2}):(\d{2})/.exec(formatter.format(date));
  if (!m) throw new TimeValueError('Intl output', formatter.format(date));
  return {
    year: Number(m[3]),
    month: Number(m[1]),
    day: Number(m[2]),
    hour: Number(m[4]) % 24,
    minute: Number(m[5]),
    second: Number(m[6]),
  };
}

/** UTC offset in minutes at that moment (Bucharest in summer: +180, New York in winter: −300). */
export function offsetMinutesAt(ms: number, tz: TimeZoneId): number {
  const f = wallFields(ms, tz);
  const wallMs =
    toEpochDay(calendarDateFromParts(f.year, f.month, f.day)) * MS_PER_DAY +
    ((f.hour * 60 + f.minute) * 60 + f.second) * 1000;
  const wholeSecondMs = Math.floor(ms / 1000) * 1000;
  return Math.round((wallMs - wholeSecondMs) / MS_PER_MINUTE);
}

// ---------------------------------------------------------------------------------------------------
// Instant ↔ local
// ---------------------------------------------------------------------------------------------------

export type LocalReading = {
  localDateTime: LocalDateTime;
  date: CalendarDate;
  time: WallTime;
  offsetMinutes: number;
};

/** What a clock on the wall in `tz` shows at `value` (to the minute). */
export function instantToLocal(value: Instant, tz: TimeZoneId): LocalReading {
  const ms = instantToMillis(value);
  const offset = offsetMinutesAt(ms, tz);
  const localDateTime = fakeUtcMsToLocal(ms + offset * MS_PER_MINUTE);
  return { localDateTime, ...splitLocal(localDateTime), offsetMinutes: offset };
}

/** The calendar day it is in `tz` at `value`. */
export function localDateOf(value: Instant, tz: TimeZoneId): CalendarDate {
  return instantToLocal(value, tz).date;
}

/**
 * The instant at which `ldt` happens in `tz`.
 * Gap (spring forward, e.g. 02:30 in New York on 2027-03-14) → the first valid minute after it (03:00).
 * Overlap (fall back, e.g. 01:30 on 2027-11-07) → the earlier instant (the first 01:30, still on EDT).
 */
export function localToInstant(ldt: LocalDateTime, tz: TimeZoneId): Instant {
  const wall = localToFakeUtcMs(ldt);
  const offsetBefore = offsetMinutesAt(wall - MS_PER_DAY, tz);
  const offsetAfter = offsetMinutesAt(wall + MS_PER_DAY, tz);

  const matches = [...new Set([offsetBefore, offsetAfter])]
    .map((offset) => wall - offset * MS_PER_MINUTE)
    .filter((t) => offsetMinutesAt(t, tz) * MS_PER_MINUTE === wall - t);
  if (matches.length > 0) return instantFromMillis(Math.min(...matches));

  // In a gap: the transition lies between the two candidate instants. Find its first minute.
  const a = wall - offsetBefore * MS_PER_MINUTE;
  const b = wall - offsetAfter * MS_PER_MINUTE;
  let lo = Math.min(a, b);
  let hi = Math.max(a, b);
  const offsetAtHi = offsetMinutesAt(hi, tz);
  while (hi - lo > MS_PER_MINUTE) {
    const mid = lo + Math.floor((hi - lo) / 2 / MS_PER_MINUTE) * MS_PER_MINUTE;
    if (offsetMinutesAt(mid, tz) === offsetAtHi) hi = mid;
    else lo = mid;
  }
  return instantFromMillis(hi);
}

/** The first instant of `date` in `tz` (usually local midnight). */
export function startOfLocalDay(date: CalendarDate, tz: TimeZoneId): Instant {
  return localToInstant(combineLocal(date, '00:00' as WallTime), tz);
}

/** [start, end) of a local day as instants. 23 or 25 hours long on DST days. */
export function localDayRange(
  date: CalendarDate,
  tz: TimeZoneId,
): { start: Instant; end: Instant } {
  const next = fakeUtcMsToLocal(
    localToFakeUtcMs(combineLocal(date, '00:00' as WallTime)) + MS_PER_DAY,
  );
  return { start: startOfLocalDay(date, tz), end: localToInstant(next, tz) };
}
