// Turning occurrences and merged calendar items into what the views show: items per day in the viewer's zone,
// member-colour dots for the month, filters, and the "Next up" list. Pure and tested.
import type { CalendarItem, ModuleId, TodayRank } from '@/core/modules';
import {
  addDays,
  addMinutes,
  compareInstants,
  diffDays,
  instantToMillis,
  localDateOf,
  localDayRange,
  type CalendarDate,
  type Instant,
  type TimeZoneId,
} from '@/core/time';

import { occurrenceEnd, occurrenceStart, type Occurrence } from './occurrences';

/** Days one item is drawn on, at most this many (a long holiday still shows on every visible day). */
const MAX_SPAN_DAYS = 62;

export function eventHref(eventId: string, key: string | null): `/${string}` {
  return key === null
    ? `/calendar/event/${eventId}`
    : `/calendar/event/${eventId}?occurrence=${encodeURIComponent(key)}`;
}

/** The calendar item of one of the calendar's own occurrences. */
export function occurrenceToItem(
  occurrence: Occurrence,
  tz: TimeZoneId,
  colorOf: (memberId: string) => string | null,
): CalendarItem {
  const { event } = occurrence;
  const single = occurrence.attendeeIds.length === 1 ? colorOf(occurrence.attendeeIds[0] ?? '') : null;
  const color = event.color ?? single;
  const base = {
    id: `${event.id}|${occurrence.key}`,
    moduleId: event.sourceModule,
    kind: 'event' as const,
    title: occurrence.title,
    ...(color ? { color } : {}),
    ...(occurrence.attendeeIds.length > 0 ? { memberIds: occurrence.attendeeIds } : {}),
    href: eventHref(event.id, event.rrule === null ? null : occurrence.key),
  };
  if (occurrence.allDay) {
    return {
      ...base,
      date: occurrence.startDate,
      allDay: true,
      ...(occurrence.endDate > occurrence.startDate ? { endDate: occurrence.endDate } : {}),
    };
  }
  return {
    ...base,
    date: localDateOf(occurrence.start, tz),
    allDay: false,
    start: occurrence.start,
    end: occurrence.end,
  };
}

/** The local days an item covers in `tz`. A timed item ending exactly at midnight doesn't cover the next day. */
export function itemDays(item: CalendarItem, tz: TimeZoneId): CalendarDate[] {
  let last = item.endDate ?? item.date;
  if (!item.allDay && item.start && item.end && compareInstants(item.end, item.start) > 0) {
    last = localDateOf(addMinutes(item.end, -1), tz);
  }
  const span = Math.min(Math.max(0, diffDays(item.date, last)), MAX_SPAN_DAYS);
  return Array.from({ length: span + 1 }, (_, i) => addDays(item.date, i));
}

/** Items per day for [from, to] (inclusive); days without items are left out. Keeps the items' order. */
export function itemsByDay(
  items: readonly CalendarItem[],
  from: CalendarDate,
  to: CalendarDate,
  tz: TimeZoneId,
): Map<CalendarDate, CalendarItem[]> {
  const days = new Map<CalendarDate, CalendarItem[]>();
  for (const item of items) {
    for (const day of itemDays(item, tz)) {
      if (day < from || day > to) continue;
      days.set(day, [...(days.get(day) ?? []), item]);
    }
  }
  return new Map([...days.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** Colours of an item: one per member it's for (in the member's colour), else its own or the fallback. */
export function itemColors(
  item: CalendarItem,
  colorOf: (memberId: string) => string | null,
  fallback: string,
): string[] {
  const members = (item.memberIds ?? []).map(colorOf).filter((c): c is string => c !== null);
  if (members.length > 0) return members;
  return [item.color ?? fallback];
}

export const MAX_DOTS = 4;

export type MonthMarks = Record<string, { dots: { key: string; color: string }[] }>;

/** react-native-calendars multi-dot marks: one dot per distinct colour per day, at most MAX_DOTS. */
export function monthMarks(
  items: readonly CalendarItem[],
  from: CalendarDate,
  to: CalendarDate,
  tz: TimeZoneId,
  colorOf: (memberId: string) => string | null,
  fallback: string,
): MonthMarks {
  const marks: MonthMarks = {};
  for (const [day, dayItems] of itemsByDay(items, from, to, tz)) {
    const colors = [...new Set(dayItems.flatMap((item) => itemColors(item, colorOf, fallback)))];
    marks[day] = { dots: colors.slice(0, MAX_DOTS).map((color) => ({ key: color, color })) };
  }
  return marks;
}

/** The "Anyone" chip in the Whose filter: items for no one in particular (the whole family, or anyone). */
export const ANYONE = 'anyone';

export interface CalendarFilters {
  /** Show only items for these members, and with ANYONE items for no one in particular. Empty = everyone. */
  members: readonly string[];
  /** Show only items from these modules. Empty = all. */
  modules: readonly ModuleId[];
}

export const NO_FILTERS: CalendarFilters = { members: [], modules: [] };

export function applyFilters(items: readonly CalendarItem[], filters: CalendarFilters): CalendarItem[] {
  return items.filter((item) => {
    if (filters.modules.length > 0 && !filters.modules.includes(item.moduleId)) return false;
    if (filters.members.length === 0) return true;
    const ids = item.memberIds ?? [];
    // D6 (ourfold-calendar.html): a person's chip shows their things; whole-family ones come with "Anyone".
    return ids.length === 0 ? filters.members.includes(ANYONE) : ids.some((id) => filters.members.includes(id));
  });
}

/** The next `limit` occurrences today and tomorrow that haven't ended yet. */
export function nextUp(
  occurrences: readonly Occurrence[],
  now: Instant,
  tz: TimeZoneId,
  limit = 3,
): Occurrence[] {
  const today = localDateOf(now, tz);
  const until = localDayRange(addDays(today, 1), tz).end;
  return occurrences
    .filter(
      (o) =>
        compareInstants(occurrenceEnd(o, tz), now) > 0 && compareInstants(occurrenceStart(o, tz), until) < 0,
    )
    .slice(0, limit);
}

/** "Coming up" on Today means starting within this many minutes (D5 tier 3); later events are good to know. */
export const SOON_MINUTES = 180;

/**
 * Where "Next up" stands on Today (D5 tiers): the first timed event within 3 hours is coming up (3), anything later
 * or all-day is good to know (4); sooner comes first within a tier. Hidden with nothing coming.
 */
export function nextUpRank(upcoming: readonly Occurrence[], now: Instant, tz: TimeZoneId): TodayRank | null {
  const first = upcoming.find((o) => !o.allDay) ?? upcoming[0];
  if (!first) return null;
  const start = occurrenceStart(first, tz);
  const minutes = (instantToMillis(start) - instantToMillis(now)) / 60_000;
  return { tier: !first.allDay && minutes <= SOON_MINUTES ? 3 : 4, soonest: start };
}
