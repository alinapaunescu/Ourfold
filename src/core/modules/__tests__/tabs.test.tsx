// The tab shell (D4): Home · Calendar · Today · [pinned] · Settings. Every tab is always declared, in a fixed order;
// a pinnable module's tab is hidden with href: null unless this person pinned it and it is on. When the open pinned
// tab's module is switched off, the layout moves to Home with one quiet line.
import { render, type RenderResult } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { i18n } from '@/core/i18n';
import { PrefsContext, type Prefs } from '@/core/prefs';
import { FixedClock, instant, timeZoneId } from '@/core/time';
import { palette } from '@/ui';

import { ModulesContext, type ModulesValue } from '../context';
import { computeModuleStates, type ModuleSettingRow } from '../enablement';
import { useHomeNotice } from '../pinning';
import AppTabs, { unstable_settings } from '../shell/AppTabs';
import type { ModuleId, ModuleManifest, PinnedTabRoute } from '../types';

type ScreenProps = { name: string; options: { title?: string; href?: null } };
// Test-only strings for the example modules these tests register (kept out of en.json).
i18n.addResourceBundle(
  'en',
  'translation',
  {
    test: {
      baby: 'Test baby',
      chores: 'Test chores',
      lists: 'Test lists',
      description: 'A module for tests.',
    },
  },
  true,
  true,
);

const mockScreens: ScreenProps[] = [];
const mockNavigate = jest.fn();
let mockPathname = '/today';
let mockTabOptions: Record<string, unknown> = {};
jest.mock('expo-router', () => {
  function Tabs({
    children,
    screenOptions,
  }: {
    children: unknown;
    screenOptions: Record<string, unknown>;
  }) {
    mockTabOptions = screenOptions;
    return children;
  }
  Tabs.Screen = function Screen(props: ScreenProps) {
    mockScreens.push(props);
    return null;
  };
  return {
    Tabs,
    useRouter: () => ({ push: jest.fn(), navigate: mockNavigate }),
    usePathname: () => mockPathname,
    useIsFocused: () => true,
  };
});
// The family boundary (PowerSync queries): this user and one partner, Sam.
jest.mock('@/core/family/repo', () => ({
  useActiveFamily: () => ({ family: { id: 'f' }, isLoading: false }),
  useMembers: () => ({
    rows: [
      { id: 'm1', user_id: 'u', role: 'owner', display_name: 'Alex', color: '#3E8E7E' },
      { id: 'm2', user_id: 'sam', role: 'adult', display_name: 'Sam', color: '#607D8B' },
    ],
    isLoading: false,
  }),
}));

function pinnable(id: ModuleId, route: PinnedTabRoute, nameKey: string): ModuleManifest {
  return {
    id,
    nameKey,
    descriptionKey: 'test.description',
    icon: 'baby',
    category: id === 'infant' ? 'life-stage' : 'household',
    scope: 'family',
    routeGroup: `/${id}`,
    tables: [],
    sensitive: false,
    tab: { pinnable: true, route },
  };
}

const registry = [
  pinnable('infant', '/(tabs)/baby', 'test.baby'),
  pinnable('chores', '/(tabs)/chores', 'test.chores'),
  pinnable('lists', '/(tabs)/lists', 'test.lists'),
];

const on = (moduleId: string): ModuleSettingRow => ({
  module_id: moduleId,
  family_id: 'f',
  user_id: null,
  enabled: true,
  hidden: false,
});

function tree(
  rows: ModuleSettingRow[],
  prefs: Prefs = {},
  now = '2027-03-14T10:00:00Z',
): ReactElement {
  const base = {
    userId: 'u',
    familyId: 'f',
    children: [],
    clock: new FixedClock(instant(now)),
    timeZone: timeZoneId('UTC'),
  };
  const states = computeModuleStates(rows, base, registry);
  const enabled = new Set(states.filter((s) => s.enabled).map((s) => s.id));
  const value: ModulesValue = {
    registry,
    states,
    enabled,
    enabledManifests: registry.filter((m) => enabled.has(m.id)),
    ctx: { ...base, enabledModules: enabled },
    isLoading: false,
    writes: { setEnabled: jest.fn(), setHiddenForMe: jest.fn(), applyChanges: jest.fn() },
  };
  return (
    <ModulesContext.Provider value={value}>
      <PrefsContext.Provider value={{ prefs, isLoading: false, setPrefs: jest.fn() }}>
        <AppTabs />
      </PrefsContext.Provider>
    </ModulesContext.Provider>
  );
}

async function renderTabs(rows: ModuleSettingRow[], prefs: Prefs = {}, now?: string) {
  mockScreens.length = 0;
  await render(tree(rows, prefs, now));
  return Object.fromEntries(mockScreens.map((s) => [s.name, s.options]));
}

beforeEach(() => {
  mockNavigate.mockClear();
  mockPathname = '/today';
  useHomeNotice.setState({ notice: null });
});

const shown = (tabs: Record<string, { href?: null }>) =>
  Object.entries(tabs)
    .filter(([, options]) => !('href' in options))
    .map(([name]) => name);

it('declares every tab in a fixed order and opens on Today', async () => {
  const tabs = await renderTabs([]);
  expect(Object.keys(tabs)).toEqual([
    'home',
    'calendar',
    'today',
    'baby',
    'chores',
    'lists',
    'settings',
  ]);
  expect(shown(tabs)).toEqual(['home', 'calendar', 'today', 'settings']);
  expect(unstable_settings.anchor).toBe('today');
});

// G5: no white surfaces at night. Today goes dark from 22:00 (D5), and so does the bar under it.
describe('the tab bar at night', () => {
  const NIGHT = '2027-03-14T23:00:00Z';

  it('takes the night colours while Today is open at night', async () => {
    await renderTabs([], {}, NIGHT);
    expect(mockTabOptions).toMatchObject({
      tabBarStyle: {
        backgroundColor: palette.night.background,
        borderTopColor: palette.night.border,
      },
      tabBarActiveTintColor: palette.night.primary,
    });
  });

  it('keeps the usual colours on another tab at night, and on Today by day', async () => {
    mockPathname = '/home';
    await renderTabs([], {}, NIGHT);
    expect(mockTabOptions).not.toHaveProperty('tabBarStyle');
    mockPathname = '/today';
    await renderTabs([]);
    expect(mockTabOptions).not.toHaveProperty('tabBarStyle');
    expect(mockTabOptions).toMatchObject({ tabBarActiveTintColor: palette.light.primary });
  });
});

it('pins Baby by default while it is on', async () => {
  const tabs = await renderTabs([on('infant'), on('chores')]);
  expect(shown(tabs)).toEqual(['home', 'calendar', 'today', 'baby', 'settings']);
  expect(tabs.baby?.title).toBe('Test baby');
});

it('no default pin when Baby is off', async () => {
  expect(shown(await renderTabs([on('chores'), on('lists')]))).toEqual([
    'home',
    'calendar',
    'today',
    'settings',
  ]);
});

// pinned × on: the tab shows only when both hold; at most one module tab ever shows.
const cases: { pinned: string | null; rows: string[]; tab: string | null }[] = [
  { pinned: 'chores', rows: ['infant', 'chores'], tab: 'chores' },
  { pinned: 'chores', rows: ['infant'], tab: null },
  { pinned: 'lists', rows: ['infant', 'chores', 'lists'], tab: 'lists' },
  { pinned: null, rows: ['infant', 'chores', 'lists'], tab: null },
  { pinned: 'calendar', rows: ['infant'], tab: null },
  { pinned: 'nonsense', rows: ['infant'], tab: null },
];

it.each(cases)('pinned $pinned with $rows on → $tab', async ({ pinned, rows, tab }) => {
  const tabs = await renderTabs(rows.map(on), { pinned });
  expect(shown(tabs)).toEqual(['home', 'calendar', 'today', ...(tab ? [tab] : []), 'settings']);
});

describe('the open pinned tab is switched off', () => {
  async function switchOff(
    from: { rows: string[]; prefs: Prefs; path: string },
    to: { rows: string[]; prefs?: Prefs },
  ) {
    mockPathname = from.path;
    const view: RenderResult = await render(tree(from.rows.map(on), from.prefs));
    await view.rerender(tree(to.rows.map(on), to.prefs ?? from.prefs));
  }

  it('by the partner, while it is open: moves to Home with one quiet line', async () => {
    await switchOff(
      { rows: ['chores', 'lists'], prefs: { pinned: 'lists' }, path: '/lists' },
      { rows: ['chores'] },
    );
    expect(mockNavigate).toHaveBeenCalledWith('/home');
    expect(useHomeNotice.getState().notice).toBe('Sam turned off Test lists.');
  });

  it('while another tab is open: nothing moves', async () => {
    await switchOff(
      { rows: ['chores', 'lists'], prefs: { pinned: 'lists' }, path: '/calendar' },
      { rows: ['chores'] },
    );
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(useHomeNotice.getState().notice).toBeNull();
  });

  it('pinning another module is not "switched off"', async () => {
    await switchOff(
      { rows: ['chores', 'lists'], prefs: { pinned: 'lists' }, path: '/lists' },
      { rows: ['chores', 'lists'], prefs: { pinned: 'chores' } },
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
