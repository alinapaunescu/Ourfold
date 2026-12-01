// The entry editor's form (log something earlier, edit from History), kept pure: text fields → validated care data,
// and the start/end wall times → instants in the viewer's zone. An end time earlier than the start time means the
// next day (a night's sleep, 21:00 → 06:30).
import {
  addDays,
  combineLocal,
  instantToLocal,
  instantToMillis,
  localToInstant,
  wallTimeToMinutes,
  type CalendarDate,
  type Instant,
  type TimeZoneId,
  type WallTime,
} from '@/core/time';

import {
  dataSchemas,
  isTimerType,
  type CareType,
  type DiaperKind,
  type FeedSide,
  type TypedCareData,
} from './dataSchemas';
import { parseDecimal } from './growth';
import { sideSeconds, type CareEvent } from './timers';

export interface EntryFields {
  side: FeedSide;
  leftMinutes: string;
  rightMinutes: string;
  ml: string;
  content: 'breastmilk' | 'formula';
  food: string;
  location: string;
  kind: DiaperKind;
  medName: string;
  dose: string;
  unit: string;
  interval: string;
  celsius: string;
  note: string;
}

export type FieldError = 'required' | 'number' | 'range';
export type FieldErrors = Partial<Record<keyof EntryFields, FieldError>>;

export function emptyFields(): EntryFields {
  return {
    side: 'left',
    leftMinutes: '',
    rightMinutes: '',
    ml: '',
    content: 'formula',
    food: '',
    location: '',
    kind: 'wet',
    medName: '',
    dose: '',
    unit: '',
    interval: '',
    celsius: '',
    note: '',
  };
}

const text = (value: number | undefined) => (value === undefined ? '' : String(value));

/** The form for an existing entry. */
export function fieldsFromEvent(event: CareEvent, now: Instant): EntryFields {
  const fields = emptyFields();
  switch (event.type) {
    case 'breastfeed': {
      // A running feed's minutes come from its side switches when it stops; the form leaves them empty.
      const { left, right } =
        event.endedAt === null ? { left: 0, right: 0 } : sideSeconds(event.data, event.startedAt, event.endedAt);
      return {
        ...fields,
        side: event.data.side,
        leftMinutes: left > 0 ? String(Math.round(left / 60)) : '',
        rightMinutes: right > 0 ? String(Math.round(right / 60)) : '',
        note: event.data.note ?? '',
      };
    }
    case 'bottle':
      return {
        ...fields,
        ml: text(event.data.ml),
        content: event.data.content,
        note: event.data.note ?? '',
      };
    case 'solids':
      return { ...fields, food: event.data.food ?? '', note: event.data.note ?? '' };
    case 'pump':
      return {
        ...fields,
        ml: text(event.data.ml),
        side: event.data.side ?? 'left',
        note: event.data.note ?? '',
      };
    case 'sleep':
      return { ...fields, location: event.data.location ?? '', note: event.data.note ?? '' };
    case 'diaper':
      return { ...fields, kind: event.data.kind, note: event.data.note ?? '' };
    case 'medication':
      return {
        ...fields,
        medName: event.data.name,
        dose: text(event.data.dose),
        unit: event.data.unit,
        interval: text(event.data.minIntervalHours),
        note: event.data.note ?? '',
      };
    case 'temperature':
      return { ...fields, celsius: text(event.data.celsius), note: event.data.note ?? '' };
    case 'bath':
    case 'note':
      return { ...fields, note: event.data.note ?? '' };
  }
}

interface NumberRule {
  min: number;
  max: number;
  /** min itself is not allowed (dose, interval). */
  exclusiveMin?: boolean;
}

function readNumber(
  fields: EntryFields,
  key: keyof EntryFields,
  rule: NumberRule,
  required: boolean,
  errors: FieldErrors,
): number | undefined {
  const value = parseDecimal(String(fields[key]));
  if (value === null) {
    if (required) errors[key] = 'required';
    return undefined;
  }
  if (Number.isNaN(value)) {
    errors[key] = 'number';
    return undefined;
  }
  if (value > rule.max || value < rule.min || (rule.exclusiveMin === true && value === rule.min)) {
    errors[key] = 'range';
    return undefined;
  }
  return value;
}

function optionalText(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

/**
 * Builds the care data for `type` from the form. `keep` is the entry's current data, used for a running
 * breastfeed whose side switches the form doesn't show.
 */
export function buildCareData(
  type: CareType,
  fields: EntryFields,
  keep: TypedCareData | null = null,
): { ok: true; value: TypedCareData } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const note = optionalText(fields.note);
  let data: unknown;
  switch (type) {
    case 'breastfeed': {
      if (
        keep?.type === 'breastfeed' &&
        keep.data.switches &&
        fields.leftMinutes === '' &&
        fields.rightMinutes === ''
      ) {
        data = { ...keep.data, note };
        break;
      }
      const left = readNumber(fields, 'leftMinutes', { min: 0, max: 1440 }, false, errors);
      const right = readNumber(fields, 'rightMinutes', { min: 0, max: 1440 }, false, errors);
      data = {
        side: fields.side,
        ...(left !== undefined ? { leftSeconds: Math.round(left * 60) } : {}),
        ...(right !== undefined ? { rightSeconds: Math.round(right * 60) } : {}),
        note,
      };
      break;
    }
    case 'bottle':
      data = {
        ml: readNumber(fields, 'ml', { min: 1, max: 1000 }, true, errors),
        content: fields.content,
        note,
      };
      break;
    case 'solids':
      data = { food: optionalText(fields.food), note };
      break;
    case 'pump':
      data = {
        ml: readNumber(fields, 'ml', { min: 0, max: 1000 }, false, errors),
        side: fields.side,
        note,
      };
      break;
    case 'sleep':
      data = { location: optionalText(fields.location), note };
      break;
    case 'diaper':
      data = { kind: fields.kind, note };
      break;
    case 'medication': {
      const name = optionalText(fields.medName);
      const unit = optionalText(fields.unit);
      if (name === undefined) errors.medName = 'required';
      if (unit === undefined) errors.unit = 'required';
      data = {
        name,
        dose: readNumber(fields, 'dose', { min: 0, max: 10_000, exclusiveMin: true }, true, errors),
        unit,
        minIntervalHours: readNumber(
          fields,
          'interval',
          { min: 0, max: 168, exclusiveMin: true },
          false,
          errors,
        ),
        note,
      };
      break;
    }
    case 'temperature':
      data = { celsius: readNumber(fields, 'celsius', { min: 30, max: 45 }, true, errors), note };
      break;
    case 'bath':
      data = { note };
      break;
    case 'note':
      if (note === undefined) errors.note = 'required';
      data = { note };
      break;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const parsed = dataSchemas[type].safeParse(data);
  if (!parsed.success) return { ok: false, errors: { note: 'range' } };
  // Safe: parsed with the schema of `type`.
  return { ok: true, value: { type, data: parsed.data } as TypedCareData };
}

export type TimesError = 'future' | 'endBeforeStart';

/** Slack for "in the future": a phone whose clock is a minute behind the other one's. */
const FUTURE_SLACK_MS = 60_000;

/**
 * The entry's instants from the form's wall times in `tz`. Moments end when they start; a timer still running has
 * no end. An end time before the start time is on the next day.
 */
export function buildTimes(input: {
  type: CareType;
  date: CalendarDate;
  start: WallTime;
  end: WallTime;
  running: boolean;
  tz: TimeZoneId;
  now: Instant;
}):
  | { ok: true; startedAt: Instant; endedAt: Instant | null; nextDay: boolean }
  | { ok: false; error: TimesError } {
  const startedAt = localToInstant(combineLocal(input.date, input.start), input.tz);
  const nowMs = instantToMillis(input.now) + FUTURE_SLACK_MS;
  if (instantToMillis(startedAt) > nowMs) return { ok: false, error: 'future' };
  if (!isTimerType(input.type)) return { ok: true, startedAt, endedAt: startedAt, nextDay: false };
  if (input.running) return { ok: true, startedAt, endedAt: null, nextDay: false };
  const nextDay = wallTimeToMinutes(input.end) < wallTimeToMinutes(input.start);
  const endedAt = localToInstant(
    combineLocal(nextDay ? addDays(input.date, 1) : input.date, input.end),
    input.tz,
  );
  if (instantToMillis(endedAt) < instantToMillis(startedAt))
    return { ok: false, error: 'endBeforeStart' };
  if (instantToMillis(endedAt) > nowMs) return { ok: false, error: 'future' };
  return { ok: true, startedAt, endedAt, nextDay };
}

/** The form's date and wall times for an instant in `tz`. */
export function wallTimesOf(
  value: Instant,
  tz: TimeZoneId,
): { date: CalendarDate; time: WallTime } {
  const local = instantToLocal(value, tz);
  return { date: local.date, time: local.time };
}
