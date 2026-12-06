// Pure summaries of care events (Phase 7 task 3): last feed, time since it, last side, totals per day, sleep,
// wake window and when a medication may next be given. Days are always the *viewer's* local days (their zone,
// with DST: a spring-forward day has 23 hours), and a sleep across midnight counts on both days.
// Nothing here interprets health data (R4): numbers are summed and compared with what the parent entered.
import {
  addDays,
  addMinutes,
  compareDates,
  diffDays,
  instantFromMillis,
  instantToMillis,
  localDateOf,
  localDayRange,
  type CalendarDate,
  type Instant,
  type TimeZoneId,
} from '@/core/time';

import { FEED_TYPES, type CareType, type FeedSide, type Side } from './dataSchemas';
import { activeSide, sideSeconds, type CareEvent } from './timers';

const MS_PER_MINUTE = 60_000;

function startMs(event: CareEvent): number {
  return instantToMillis(event.startedAt);
}

/** The end used for durations: a running timer counts up to now (never past it). */
function endMs(event: CareEvent, now: Instant): number {
  const end = event.endedAt === null ? instantToMillis(now) : instantToMillis(event.endedAt);
  return Math.max(startMs(event), end);
}

function latest(
  events: readonly CareEvent[],
  types: readonly CareType[],
  now: Instant,
): CareEvent | null {
  const nowMs = instantToMillis(now);
  let best: CareEvent | null = null;
  for (const event of events) {
    if (!types.includes(event.type) || startMs(event) > nowMs) continue;
    if (
      best === null ||
      startMs(event) > startMs(best) ||
      (startMs(event) === startMs(best) && event.id > best.id)
    ) {
      best = event;
    }
  }
  return best;
}

export function isFeed(event: CareEvent): boolean {
  return (FEED_TYPES as readonly CareType[]).includes(event.type);
}

/** The most recent feed (breastfeed or bottle) that has started, running or not. */
export function lastFeed(events: readonly CareEvent[], now: Instant): CareEvent | null {
  return latest(events, FEED_TYPES, now);
}

/** Minutes since the last feed *started* (how parents count feeds); null with no feed yet. */
export function minutesSinceLastFeed(events: readonly CareEvent[], now: Instant): number | null {
  const feed = lastFeed(events, now);
  return feed === null ? null : Math.floor((instantToMillis(now) - startMs(feed)) / MS_PER_MINUTE);
}

/** The side the last breastfeed is on (running) or ended on; 'both' when it used both and the order is unknown. */
export function lastSide(events: readonly CareEvent[], now: Instant): FeedSide | null {
  const feed = latest(events, ['breastfeed'], now);
  if (feed === null || feed.type !== 'breastfeed') return null;
  return activeSide(feed.data) ?? feed.data.side;
}

/** The side to offer first next time: the other one after a single-side feed. */
export function suggestedNextSide(events: readonly CareEvent[], now: Instant): Side | null {
  const side = lastSide(events, now);
  if (side === 'left') return 'right';
  if (side === 'right') return 'left';
  return null;
}

export interface DayTotals {
  date: CalendarDate;
  /** Breastfeeds and bottles that started this day. */
  feeds: number;
  breastfeedMinutes: number;
  bottleMl: number;
  /** Sleep minutes inside this local day (a sleep across midnight is split between the two days). */
  sleepMinutes: number;
  wetDiapers: number;
  dirtyDiapers: number;
}

function emptyDay(date: CalendarDate): DayTotals {
  return {
    date,
    feeds: 0,
    breastfeedMinutes: 0,
    bottleMl: 0,
    sleepMinutes: 0,
    wetDiapers: 0,
    dirtyDiapers: 0,
  };
}

function overlapMs(fromMs: number, toMs: number, range: { start: Instant; end: Instant }): number {
  const start = Math.max(fromMs, instantToMillis(range.start));
  const end = Math.min(toMs, instantToMillis(range.end));
  return Math.max(0, end - start);
}

/**
 * Totals for every local day from `from` to `to` (inclusive) in the viewer's zone `tz`, oldest first. Running
 * timers count up to `now`. Breastfeed minutes use per-side seconds when the feed recorded them.
 */
export function dailyTotals(
  events: readonly CareEvent[],
  from: CalendarDate,
  to: CalendarDate,
  tz: TimeZoneId,
  now: Instant,
): DayTotals[] {
  if (compareDates(from, to) > 0) return [];
  const count = diffDays(from, to) + 1;
  const days = Array.from({ length: count }, (_, i) => emptyDay(addDays(from, i)));
  const ranges = days.map((day) => localDayRange(day.date, tz));
  const indexOf = (date: CalendarDate): number => {
    const index = diffDays(from, date);
    return index >= 0 && index < count ? index : -1;
  };

  for (const event of events) {
    const startDay = days[indexOf(localDateOf(event.startedAt, tz))];
    switch (event.type) {
      case 'breastfeed': {
        if (startDay) startDay.feeds += 1;
        const end = endMs(event, now);
        const span = end - startMs(event);
        const { left, right } = sideSeconds(event.data, event.startedAt, instantFromMillis(end));
        const fedMs = left + right > 0 ? (left + right) * 1000 : span;
        if (span <= 0) {
          if (startDay) startDay.breastfeedMinutes += fedMs / MS_PER_MINUTE;
          break;
        }
        // A feed across midnight is split between the days in proportion to its time in each.
        ranges.forEach((range, i) => {
          const day = days[i];
          if (day)
            day.breastfeedMinutes +=
              (fedMs * overlapMs(startMs(event), end, range)) / span / MS_PER_MINUTE;
        });
        break;
      }
      case 'bottle':
        if (startDay) {
          startDay.feeds += 1;
          startDay.bottleMl += event.data.ml;
        }
        break;
      case 'sleep': {
        const end = endMs(event, now);
        ranges.forEach((range, i) => {
          const day = days[i];
          if (day) day.sleepMinutes += overlapMs(startMs(event), end, range) / MS_PER_MINUTE;
        });
        break;
      }
      case 'diaper':
        if (startDay) {
          if (event.data.kind !== 'dirty') startDay.wetDiapers += 1;
          if (event.data.kind !== 'wet') startDay.dirtyDiapers += 1;
        }
        break;
      default:
        break;
    }
  }
  return days.map((day) => ({
    ...day,
    breastfeedMinutes: Math.round(day.breastfeedMinutes),
    sleepMinutes: Math.round(day.sleepMinutes),
  }));
}

/** Totals of one local day. */
export function dayTotals(
  events: readonly CareEvent[],
  date: CalendarDate,
  tz: TimeZoneId,
  now: Instant,
): DayTotals {
  return dailyTotals(events, date, date, tz, now)[0] ?? emptyDay(date);
}

export type WakeState =
  | { kind: 'asleep'; since: Instant; minutes: number }
  | { kind: 'awake'; since: Instant; minutes: number }
  | { kind: 'unknown' };

/**
 * Asleep since a running sleep started, or awake since the last sleep ended (the wake window). Sleeps logged in
 * the future (a mistyped time) are ignored.
 */
export function wakeState(events: readonly CareEvent[], now: Instant): WakeState {
  const nowMs = instantToMillis(now);
  const sleeps = events.filter((e) => e.type === 'sleep' && startMs(e) <= nowMs);
  const running = sleeps
    .filter((e) => e.endedAt === null)
    .sort((a, b) => startMs(a) - startMs(b))[0];
  if (running) {
    return {
      kind: 'asleep',
      since: running.startedAt,
      minutes: Math.floor((nowMs - startMs(running)) / MS_PER_MINUTE),
    };
  }
  let lastEnd: Instant | null = null;
  for (const sleep of sleeps) {
    if (sleep.endedAt === null || instantToMillis(sleep.endedAt) > nowMs) continue;
    if (lastEnd === null || instantToMillis(sleep.endedAt) > instantToMillis(lastEnd))
      lastEnd = sleep.endedAt;
  }
  if (lastEnd === null) return { kind: 'unknown' };
  return {
    kind: 'awake',
    since: lastEnd,
    minutes: Math.floor((nowMs - instantToMillis(lastEnd)) / MS_PER_MINUTE),
  };
}

export interface MedicationStatus {
  /** The last dose's entry ("log again" starts from it). */
  eventId: string;
  /** As the parent typed it the last time. */
  name: string;
  lastGivenAt: Instant;
  dose: number;
  unit: string;
  minIntervalHours: number | null;
  /** lastGivenAt + the parent's minimum interval; null when they didn't enter one. */
  nextAllowedAt: Instant | null;
  allowedNow: boolean;
}

function medicationKey(name: string): string {
  return name.trim().toLocaleLowerCase();
}

/**
 * For each medication (by name, ignoring case), when it was last given and when the minimum interval the parent
 * entered has passed. Most recently given first.
 */
export function medicationStatus(events: readonly CareEvent[], now: Instant): MedicationStatus[] {
  const nowMs = instantToMillis(now);
  const last = new Map<string, CareEvent & { type: 'medication' }>();
  for (const event of events) {
    if (event.type !== 'medication' || startMs(event) > nowMs) continue;
    const key = medicationKey(event.data.name);
    const seen = last.get(key);
    if (!seen || startMs(event) > startMs(seen)) last.set(key, event);
  }
  return [...last.values()]
    .sort((a, b) => startMs(b) - startMs(a))
    .map((event) => {
      const hours = event.data.minIntervalHours ?? null;
      const nextAllowedAt =
        hours === null ? null : addMinutes(event.startedAt, Math.round(hours * 60));
      return {
        eventId: event.id,
        name: event.data.name,
        lastGivenAt: event.startedAt,
        dose: event.data.dose,
        unit: event.data.unit,
        minIntervalHours: hours,
        nextAllowedAt,
        allowedNow: nextAllowedAt === null || instantToMillis(nextAllowedAt) <= nowMs,
      };
    });
}

/** Duration of a finished entry in whole minutes (0 for moments); running entries count up to `now`. */
export function durationOf(event: CareEvent, now: Instant): number {
  return Math.round((endMs(event, now) - startMs(event)) / MS_PER_MINUTE);
}
