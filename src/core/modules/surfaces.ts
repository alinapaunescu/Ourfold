// Surface composition rules (§5), pure so they can be tested exhaustively. Inputs are the enabled manifests in
// registry order; outputs are what Today, Quick-Log and Calendar render.
import { compareDates, compareInstants } from '@/core/time';

import type {
  CalendarItem,
  ModuleContext,
  ModuleId,
  ModuleManifest,
  QuickAction,
  TodayWidget,
} from './types';

export const TODAY_CAP = 6;

export interface RankedWidget {
  key: string;
  moduleId: ModuleId;
  widget: TodayWidget;
  priority: number;
}

export interface TodayFeedPlan {
  visible: RankedWidget[];
  /** Shown after "Show more". */
  more: RankedWidget[];
}

/**
 * Collects widgets, drops priority null, sorts descending (ties: registry order, then widget order).
 * Hook-ranked widgets (`usePriority`) take their value from `reported`, keyed `moduleId:widgetId`; until one is
 * reported the widget stays hidden.
 */
export function rankTodayWidgets(
  enabled: readonly ModuleManifest[],
  ctx: ModuleContext,
  cap: number = TODAY_CAP,
  reported: ReadonlyMap<string, number | null> = new Map(),
): TodayFeedPlan {
  const ranked: (RankedWidget & { order: number })[] = [];
  let order = 0;
  for (const manifest of enabled) {
    for (const widget of manifest.todayWidgets ?? []) {
      order += 1;
      const key = `${manifest.id}:${widget.id}`;
      let priority: number | null;
      if (widget.priority === undefined) {
        priority = reported.get(key) ?? null;
      } else {
        try {
          priority = widget.priority(ctx);
        } catch {
          console.warn('today widget priority failed', manifest.id, widget.id);
          priority = null;
        }
      }
      if (priority === null || !Number.isFinite(priority)) continue;
      ranked.push({
        key,
        moduleId: manifest.id,
        widget,
        priority,
        order,
      });
    }
  }
  ranked.sort((a, b) => b.priority - a.priority || a.order - b.order);
  const plain = ranked.map(({ order: _order, ...rest }) => rest);
  return { visible: plain.slice(0, cap), more: plain.slice(cap) };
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
