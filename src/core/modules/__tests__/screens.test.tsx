// Smoke tests (R29) for the Phase 4 shell: each screen renders and its primary action calls the (mocked) repo.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import '@/core/i18n';
import { FixedClock, instant, timeZoneId } from '@/core/time';

import { ModulesContext, type ModulesValue } from '../context';
import { computeModuleStates, type ModuleSettingRow } from '../enablement';
import { usePresetStore } from '../presetStore';
import type { ModuleWrites } from '../repo';
import CalendarScreen from '../screens/CalendarScreen';
import HomeScreen from '../screens/HomeScreen';
import LifeStageScreen from '../screens/LifeStageScreen';
import ModuleDisabledScreen from '../screens/ModuleDisabledScreen';
import ModulesSettingsScreen from '../screens/ModulesSettingsScreen';
import TodayScreen from '../screens/TodayScreen';
import TrackScreen from '../screens/TrackScreen';
import { QuickLogButton, QuickLogSheet } from '../shell/QuickLogSheet';
import { useQuickLogStore } from '../shell/quickLogStore';
import type { ModuleContextBase, ModuleId, ModuleManifest, ModuleRegistry } from '../types';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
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
    nameKey: 'demo.name',
    descriptionKey: 'demo.description',
    icon: 'demo',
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

async function renderWith(v: ModulesValue, ui: React.ReactElement) {
  return render(<ModulesContext.Provider value={v}>{ui}</ModulesContext.Provider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  useQuickLogStore.setState({ open: false });
  usePresetStore.setState({ pendingPreset: null });
});

describe('Today', () => {
  it('shows 6 cards and the rest behind "Show more"', async () => {
    const widgets = Array.from({ length: 8 }, (_, i) => ({
      id: `w${i}`,
      Component: label(`card ${i}`),
      priority: () => i,
    }));
    await renderWith(
      value([manifest('demo', { todayWidgets: widgets })], [on('demo')]),
      <TodayScreen />,
    );
    expect(screen.getByText('card 7')).toBeTruthy();
    expect(screen.getByText('card 2')).toBeTruthy();
    expect(screen.queryByText('card 1')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Show 2 more' }));
    expect(screen.getByText('card 0')).toBeTruthy();
  });

  it('shows nothing from a module that is off', async () => {
    const widgets = [{ id: 'w', Component: label('demo card'), priority: () => 1 }];
    await renderWith(value([manifest('demo', { todayWidgets: widgets })], []), <TodayScreen />);
    expect(screen.queryByText('demo card')).toBeNull();
    expect(screen.getByText('Nothing for today yet')).toBeTruthy();
  });
});

describe('Track', () => {
  it('0 panels: an empty state', async () => {
    await renderWith(value([manifest('demo')], [on('demo')]), <TrackScreen />);
    expect(screen.getByText('Nothing to track yet')).toBeTruthy();
  });

  it('1 panel: the panel itself, no segments', async () => {
    const registry = [manifest('demo', { trackHub: { order: 1, Panel: label('demo panel') } })];
    await renderWith(value(registry, [on('demo')]), <TrackScreen />);
    expect(screen.getByText('demo panel')).toBeTruthy();
    expect(screen.queryByTestId('track-segments')).toBeNull();
  });

  it('several panels: a segmented control in order', async () => {
    const registry = [
      manifest('demo', {
        nameKey: 'demo.name',
        trackHub: { order: 2, Panel: label('demo panel') },
      }),
      manifest('infant', {
        nameKey: 'calendar.name',
        trackHub: { order: 1, Panel: label('infant panel') },
      }),
    ];
    await renderWith(value(registry, [on('demo'), on('infant')]), <TrackScreen />);
    expect(screen.getByText('infant panel')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Demo module' }));
    expect(screen.getByText('demo panel')).toBeTruthy();
  });
});

describe('Quick-Log', () => {
  const registry = [
    manifest('demo', {
      quickActions: [{ id: 'open', labelKey: 'demo.quickAction', icon: 'demo', href: '/demo' }],
    }),
  ];

  it('the "+" button is hidden without quick actions', async () => {
    await renderWith(value(registry, []), <QuickLogButton />);
    expect(screen.queryByTestId('quick-log-open')).toBeNull();
  });

  it('"+" opens the sheet, an action opens its screen and closes the sheet', async () => {
    await renderWith(
      value(registry, [on('demo')]),
      <>
        <QuickLogButton />
        <QuickLogSheet />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Log something' }));
    expect(useQuickLogStore.getState().open).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Demo' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/demo');
    expect(useQuickLogStore.getState().open).toBe(false);
  });
});

describe('Calendar', () => {
  it('lists items merged from enabled modules’ sources', async () => {
    const registry = [
      manifest('demo', {
        calendarSources: [
          {
            id: 's',
            useItems: (range) => [
              { id: 'x', moduleId: 'demo', title: 'From demo', date: range.from, allDay: true },
            ],
          },
        ],
      }),
    ];
    await renderWith(value(registry, [on('demo')]), <CalendarScreen />);
    expect(await screen.findByText('From demo')).toBeTruthy();
  });

  it('shows the empty state when no source has items', async () => {
    await renderWith(value([manifest('demo')], []), <CalendarScreen />);
    expect(screen.getByText('Nothing planned')).toBeTruthy();
  });
});

describe('Home', () => {
  it('renders the placeholder', async () => {
    await render(<HomeScreen />);
    expect(screen.getByText('Chores and lists')).toBeTruthy();
  });
});

describe('/module-disabled', () => {
  const needsChild = manifest('demo', {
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
    mockParams = { module: 'demo' };
    await renderWith(value([manifest('demo')], []), <ModuleDisabledScreen />);
    expect(screen.getByText('Demo module is off')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on' }));
    expect(writes.setEnabled).toHaveBeenCalledWith('demo', 'family', true);
  });

  it('hidden: "Show it again" removes the personal override', async () => {
    mockParams = { module: 'demo' };
    const rows = [
      on('demo'),
      { module_id: 'demo', family_id: null, user_id: 'user-1', enabled: false, hidden: true },
    ];
    await renderWith(value([manifest('demo')], rows), <ModuleDisabledScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Show it again' }));
    expect(writes.setHiddenForMe).toHaveBeenCalledWith('demo', false);
  });

  it('blocked: explains the requirement and links to the fix', async () => {
    mockParams = { module: 'demo' };
    await renderWith(value([needsChild], [on('demo')]), <ModuleDisabledScreen />);
    expect(screen.getByText('Demo module needs a child profile. Add a child first.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add a child' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/children/add');
  });

  it('on: offers to open it', async () => {
    mockParams = { module: 'demo' };
    await renderWith(value([manifest('demo')], [on('demo')]), <ModuleDisabledScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Open Demo module' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/demo');
  });

  it('unknown module: not found', async () => {
    mockParams = { module: 'nope' };
    await renderWith(value([manifest('demo')], []), <ModuleDisabledScreen />);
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
    manifest('demo'),
  ];

  it('toggles a family module and hides it for me', async () => {
    await renderWith(value(registry, [on('demo')]), <ModulesSettingsScreen />);
    expect(screen.getByText(/Always on/)).toBeTruthy();
    await fireEvent(screen.getByTestId('module-toggle-demo'), 'valueChange', false);
    expect(writes.setEnabled).toHaveBeenCalledWith('demo', 'family', false);
    await fireEvent(screen.getByTestId('module-hide-demo'), 'valueChange', true);
    expect(writes.setHiddenForMe).toHaveBeenCalledWith('demo', true);
  });

  it('a preset applies its switches in one go', async () => {
    await renderWith(value(registry, []), <ModulesSettingsScreen />);
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: 'New baby' }));
    });
    expect(writes.applyChanges).toHaveBeenCalledWith([
      { moduleId: 'demo', scope: 'family', enabled: false },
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
