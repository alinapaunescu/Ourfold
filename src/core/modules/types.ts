// The module contract (execution_plan.md §5). Every feature module exports one ModuleManifest; the core reads
// manifests only through the registry that src/modules/registry.ts passes into <ModulesProvider>.
import type { ComponentType } from 'react';

import type { CalendarDate, Clock, Instant, TimeZoneId } from '@/core/time';
import type { IconName } from '@/ui';

export type ModuleId =
  | 'calendar'
  | 'chores'
  | 'lists'
  | 'infant'
  | 'development'
  | 'cycle'
  | 'pregnancy'
  | 'handoff'
  | 'fairshare';

/**
 * always-on: cannot be disabled (calendar).
 * family:    enabled for the whole family; each member may still hide it for themselves.
 * user:      personal to one user (cycle).
 */
export type ModuleScope = 'always-on' | 'family' | 'user';

export type ModuleCategory = 'core' | 'life-stage' | 'household' | 'collaboration';

export interface ChildSummary {
  id: string;
  name: string;
  birthDate: CalendarDate | null;
  dueDate: CalendarDate | null;
}

/** Everything a requirement check needs. `enabledModules` is added once enablement is known. */
export interface ModuleContextBase {
  userId: string;
  familyId: string;
  children: readonly ChildSummary[];
  clock: Clock;
  timeZone: TimeZoneId;
}

/** Passed to every manifest function. */
export interface ModuleContext extends ModuleContextBase {
  enabledModules: ReadonlySet<ModuleId>;
}

/** A failed requirement names its reason (i18n key) and, optionally, where the user can fix it. */
export type RequirementResult =
  { ok: true } | { ok: false; reasonKey: string; fixHref?: `/${string}`; fixLabelKey?: string };

export interface CalendarRange {
  from: CalendarDate;
  to: CalendarDate;
}

/** One entry a module contributes to the shared calendar. Timed items carry instants; all-day items a date. */
export interface CalendarItem {
  id: string;
  moduleId: ModuleId;
  title: string;
  /** All-day: the first day. Timed: the day it starts, in the viewer's zone. */
  date: CalendarDate;
  /** All-day items spanning several days: the last day (inclusive). */
  endDate?: CalendarDate;
  allDay: boolean;
  start?: Instant;
  end?: Instant;
  /** Family members the item is for (attendees, assignee): member filters and member-colour dots. */
  memberIds?: readonly string[];
  /** Member or module colour (hex). The calendar falls back to the theme's primary colour. */
  color?: string;
  href?: `/${string}`;
  /**
   * The shape the calendar draws (D6, "three kinds"): an event (a bar in the member colour), a task (a row with a
   * checkbox) or a baby item (a chip with the baby glyph). Missing = event.
   */
  kind?: CalendarItemKind;
  /** Tasks: done for this date. */
  done?: boolean;
  /** Tasks: ticks or unticks this occurrence from the calendar. Without it the checkbox isn't shown. */
  setDone?: (done: boolean) => Promise<void> | void;
  /**
   * Tasks: still undone and overdue since this day, by the module's own rules (chores: a missed one-off, or a
   * repeating chore's latest missed day). The calendar lists these under today's "To do".
   */
  overdueSince?: CalendarDate;
  /** Tasks: who gave it to the doer (D7, "asked by Sam"), when that isn't the doer. */
  askedBy?: string;
  /**
   * A one-line summary of a day (D7: the baby's "6 feeds · 5 diapers"). Shown in the Day view only: it isn't
   * something on the calendar, so the month dots and the List leave it out.
   */
  summary?: boolean;
}

export type CalendarItemKind = 'event' | 'task' | 'baby';

/** A local notification a module wants. The central scheduler decides which ones are actually scheduled. */
export interface ModuleNotificationRequest {
  /** Unique within the module; the scheduler prefixes it with `moduleId:`. */
  id: string;
  fireAt: Instant;
  title: string;
  body: string;
  /** Opened when the notification is tapped. Goes through the module guards like any other link. */
  url?: `/${string}`;
  /**
   * Fires even at night (a baby's dose at 02:00). Other reminders that would fire between 22:00 and 07:00 wait
   * until 07:00 (D7, "Nights stay quiet").
   */
  urgent?: boolean;
  /**
   * Which Settings › Notifications switch governs it (D12): 'task' for a task someone else gave you, 'reminder'
   * (the default) for your own reminders.
   */
  kind?: 'task' | 'reminder';
}

/**
 * Where a Today card stands (D5, ourfold-today.html). Lower tiers come first:
 * 1 live now (a running timer), 2 needs you (your overdue or due-soon tasks), 3 coming up (the next event within a
 * few hours, the baby summary), 4 good to know (tasks for anyone, later events), 5 when you have a moment.
 */
export type TodayTier = 1 | 2 | 3 | 4 | 5;

/** A card's rank: its tier and, within the tier, the moment it matters (sooner comes first). */
export interface TodayRank {
  tier: TodayTier;
  soonest?: Instant;
}

interface TodayWidgetBase {
  id: string;
  Component: ComponentType;
  /**
   * Between 22:00 and 06:00 Today shows only night cards: 'always' ones (the running timer, the baby's quick log),
   * or, when there are none, 'calm' ones (the first thing tomorrow) under "Nothing needs you tonight".
   */
  night?: 'always' | 'calm';
}

/**
 * A widget ranks itself either from the shared context (`priority`) or, when it depends on its module's own
 * data or on the person looking, with a React hook (`usePriority`, e.g. "your chore is overdue"). Null hides it.
 */
export type TodayWidget = TodayWidgetBase &
  (
    | { priority: (ctx: ModuleContext) => TodayRank | null; usePriority?: never }
    | { usePriority: (ctx: ModuleContext) => TodayRank | null; priority?: never }
  );

export interface CalendarSource {
  id: string;
  /** A React hook: called once per render of the calendar, for the visible range. */
  useItems: (range: CalendarRange) => CalendarItem[];
}

export interface QuickAction {
  id: string;
  labelKey: string;
  icon: IconName;
  href: `/${string}`;
}

/**
 * A module's row on Home (ADR 010): its icon and name come from the manifest, plus one live line ("1 overdue ·
 * 3 today"). `useLine` is a React hook, called once per render of the row; null shows no line.
 */
export interface HomeRow {
  /** Ties in the default Home order (after the life-stage module, chores and lists). Lower comes first. */
  order: number;
  useLine: (ctx: ModuleContext) => string | null;
}

/** The `(tabs)` route of each pinnable module (ADR 010). */
export type PinnedTabRoute = '/(tabs)/baby' | '/(tabs)/chores' | '/(tabs)/lists';

export interface ModuleManifest {
  id: ModuleId;
  /** i18n key of the module's name. */
  nameKey: string;
  /** i18n key of the one-line description on the "Life stage & modules" screen. */
  descriptionKey: string;
  icon: IconName;
  category: ModuleCategory;
  scope: ModuleScope;
  /** Must match the folder src/app/(app)/<group> (which needs its own _layout.tsx unless always-on). */
  routeGroup: `/${string}`;
  requirement?: (ctx: ModuleContextBase) => RequirementResult;
  homeRow?: HomeRow;
  /** Pinnable modules only: the tab this module gets when a person pins it. */
  tab?: { pinnable: true; route: PinnedTabRoute };
  todayWidgets?: readonly TodayWidget[];
  calendarSources?: readonly CalendarSource[];
  quickActions?: readonly QuickAction[];
  settingsScreen?: `/${string}`;
  /**
   * D13: the routes of this module's night look. With App lock on and "Night look opens without the lock", these
   * (and only these) open without a face or fingerprint during the night look's hours; the first is where the app
   * opens.
   */
  nightLookRoutes?: readonly `/${string}`[];
  notifications?: (ctx: ModuleContext) => Promise<ModuleNotificationRequest[]>;
  onEnable?: (ctx: ModuleContext) => Promise<void>;
  /** Must NOT delete data: turning a module off only hides it. */
  onDisable?: (ctx: ModuleContext) => Promise<void>;
  /** Tables holding this module's data, for export and account deletion. */
  tables: readonly string[];
  /** true → discreet notification text, private lock-screen channel, excluded from Fair Share. */
  sensitive: boolean;
}

export type ModuleRegistry = readonly ModuleManifest[];
