// Surface composition (Phase 4 task 8): Today ranking + cap, Quick-Log union, calendar merge.
import * as fc from 'fast-check';

import { calendarDate, FixedClock, instant, timeZoneId } from '@/core/time';

import { presetChanges, PRESET_IDS, PRESET_MODULES } from '../presets';
import {
  collectQuickActions,
  mergeCalendarItems,
  rankTodayWidgets,
  TODAY_CAP,
  todayView,
} from '../surfaces';
import type {
  CalendarItem,
  ModuleContext,
  ModuleId,
  ModuleManifest,
  TodayRank,
  TodayWidget,
} from '../types';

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

type RankInput = TodayRank | null | (() => TodayRank | null);
const widget = (id: string, rank: RankInput, night?: 'always' | 'calm'): TodayWidget => ({
  id,
  Component: Dummy,
  priority: typeof rank === 'function' ? rank : () => rank,
  ...(night ? { night } : {}),
});
const tier = (value: number, soonest?: string): TodayRank =>
  ({ tier: value, ...(soonest ? { soonest: instant(soonest) } : {}) }) as TodayRank;
const keys = (items: readonly { key: string }[]) => items.map((w) => w.key);

describe('rankTodayWidgets', () => {
  it('ranks hook-based widgets by their reported rank, hidden until reported', () => {
    const hooked: TodayWidget = { id: 'hook', Component: () => null, usePriority: () => tier(1) };
    const enabled = [manifest('chores', { todayWidgets: [hooked, widget('plain', tier(3))] })];
    expect(keys(rankTodayWidgets(enabled, ctx).visible)).toEqual(['chores:plain']);
    const reported = new Map([['chores:hook', tier(1)]]);
    expect(keys(rankTodayWidgets(enabled, ctx, undefined, reported).visible)).toEqual([
      'chores:hook',
      'chores:plain',
    ]);
    const hidden = new Map<string, TodayRank | null>([['chores:hook', null]]);
    expect(rankTodayWidgets(enabled, ctx, undefined, hidden).visible).toHaveLength(1);
  });

  // The ranking table (D5): tier first, then the soonest moment, then registry order, then widget order.
  it.each([
    [
      'tier ascending',
      [
        ['a', tier(4)],
        ['b', tier(1)],
        ['c', tier(2)],
      ],
      ['b', 'c', 'a'],
    ],
    [
      'soonest first within a tier',
      [
        ['late', tier(3, '2027-03-14T13:00:00Z')],
        ['soon', tier(3, '2027-03-14T11:00:00Z')],
      ],
      ['soon', 'late'],
    ],
    [
      'a card with a time before one without',
      [
        ['none', tier(3)],
        ['timed', tier(3, '2027-03-14T18:00:00Z')],
      ],
      ['timed', 'none'],
    ],
    [
      'tier beats soonest',
      [
        ['t4', tier(4, '2027-03-14T10:30:00Z')],
        ['t3', tier(3, '2027-03-14T20:00:00Z')],
      ],
      ['t3', 't4'],
    ],
    [
      'ties keep widget order',
      [
        ['x', tier(2)],
        ['y', tier(2)],
      ],
      ['x', 'y'],
    ],
    [
      'null hides',
      [
        ['shown', tier(5)],
        ['hidden', null],
      ],
      ['shown'],
    ],
  ] as [string, [string, TodayRank | null][], string[]][])('%s', (_name, input, expected) => {
    const plan = rankTodayWidgets(
      [manifest('infant', { todayWidgets: input.map(([id, rank]) => widget(id, rank)) })],
      ctx,
    );
    expect(keys(plan.visible)).toEqual(expected.map((id) => `infant:${id}`));
  });

  it('breaks ties by registry order, then by widget order', () => {
    const plan = rankTodayWidgets(
      [
        manifest('infant', { todayWidgets: [widget('x', tier(3)), widget('y', tier(3))] }),
        manifest('chores', { todayWidgets: [widget('z', tier(3))] }),
      ],
      ctx,
    );
    expect(keys(plan.visible)).toEqual(['infant:x', 'infant:y', 'chores:z']);
  });

  it('shows the first 6 and puts the rest behind "Show more"', () => {
    const widgets = Array.from({ length: 9 }, (_, i) => widget(`w${i}`, tier((i % 5) + 1)));
    const plan = rankTodayWidgets([manifest('infant', { todayWidgets: widgets })], ctx);
    expect(TODAY_CAP).toBe(6);
    expect(plan.visible.map((w) => w.tier)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(plan.more.map((w) => w.tier)).toEqual([4, 4, 5]);
  });

  it('hides a widget whose rank throws or is not a tier 1–5', () => {
    const plan = rankTodayWidgets(
      [
        manifest('infant', {
          todayWidgets: [
            widget('boom', () => {
              throw new Error('x');
            }),
            widget('zero', tier(0)),
            widget('six', tier(6)),
            widget('nan', tier(Number.NaN)),
            widget('fine', tier(5)),
          ],
        }),
      ],
      ctx,
    );
    expect(keys(plan.visible)).toEqual(['infant:fine']);
  });

  it('passes the module context to priority functions', () => {
    const seen: ModuleContext[] = [];
    rankTodayWidgets(
      [manifest('infant', { todayWidgets: [widget('a', () => (seen.push(ctx), tier(1)))] })],
      ctx,
    );
    expect(seen).toHaveLength(1);
  });

  it('property: never more than the cap visible, tiers ascending, nothing lost', () => {
    fc.assert(
      fc.property(
        fc.array(fc.option(fc.integer({ min: 1, max: 5 })), { maxLength: 20 }),
        (tiers) => {
          const widgets = tiers.map((t, i) => widget(`w${i}`, t === null ? null : tier(t)));
          const plan = rankTodayWidgets([manifest('infant', { todayWidgets: widgets })], ctx);
          const all = [...plan.visible, ...plan.more];
          expect(plan.visible.length).toBeLessThanOrEqual(TODAY_CAP);
          expect(all).toHaveLength(tiers.filter((t) => t !== null).length);
          for (let i = 1; i < all.length; i += 1) {
            expect(all[i - 1]!.tier).toBeLessThanOrEqual(all[i]!.tier);
          }
        },
      ),
    );
  });
});

describe('todayView', () => {
  const plan = (...items: [string, TodayRank | null, ('always' | 'calm')?][]) =>
    rankTodayWidgets(
      [
        manifest('infant', {
          todayWidgets: items.map(([id, rank, night]) => widget(id, rank, night)),
        }),
      ],
      ctx,
    );

  it('is quiet in the day when nothing is in tier 1 or 2', () => {
    const view = todayView(plan(['next', tier(3)], ['anyone', tier(4)]), 'day');
    expect(view).toMatchObject({ mode: 'day', quiet: true, total: 2, forYou: 0 });
    expect(keys(view.visible)).toEqual(['infant:next', 'infant:anyone']);
  });

  it('is not quiet with a live card or one that needs you, and counts yours for the plan line', () => {
    expect(todayView(plan(['timer', tier(1)]), 'morning').quiet).toBe(false);
    const view = todayView(
      plan(['mine', tier(2)], ['mine2', tier(2)], ['next', tier(3)]),
      'morning',
    );
    expect(view).toMatchObject({ quiet: false, total: 3, forYou: 2 });
  });

  it('at night shows only the night cards', () => {
    const view = todayView(
      plan(
        ['timer', tier(1), 'always'],
        ['chores', tier(2)],
        ['next', tier(3), 'calm'],
        ['baby', tier(3), 'always'],
      ),
      'night',
    );
    expect(view.mode).toBe('night');
    expect(view.quiet).toBe(false);
    expect(keys(view.visible)).toEqual(['infant:timer', 'infant:baby']);
  });

  it('at night without night cards is calm: quiet, with the first thing tomorrow', () => {
    const view = todayView(plan(['chores', tier(2)], ['next', tier(4), 'calm']), 'night');
    expect(view).toMatchObject({ mode: 'calm', quiet: true });
    expect(keys(view.visible)).toEqual(['infant:next']);
  });

  it('keeps "Show N more" past the cap', () => {
    const many = Array.from({ length: 8 }, (_, i) => [`w${i}`, tier(3)] as [string, TodayRank]);
    const view = todayView(plan(...many), 'evening');
    expect(view.visible).toHaveLength(6);
    expect(view.more).toHaveLength(2);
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
      manifest('chores'),
      manifest('cycle', {
        quickActions: [{ id: 'day', labelKey: 'cycle.day', icon: 'cycle', href: '/cycle/day' }],
      }),
    ]);
    expect(actions.map((a) => a.key)).toEqual(['infant:feed', 'infant:diaper', 'cycle:day']);
    expect(actions[2]?.moduleId).toBe('cycle');
  });

  it('is empty when no module offers one (the "+" is hidden)', () => {
    expect(collectQuickActions([manifest('chores')])).toEqual([]);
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
    manifest('chores'),
    manifest('cycle', { scope: 'user' }),
    manifest('pregnancy'),
  ];

  it('switches preset modules on and the others off, never always-on ones', () => {
    expect(presetChanges('ttc', registry)).toEqual([
      { moduleId: 'chores', scope: 'family', enabled: true },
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
