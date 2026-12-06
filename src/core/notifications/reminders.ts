// Item reminders (D7, ourfold-calendar.html "Reminders go to the doer"): up to two per task or event, each "morning
// of" (09:00), "1 hour before", "at the time" or "a set time" on the day. Stored as JSON text (R20) and parsed
// with zod (R14); a broken value is logged and read as no reminders, so the item itself still shows. The quiet-
// night shift happens later, in plan.ts. Pure: instants come from core/time (wall-clock time + the zone).
import { z } from 'zod';

import {
  addMinutes,
  combineLocal,
  localToInstant,
  parseWallTime,
  wallTime,
  type CalendarDate,
  type Instant,
  type TimeZoneId,
  type WallTime,
} from '@/core/time';

export const REMINDER_KINDS = ['morning', '1h', 'at', 'time'] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export interface Reminder {
  kind: ReminderKind;
  /** Only for 'time'. */
  time?: WallTime;
}

export const MAX_REMINDERS = 2;
/** "Morning of" fires at this local time. */
export const MORNING_TIME = wallTime('09:00');

const wallTimeText = z.string().transform((value, ctx) => {
  const time = parseWallTime(value);
  if (time === null) {
    ctx.addIssue({ code: 'custom', message: 'time' });
    return z.NEVER;
  }
  return time;
});

const reminderSchema = z
  .object({ kind: z.enum(REMINDER_KINDS), time: wallTimeText.optional() })
  .refine((reminder) => reminder.kind !== 'time' || reminder.time !== undefined, { message: 'time' })
  .transform((reminder): Reminder =>
    reminder.kind === 'time' && reminder.time ? { kind: 'time', time: reminder.time } : { kind: reminder.kind },
  );

export const remindersSchema = z.array(reminderSchema).max(MAX_REMINDERS);

/** The reminders stored in a row's JSON text. Anything broken is logged (with `where`) and read as none. */
export function parseReminders(text: string | null | undefined, where: string): Reminder[] {
  if (text === null || text === undefined || text === '') return [];
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    console.warn('reminders: not JSON', where);
    return [];
  }
  const parsed = remindersSchema.safeParse(json);
  if (!parsed.success) {
    console.warn('reminders: invalid', where);
    return [];
  }
  return parsed.data;
}

/** The JSON text stored for a list of reminders (duplicates dropped, at most two). */
export function serializeReminders(reminders: readonly Reminder[]): string {
  return JSON.stringify(normalizeReminders(reminders));
}

function sameReminder(a: Reminder, b: Reminder): boolean {
  return a.kind === b.kind && (a.time ?? null) === (b.time ?? null);
}

/** Without duplicates, at most two, 'time' only with a time. */
export function normalizeReminders(reminders: readonly Reminder[]): Reminder[] {
  const out: Reminder[] = [];
  for (const reminder of reminders) {
    let clean: Reminder;
    if (reminder.kind !== 'time') clean = { kind: reminder.kind };
    else if (reminder.time !== undefined) clean = { kind: 'time', time: reminder.time };
    else continue;
    if (!out.some((r) => sameReminder(r, clean))) out.push(clean);
    if (out.length === MAX_REMINDERS) break;
  }
  return out;
}

export function sameReminders(a: readonly Reminder[], b: readonly Reminder[]): boolean {
  const x = normalizeReminders(a);
  const y = normalizeReminders(b);
  return x.length === y.length && x.every((r, i) => {
    const other = y[i];
    return other !== undefined && sameReminder(r, other);
  });
}

/** Whether a kind counts from the item's time ("1 hour before", "at the time"): items without a time skip them. */
export function needsItemTime(kind: ReminderKind): boolean {
  return kind === '1h' || kind === 'at';
}

export interface RemindedItem {
  /** The day the item is on, in the zone `tz`. */
  date: CalendarDate;
  /** When it starts or is due; null for an item without a time of day. */
  at: Instant | null;
}

/**
 * When one reminder fires for one occurrence. "Morning of" and "a set time" are wall-clock times on the item's day
 * in `tz` (the phone's zone; DST-safe through core/time). Null when the kind needs a time the item doesn't have.
 */
export function reminderFireAt(reminder: Reminder, item: RemindedItem, tz: TimeZoneId): Instant | null {
  switch (reminder.kind) {
    case 'morning':
      return localToInstant(combineLocal(item.date, MORNING_TIME), tz);
    case 'time':
      return reminder.time ? localToInstant(combineLocal(item.date, reminder.time), tz) : null;
    case 'at':
      return item.at;
    case '1h':
      return item.at === null ? null : addMinutes(item.at, -60);
  }
}
