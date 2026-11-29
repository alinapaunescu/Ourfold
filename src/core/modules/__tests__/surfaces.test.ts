// Surface composition (Phase 4 task 8): Today ranking + cap, Track hub 0/1/many, Quick-Log union, calendar merge.
import * as fc from 'fast-check';

import { calendarDate, FixedClock, instant, timeZoneId } from '@/core/time';

import { presetChanges, PRESET_IDS, PRESET_MODULES } from '../presets';
import {
  collectQuickActions,
  mergeCalendarItems,
  planTrackHub,
  rankTodayWidgets,
  showHomeTab,
  TODAY_CAP,
} from '../surfaces';
import type { CalendarItem, ModuleContext, ModuleId, ModuleManifest, TodayWidget } from '../types';

const Dummy = () => null;

const ctx: ModuleContext = {
  userId: 'u',
  familyId: 'f',
  children: [],
  clock: new FixedClock(instant('2027-03-14T10:00:00Z')),
  timeZone: timeZoneId('UTC'),
  enabledModules: new Set<ModuleId>(),
};

function manifest(id: ModuleId, extra: Partial<ModuleManifest> = {}): ModuleManifest {
  return {
    id,
    nameKey: `${id}.name`,
    descriptionKey: `${id}.description`,
    icon: 'pregnancy',
    category: 'life-stage',
    scope: 'family',
    routeGroup: `/${id}`,
    tables: [],
    sensitive: false,
    ...extra,
  };
}

const widget = (id: string, priority: number | null | (() => number | null)): TodayWidget => ({
  id,
  Component: Dummy,
  priority: typeof priority === 'function' ? priority : () => priority,
});

describe('rankTodayWidgets', () => {
  it('ranks hook-based widgets by their reported priority, hidden until reported', () => {
    const hooked: TodayWidget = { id: 'hook', Component: () => null, usePriority: () => 0 };
    const enabled = [manifest('household', { todayWidgets: [hooked, widget('plain', 50)] })];
    expect(rankTodayWidgets(enabled, ctx).visible.map((w) => w.key)).toEqual(['household:plain']);
    const reported = new Map([['household:hook', 90]]);
    expect(rankTodayWidgets(enabled, ctx, undefined, reported).visible.map((w) => w.key)).toEqual([
      'household:hook',
      'household:plain',
    ]);
    const hidden = new Map<string, number | null>([['household:hook', null]]);
    expect(rankTodayWidgets(enabled, ctx, undefined, hidden).visible).toHaveLength(1);
  });

  it('drops null priorities and sorts descending', () => {
    const plan = rankTodayWidgets(
      [
        manifest('infant', {
          todayWidgets: [widget('a', 10), widget('hidden', null), widget('b', 30)],
        }),
      ],
      ctx,
    );
    expect(plan.visible.map((w) => w.key)).toEqual(['infant:b', 'infant:a']);
    expect(plan.more).toEqual([]);
  });

  it('breaks ties by registry order, then by widget order', () => {
    const plan = rankTodayWidgets(
      [
        manifest('infant', { todayWidgets: [widget('x', 5), widget('y', 5)] }),
        manifest('household', { todayWidgets: [widget('z', 5)] }),
      ],
      ctx,
    );
    expect(plan.visible.map((w) => w.key)).toEqual(['infant:x', 'infant:y', 'household:z']);
  });

  it('shows the first 6 and puts the rest behind "Show more"', () => {
    const widgets = Array.from({ length: 9 }, (_, i) => widget(`w${i}`, i));
    const plan = rankTodayWidgets([manifest('infant', { todayWidgets: widgets })], ctx);
    expect(TODAY_CAP).toBe(6);
    expect(plan.visible.map((w) => w.priority)).toEqual([8, 7, 6, 5, 4, 3]);
    expect(plan.more.map((w) => w.priority)).toEqual([2, 1, 0]);
  });

  it('hides a widget whose priority throws or is not a finite number', () => {
    const plan = rankTodayWidgets(
      [
        manifest('infant', {
          todayWidgets: [
            widget('boom', () => {
              throw new Error('x');
            }),
            widget('nan', Number.NaN),
            widget('fine', 1),
          ],
        }),
      ],
      ctx,
    );
    expect(plan.visible.map((w) => w.key)).toEqual(['infant:fine']);
  });

  it('passes the module context to priority functions', () => {
    const seen: ModuleContext[] = [];
    rankTodayWidgets(
      [manifest('infant', { todayWidgets: [widget('a', () => (seen.push(ctx), 1))] })],
      ctx,
    );
    expect(seen).toHaveLength(1);
  });

  it('property: never more than the cap visible, sorted descending, nothing lost', () => {
    fc.assert(
      fc.property(
        fc.array(fc.option(fc.integer({ min: -100, max: 100 })), { maxLength: 20 }),
        (priorities) => {
          const widgets = priorities.map((p, i) => widget(`w${i}`, p));
          const plan = rankTodayWidgets([manifest('infant', { todayWidgets: widgets })], ctx);
          const all = [...plan.visible, ...plan.more];
          expect(plan.visible.length).toBeLessThanOrEqual(TODAY_CAP);
          expect(all).toHaveLength(priorities.filter((p) => p !== null).length);
          for (let i = 1; i < all.length; i += 1) {
            expect(all[i - 1]!.priority).toBeGreaterThanOrEqual(all[i]!.priority);
          }
        },
      ),
    );
  });
});

describe('planTrackHub', () => {
  const panel = (order: number) => ({ trackHub: { order, Panel: Dummy } });

  it('0 panels → none (tab hidden)', () => {
    expect(planTrackHub([manifest('household'), manifest('calendar')])).toEqual({ kind: 'none' });
    expect(planTrackHub([])).toEqual({ kind: 'none' });
  });

  it('1 panel → that module directly', () => {
    const infant = manifest('infant', panel(1));
    expect(planTrackHub([manifest('household'), infant])).toEqual({
      kind: 'single',
      manifest: infant,
    });
  });

  it('several panels → segmented, sorted by order (ties by registry order)', () => {
    const plan = planTrackHub([
      manifest('cycle', panel(3)),
      manifest('infant', panel(1)),
      manifest('pregnancy', panel(3)),
      manifest('household'),
    ]);
    expect(plan.kind).toBe('many');
    expect(plan.kind === 'many' ? plan.manifests.map((m) => m.id) : []).toEqual([
      'infant',
      'cycle',
      'pregnancy',
    ]);
  });
});

describe('collectQuickActions', () => {
  it('unions actions in registry order with module-prefixed keys', () => {
    const actions = collectQuickActions([
      manifest('infant', {
        quickActions: [
          { id: 'feed', labelKey: 'infant.feed', icon: 'baby', href: '/infant/feed' },
          { id: 'diaper', labelKey: 'infant.diaper', icon: 'baby', href: '/infant/diaper' },
        ],
      }),
      manifest('household'),
      manifest('cycle', {
        quickActions: [{ id: 'day', labelKey: 'cycle.day', icon: 'cycle', href: '/cycle/day' }],
      }),
    ]);
    expect(actions.map((a) => a.key)).toEqual(['infant:feed', 'infant:diaper', 'cycle:day']);
    expect(actions[2]?.moduleId).toBe('cycle');
  });

  it('is empty when no module offers one (the "+" is hidden)', () => {
    expect(collectQuickActions([manifest('household')])).toEqual([]);
  });
});

describe('showHomeTab', () => {
  it('only while household is enabled', () => {
    expect(showHomeTab(new Set<ModuleId>(['household']))).toBe(true);
    expect(showHomeTab(new Set<ModuleId>(['calendar', 'infant']))).toBe(false);
  });
});

describe('mergeCalendarItems', () => {
  const item = (id: string, moduleId: ModuleId, date: string, start?: string): CalendarItem => ({
    id,
    moduleId,
    title: id,
    date: calendarDate(date),
    allDay: start === undefined,
    ...(start ? { start: instant(start) } : {}),
  });

  it('sorts by date, all-day first, then start time, then id; drops duplicates', () => {
    const merged = mergeCalendarItems([
      [
        item('b', 'calendar', '2027-03-15', '2027-03-15T09:00:00Z'),
        item('a', 'calendar', '2027-03-15'),
      ],
      [
        item('c', 'pregnancy', '2027-03-14', '2027-03-14T12:00:00Z'),
        item('d', 'pregnancy', '2027-03-15', '2027-03-15T08:00:00Z'),
        item('c', 'pregnancy', '2027-03-14', '2027-03-14T12:00:00Z'),
      ],
      [item('e', 'infant', '2027-03-15', '2027-03-15T08:00:00Z')],
    ]);
    expect(merged.map((i) => i.id)).toEqual(['c', 'a', 'd', 'e', 'b']);
  });

  it('keeps items with the same id from different modules', () => {
    expect(
      mergeCalendarItems([
        [item('x', 'pregnancy', '2027-01-01')],
        [item('x', 'calendar', '2027-01-01')],
      ]),
    ).toHaveLength(2);
  });
});

describe('presetChanges', () => {
  const registry = [
    manifest('calendar', { scope: 'always-on' }),
    manifest('household'),
    manifest('cycle', { scope: 'user' }),
    manifest('pregnancy'),
  ];

  it('switches preset modules on and the others off, never always-on ones', () => {
    expect(presetChanges('ttc', registry)).toEqual([
      { moduleId: 'household', scope: 'family', enabled: true },
      { moduleId: 'cycle', scope: 'user', enabled: true },
      { moduleId: 'pregnancy', scope: 'family', enabled: false },
    ]);
  });

  it('custom changes nothing', () => {
    expect(presetChanges('custom', registry)).toEqual([]);
  });

  it('every preset only names real, switchable module ids', () => {
    for (const preset of PRESET_IDS) {
      if (preset === 'custom') continue;
      expect(PRESET_MODULES[preset]).not.toContain('calendar');
      expect(PRESET_MODULES[preset].length).toBeGreaterThan(0);
    }
  });
});
