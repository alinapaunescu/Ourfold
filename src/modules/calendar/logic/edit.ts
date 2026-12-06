// What the event editor writes. Pure and tested.
//
// The form always shows times in the viewer's current zone. Saving writes only what the user changed since the
// form opened (field-level, §7), so the other parent's edits to other fields survive, and an event planned in
// another zone keeps its zone unless its time was edited (then it moves to the editor's zone, R21).
//
// "All events" (the series): a date or time change made on one occurrence shifts the whole series by the same
// number of days and sets the new time of day; changing the timing or the repeat rule drops the series'
// per-occurrence changes (their keys no longer match any occurrence).
// "This event": the change is stored in the occurrence's override row; a field equal to the series' value is
// stored as null ("same as the series"), so a later series edit still reaches it.
// D7: up to two reminders replace the single "reminder_minutes" (kept readable for one release: an event that only
// has an old reminder keeps it until its reminders are edited), and "Whole family" is stored explicitly.
import {
  normalizeReminders,
  sameReminders,
  serializeReminders,
  type Reminder,
} from '@/core/notifications/reminders';
import { stableId } from '@/core/sync';
import {
  addDays,
  addMinutesLocal,
  combineLocal,
  diffDays,
  diffMinutesLocal,
  instantToLocal,
  localDateOf,
  localToInstant,
  maxDate,
  splitLocal,
  wallTime,
  type CalendarDate,
  type Instant,
  type TimeZoneId,
  type WallTime,
} from '@/core/time';

import {
  timedDuration,
  type CalendarEvent,
  type EventOverride,
  type Occurrence,
} from './occurrences';
import { repeatToRrule, rruleToRepeat, type Repeat } from './repeat';

export interface EventForm {
  title: string;
  notes: string;
  location: string;
  allDay: boolean;
  startDate: CalendarDate;
  startTime: WallTime;
  endDate: CalendarDate;
  endTime: WallTime;
  repeat: Repeat;
  /** Empty = the whole family. */
  attendeeIds: readonly string[];
  childId: string | null;
  reminders: readonly Reminder[];
  /** An old single reminder (before D7), shown until the reminders are edited. Not editable. */
  reminderMinutes: number | null;
}

export const DEFAULT_DURATION_MINUTES = 60;
const NINE = wallTime('09:00');
const TEN = wallTime('10:00');

/** The id of an occurrence's override row: the same on every device (§7). */
export function overrideId(eventId: string, occurrenceKey: string): string {
  return stableId('calendar-occurrence', eventId, occurrenceKey);
}

export function normalizeIds(ids: readonly string[]): string[] {
  return [...new Set(ids)].sort();
}

const sameIds = (a: readonly string[], b: readonly string[]) =>
  normalizeIds(a).join(',') === normalizeIds(b).join(',');

function textOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function endOf(startDate: CalendarDate, startTime: WallTime, minutes: number) {
  return splitLocal(addMinutesLocal(combineLocal(startDate, startTime), minutes));
}

/** A new event's form: `time` when the user picked a slot; else the next full hour today, or 09:00 later on. */
export function formForNew(
  date: CalendarDate,
  time: WallTime | null,
  now: Instant,
  tz: TimeZoneId,
): EventForm {
  let startDate = date;
  let startTime = time ?? NINE;
  if (time === null) {
    const local = instantToLocal(now, tz);
    if (local.date === date) {
      const next = endOf(date, wallTime(`${local.time.slice(0, 2)}:00`), 60);
      startDate = next.date;
      startTime = next.time;
    }
  }
  const end = endOf(startDate, startTime, DEFAULT_DURATION_MINUTES);
  return {
    title: '',
    notes: '',
    location: '',
    allDay: false,
    startDate,
    startTime,
    endDate: end.date,
    endTime: end.time,
    repeat: { kind: 'none' },
    attendeeIds: [],
    childId: null,
    reminders: [],
    reminderMinutes: null,
  };
}

/** The form for an existing event, showing `occurrence` (with its own changes) when one was opened. */
export function formForEvent(
  event: CalendarEvent,
  occurrence: Occurrence | null,
  tz: TimeZoneId,
): EventForm {
  const base = {
    title: occurrence?.title ?? event.title,
    notes: occurrence?.notes ?? event.notes ?? '',
    location: occurrence?.location ?? event.location ?? '',
    repeat: rruleToRepeat(event.rrule),
    attendeeIds: normalizeIds(occurrence?.attendeeIds ?? event.attendeeIds),
    childId: event.childId,
    reminders: normalizeReminders(event.reminders),
    // Only shown while the new reminders are empty: the migration copied every old value a new kind can say.
    reminderMinutes: event.reminders.length === 0 ? event.reminderMinutes : null,
  };
  if (event.timing.kind === 'allDay') {
    const startDate = occurrence?.allDay ? occurrence.startDate : event.timing.startDate;
    const endDate = occurrence?.allDay ? occurrence.endDate : event.timing.endDate;
    return { ...base, allDay: true, startDate, endDate, startTime: NINE, endTime: TEN };
  }
  const timing = event.timing;
  const start =
    occurrence && !occurrence.allDay ? occurrence.start : localToInstant(timing.startLocal, timing.tzid);
  const end = occurrence && !occurrence.allDay ? occurrence.end : localToInstant(timing.endLocal, timing.tzid);
  const s = instantToLocal(start, tz);
  const e = instantToLocal(end, tz);
  return { ...base, allDay: false, startDate: s.date, startTime: s.time, endDate: e.date, endTime: e.time };
}

/** Problems that stop a save (i18n keys under calendar.editor). */
export function validateForm(form: EventForm): 'titleRequired' | 'endBeforeStart' | null {
  if (form.title.trim().length === 0) return 'titleRequired';
  if (form.endDate < form.startDate) return 'endBeforeStart';
  if (!form.allDay && combineLocal(form.endDate, form.endTime) < combineLocal(form.startDate, form.startTime)) {
    return 'endBeforeStart';
  }
  return null;
}

function timingChanged(a: EventForm, b: EventForm): boolean {
  if (a.allDay !== b.allDay || a.startDate !== b.startDate || a.endDate !== b.endDate) return true;
  return !a.allDay && (a.startTime !== b.startTime || a.endTime !== b.endTime);
}

// ---------------------------------------------------------------------------------------------------------
// Series (calendar_events)
// ---------------------------------------------------------------------------------------------------------

/** The editable columns of calendar_events, as stored on the device (R20: booleans 0/1, jsonb as text). */
export interface EventColumns {
  title: string;
  notes: string | null;
  location: string | null;
  all_day: 0 | 1;
  start_date: string | null;
  end_date: string | null;
  dtstart_local: string | null;
  dtend_local: string | null;
  tzid: string | null;
  rrule: string | null;
  attendee_user_ids: string;
  whole_family: 0 | 1;
  child_id: string | null;
  reminders: string;
  reminder_minutes: number | null;
}

type TimingColumns = Pick<
  EventColumns,
  'all_day' | 'start_date' | 'end_date' | 'dtstart_local' | 'dtend_local' | 'tzid'
>;

export function columnsOf(event: CalendarEvent): EventColumns {
  const timing: TimingColumns =
    event.timing.kind === 'allDay'
      ? {
          all_day: 1,
          start_date: event.timing.startDate,
          end_date: event.timing.endDate,
          dtstart_local: null,
          dtend_local: null,
          tzid: null,
        }
      : {
          all_day: 0,
          start_date: null,
          end_date: null,
          dtstart_local: event.timing.startLocal,
          dtend_local: event.timing.endLocal,
          tzid: event.timing.tzid,
        };
  return {
    title: event.title,
    notes: event.notes,
    location: event.location,
    ...timing,
    rrule: event.rrule,
    attendee_user_ids: JSON.stringify(normalizeIds(event.attendeeIds)),
    whole_family: event.wholeFamily ? 1 : 0,
    child_id: event.childId,
    reminders: serializeReminders(normalizeReminders(event.reminders)),
    reminder_minutes: event.reminderMinutes,
  };
}

/** Nobody picked = the whole family (D7 stores it explicitly). */
function wholeFamilyOf(attendeeIds: readonly string[]): 0 | 1 {
  return attendeeIds.length === 0 ? 1 : 0;
}

/** Timing columns that put the form's start on `startDate` (the days and times come from the form). */
function timingColumns(form: EventForm, startDate: CalendarDate, tz: TimeZoneId): TimingColumns {
  if (form.allDay) {
    return {
      all_day: 1,
      start_date: startDate,
      end_date: addDays(startDate, Math.max(0, diffDays(form.startDate, form.endDate))),
      dtstart_local: null,
      dtend_local: null,
      tzid: null,
    };
  }
  const minutes = Math.max(
    0,
    diffMinutesLocal(combineLocal(form.startDate, form.startTime), combineLocal(form.endDate, form.endTime)),
  );
  const start = combineLocal(startDate, form.startTime);
  return {
    all_day: 0,
    start_date: null,
    end_date: null,
    dtstart_local: start,
    dtend_local: addMinutesLocal(start, minutes),
    tzid: tz,
  };
}

/** Columns of a new event. */
export function newEventColumns(form: EventForm, tz: TimeZoneId): EventColumns {
  const timing = timingColumns(form, form.startDate, tz);
  return {
    title: form.title.trim(),
    notes: textOrNull(form.notes),
    location: textOrNull(form.location),
    ...timing,
    rrule: repeatToRrule(form.repeat, form.startDate),
    attendee_user_ids: JSON.stringify(normalizeIds(form.attendeeIds)),
    whole_family: wholeFamilyOf(form.attendeeIds),
    child_id: form.childId,
    reminders: serializeReminders(form.reminders),
    reminder_minutes: null,
  };
}

/** The series' first day as the viewer sees it. */
function seriesStartDate(event: CalendarEvent, tz: TimeZoneId): CalendarDate {
  return event.timing.kind === 'allDay'
    ? event.timing.startDate
    : localDateOf(localToInstant(event.timing.startLocal, event.timing.tzid), tz);
}

export interface SeriesEdit {
  changes: Partial<EventColumns>;
  /** The timing or repeat rule changed: the series' per-occurrence changes no longer apply. */
  resetOverrides: boolean;
}

/** "All events" (or a one-off event): only the fields changed since the form opened. */
export function planSeriesEdit(
  event: CalendarEvent,
  initial: EventForm,
  form: EventForm,
  tz: TimeZoneId,
): SeriesEdit {
  const before = columnsOf(event);
  const after: EventColumns = { ...before };
  if (form.title !== initial.title) after.title = form.title.trim();
  if (form.notes !== initial.notes) after.notes = textOrNull(form.notes);
  if (form.location !== initial.location) after.location = textOrNull(form.location);
  if (!sameIds(form.attendeeIds, initial.attendeeIds)) {
    after.attendee_user_ids = JSON.stringify(normalizeIds(form.attendeeIds));
    after.whole_family = wholeFamilyOf(form.attendeeIds);
  }
  if (form.childId !== initial.childId) after.child_id = form.childId;
  if (!sameReminders(form.reminders, initial.reminders)) {
    after.reminders = serializeReminders(form.reminders);
    // The old single reminder is replaced by whatever the user picked now.
    after.reminder_minutes = null;
  }

  let startDate = seriesStartDate(event, tz);
  if (timingChanged(initial, form)) {
    // Shift the series by the days the opened occurrence moved; the time of day comes from the form.
    startDate = addDays(startDate, diffDays(initial.startDate, form.startDate));
    Object.assign(after, timingColumns(form, startDate, tz));
  }
  const repeatChanged = JSON.stringify(form.repeat) !== JSON.stringify(initial.repeat);
  if (repeatChanged || timingChanged(initial, form)) after.rrule = repeatToRrule(form.repeat, startDate);

  const changes: Partial<EventColumns> = {};
  for (const key of Object.keys(after) as (keyof EventColumns)[]) {
    if (after[key] !== before[key]) Object.assign(changes, { [key]: after[key] });
  }
  const timingKeys: (keyof EventColumns)[] = ['all_day', 'start_date', 'dtstart_local', 'tzid', 'rrule'];
  const resetOverrides = event.rrule !== null && timingKeys.some((key) => key in changes);
  return { changes, resetOverrides };
}

// ---------------------------------------------------------------------------------------------------------
// One occurrence (calendar_event_overrides)
// ---------------------------------------------------------------------------------------------------------

export interface OverrideColumns {
  title: string | null;
  notes: string | null;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  dtstart_local: string | null;
  dtend_local: string | null;
  attendee_user_ids: string | null;
}

export function overrideColumnsOf(o: EventOverride | null): OverrideColumns {
  return {
    title: o?.title ?? null,
    notes: o?.notes ?? null,
    location: o?.location ?? null,
    start_date: o?.startDate ?? null,
    end_date: o?.endDate ?? null,
    dtstart_local: o?.startLocal ?? null,
    dtend_local: o?.endLocal ?? null,
    attendee_user_ids: o?.attendeeIds ? JSON.stringify(normalizeIds(o.attendeeIds)) : null,
  };
}

/**
 * "This event": the override row's columns after the edit. Fields not touched in the form keep the row's current
 * value; touched fields equal to the series' value become null. Repeat, child, reminders and all-day belong to
 * the series and are not changed here.
 */
export function planOccurrenceEdit(
  event: CalendarEvent,
  key: string,
  existing: EventOverride | null,
  initial: EventForm,
  form: EventForm,
  tz: TimeZoneId,
): OverrideColumns {
  const next = overrideColumnsOf(existing);
  if (form.title !== initial.title) {
    const title = form.title.trim();
    next.title = title === event.title ? null : title;
  }
  if (form.notes !== initial.notes) {
    const notes = form.notes.trim();
    next.notes = notes === (event.notes ?? '') ? null : notes;
  }
  if (form.location !== initial.location) {
    const location = form.location.trim();
    next.location = location === (event.location ?? '') ? null : location;
  }
  if (!sameIds(form.attendeeIds, initial.attendeeIds)) {
    next.attendee_user_ids = sameIds(form.attendeeIds, event.attendeeIds)
      ? null
      : JSON.stringify(normalizeIds(form.attendeeIds));
  }
  if (timingChanged(initial, form)) {
    if (event.timing.kind === 'allDay') {
      const span = diffDays(event.timing.startDate, event.timing.endDate);
      const endDate = maxDate(form.endDate, form.startDate);
      const unmoved = form.startDate === key && diffDays(form.startDate, endDate) === span;
      next.start_date = unmoved ? null : form.startDate;
      next.end_date = unmoved ? null : endDate;
    } else {
      const zone = event.timing.tzid;
      const inSeriesZone = (date: CalendarDate, time: WallTime) =>
        instantToLocal(localToInstant(combineLocal(date, time), tz), zone).localDateTime;
      const start = inSeriesZone(form.startDate, form.startTime);
      const end = inSeriesZone(form.endDate, form.endTime);
      const unmoved = start === key && diffMinutesLocal(start, end) === timedDuration(event.timing);
      next.dtstart_local = unmoved ? null : start;
      next.dtend_local = unmoved ? null : end;
    }
  }
  return next;
}

/** Only the override columns that differ (field-level PATCH of an existing row). */
export function changedOverrideColumns(
  before: OverrideColumns,
  after: OverrideColumns,
): Partial<OverrideColumns> {
  const changes: Partial<OverrideColumns> = {};
  for (const key of Object.keys(after) as (keyof OverrideColumns)[]) {
    if (after[key] !== before[key]) Object.assign(changes, { [key]: after[key] });
  }
  return changes;
}
