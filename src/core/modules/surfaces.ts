// Surface composition rules (§5), pure so they can be tested exhaustively. Inputs are the enabled manifests in
// registry order; outputs are what Today, Quick-Log and Calendar render.
import { compareDates, compareInstants, type DayPart, type Instant } from '@/core/time';

import type {
  CalendarItem,
  ModuleContext,
  ModuleId,
  ModuleManifest,
  QuickAction,
  TodayRank,
  TodayTier,
  TodayWidget,
} from './types';

export const TODAY_CAP = 6;

export interface RankedWidget {
  key: string;
  moduleId: ModuleId;
  widget: TodayWidget;
  tier: TodayTier;
  soonest?: Instant;
}

export interface TodayFeedPlan {
  visible: RankedWidget[];
  /** Shown after "Show N more". */
  more: RankedWidget[];
}

const TIERS: readonly number[] = [1, 2, 3, 4, 5];

/** A rank a widget returned, or null if it is missing or not a real rank (a widget never breaks Today). */
function validRank(rank: TodayRank | null | undefined): TodayRank | null {
  if (rank === null || rank === undefined || !TIERS.includes(rank.tier)) return null;
  return rank;
}

/**
 * Collects the widgets of the enabled modules and ranks them (D5): tier ascending, then the soonest moment within
 * the tier (a card without one goes after those with one), then registry order, then widget order. Hook-ranked
 * widgets (`usePriority`) take their rank from `reported`, keyed `moduleId:widgetId`; until one is reported the
 * widget stays hidden.
 */
export function rankTodayWidgets(
  enabled: readonly ModuleManifest[],
  ctx: ModuleContext,
  cap: number = TODAY_CAP,
  reported: ReadonlyMap<string, TodayRank | null> = new Map(),
): TodayFeedPlan {
  const ranked: (RankedWidget & { order: number })[] = [];
  let order = 0;
  for (const manifest of enabled) {
    for (const widget of manifest.todayWidgets ?? []) {
      order += 1;
      const key = `${manifest.id}:${widget.id}`;
      let rank: TodayRank | null;
      if (widget.priority === undefined) {
        rank = validRank(reported.get(key));
      } else {
        try {
          rank = validRank(widget.priority(ctx));
        } catch {
          console.warn('today widget priority failed', manifest.id, widget.id);
          rank = null;
        }
      }
      if (rank === null) continue;
      ranked.push({
        key,
        moduleId: manifest.id,
        widget,
        tier: rank.tier,
        ...(rank.soonest ? { soonest: rank.soonest } : {}),
        order,
      });
    }
  }
  ranked.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.soonest && b.soonest) {
      const bySoonest = compareInstants(a.soonest, b.soonest);
      if (bySoonest !== 0) return bySoonest;
    } else if (a.soonest || b.soonest) {
      return a.soonest ? -1 : 1;
    }
    return a.order - b.order;
  });
  const plain = ranked.map(({ order: _order, ...rest }) => rest);
  return { visible: plain.slice(0, cap), more: plain.slice(cap) };
}

/**
 * What Today shows (D5):
 * - 'day': the ranked cards; `quiet` when none of them is live or needs you (tier 1–2), so Today says so in one
 *   calm card above the rest.
 * - 'night' (22:00–06:00): only the cards marked `night: 'always'` (the running timer, the baby's quick log).
 * - 'calm' (a night with none of those): "Nothing needs you tonight" and the cards marked `night: 'calm'`.
 */
export interface TodayView {
  mode: 'day' | 'night' | 'calm';
  visible: RankedWidget[];
  more: RankedWidget[];
  quiet: boolean;
  /** Every card that ranked, and those that need you (tier 2), for the morning's one-line plan. */
  total: number;
  forYou: number;
}

export function todayView(plan: TodayFeedPlan, part: DayPart, cap: number = TODAY_CAP): TodayView {
  const all = [...plan.visible, ...plan.more];
  const total = all.length;
  const forYou = all.filter((item) => item.tier === 2).length;
  if (part === 'night') {
    const always = all.filter((item) => item.widget.night === 'always');
    const shown = always.length > 0 ? always : all.filter((item) => item.widget.night === 'calm');
    return {
      mode: always.length > 0 ? 'night' : 'calm',
      visible: shown.slice(0, cap),
      more: shown.slice(cap),
      quiet: always.length === 0,
      total,
      forYou,
    };
  }
  return {
    mode: 'day',
    visible: plan.visible,
    more: plan.more,
    quiet: !all.some((item) => item.tier <= 2),
    total,
    forYou,
  };
}

export interface PlacedQuickAction extends QuickAction {
  key: string;
  moduleId: ModuleId;
}

/** The union of quick actions from enabled modules, in registry order. Empty → the "+" button is hidden. */
export function collectQuickActions(enabled: readonly ModuleManifest[]): PlacedQuickAction[] {
  return enabled.flatMap((manifest) =>
    (manifest.quickActions ?? []).map((action) => ({
      ...action,
      key: `${manifest.id}:${action.id}`,
      moduleId: manifest.id,
    })),
  );
}

/**
 * Merges calendar items from all sources: by date, all-day items first, then by start instant, then id
 * (so both phones show the same order). Duplicate keys (same module + id) keep the first.
 */
export function mergeCalendarItems(lists: readonly (readonly CalendarItem[])[]): CalendarItem[] {
  const seen = new Set<string>();
  const merged: CalendarItem[] = [];
  for (const list of lists) {
    for (const item of list) {
      const key = `${item.moduleId}:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }
  return merged.sort((a, b) => {
    const byDate = compareDates(a.date, b.date);
    if (byDate !== 0) return byDate;
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    if (a.start && b.start) {
      const byStart = compareInstants(a.start, b.start);
      if (byStart !== 0) return byStart;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
