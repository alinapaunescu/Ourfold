// Home rows and the pinned tab (D4): default order, saved order, moves, the default pin and the one-slot swap.
import * as fc from 'fast-check';

import { moveHomeRow, pinnedModule, planHomeRows, planPin, visiblePinnedTab } from '../home';
import type { ModuleCategory, ModuleId, ModuleManifest } from '../types';

function manifest(id: ModuleId, category: ModuleCategory, extra: Partial<ModuleManifest> = {}): ModuleManifest {
  return {
    id,
    nameKey: `${id}.name`,
    descriptionKey: `${id}.description`,
    icon: 'pregnancy',
    category,
    scope: 'family',
    routeGroup: `/${id}`,
    tables: [],
    sensitive: false,
    ...extra,
  };
}

const row = { homeRow: { order: 0, useLine: () => null } };
const calendar = manifest('calendar', 'core');
const infant = manifest('infant', 'life-stage', { ...row, tab: { pinnable: true, route: '/(tabs)/baby' } });
const pregnancy = manifest('pregnancy', 'life-stage', { homeRow: { order: -1, useLine: () => null } });
const chores = manifest('chores', 'household', { ...row, tab: { pinnable: true, route: '/(tabs)/chores' } });
const lists = manifest('lists', 'household', { ...row, tab: { pinnable: true, route: '/(tabs)/lists' } });
const fairshare = manifest('fairshare', 'collaboration', row);

const ids = (rows: ModuleManifest[]) => rows.map((m) => m.id);

describe('planHomeRows', () => {
  it('default: life stage (by homeRow order), then Chores, Lists, then the rest; no row without homeRow', () => {
    expect(ids(planHomeRows([calendar, fairshare, lists, chores, infant, pregnancy], undefined))).toEqual([
      'pregnancy',
      'infant',
      'chores',
      'lists',
      'fairshare',
    ]);
  });

  it('the saved order first, skipping ids that are off, unknown or repeated', () => {
    expect(ids(planHomeRows([infant, chores, lists], ['lists', 'cycle', 'prefs', 'lists', 'infant']))).toEqual([
      'lists',
      'infant',
      'chores',
    ]);
  });

  it('property: every enabled module with a homeRow appears exactly once', () => {
    const all = [infant, pregnancy, chores, lists, fairshare];
    fc.assert(
      fc.property(fc.subarray(all), fc.array(fc.constantFrom('infant', 'lists', 'x', 'chores')), (on, order) => {
        const rows = ids(planHomeRows(on, order));
        expect([...rows].sort()).toEqual(ids(on).sort());
      }),
    );
  });
});

describe('moveHomeRow', () => {
  const order: ModuleId[] = ['infant', 'chores', 'lists'];

  it('moves a row and keeps the others in order', () => {
    expect(moveHomeRow(order, 0, 2)).toEqual(['chores', 'lists', 'infant']);
    expect(moveHomeRow(order, 2, 0)).toEqual(['lists', 'infant', 'chores']);
    expect(moveHomeRow(order, 1, 2)).toEqual(['infant', 'lists', 'chores']);
  });

  it('out of range or no move: unchanged', () => {
    expect(moveHomeRow(order, 1, 1)).toEqual(order);
    expect(moveHomeRow(order, 0, 3)).toEqual(order);
    expect(moveHomeRow(order, 5, 0)).toEqual(order);
  });
});

describe('pinnedModule and visiblePinnedTab', () => {
  const registry = [calendar, infant, chores, lists];
  type Case = { saved: string | null | undefined; on: ModuleId[]; pinned: ModuleId | null; tab: ModuleId | null };
  const cases: Case[] = [
    { saved: undefined, on: ['infant', 'chores'], pinned: 'infant', tab: 'infant' },
    { saved: undefined, on: ['chores'], pinned: null, tab: null },
    { saved: null, on: ['infant'], pinned: null, tab: null },
    { saved: 'chores', on: ['infant', 'chores'], pinned: 'chores', tab: 'chores' },
    { saved: 'chores', on: ['infant'], pinned: 'chores', tab: null },
    { saved: 'calendar', on: ['calendar'], pinned: null, tab: null },
    { saved: 'household', on: ['infant'], pinned: null, tab: null },
  ];

  it.each(cases)('saved $saved, on $on → pinned $pinned, tab $tab', ({ saved, on, pinned, tab }) => {
    const enabled = new Set(on);
    const result = pinnedModule(saved, registry, enabled);
    expect(result).toBe(pinned);
    expect(visiblePinnedTab(result, registry, enabled)?.id ?? null).toBe(tab);
  });
});

describe('planPin', () => {
  it('pinning another module swaps out the current one', () => {
    expect(planPin('infant', 'lists', true)).toEqual({ pinned: 'lists', replaced: 'infant' });
  });
  it('pinning into an empty slot replaces nothing', () => {
    expect(planPin(null, 'lists', true)).toEqual({ pinned: 'lists', replaced: null });
  });
  it('pinning the pinned module changes nothing', () => {
    expect(planPin('lists', 'lists', true)).toEqual({ pinned: 'lists', replaced: null });
  });
  it('unpinning empties the slot; unpinning another module keeps the pin', () => {
    expect(planPin('lists', 'lists', false)).toEqual({ pinned: null, replaced: null });
    expect(planPin('infant', 'lists', false)).toEqual({ pinned: 'infant', replaced: null });
  });
});
