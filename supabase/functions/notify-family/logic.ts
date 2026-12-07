// The pure part of `notify-family` (D16): what a partner message says, when it may be sent, and which tasks are
// "not done by" their time. No Deno or network APIs here, so Jest tests it (logic.test.ts) and `tsc` checks it.
//
// Wording: the "Notification wording" table of docs/design/ourfold-calendar.html, the same sentences as the
// app's Today cards (en.json chores.asks.*). The server doesn't know the phone's language or 12/24-hour setting,
// so times read "18:00" as in the design. English only until the app has a second language.
//
// Dates: this file sits outside src/, so R23's lint rule doesn't reach it, but it follows the same idea as
// src/core/time. Calendar dates are 'YYYY-MM-DD' strings, wall-clock times 'HH:mm', and an instant becomes a
// local date and time only through Intl with an explicit IANA zone. Recurrence uses the app's library (rrule) in
// the app's way: rules expand in "fake UTC", where a UTC midnight stands for a calendar date (core/time
// recurrence.ts).
import * as rruleModule from 'npm:rrule@2.8.1';

// Deno loads rrule's CommonJS build, whose exports sit on `default` (a named import fails to boot there, found by
// scripts/notify-family-e2e.mjs). Jest and tsc see the named export.
const RRule =
  rruleModule.RRule ?? (rruleModule as unknown as { default: { RRule: typeof rruleModule.RRule } }).default.RRule;
type RRule = InstanceType<typeof RRule>;

export type OutboxKind = 'asked' | 'finished' | 'late' | 'handed_back';

export interface ChoreFacts {
  id: string;
  title: string;
  rrule: string | null;
  /** 'YYYY-MM-DDTHH:mm' or null. Its date part starts a repeating chore. */
  dtstart_local: string | null;
  due_date: string | null;
  due_time: string | null;
  assignee_user_id: string | null;
  created_by: string | null;
  notify_if_not_done_by: string | null;
}

export interface NotificationSettings {
  /** Settings › Notifications › "Tasks given to you". */
  tasks: boolean;
  /** Settings › Notifications › "Hide details". */
  hideDetails: boolean;
}

export const HIDDEN_BODY = 'You have an update in Ourfold.';
export const SOMEONE = 'Someone';

/** Quiet nights, as on the phone (core/notifications/plan.ts): 22:00 (inclusive) to 07:00 (exclusive). */
export const QUIET_FROM_MINUTES = 22 * 60;
export const QUIET_UNTIL_MINUTES = 7 * 60;

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const MS_PER_DAY = 86_400_000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Calendar dates ----------------------------------------------------------------------------------------------

function epochDay(date: string): number {
  const match = DATE_RE.exec(date);
  if (!match) throw new Error(`not a calendar date: ${date}`);
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / MS_PER_DAY;
}

function fromEpochDay(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromEpochDay(epochDay(date) + days);
}

/** 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: string): number {
  // Epoch day 0 (1970-01-01) was a Thursday.
  return ((((epochDay(date) + 3) % 7) + 7) % 7) + 1;
}

export function wallMinutes(time: string): number | null {
  const match = TIME_RE.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

// Instants in a zone --------------------------------------------------------------------------------------------

export interface LocalNow {
  date: string;
  /** Minutes since local midnight. */
  minutes: number;
}

/** The local date and wall-clock minutes of an instant in an IANA zone. */
export function localNow(epochMs: number, timeZone: string): LocalNow {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(epochMs);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

/**
 * How long a message waits for the quiet night to end: 0 by day, otherwise the minutes until 07:00 local.
 * Counted on the wall clock, so on the two nights a year the clocks change it can land an hour off 07:00.
 */
export function quietDelayMinutes(localMinutes: number): number {
  if (localMinutes >= QUIET_UNTIL_MINUTES && localMinutes < QUIET_FROM_MINUTES) return 0;
  return (QUIET_UNTIL_MINUTES - localMinutes + 24 * 60) % (24 * 60);
}

// Recurrence ----------------------------------------------------------------------------------------------------

function ruleOf(chore: Pick<ChoreFacts, 'rrule' | 'dtstart_local'>): RRule | null {
  if (chore.rrule === null || chore.dtstart_local === null) return null;
  if (/(^|[\s;:])(DTSTART|TZID)[=:;]/i.test(chore.rrule)) return null;
  try {
    const options = RRule.parseString(chore.rrule);
    if (options.freq === undefined) return null;
    const start = chore.dtstart_local.slice(0, 10);
    return new RRule({ ...options, dtstart: new Date(epochDay(start) * MS_PER_DAY), tzid: null });
  } catch {
    return null;
  }
}

/** Whether the chore has an occurrence on `date`. A chore without a date ("any time") has none. */
export function occursOn(chore: ChoreFacts, date: string): boolean {
  if (chore.rrule === null) return chore.due_date === date;
  const rule = ruleOf(chore);
  if (rule === null) return false;
  const day = new Date(epochDay(date) * MS_PER_DAY);
  return rule.between(day, day, true).length > 0;
}

/** The occurrence a new ask is about: a one-off's due date, a repeating chore's next date, or null (any time). */
export function askedDate(chore: ChoreFacts, today: string): string | null {
  if (chore.rrule === null) return chore.due_date;
  const rule = ruleOf(chore);
  const next = rule?.after(new Date(epochDay(today) * MS_PER_DAY), true);
  return next ? fromEpochDay(Math.floor(next.getTime() / MS_PER_DAY)) : null;
}

// Wording -------------------------------------------------------------------------------------------------------

/** "today by 18:00", "tomorrow", "Fri by 09:30", "any time" (as the app's "Sam asked you" card). */
export function whenLabel(date: string | null, dueTime: string | null, today: string): string {
  if (date === null) return 'any time';
  const day =
    date === today ? 'today' : date === addDays(today, 1) ? 'tomorrow' : (WEEKDAYS[isoWeekday(date) - 1] ?? date);
  return dueTime !== null && wallMinutes(dueTime) !== null ? `${day} by ${dueTime}` : day;
}

export interface MessageInput {
  kind: OutboxKind;
  title: string;
  /** Who did it; for 'late', whose task it is. Null = unknown (a former member) or, for 'late', Anyone. */
  actorName: string | null;
  /** For 'asked': whenLabel(). */
  when?: string;
}

/** The notification text, word for word from the design. */
export function messageBody(input: MessageInput): string {
  const who = input.actorName ?? SOMEONE;
  switch (input.kind) {
    case 'asked':
      return `${who} asked you: ${input.title} · ${input.when ?? 'any time'}`;
    case 'finished':
      return `${who} finished ${input.title}`;
    case 'handed_back':
      return `${who} handed back ${input.title}`;
    case 'late':
      return input.actorName === null
        ? `${input.title} isn’t done yet. It’s for anyone.`
        : `${input.title} isn’t done yet. It’s ${input.actorName}’s.`;
  }
}

/** The recipient's switches from their prefs row (module_settings, module 'prefs'), defaults as in the app. */
export function notificationSettings(config: unknown): NotificationSettings {
  const notifications =
    typeof config === 'object' && config !== null ? (config as Record<string, unknown>).notifications : undefined;
  const stored = typeof notifications === 'object' && notifications !== null
    ? (notifications as Record<string, unknown>)
    : {};
  return {
    tasks: typeof stored.tasks === 'boolean' ? stored.tasks : true,
    hideDetails: typeof stored.hideDetails === 'boolean' ? stored.hideDetails : false,
  };
}

/** Whether the recipient wants this kind at all. "Finished" and "not done" are the creator's own per-task asks. */
export function wanted(kind: OutboxKind, settings: NotificationSettings): boolean {
  return kind === 'asked' ? settings.tasks : true;
}

// "Not done by" -------------------------------------------------------------------------------------------------

export interface LateMessage {
  choreId: string;
  date: string;
  recipient: string;
  /** Whose task it is; null = Anyone. */
  doer: string | null;
}

/**
 * Today's tasks whose creator asked "If it's not done by …, tell me", once that time has passed in the family's
 * zone and the occurrence is still open (a skip closes it). Only today's: a missed day was told on its own day,
 * and switching this on never sends a backlog. Tasks the creator does themselves are left out, as in the app.
 */
export function lateMessages(
  chores: readonly ChoreFacts[],
  closed: ReadonlySet<string>,
  now: LocalNow,
): LateMessage[] {
  const out: LateMessage[] = [];
  for (const chore of chores) {
    if (chore.created_by === null || chore.notify_if_not_done_by === null) continue;
    if (chore.assignee_user_id === chore.created_by) continue;
    const by = wallMinutes(chore.notify_if_not_done_by);
    if (by === null || now.minutes < by) continue;
    if (!occursOn(chore, now.date) || closed.has(`${chore.id}:${now.date}`)) continue;
    out.push({ choreId: chore.id, date: now.date, recipient: chore.created_by, doer: chore.assignee_user_id });
  }
  return out;
}
