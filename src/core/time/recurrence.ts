// Recurring events and chores (execution_plan.md §8.6). rrule is used ONLY here (it works with JS Dates).
//
// Storage: dtstart_local ('YYYY-MM-DDTHH:mm') + tzid + an RRULE without DTSTART/TZID.
// Expansion runs in rrule's "floating" mode: wall-clock times are encoded as fake-UTC Dates, expanded,
// then each occurrence is converted to a real instant in the event's zone. A weekly 09:00 event therefore
// stays at 09:00 local across DST changes, and a 02:30 occurrence on a spring-forward day becomes 03:00.
//
// UNTIL is read as wall-clock time in the event's zone (with or without a trailing Z).
// Monthly rules on the 29th–31st skip months without that day: that is RFC 5545 behaviour and expected.
import { RRule } from 'rrule';

import {
  addMinutesLocal,
  fakeUtcMsToLocal,
  fromEpochDay,
  localToFakeUtcMs,
  MS_PER_DAY,
  toEpochDay,
} from './calendarDate';
import {
  TimeValueError,
  type CalendarDate,
  type Instant,
  type LocalDateTime,
  type TimeZoneId,
} from './types';
import { instantToLocal, instantToMillis, localToInstant } from './zones';

function buildRule(rrule: string, dtstartFakeUtcMs: number): RRule {
  if (/(^|[\s;:])(DTSTART|TZID)[=:;]/i.test(rrule)) {
    throw new TimeValueError('rrule (must not contain DTSTART or TZID)', rrule);
  }
  try {
    const options = RRule.parseString(rrule);
    if (options.freq === undefined) throw new Error('missing FREQ');
    return new RRule({ ...options, dtstart: new Date(dtstartFakeUtcMs), tzid: null });
  } catch {
    throw new TimeValueError('rrule', rrule);
  }
}

/** True when `rrule` can be stored and expanded. */
export function isValidRrule(rrule: string): boolean {
  try {
    buildRule(rrule, 0);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------------------------------
// Timed events
// ---------------------------------------------------------------------------------------------------

export type TimedSeries = {
  dtstartLocal: LocalDateTime;
  tzid: TimeZoneId;
  /** null = a one-off event. */
  rrule: string | null;
  /** Wall-clock length (dtend_local − dtstart_local). 0 when the event has no end. */
  durationMinutes: number;
};

export type Override<T> = { cancelled: boolean; changes?: T };

export type TimedOccurrence<T> = {
  /** Identifies the occurrence for overrides (`original_occurrence`). */
  originalLocal: LocalDateTime;
  start: Instant;
  end: Instant;
  changes?: T;
};

/**
 * Occurrences overlapping [from, to). Overrides are keyed by the original occurrence's local date-time:
 * cancelled ones are dropped, modified ones carry their `changes` for the caller to apply.
 */
export function expandTimed<T = never>(
  series: TimedSeries,
  range: { from: Instant; to: Instant },
  overrides: ReadonlyMap<string, Override<T>> = new Map(),
): TimedOccurrence<T>[] {
  const fromMs = instantToMillis(range.from);
  const toMs = instantToMillis(range.to);
  if (toMs <= fromMs) return [];

  let locals: LocalDateTime[];
  if (series.rrule === null) {
    locals = [series.dtstartLocal];
  } else {
    const rule = buildRule(series.rrule, localToFakeUtcMs(series.dtstartLocal));
    // Search the local window, widened by the event length and a day for zone offsets, then filter exactly.
    const windowStart =
      localToFakeUtcMs(instantToLocal(range.from, series.tzid).localDateTime) -
      MS_PER_DAY -
      series.durationMinutes * 60_000;
    const windowEnd =
      localToFakeUtcMs(instantToLocal(range.to, series.tzid).localDateTime) + MS_PER_DAY;
    locals = rule
      .between(new Date(windowStart), new Date(windowEnd), true)
      .map((d) => fakeUtcMsToLocal(d.getTime()));
  }

  const result: TimedOccurrence<T>[] = [];
  for (const originalLocal of locals) {
    const override = overrides.get(originalLocal);
    if (override?.cancelled) continue;
    const start = localToInstant(originalLocal, series.tzid);
    const end = localToInstant(addMinutesLocal(originalLocal, series.durationMinutes), series.tzid);
    const startMs = instantToMillis(start);
    const endMs = instantToMillis(end);
    const overlaps = startMs < toMs && (endMs > fromMs || startMs >= fromMs);
    if (!overlaps) continue;
    result.push(
      override?.changes === undefined
        ? { originalLocal, start, end }
        : { originalLocal, start, end, changes: override.changes },
    );
  }
  return result;
}

// ---------------------------------------------------------------------------------------------------
// All-day events and chores: calendar dates only
// ---------------------------------------------------------------------------------------------------

export type DateSeries = {
  startDate: CalendarDate;
  /** null = a single day. */
  rrule: string | null;
};

export type DateOccurrence<T> = { date: CalendarDate; changes?: T };

const dateToFakeUtc = (date: CalendarDate) => new Date(toEpochDay(date) * MS_PER_DAY);
const fakeUtcToDate = (d: Date) => fromEpochDay(Math.floor(d.getTime() / MS_PER_DAY));

/** Occurrence dates in [from, to], both inclusive. Overrides are keyed by the original date. */
export function expandDates<T = never>(
  series: DateSeries,
  range: { from: CalendarDate; to: CalendarDate },
  overrides: ReadonlyMap<string, Override<T>> = new Map(),
): DateOccurrence<T>[] {
  if (range.to < range.from) return [];
  const dates =
    series.rrule === null
      ? series.startDate >= range.from && series.startDate <= range.to
        ? [series.startDate]
        : []
      : buildRule(series.rrule, toEpochDay(series.startDate) * MS_PER_DAY)
          .between(dateToFakeUtc(range.from), dateToFakeUtc(range.to), true)
          .map(fakeUtcToDate);

  const result: DateOccurrence<T>[] = [];
  for (const date of dates) {
    const override = overrides.get(date);
    if (override?.cancelled) continue;
    result.push(override?.changes === undefined ? { date } : { date, changes: override.changes });
  }
  return result;
}

/** The first occurrence on or after `onOrAfter`, or null when the series has ended. */
export function nextDateOccurrence(
  series: DateSeries,
  onOrAfter: CalendarDate,
): CalendarDate | null {
  if (series.rrule === null) return series.startDate >= onOrAfter ? series.startDate : null;
  const next = buildRule(series.rrule, toEpochDay(series.startDate) * MS_PER_DAY).after(
    dateToFakeUtc(onOrAfter),
    true,
  );
  return next === null ? null : fakeUtcToDate(next);
}
