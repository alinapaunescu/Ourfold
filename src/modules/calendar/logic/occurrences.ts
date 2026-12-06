// The calendar's recurrence adapter: turns stored events + their per-occurrence overrides into the concrete
// occurrences of a date window, through core/time's floating-time expansion (§8.6). Pure and fully tested.
//
// * Timed events repeat at the same wall-clock time in their own zone (tzid); each occurrence becomes an instant,
//   so every device shows it at the right local time for that device.
// * All-day events repeat on calendar dates and are never shifted by a zone.
// * An override is keyed by the occurrence's ORIGINAL local date-time (all-day: date). It can cancel the
//   occurrence or change its fields; a moved occurrence keeps its key, so it is found even when it moved into
//   the window from outside (or out of it).
import type { Reminder } from '@/core/notifications/reminders';
import {
  addDays,
  addMinutesLocal,
  diffDays,
  diffMinutesLocal,
  expandDates,
  expandTimed,
  instantToMillis,
  localDayRange,
  localToInstant,
  maxDate,
  parseCalendarDate,
  parseLocalDateTime,
  type CalendarDate,
  type Instant,
  type LocalDateTime,
  type Override,
  type TimeZoneId,
} from '@/core/time';
import type { ModuleId } from '@/core/modules';

export type EventTiming =
  | { kind: 'allDay'; startDate: CalendarDate; endDate: CalendarDate }
  | { kind: 'timed'; startLocal: LocalDateTime; endLocal: LocalDateTime; tzid: TimeZoneId };

export interface CalendarEvent {
  id: string;
  sourceModule: ModuleId;
  title: string;
  notes: string | null;
  location: string | null;
  timing: EventTiming;
  /** null = a one-off event. */
  rrule: string | null;
  /** Empty = the whole family. */
  attendeeIds: readonly string[];
  /** Stored explicitly since D7 (an event with nobody added is for the whole family either way). */
  wholeFamily: boolean;
  childId: string | null;
  color: string | null;
  /** Up to two (D7). */
  reminders: readonly Reminder[];
  /**
   * The old single reminder (before D7), kept readable for one release and used only while `reminders` is empty:
   * minutes before the start (all-day: before 00:00 of the first day; negative = later that day).
   */
  reminderMinutes: number | null;
}

/** A "This event" change. Every field except `cancelled` is null when the occurrence keeps the series' value. */
export interface EventOverride {
  id: string;
  eventId: string;
  originalOccurrence: string;
  cancelled: boolean;
  title: string | null;
  notes: string | null;
  location: string | null;
  startDate: CalendarDate | null;
  endDate: CalendarDate | null;
  /** Wall-clock time in the series' zone. */
  startLocal: LocalDateTime | null;
  endLocal: LocalDateTime | null;
  attendeeIds: readonly string[] | null;
}

interface OccurrenceBase {
  event: CalendarEvent;
  /** The original occurrence (local date-time, or date for all-day events): what overrides are keyed by. */
  key: string;
  title: string;
  notes: string | null;
  location: string | null;
  attendeeIds: readonly string[];
  /** True when a "This event" change applies to this occurrence. */
  overridden: boolean;
}

export type Occurrence =
  | (OccurrenceBase & { allDay: true; startDate: CalendarDate; endDate: CalendarDate })
  | (OccurrenceBase & { allDay: false; start: Instant; end: Instant });

/** The visible days, in the viewer's zone (both ends inclusive). */
export interface DateWindow {
  from: CalendarDate;
  to: CalendarDate;
  tz: TimeZoneId;
}

/** Wall-clock length of a timed event, in minutes. */
export function timedDuration(timing: Extract<EventTiming, { kind: 'timed' }>): number {
  return Math.max(0, diffMinutesLocal(timing.startLocal, timing.endLocal));
}

function overrideMap(overrides: readonly EventOverride[]): Map<string, Override<EventOverride>> {
  return new Map(
    overrides.map((o) => [o.originalOccurrence, o.cancelled ? { cancelled: true } : { cancelled: false, changes: o }]),
  );
}

function withFields(
  event: CalendarEvent,
  change: EventOverride | undefined,
): Omit<OccurrenceBase, 'event' | 'key'> {
  return {
    title: change?.title ?? event.title,
    notes: change?.notes ?? event.notes,
    location: change?.location ?? event.location,
    attendeeIds: change?.attendeeIds ?? event.attendeeIds,
    overridden: change !== undefined,
  };
}

function expandTimedEvent(
  event: CalendarEvent,
  timing: Extract<EventTiming, { kind: 'timed' }>,
  overrides: readonly EventOverride[],
  window: DateWindow,
): Occurrence[] {
  const from = localDayRange(window.from, window.tz).start;
  const to = localDayRange(window.to, window.tz).end;
  const fromMs = instantToMillis(from);
  const toMs = instantToMillis(to);
  const duration = timedDuration(timing);
  const series = { dtstartLocal: timing.startLocal, tzid: timing.tzid, rrule: event.rrule, durationMinutes: duration };
  const map = event.rrule === null ? new Map<string, Override<EventOverride>>() : overrideMap(overrides);

  const found = expandTimed(series, { from, to }, map);
  const keys = new Set<string>(found.map((o) => o.originalLocal));
  // Occurrences moved into the window from outside it: their original slot isn't in the window.
  for (const change of map.values()) {
    const o = change.changes;
    if (!o || o.startLocal === null || keys.has(o.originalOccurrence)) continue;
    const original = parseLocalDateTime(o.originalOccurrence);
    if (original === null) continue;
    const at = localToInstant(original, timing.tzid);
    const slot = expandTimed(series, { from: at, to: localToInstant(addMinutesLocal(original, 1), timing.tzid) }, map);
    const match = slot.find((s) => s.originalLocal === original);
    if (match) found.push(match);
  }

  const result: Occurrence[] = [];
  for (const occurrence of found) {
    const change = occurrence.changes;
    let start = occurrence.start;
    let end = occurrence.end;
    if (change?.startLocal) {
      start = localToInstant(change.startLocal, timing.tzid);
      end = localToInstant(change.endLocal ?? addMinutesLocal(change.startLocal, duration), timing.tzid);
    }
    const startMs = instantToMillis(start);
    const endMs = instantToMillis(end);
    const overlaps = startMs < toMs && (endMs > fromMs || startMs >= fromMs);
    if (!overlaps) continue;
    result.push({
      event,
      key: occurrence.originalLocal,
      allDay: false,
      start,
      end,
      ...withFields(event, change),
    });
  }
  return result;
}

function expandAllDayEvent(
  event: CalendarEvent,
  timing: Extract<EventTiming, { kind: 'allDay' }>,
  overrides: readonly EventOverride[],
  window: DateWindow,
): Occurrence[] {
  const span = Math.max(0, diffDays(timing.startDate, timing.endDate));
  const series = { startDate: timing.startDate, rrule: event.rrule };
  const map = event.rrule === null ? new Map<string, Override<EventOverride>>() : overrideMap(overrides);

  // Occurrences starting up to `span` days before the window still overlap it.
  const found = expandDates(series, { from: addDays(window.from, -span), to: window.to }, map);
  const keys = new Set<string>(found.map((o) => o.date));
  for (const change of map.values()) {
    const o = change.changes;
    if (!o || o.startDate === null || keys.has(o.originalOccurrence)) continue;
    const original = parseCalendarDate(o.originalOccurrence);
    if (original === null) continue;
    const slot = expandDates(series, { from: original, to: original }, map);
    if (slot.length > 0 && slot[0]) found.push(slot[0]);
  }

  const result: Occurrence[] = [];
  for (const occurrence of found) {
    const change = occurrence.changes;
    const startDate = change?.startDate ?? occurrence.date;
    const endDate = change?.startDate
      ? maxDate(change.endDate ?? addDays(change.startDate, span), change.startDate)
      : addDays(occurrence.date, span);
    if (endDate < window.from || startDate > window.to) continue;
    result.push({
      event,
      key: occurrence.date,
      allDay: true,
      startDate,
      endDate,
      ...withFields(event, change),
    });
  }
  return result;
}

/** Every occurrence of one event that overlaps the window. `overrides` may hold other events' rows too. */
export function expandEvent(
  event: CalendarEvent,
  overrides: readonly EventOverride[],
  window: DateWindow,
): Occurrence[] {
  if (window.to < window.from) return [];
  const own = overrides.filter((o) => o.eventId === event.id);
  return event.timing.kind === 'timed'
    ? expandTimedEvent(event, event.timing, own, window)
    : expandAllDayEvent(event, event.timing, own, window);
}

/** The start of an occurrence as an instant (all-day: 00:00 of its first day in `tz`). */
export function occurrenceStart(occurrence: Occurrence, tz: TimeZoneId): Instant {
  return occurrence.allDay ? localDayRange(occurrence.startDate, tz).start : occurrence.start;
}

/** The end of an occurrence as an instant (all-day: midnight after its last day in `tz`). */
export function occurrenceEnd(occurrence: Occurrence, tz: TimeZoneId): Instant {
  return occurrence.allDay ? localDayRange(occurrence.endDate, tz).end : occurrence.end;
}

/** All occurrences of all events in the window, in start order (ties: all-day first, then by id and key). */
export function expandEvents(
  events: readonly CalendarEvent[],
  overrides: readonly EventOverride[],
  window: DateWindow,
): Occurrence[] {
  const byEvent = new Map<string, EventOverride[]>();
  for (const o of overrides) byEvent.set(o.eventId, [...(byEvent.get(o.eventId) ?? []), o]);
  const all = events.flatMap((event) => expandEvent(event, byEvent.get(event.id) ?? [], window));
  return all.sort((a, b) => {
    const byStart = instantToMillis(occurrenceStart(a, window.tz)) - instantToMillis(occurrenceStart(b, window.tz));
    if (byStart !== 0) return byStart;
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    const ka = `${a.event.id}|${a.key}`;
    const kb = `${b.event.id}|${b.key}`;
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
}

/** True when `key` is one of the event's original occurrences (used before writing an override). */
export function isOccurrenceKey(event: CalendarEvent, key: string): boolean {
  if (event.timing.kind === 'allDay') {
    const date = parseCalendarDate(key);
    const series = { startDate: event.timing.startDate, rrule: event.rrule };
    return date !== null && expandDates(series, { from: date, to: date }).length > 0;
  }
  const timing = event.timing;
  const local = parseLocalDateTime(key);
  if (local === null) return false;
  const series = {
    dtstartLocal: timing.startLocal,
    tzid: timing.tzid,
    rrule: event.rrule,
    durationMinutes: timedDuration(timing),
  };
  const at = localToInstant(local, timing.tzid);
  return expandTimed(series, { from: at, to: localToInstant(addMinutesLocal(local, 1), timing.tzid) }).some(
    (o) => o.originalLocal === local,
  );
}

/**
 * One occurrence by its key, with its override applied (the editor opens it this way, wherever it was moved).
 * null when the key isn't an occurrence or the occurrence was cancelled. A one-off event's only occurrence is
 * the event itself, whatever the key.
 */
export function occurrenceAt(event: CalendarEvent, override: EventOverride | null, key: string): Occurrence | null {
  const repeating = event.rrule !== null;
  if (repeating && !isOccurrenceKey(event, key)) return null;
  const change = repeating && override !== null && override.originalOccurrence === key ? override : undefined;
  if (change?.cancelled) return null;
  if (event.timing.kind === 'allDay') {
    const span = Math.max(0, diffDays(event.timing.startDate, event.timing.endDate));
    const original = repeating ? parseCalendarDate(key) : event.timing.startDate;
    if (original === null) return null;
    const startDate = change?.startDate ?? original;
    const endDate = change?.startDate
      ? maxDate(change.endDate ?? addDays(change.startDate, span), change.startDate)
      : addDays(original, span);
    return { event, key: original, allDay: true, startDate, endDate, ...withFields(event, change) };
  }
  const timing = event.timing;
  const original = repeating ? parseLocalDateTime(key) : timing.startLocal;
  if (original === null) return null;
  const duration = timedDuration(timing);
  const startLocal = change?.startLocal ?? original;
  const endLocal = change?.startLocal
    ? (change.endLocal ?? addMinutesLocal(change.startLocal, duration))
    : addMinutesLocal(original, duration);
  return {
    event,
    key: original,
    allDay: false,
    start: localToInstant(startLocal, timing.tzid),
    end: localToInstant(endLocal, timing.tzid),
    ...withFields(event, change),
  };
}
