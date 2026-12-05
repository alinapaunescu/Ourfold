// Smoke tests (R29) for the shell (Phase 4, D4): each screen renders and its primary action calls the (mocked) repo.
import { useStatus } from '@powersync/react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { i18n } from '@/core/i18n';
import { PrefsContext, type Prefs, type PrefsPatch } from '@/core/prefs';
import { FixedClock, instant, timeZoneId } from '@/core/time';

import { ModulesContext, type ModulesValue } from '../context';
import { computeModuleStates, type ModuleSettingRow } from '../enablement';
import { useHomeNotice } from '../pinning';
import { usePresetStore } from '../presetStore';
import type { ModuleWrites } from '../repo';
import HomeScreen from '../screens/HomeScreen';
import LifeStageScreen from '../screens/LifeStageScreen';
import ModuleDisabledScreen from '../screens/ModuleDisabledScreen';
import ModulesSettingsScreen from '../screens/ModulesSettingsScreen';
import TodayScreen from '../screens/TodayScreen';
import { pinnedTab } from '../shell/pinnedTab';
import { QuickLogButton, QuickLogSheet } from '../shell/QuickLogSheet';
import { useQuickLogStore } from '../shell/quickLogStore';
import type {
  ModuleContextBase,
  ModuleId,
  ModuleManifest,
  ModuleRegistry,
  TodayRank,
  TodayTier,
} from '../types';

// Test-only strings for the example module these tests register (kept out of en.json).
i18n.addResourceBundle(
  'en',
  'translation',
  {
    test: {
      name: 'Test module',
      description: 'A module for tests.',
      quickAction: 'Test action',
      baby: 'Test baby',
      chores: 'Test chores',
      lists: 'Test lists',
    },
  },
  true,
  true,
);

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => true,
}));

// The family boundary (PowerSync queries): Alex (this user) and Sam, with one child.
const mockMembers = [
  { id: 'm1', user_id: 'user-1', role: 'owner', display_name: 'Alex', color: '#3E8E7E' },
  { id: 'm2', user_id: 'sam', role: 'adult', display_name: 'Sam', color: '#607D8B' },
];
jest.mock('@/core/family/repo', () => ({
  useActiveFamily: () => ({ family: { id: 'family-1' }, isLoading: false }),
  useMembers: () => ({ rows: mockMembers, isLoading: false }),
  useChildren: () => ({ rows: [{ id: 'c1', name: 'Robin' }], isLoading: false }),
}));

const writes = {
  setEnabled: jest.fn<Promise<void>, Parameters<ModuleWrites['setEnabled']>>(async () => undefined),
  setHiddenForMe: jest.fn<Promise<void>, Parameters<ModuleWrites['setHiddenForMe']>>(
    async () => undefined,
  ),
  applyChanges: jest.fn<Promise<void>, Parameters<ModuleWrites['applyChanges']>>(
    async () => undefined,
  ),
};

const base: ModuleContextBase = {
  userId: 'user-1',
  familyId: 'family-1',
  children: [],
  clock: new FixedClock(instant('2027-03-14T10:00:00Z')),
  timeZone: timeZoneId('Europe/Bucharest'),
};

function label(text: string) {
  return function Label() {
    return <Text>{text}</Text>;
  };
}

function manifest(id: ModuleId, extra: Partial<ModuleManifest> = {}): ModuleManifest {
  return {
    id,
    nameKey: 'test.name',
    descriptionKey: 'test.description',
    icon: 'pregnancy',
    category: 'life-stage',
    scope: 'family',
    routeGroup: `/${id}`,
    tables: [],
    sensitive: false,
    ...extra,
  };
}

function value(
  registry: ModuleRegistry,
  rows: ModuleSettingRow[],
  ctx: Partial<ModuleContextBase> = {},
): ModulesValue {
  const full = { ...base, ...ctx };
  const states = computeModuleStates(rows, full, registry);
  const enabled = new Set(states.filter((s) => s.enabled).map((s) => s.id));
  return {
    registry,
    states,
    enabled,
    enabledManifests: registry.filter((m) => enabled.has(m.id)),
    ctx: { ...full, enabledModules: enabled },
    isLoading: false,
    writes,
  };
}

const on = (moduleId: string): ModuleSettingRow => ({
  module_id: moduleId,
  family_id: 'family-1',
  user_id: null,
  enabled: true,
  hidden: false,
});

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

// The person's prefs, held in the test so a write shows up on the next render (like the live query).
let mockPrefs: Prefs = {};
const setPrefs = jest.fn(async (patch: PrefsPatch) => {
  mockPrefs = { ...mockPrefs, ...patch };
});

function wrap(v: ModulesValue, ui: React.ReactElement) {
  return (
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={metrics}>
        <ModulesContext.Provider value={v}>
          <PrefsContext.Provider value={{ prefs: mockPrefs, isLoading: false, setPrefs }}>
            {ui}
          </PrefsContext.Provider>
        </ModulesContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

async function renderWith(v: ModulesValue, ui: React.ReactElement) {
  return render(wrap(v, ui));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  useQuickLogStore.setState({ open: false });
  usePresetStore.setState({ pendingPreset: null });
  useHomeNotice.setState({ notice: null });
  mockPrefs = {};
});

describe('Today', () => {
  const rank =
    (tier: TodayTier): (() => TodayRank) =>
    () => ({ tier });
  // The base clock is 12:00 in Bucharest (day). Morning is 08:30 there, night 23:30.
  const MORNING = { clock: new FixedClock(instant('2027-03-14T06:30:00Z')) };
  const NIGHT = { clock: new FixedClock(instant('2027-03-14T21:30:00Z')) };
  const cards = () => screen.queryAllByText(/card/).map((n) => n.props.children as string);
  const inStep = jest.mocked(useStatus).getMockImplementation();
  afterEach(() => {
    if (inStep) jest.mocked(useStatus).mockImplementation(inStep);
  });

  it('shows 6 cards and the rest behind "Show more"', async () => {
    const widgets = Array.from({ length: 8 }, (_, i) => ({
      id: `w${i}`,
      Component: label(`card ${i}`),
      priority: rank(3),
    }));
    await renderWith(
      value([manifest('pregnancy', { todayWidgets: widgets })], [on('pregnancy')]),
      <TodayScreen />,
    );
    expect(screen.getByText('card 0')).toBeTruthy();
    expect(screen.getByText('card 5')).toBeTruthy();
    expect(screen.queryByText('card 6')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Show 2 more' }));
    expect(screen.getByText('card 7')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Show less' }));
    expect(screen.queryByText('card 7')).toBeNull();
  });

  it('ranks a widget with a priority hook live, from what the hook returns', async () => {
    // A real hook over a store, like a module's query-backed hook: a change re-renders Today.
    const useRankStore = create<{ rank: TodayRank | null }>(() => ({ rank: { tier: 4 } }));
    const widgets = [
      { id: 'plain', Component: label('plain card'), priority: rank(3) },
      { id: 'hook', Component: label('hook card'), usePriority: () => useRankStore((s) => s.rank) },
    ];
    await renderWith(
      value([manifest('pregnancy', { todayWidgets: widgets })], [on('pregnancy')]),
      <TodayScreen />,
    );
    expect(cards()).toEqual(['plain card', 'hook card']);
    await act(async () => useRankStore.setState({ rank: { tier: 1 } }));
    expect(cards()).toEqual(['hook card', 'plain card']);
    await act(async () => useRankStore.setState({ rank: null }));
    expect(screen.queryByText('hook card')).toBeNull();
  });

  it('shows nothing from a module that is off', async () => {
    const widgets = [{ id: 'w', Component: label('pregnancy card'), priority: rank(1) }];
    await renderWith(
      value([manifest('pregnancy', { todayWidgets: widgets })], []),
      <TodayScreen />,
    );
    expect(screen.queryByText('pregnancy card')).toBeNull();
    expect(screen.getByText('Nothing for today yet')).toBeTruthy();
  });

  it('greets by name with the date, and the "+" is in the header', async () => {
    const registry = [
      manifest('pregnancy', {
        todayWidgets: [{ id: 'w', Component: label('a card'), priority: rank(3) }],
        quickActions: [
          { id: 'open', labelKey: 'test.quickAction', icon: 'pregnancy', href: '/pregnancy' },
        ],
      }),
    ];
    await renderWith(value(registry, [on('pregnancy')]), <TodayScreen />);
    expect(screen.getByText('Good afternoon, Alex')).toBeTruthy();
    expect(screen.getByText('Sunday, March 14')).toBeTruthy();
    expect(screen.getByTestId('quick-log-open')).toBeTruthy();
    expect(screen.queryByTestId('today-plan')).toBeNull();
  });

  it('in the morning, says how many things today and how many are yours', async () => {
    const widgets = [
      { id: 'a', Component: label('mine card'), priority: rank(2) },
      { id: 'b', Component: label('mine 2 card'), priority: rank(2) },
      { id: 'c', Component: label('next card'), priority: rank(3) },
    ];
    await renderWith(
      value([manifest('pregnancy', { todayWidgets: widgets })], [on('pregnancy')], MORNING),
      <TodayScreen />,
    );
    expect(screen.getByText('Good morning, Alex')).toBeTruthy();
    expect(screen.getByTestId('today-plan')).toHaveTextContent('3 things today, 2 for you');
  });

  it('is quiet when nothing is live or needs you, and still shows the next thing', async () => {
    const widgets = [{ id: 'next', Component: label('next card'), priority: rank(3) }];
    await renderWith(
      value([manifest('pregnancy', { todayWidgets: widgets })], [on('pregnancy')]),
      <TodayScreen />,
    );
    expect(screen.getByText('Nothing needs you right now')).toBeTruthy();
    expect(screen.getByText('next card')).toBeTruthy();
  });

  it('is not quiet with a card that needs you', async () => {
    const widgets = [{ id: 'mine', Component: label('mine card'), priority: rank(2) }];
    await renderWith(
      value([manifest('pregnancy', { todayWidgets: widgets })], [on('pregnancy')]),
      <TodayScreen />,
    );
    expect(screen.queryByTestId('today-quiet')).toBeNull();
  });

  it('at night shows only the night cards, on the night colours', async () => {
    const widgets = [
      { id: 'baby', Component: label('baby card'), priority: rank(3), night: 'always' as const },
      { id: 'chores', Component: label('chores card'), priority: rank(2) },
    ];
    await renderWith(
      value([manifest('pregnancy', { todayWidgets: widgets })], [on('pregnancy')], NIGHT),
      <TodayScreen />,
    );
    expect(screen.getByTestId('today-screen-night')).toBeTruthy();
    expect(screen.getByText('Tonight')).toBeTruthy();
    expect(cards()).toEqual(['baby card']);
    expect(screen.queryByTestId('today-quiet')).toBeNull();
  });

  it('at night without night cards is calm, with the first thing tomorrow', async () => {
    const widgets = [
      { id: 'next', Component: label('next card'), priority: rank(4), night: 'calm' as const },
      { id: 'chores', Component: label('chores card'), priority: rank(2) },
    ];
    await renderWith(
      value([manifest('pregnancy', { todayWidgets: widgets })], [on('pregnancy')], NIGHT),
      <TodayScreen />,
    );
    expect(screen.getByText('Nothing needs you tonight')).toBeTruthy();
    expect(cards()).toEqual(['next card']);
  });

  it.each([
    [
      { hasSynced: false, connected: false, connecting: true },
      'Getting your family\u2019s things…',
    ],
    [
      { hasSynced: true, connected: false, connecting: false },
      'Saved on this phone. It will sync when you\u2019re back online.',
    ],
  ])('shows the sync line %o', async (status, line) => {
    jest.mocked(useStatus).mockReturnValue({
      uploading: false,
      downloading: false,
      ...status,
    } as unknown as ReturnType<typeof useStatus>);
    await renderWith(value([manifest('pregnancy')], [on('pregnancy')]), <TodayScreen />);
    expect(screen.getByTestId('today-sync-line')).toHaveTextContent(line);
  });

  it('shows no sync line while everything is in step', async () => {
    await renderWith(value([manifest('pregnancy')], [on('pregnancy')]), <TodayScreen />);
    expect(screen.queryByTestId('today-sync-line')).toBeNull();
  });

  it('when the partner turns a module off, its cards go and one line says so', async () => {
    const registry = [
      manifest('pregnancy', {
        todayWidgets: [{ id: 'w', Component: label('a card'), priority: rank(3) }],
      }),
    ];
    const result = await renderWith(value(registry, [on('pregnancy')]), <TodayScreen />);
    expect(screen.getByText('a card')).toBeTruthy();
    await result.rerender(wrap(value(registry, []), <TodayScreen />));
    // The card fades out where it was, then goes.
    expect(screen.getByTestId('today-widget-pregnancy:w')).toBeTruthy();
    expect(screen.getByTestId('today-notice')).toHaveTextContent('Sam turned off Test module.');
    await waitFor(() => expect(screen.queryByText('a card')).toBeNull());
  });
});

describe('Quick-Log', () => {
  const registry = [
    manifest('pregnancy', {
      quickActions: [
        { id: 'open', labelKey: 'test.quickAction', icon: 'pregnancy', href: '/pregnancy' },
      ],
    }),
  ];

  it('the "+" button is hidden without quick actions', async () => {
    await renderWith(value(registry, []), <QuickLogButton />);
    expect(screen.queryByTestId('quick-log-open')).toBeNull();
  });

  it('"+" opens the sheet, an action opens its screen and closes the sheet', async () => {
    await renderWith(
      value(registry, [on('pregnancy')]),
      <>
        <QuickLogButton />
        <QuickLogSheet />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Log something' }));
    expect(useQuickLogStore.getState().open).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Test action' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/pregnancy');
    expect(useQuickLogStore.getState().open).toBe(false);
  });
});

describe('/module-disabled', () => {
  const needsChild = manifest('pregnancy', {
    requirement: (ctx) =>
      ctx.children.length > 0
        ? { ok: true }
        : {
            ok: false,
            reasonKey: 'modules.requirement.needsChild',
            fixHref: '/children/add',
            fixLabelKey: 'children.add',
          },
  });

  it('off: "Turn on" switches the family module on', async () => {
    mockParams = { module: 'pregnancy' };
    await renderWith(value([manifest('pregnancy')], []), <ModuleDisabledScreen />);
    expect(screen.getByText('Test module is off')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on' }));
    expect(writes.setEnabled).toHaveBeenCalledWith('pregnancy', 'family', true);
  });

  it('hidden: "Show it again" removes the personal override', async () => {
    mockParams = { module: 'pregnancy' };
    const rows = [
      on('pregnancy'),
      { module_id: 'pregnancy', family_id: null, user_id: 'user-1', enabled: false, hidden: true },
    ];
    await renderWith(value([manifest('pregnancy')], rows), <ModuleDisabledScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Show it again' }));
    expect(writes.setHiddenForMe).toHaveBeenCalledWith('pregnancy', false);
  });

  it('blocked: explains the requirement and links to the fix', async () => {
    mockParams = { module: 'pregnancy' };
    await renderWith(value([needsChild], [on('pregnancy')]), <ModuleDisabledScreen />);
    expect(screen.getByText('Test module needs a child profile. Add a child first.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add a child' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/children/add');
  });

  it('on: offers to open it', async () => {
    mockParams = { module: 'pregnancy' };
    await renderWith(value([manifest('pregnancy')], [on('pregnancy')]), <ModuleDisabledScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Open Test module' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/pregnancy');
  });

  it('unknown module: not found', async () => {
    mockParams = { module: 'nope' };
    await renderWith(value([manifest('pregnancy')], []), <ModuleDisabledScreen />);
    expect(screen.getByText('Page not found')).toBeTruthy();
  });
});

describe('Settings → Life stage & modules', () => {
  const registry = [
    manifest('calendar', {
      scope: 'always-on',
      nameKey: 'calendar.name',
      descriptionKey: 'calendar.description',
    }),
    manifest('pregnancy'),
  ];

  it('toggles a family module and hides it for me', async () => {
    await renderWith(value(registry, [on('pregnancy')]), <ModulesSettingsScreen />);
    expect(screen.getByText(/Always on/)).toBeTruthy();
    await fireEvent(screen.getByTestId('module-toggle-pregnancy'), 'valueChange', false);
    expect(writes.setEnabled).toHaveBeenCalledWith('pregnancy', 'family', false);
    await fireEvent(screen.getByTestId('module-hide-pregnancy'), 'valueChange', true);
    expect(writes.setHiddenForMe).toHaveBeenCalledWith('pregnancy', true);
  });

  it('a preset applies its switches in one go', async () => {
    await renderWith(value(registry, []), <ModulesSettingsScreen />);
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: 'New baby' }));
    });
    expect(writes.applyChanges).toHaveBeenCalledWith([
      { moduleId: 'pregnancy', scope: 'family', enabled: false },
    ]);
    expect(await screen.findByText('Done. Your family’s phones update in a moment.')).toBeTruthy();
  });
});

describe('Onboarding → life stage', () => {
  it('keeps the chosen preset and continues to creating the family', async () => {
    await render(<LifeStageScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Expecting' }));
    expect(usePresetStore.getState().pendingPreset).toBe('expecting');
    expect(mockRouter.push).toHaveBeenCalledWith('/create-family');
  });
});

// --- D4: Home, pinning, the pinned tab ------------------------------------------------------------------------

function pinnable(
  id: ModuleId,
  tab: 'baby' | 'chores' | 'lists',
  line: string | null,
): ModuleManifest {
  return manifest(id, {
    nameKey: `test.${tab}`,
    category: id === 'infant' ? 'life-stage' : 'household',
    routeGroup: `/${id}-stack`,
    homeRow: { order: 0, useLine: () => line },
    tab: { pinnable: true, route: `/(tabs)/${tab}` },
  });
}

const calendar = manifest('calendar', {
  scope: 'always-on',
  nameKey: 'calendar.name',
  descriptionKey: 'calendar.description',
});
const infant = pinnable('infant', 'baby', 'Fed 2 hours ago');
const chores = pinnable('chores', 'chores', '2 today');
const lists = pinnable('lists', 'lists', null);

describe('Home', () => {
  const registry = [calendar, lists, chores, infant];

  it('one row per module that is on, life stage first; the pinned one opens its tab', async () => {
    await renderWith(value(registry, [on('infant'), on('chores'), on('lists')]), <HomeScreen />);
    expect(screen.getByTestId('home-header')).toHaveTextContent(/Alex, Sam and Robin/);
    const rows = screen.getAllByTestId(/^home-row-/).map((r) => r.props.testID as string);
    expect(rows).toEqual(['home-row-infant', 'home-row-chores', 'home-row-lists']);
    expect(screen.getByTestId('home-row-infant')).toHaveTextContent(
      'Test babyIn your tab barFed 2 hours ago',
    );
    expect(screen.getByTestId('home-row-chores')).not.toHaveTextContent(/In your tab bar/);

    await fireEvent.press(screen.getByTestId('home-row-infant'));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/(tabs)/baby');
    await fireEvent.press(screen.getByTestId('home-row-chores'));
    expect(mockRouter.push).toHaveBeenCalledWith('/chores-stack');
  });

  it('follows the saved order; modules it does not mention follow in the default order', async () => {
    mockPrefs = { homeOrder: ['lists', 'gone'], pinned: 'chores' };
    await renderWith(value(registry, [on('infant'), on('chores'), on('lists')]), <HomeScreen />);
    const rows = screen.getAllByTestId(/^home-row-/).map((r) => r.props.testID as string);
    expect(rows).toEqual(['home-row-lists', 'home-row-infant', 'home-row-chores']);
    expect(screen.getByTestId('home-row-chores')).toHaveTextContent(/In your tab bar/);
  });

  it('Edit reorders with Move down and saves the order for this person', async () => {
    await renderWith(value(registry, [on('infant'), on('chores')]), <HomeScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Change the order' }));
    await fireEvent(screen.getByTestId('home-order-handle-infant'), 'accessibilityAction', {
      nativeEvent: { actionName: 'moveDown' },
    });
    expect(setPrefs).toHaveBeenCalledWith({ homeOrder: ['chores', 'infant'] });
  });

  it('is never empty: "Add or remove modules" opens Settings › Modules', async () => {
    await renderWith(value(registry, []), <HomeScreen />);
    expect(screen.queryAllByTestId(/^home-row-/)).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Add or remove modules' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings/modules');
  });

  it('shows the quiet line once', async () => {
    useHomeNotice.setState({ notice: 'Sam turned off Test lists.' });
    await renderWith(value(registry, []), <HomeScreen />);
    expect(screen.getByTestId('home-notice')).toHaveTextContent('Sam turned off Test lists.');
  });
});

describe('Settings → Modules: the tab bar', () => {
  const registry = [calendar, infant, lists];

  it('pinning Lists swaps out Baby, says so, and Undo puts Baby back', async () => {
    await renderWith(value(registry, [on('infant'), on('lists')]), <ModulesSettingsScreen />);
    expect(screen.getByTestId('module-pin-infant').props.value).toBe(true);
    expect(screen.getByTestId('module-pin-lists').props.value).toBe(false);
    await act(async () => {
      fireEvent(screen.getByTestId('module-pin-lists'), 'valueChange', true);
    });
    expect(setPrefs).toHaveBeenLastCalledWith({ pinned: 'lists' });
    expect(await screen.findByText('Test lists replaced Test baby in the tab bar.')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId('undo-toast-undo'));
    });
    expect(setPrefs).toHaveBeenLastCalledWith({ pinned: 'infant' });
  });

  it('a module that is off has no tab-bar switch', async () => {
    await renderWith(value(registry, [on('infant')]), <ModulesSettingsScreen />);
    expect(screen.queryByTestId('module-pin-lists')).toBeNull();
  });
});

describe('pinned tab', () => {
  const ListsTab = pinnedTab('lists', label('lists screen'));

  it('shows the module while it is on', async () => {
    await renderWith(value([lists], [on('lists')]), <ListsTab />);
    expect(screen.getByText('lists screen')).toBeTruthy();
  });

  it('shows nothing while it is off (the tab layout moves to Home)', async () => {
    await renderWith(value([lists], []), <ListsTab />);
    expect(screen.queryByText('lists screen')).toBeNull();
  });

  it('shows the module while the module settings load', async () => {
    await renderWith({ ...value([lists], []), isLoading: true }, <ListsTab />);
    expect(screen.getByText('lists screen')).toBeTruthy();
  });
});
