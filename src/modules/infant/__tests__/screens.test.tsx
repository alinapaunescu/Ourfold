// Smoke tests (R29) for the Infant screens and contributions. Only the boundaries are doubles (R30): PowerSync
// (query results by table, recorded writes) and the router. The repo, logic and components are the real ones.
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { events } from '@/core/events';
import { ModulesContext, type ModulesValue } from '@/core/modules/context';
import type { ChildSummary, ModuleContext } from '@/core/modules';
import { calendarDate, FixedClock, instant, timeZoneId } from '@/core/time';

import { useChildStore } from '../components/childStore';
import { InfantPanel } from '../components/InfantPanel';
import {
  BabyCard,
  babyRank,
  RunningTimersCard,
  useRunningRank,
} from '../components/TodayCards';
import { infantManifest } from '../manifest';
import ChartsScreen from '../screens/ChartsScreen';
import EntryEditorScreen from '../screens/EntryEditorScreen';
import GrowthScreen from '../screens/GrowthScreen';
import HistoryScreen from '../screens/HistoryScreen';
import InfantScreen from '../screens/InfantScreen';
import MeasurementEditorScreen from '../screens/MeasurementEditorScreen';
import MedicineScreen from '../screens/MedicineScreen';
import NoteEditorScreen from '../screens/NoteEditorScreen';
import NotesScreen from '../screens/NotesScreen';
import NightLookScreen from '../screens/NightLookScreen';
import { useMyStops } from '../components/myStops';
import { useNoteUndo } from '../components/noteUndo';

// --- boundaries -------------------------------------------------------------------------------------------

type Rows = { care: Record<string, unknown>[]; growth: unknown[]; members: unknown[]; notes: Record<string, unknown>[] };
let mockRows: Rows;
const mockCalls: { sql: string; params: unknown[] }[] = [];

function mockRecord(sql: string, params: unknown[] = []) {
  mockCalls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
  return Promise.resolve({});
}

function mockRowsFor(sql: string, params: unknown[]): unknown[] {
  if (sql.includes('FROM care_events')) {
    if (sql.includes('family_id = ? AND ended_at IS NULL')) return mockRows.care.filter((r) => r.ended_at === null);
    if (sql.includes('WHERE id = ?')) return mockRows.care.filter((r) => r.id === params[0]);
    return mockRows.care.filter((r) => params.includes(r.child_id));
  }
  if (sql.includes('FROM child_notes')) {
    if (sql.includes('n.id = ?')) return mockRows.notes.filter((r) => r.id === params[0]);
    return mockRows.notes.filter((r) => r.child_id === params[0] && (!sql.includes('n.pinned = 1') || r.pinned === 1));
  }
  if (sql.includes('FROM growth_measurements')) return mockRows.growth;
  if (sql.includes('FROM family_members')) return mockRows.members;
  return [];
}

jest.mock('@powersync/react', () => {
  const tx = {
    execute: (sql: string, params?: unknown[]) => mockRecord(sql, params),
    getAll: async (sql: string, params?: unknown[]) => {
      await mockRecord(sql, params);
      return [];
    },
  };
  const db = {
    execute: (sql: string, params?: unknown[]) => mockRecord(sql, params),
    writeTransaction: async (callback: (t: typeof tx) => Promise<unknown>) => callback(tx),
  };
  return {
    useQuery: (sql: string, params: unknown[] = []) => ({
      data: mockRowsFor(sql, params),
      isLoading: false,
      error: undefined,
    }),
    usePowerSync: () => db,
  };
});

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
const mockSetOptions = jest.fn();
const mockNavigation = { getParent: () => ({ setOptions: mockSetOptions }) };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => true,
  useNavigation: () => mockNavigation,
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(effect, [effect]);
  },
}));

// --- fixtures ---------------------------------------------------------------------------------------------

const BUCHAREST = timeZoneId('Europe/Bucharest');
const clock = new FixedClock(instant('2026-12-01T10:00:00Z')); // 12:00 in Bucharest
const ADA: ChildSummary = { id: 'ada', name: 'Ada', birthDate: calendarDate('2026-10-01'), dueDate: null };
const BEN: ChildSummary = { id: 'ben', name: 'Ben', birthDate: calendarDate('2026-10-01'), dueDate: null };

function context(children: ChildSummary[]): ModulesValue {
  return {
    registry: [infantManifest],
    states: [],
    enabled: new Set(['infant']),
    enabledManifests: [infantManifest],
    ctx: {
      userId: 'alina',
      familyId: 'fam',
      children,
      clock,
      timeZone: BUCHAREST,
      enabledModules: new Set(['infant']),
    },
    isLoading: false,
    writes: { setEnabled: jest.fn(), setHiddenForMe: jest.fn(), applyChanges: jest.fn() },
  };
}
let ctxValue = context([ADA]);

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={metrics}>
        <ModulesContext.Provider value={ctxValue}>{children}</ModulesContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
const show = (ui: ReactElement) => render(ui, { wrapper: Wrapper });

function careRow(
  id: string,
  type: string,
  startedAt: string,
  endedAt: string | null,
  data: object,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    child_id: 'ada',
    type,
    started_at: startedAt,
    ended_at: endedAt,
    logged_tz: 'Europe/Bucharest',
    data: JSON.stringify(data),
    logged_by: 'alina',
    edited_at: null,
    ...extra,
  };
}

const writes = (prefix: string) => mockCalls.filter((c) => c.sql.startsWith(prefix));

beforeEach(() => {
  mockRows = { care: [], growth: [], members: [], notes: [] };
  useNoteUndo.setState({ pending: null });
  mockCalls.length = 0;
  mockParams = {};
  mockRouter.push.mockClear();
  mockRouter.back.mockClear();
  ctxValue = context([ADA]);
  useChildStore.setState({ selectedChildId: null, logForAll: false, nightShownAt: null });
  useMyStops.setState({ ids: new Set() });
  mockSetOptions.mockClear();
});

// --- manifest ---------------------------------------------------------------------------------------------

describe('manifest', () => {
  const base: Omit<ModuleContext, 'enabledModules' | 'children'> = {
    userId: 'u',
    familyId: 'f',
    clock,
    timeZone: BUCHAREST,
  };

  it('needs a child with a birth date, and points to the fix', async () => {
    const requirement = infantManifest.requirement;
    expect(requirement?.({ ...base, children: [ADA] })).toEqual({ ok: true });
    expect(
      requirement?.({ ...base, children: [{ ...ADA, birthDate: null, dueDate: calendarDate('2027-01-01') }] }),
    ).toEqual({
      ok: false,
      reasonKey: 'infant.requirement.noBirthDate',
      fixHref: '/children/ada',
      fixLabelKey: 'infant.requirement.addBirthDate',
    });
    expect(requirement?.({ ...base, children: [] })).toMatchObject({ fixHref: '/children/add' });
  });

  it('ranks the baby card coming up (tier 3) with a baby, and the running card live (tier 1) only while a timer runs', async () => {
    const ctx = { ...base, children: [ADA], enabledModules: new Set(['infant' as const]) };
    expect(babyRank(ctx)).toEqual({ tier: 3 });
    expect(babyRank({ ...ctx, children: [] })).toBeNull();
    const idle = await renderHook(() => useRunningRank(ctx), { wrapper: Wrapper });
    expect(idle.result.current).toBeNull();
    mockRows.care = [careRow('s', 'sleep', '2026-12-01T09:00:00Z', null, {})];
    const running = await renderHook(() => useRunningRank(ctx), { wrapper: Wrapper });
    expect(running.result.current).toEqual({ tier: 1 });
  });
});

// --- Today cards and the quick log ---------------------------------------------------------------------------

describe('baby card (quick log)', () => {
  it('logs a diaper in two taps, emits the event, and Undo deletes it', async () => {
    const logged = jest.fn();
    const off = events.on('infant.careEventLogged', logged);
    await show(<BabyCard />);
    expect(screen.getByText('Ada')).toBeTruthy();
    expect(screen.getByText('No feed logged yet')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('quick-diaper'));
    await fireEvent.press(screen.getByTestId('quick-diaper-wet'));
    const [insert] = writes('INSERT INTO care_events');
    expect(insert?.params.slice(2, 4)).toEqual(['ada', 'diaper']);
    expect(insert?.params[7]).toBe('{"kind":"wet"}');
    expect(logged).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'infant.careEventLogged', childId: 'ada', careType: 'diaper' }),
    );
    expect(screen.getByText('Diaper · Wet logged')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('infant-undo'));
    expect(writes('UPDATE care_events SET deleted_at')).toHaveLength(1);
    off();
  });

  it('starts a feed timer in one tap and suggests the other side after the last feed', async () => {
    mockRows.care = [
      careRow('f1', 'breastfeed', '2026-12-01T07:00:00Z', '2026-12-01T07:15:00Z', { side: 'right' }),
    ];
    await show(<BabyCard />);
    expect(screen.getByText('Last feed 3 h ago')).toBeTruthy();
    expect(screen.getByText('Last side: Right')).toBeTruthy();
    expect(screen.getByText('Next side')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('quick-feed-left'));
    const [insert] = writes('INSERT INTO care_events');
    expect(insert?.params.slice(3, 6)).toEqual(['breastfeed', clock.now(), null]);
    expect(JSON.parse(String(insert?.params[7]))).toEqual({
      side: 'left',
      switches: [{ side: 'left', at: clock.now() }],
    });
    expect(screen.getByText('Breastfeed started')).toBeTruthy();
  });

  it('turns Sleep into Woke up while a sleep runs, and stops it', async () => {
    mockRows.care = [careRow('s1', 'sleep', '2026-12-01T09:00:00Z', null, {})];
    await show(<BabyCard />);
    expect(screen.getByText('Asleep for 1 h')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('quick-wake'));
    expect(writes('UPDATE care_events SET ended_at')[0]?.params).toEqual([clock.now(), '{}', 'alina', 's1']);
  });

  it('logs for both babies when "log for both" is on', async () => {
    ctxValue = context([ADA, BEN]);
    await show(<BabyCard />);
    await fireEvent(screen.getByTestId('infant-log-for-all'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('quick-diaper'));
    await fireEvent.press(screen.getByTestId('quick-diaper-dirty'));
    expect(writes('INSERT INTO care_events').map((c) => c.params[2])).toEqual(['ada', 'ben']);
    expect(screen.getByText('Diaper · Dirty logged for Ada and Ben')).toBeTruthy();
  });

  it('switches the baby shown', async () => {
    ctxValue = context([ADA, BEN]);
    await show(<BabyCard />);
    await fireEvent.press(screen.getByText('Ben'));
    expect(useChildStore.getState().selectedChildId).toBe('ben');
  });
});

describe('running timers card', () => {
  it('shows the elapsed time from started_at, switches side and stops', async () => {
    mockRows.care = [
      careRow('f1', 'breastfeed', '2026-12-01T09:40:00Z', null, {
        side: 'left',
        switches: [{ side: 'left', at: '2026-12-01T09:40:00Z' }],
      }),
    ];
    await show(<RunningTimersCard />);
    expect(screen.getByTestId('timer-elapsed-f1')).toHaveTextContent('20:00');
    expect(screen.getByText('On the Left')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('timer-switch-f1'));
    expect(writes('UPDATE care_events SET data')).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('timer-stop-f1'));
    const [stop] = writes('UPDATE care_events SET ended_at');
    expect(JSON.parse(String(stop?.params[1]))).toMatchObject({ leftSeconds: 1200, rightSeconds: 0 });
    expect(screen.getByText('Breastfeed stopped')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('infant-undo'));
    expect(writes('UPDATE care_events SET ended_at')[1]?.params[0]).toBeNull();
  });

  it('offers to merge two timers both parents started, keeping the earlier', async () => {
    mockRows.care = [
      careRow('a', 'sleep', '2026-12-01T09:00:00Z', null, {}),
      careRow('b', 'sleep', '2026-12-01T09:01:00Z', null, {}, { logged_by: 'alex' }),
    ];
    await show(<RunningTimersCard />);
    expect(screen.getByText(/Two Sleep timers are running for Ada/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('merge-button-a'));
    expect(writes('UPDATE care_events SET deleted_at')[0]?.params[1]).toBe('b');
  });
});

describe('infant panel', () => {
  it('links to History, Charts, Growth and the editor', async () => {
    await show(<InfantPanel />);
    await fireEvent.press(screen.getByTestId('infant-history'));
    await fireEvent.press(screen.getByTestId('infant-charts'));
    await fireEvent.press(screen.getByTestId('infant-growth'));
    await fireEvent.press(screen.getByTestId('infant-medicine'));
    await fireEvent.press(screen.getByTestId('quick-bottle'));
    expect(mockRouter.push.mock.calls.map((c) => c[0])).toEqual([
      '/infant/history',
      '/infant/charts',
      '/infant/growth',
      '/infant/medicine',
      '/infant/entry/new?type=bottle',
    ]);
  });
});

const DROPS = { name: 'Drops', dose: 2.5, unit: 'ml', minIntervalHours: 6 };
const dropsAt = (at: string) => careRow('m1', 'medication', at, at, DROPS);

describe('baby screen (D8)', () => {
  it('a feed started during a sleep stops the sleep; one Undo brings both back', async () => {
    mockRows.care = [careRow('s1', 'sleep', '2026-12-01T09:00:00Z', null, {})];
    await show(<InfantPanel />);
    await fireEvent.press(screen.getByTestId('quick-feed-left'));
    const [insert] = writes('INSERT INTO care_events');
    expect(insert?.params.slice(2, 4)).toEqual(['ada', 'breastfeed']);
    expect(writes('UPDATE care_events SET ended_at')[0]?.params).toEqual([clock.now(), '{}', 'alina', 's1']);
    expect(screen.getByText('Breastfeed started · sleep stopped')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('infant-undo'));
    expect(writes('UPDATE care_events SET deleted_at')[0]?.params[1]).toBe(insert?.params[0]);
    expect(writes('UPDATE care_events SET ended_at')[1]?.params).toEqual([null, '{}', null, 's1']);
  });

  it('a sleep started during a feed stops the feed', async () => {
    mockRows.care = [
      careRow('f1', 'breastfeed', '2026-12-01T09:40:00Z', null, {
        side: 'left',
        switches: [{ side: 'left', at: '2026-12-01T09:40:00Z' }],
      }),
    ];
    await show(<InfantPanel />);
    await fireEvent.press(screen.getByTestId('quick-sleep'));
    const [stop] = writes('UPDATE care_events SET ended_at');
    expect(stop?.params[3]).toBe('f1');
    expect(JSON.parse(String(stop?.params[1]))).toMatchObject({ leftSeconds: 1200 });
    expect(screen.getByText('Sleep started · feed stopped')).toBeTruthy();
  });

  it('Bottle → Save logs last time’s amount and milk in two taps; − and + step 10 ml', async () => {
    mockRows.care = [
      careRow('b1', 'bottle', '2026-12-01T07:00:00Z', '2026-12-01T07:00:00Z', { ml: 120, content: 'breastmilk' }),
    ];
    await show(<InfantPanel />);
    expect(screen.getByText(/^Today: 1 feed · /)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('quick-bottle'));
    await fireEvent.press(screen.getByTestId('bottle-save'));
    const [first] = writes('INSERT INTO care_events');
    expect(first?.params.slice(2, 4)).toEqual(['ada', 'bottle']);
    expect(first?.params[7]).toBe('{"ml":120,"content":"breastmilk"}');
    expect(screen.getByText('Bottle · 120 ml logged')).toBeTruthy();
    expect(mockRouter.push).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('quick-bottle'));
    await fireEvent.press(screen.getByTestId('bottle-more'));
    await fireEvent.press(screen.getByTestId('bottle-more'));
    await fireEvent.press(screen.getByTestId('bottle-less'));
    expect(screen.getByTestId('bottle-ml')).toHaveTextContent('130');
    await fireEvent.press(screen.getByTestId('bottle-save'));
    expect(writes('INSERT INTO care_events')[1]?.params[7]).toBe('{"ml":130,"content":"breastmilk"}');
  });

  it('twins: feeds stay per baby, sleep and diapers go to both with "Log for both"', async () => {
    ctxValue = context([ADA, BEN]);
    await show(<InfantPanel />);
    await fireEvent(screen.getByTestId('infant-log-for-all'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('quick-feed-left'));
    expect(writes('INSERT INTO care_events').map((c) => c.params[2])).toEqual(['ada']);
    await fireEvent.press(screen.getByTestId('quick-sleep'));
    expect(writes('INSERT INTO care_events').map((c) => c.params[2])).toEqual(['ada', 'ada', 'ben']);
    await fireEvent.press(screen.getByTestId('segment-ben'));
    expect(useChildStore.getState().selectedChildId).toBe('ben');
    await fireEvent.press(screen.getByTestId('quick-feed-right'));
    expect(writes('INSERT INTO care_events').at(-1)?.params.slice(2, 4)).toEqual(['ben', 'breastfeed']);
  });

  it('asks "Still going?" after 14 h of sleep and stops it at the chosen time', async () => {
    mockRows.care = [careRow('s1', 'sleep', '2026-11-30T19:00:00Z', null, {})];
    await show(<InfantPanel />);
    expect(screen.getByTestId('timer-still-s1')).toBeTruthy();
    expect(screen.getByText('Still going? Stop it at…')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('timer-still-stop-s1'));
    const [stop] = writes('UPDATE care_events SET ended_at');
    expect(String(stop?.params[0])).toMatch(/^2026-12-01T10:00:00(\.000)?Z$/);
    expect(stop?.params[3]).toBe('s1');
  });

  it('does not ask before 14 h', async () => {
    mockRows.care = [careRow('s1', 'sleep', '2026-12-01T09:00:00Z', null, {})];
    await show(<InfantPanel />);
    expect(screen.queryByTestId('timer-still-s1')).toBeNull();
  });

  it('lists today’s entries, newest first, each opening its editor', async () => {
    mockRows.care = [
      careRow('d1', 'diaper', '2026-12-01T08:00:00Z', '2026-12-01T08:00:00Z', { kind: 'wet' }),
      careRow('old', 'diaper', '2026-11-29T08:00:00Z', '2026-11-29T08:00:00Z', { kind: 'wet' }),
    ];
    await show(<InfantPanel />);
    expect(screen.getByTestId('today-log-d1')).toBeTruthy();
    expect(screen.queryByTestId('today-log-old')).toBeNull();
    await fireEvent.press(screen.getByTestId('today-log-d1'));
    expect(mockRouter.push).toHaveBeenCalledWith('/infant/entry/d1');
  });

  it('says so calmly when nothing is logged today', async () => {
    await show(<InfantPanel />);
    expect(screen.getByText('Nothing logged yet today')).toBeTruthy();
  });

  it('More lists the baby’s medicines to log again, and the other entries', async () => {
    mockRows.care = [dropsAt('2026-12-01T08:00:00Z')];
    await show(<InfantPanel />);
    await fireEvent.press(screen.getByTestId('quick-more'));
    expect(screen.getByText('Next from 4:00 PM')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('more-medicine-m1'));
    await fireEvent.press(screen.getByTestId('quick-more'));
    await fireEvent.press(screen.getByTestId('more-temperature'));
    expect(mockRouter.push.mock.calls.map((c) => c[0])).toEqual([
      '/infant/entry/new?from=m1',
      '/infant/entry/new?type=temperature',
    ]);
  });

  it('shows the age corrected for a baby born early', async () => {
    ctxValue = context([{ ...ADA, dueDate: calendarDate('2026-11-12') }]);
    await show(<InfantScreen />);
    expect(screen.getByTestId('infant-screen')).toBeTruthy();
    expect(screen.getByText(/corrected · /)).toBeTruthy();
  });
});

describe('night look (D9)', () => {
  const NIGHT = new FixedClock(instant('2026-12-02T01:00:00Z')); // 03:00 in Bucharest
  const atNight = () => {
    const value = context([ADA]);
    ctxValue = { ...value, ctx: { ...value.ctx, clock: NIGHT } };
  };

  it('hides the app header and says when the last feed was, with the next side marked', async () => {
    atNight();
    mockRows.care = [
      careRow('f0', 'breastfeed', '2026-12-01T22:50:00Z', '2026-12-01T23:05:00Z', {
        side: 'left',
        switches: [{ side: 'left', at: '2026-12-01T22:50:00Z' }],
      }),
    ];
    await show(<NightLookScreen />);
    expect(mockSetOptions).toHaveBeenCalledWith({ headerShown: false });
    expect(screen.getByTestId('night-feed-line').props.children).toBe('Last feed 2 h 10 ago · 12:50 AM · left');
    expect(screen.getByLabelText('Start feed, Right side, next side')).toBeTruthy();
    expect(screen.getByLabelText('Start feed, Left side')).toBeTruthy();
    expect(useChildStore.getState().nightShownAt).toBe(NIGHT.now());
  });

  it('starts a feed with one press; Undo sits in the footer in place of "Day look"', async () => {
    atNight();
    await show(<NightLookScreen />);
    expect(screen.getByTestId('night-day-look')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('night-feed-left'));
    const [insert] = writes('INSERT INTO care_events');
    expect(insert?.params.slice(2, 4)).toEqual(['ada', 'breastfeed']);
    expect(writes('INSERT INTO care_events')).toHaveLength(1);
    expect(screen.getByTestId('night-undo-bar')).toBeTruthy();
    expect(screen.queryByTestId('night-day-look')).toBeNull();
    await fireEvent.press(screen.getByTestId('night-undo'));
    expect(writes('UPDATE care_events SET deleted_at')[0]?.params[1]).toBe(insert?.params[0]);
    expect(screen.getByTestId('night-day-look')).toBeTruthy();
  });

  it('logs a diaper in two presses and a bottle in two', async () => {
    atNight();
    mockRows.care = [careRow('b0', 'bottle', '2026-12-01T21:00:00Z', '2026-12-01T21:00:00Z', { ml: 90, content: 'formula' })];
    await show(<NightLookScreen />);
    await fireEvent.press(screen.getByTestId('night-diaper'));
    await fireEvent.press(screen.getByTestId('night-diaper-wet'));
    await fireEvent.press(screen.getByTestId('night-bottle'));
    await fireEvent.press(screen.getByTestId('bottle-save'));
    expect(writes('INSERT INTO care_events').map((c) => c.params[3])).toEqual(['diaper', 'bottle']);
  });

  it('logs a medicine dose in three presses (More, the medicine, Log a dose)', async () => {
    atNight();
    mockRows.care = [dropsAt('2026-12-01T18:00:00Z')];
    await show(<NightLookScreen />);
    await fireEvent.press(screen.getByTestId('night-more'));
    expect(screen.queryByTestId('more-growth')).toBeNull();
    await fireEvent.press(screen.getByTestId('more-medicine-m1'));
    expect(writes('INSERT INTO care_events')).toHaveLength(0);
    expect(screen.getByText('2.5 ml')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('more-log-dose'));
    const [insert] = writes('INSERT INTO care_events');
    expect(insert?.params[3]).toBe('medication');
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('opens the short forms in the night colours from More', async () => {
    atNight();
    await show(<NightLookScreen />);
    await fireEvent.press(screen.getByTestId('night-more'));
    await fireEvent.press(screen.getByTestId('more-temperature'));
    expect(mockRouter.push).toHaveBeenCalledWith('/infant/entry/new?type=temperature&night=1');
  });

  it('shows a running feed with big Switch and Stop; leaving writes nothing, so the timer keeps running', async () => {
    atNight();
    mockRows.care = [
      careRow('f1', 'breastfeed', '2026-12-02T00:40:00Z', null, {
        side: 'left',
        switches: [{ side: 'left', at: '2026-12-02T00:40:00Z' }],
      }),
    ];
    const view = await show(<NightLookScreen />);
    expect(screen.getByTestId('night-running-f1')).toBeTruthy();
    expect(screen.getByText('Switch to Right')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('night-day-look'));
    expect(mockRouter.back).toHaveBeenCalled();
    view.unmount();
    expect(mockCalls.filter((c) => !c.sql.startsWith('SELECT'))).toEqual([]);
  });

  it('stops a sleep with one press, as this parent', async () => {
    atNight();
    mockRows.care = [careRow('s1', 'sleep', '2026-12-01T22:00:00Z', null, {})];
    await show(<NightLookScreen />);
    await fireEvent.press(screen.getByTestId('night-stop-s1'));
    expect(writes('UPDATE care_events SET ended_at')[0]?.params).toEqual([NIGHT.now(), '{}', 'alina', 's1']);
    expect(useMyStops.getState().ids.has('s1')).toBe(true);
  });

  it('says so when the partner had already stopped it (the server kept the earlier stop)', async () => {
    atNight();
    useMyStops.setState({ ids: new Set(['s1']) });
    mockRows.members = [{ id: 'm2', user_id: 'alex', role: 'adult', display_name: 'Sam', color: null }];
    mockRows.care = [careRow('s1', 'sleep', '2026-12-01T22:00:00Z', '2026-12-02T00:58:00Z', {}, { stopped_by: 'alex' })];
    await show(<NightLookScreen />);
    expect(screen.getByText('Sleep · Sam stopped it at 2:58 AM')).toBeTruthy();
  });
});

describe('baby screen night button (D9)', () => {
  it('opens the night look by hand', async () => {
    await show(<InfantScreen />);
    expect(mockRouter.push).not.toHaveBeenCalled(); // noon
    await fireEvent.press(screen.getByTestId('infant-night'));
    expect(mockRouter.push).toHaveBeenCalledWith('/infant/night');
  });

  const atThree = () => {
    const value = context([ADA]);
    ctxValue = { ...value, ctx: { ...value.ctx, clock: new FixedClock(instant('2026-12-02T01:00:00Z')) } };
  };

  it('opens in the night look by itself at 03:00', async () => {
    atThree();
    await show(<InfantScreen />);
    expect(mockRouter.push).toHaveBeenCalledWith('/infant/night');
  });

  it('stays in the day look after leaving the night look the same night', async () => {
    atThree();
    useChildStore.setState({ nightShownAt: instant('2026-12-02T00:30:00Z') });
    await show(<InfantScreen />);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});

describe('medicine', () => {
  it('lists each medicine with the parent’s interval, calmly, and logs it again', async () => {
    mockRows.care = [dropsAt('2026-12-01T08:00:00Z')];
    await show(<MedicineScreen />);
    expect(screen.getByText('Drops')).toBeTruthy();
    expect(screen.getByText(/Your interval allows the next dose from 4:00 PM/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('medicine-m1'));
    await fireEvent.press(screen.getByTestId('medicine-add'));
    expect(mockRouter.push.mock.calls.map((c) => c[0])).toEqual([
      '/infant/entry/new?from=m1',
      '/infant/entry/new?type=medication',
    ]);
  });
});

// --- screens ---------------------------------------------------------------------------------------------

describe('history', () => {
  it('groups by day, edits on tap, deletes with undo and hints at duplicates', async () => {
    mockRows.members = [
      { id: 'm1', user_id: 'alina', display_name: 'Alina', color: null, role: 'owner' },
      { id: 'm2', user_id: 'alex', display_name: 'Alex', color: null, role: 'adult' },
    ];
    mockRows.care = [
      careRow('d1', 'diaper', '2026-12-01T08:00:00Z', '2026-12-01T08:00:00Z', { kind: 'wet' }),
      careRow('d2', 'diaper', '2026-12-01T08:01:00Z', '2026-12-01T08:01:00Z', { kind: 'wet' }, { logged_by: 'alex' }),
      careRow('b1', 'bottle', '2026-11-30T18:00:00Z', '2026-11-30T18:00:00Z', { ml: 120, content: 'formula' }),
    ];
    await show(<HistoryScreen />);
    expect(screen.getByText('120 ml Formula')).toBeTruthy();
    expect(screen.getByText(/You and Alex both logged a Diaper at 10:00/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('entry-open-b1'));
    expect(mockRouter.push).toHaveBeenCalledWith('/infant/entry/b1');

    await fireEvent.press(screen.getByTestId('duplicate-remove-d1|d2'));
    expect(writes('UPDATE care_events SET deleted_at')[0]?.params[1]).toBe('d2');
    expect(screen.getByText('Entry deleted')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('undo-toast-undo'));
    expect(writes('UPDATE care_events SET deleted_at')[1]?.params).toEqual([null, 'd2']);

    await fireEvent.press(screen.getByTestId('duplicate-keep-d1|d2'));
    expect(screen.queryByTestId('duplicate-d1|d2')).toBeNull();
  });

  it('is calm when empty', async () => {
    await show(<HistoryScreen />);
    expect(screen.getByText('Nothing logged yet')).toBeTruthy();
  });
});

describe('charts', () => {
  it('shows 14 days of feeds and sleep, read out for screen readers', async () => {
    mockRows.care = [
      careRow('b1', 'bottle', '2026-12-01T06:00:00Z', '2026-12-01T06:00:00Z', { ml: 120, content: 'formula' }),
      careRow('s1', 'sleep', '2026-11-30T19:00:00Z', '2026-12-01T04:00:00Z', {}),
    ];
    await show(<ChartsScreen />);
    const feeds = screen.getByTestId('chart-feeds');
    expect(feeds.props.accessibilityLabel).toMatch(/^Feeds per day: Nov 18, 2026: 0, .*Dec 1, 2026: 1$/);
    expect(screen.getByTestId('chart-sleep').props.accessibilityLabel).toMatch(/Dec 1, 2026: 6 h$/);
    expect(screen.queryByText(/Log a few days/)).toBeNull();
  });
});

describe('entry editor', () => {
  it('logs a bottle from the quick action, with validation first', async () => {
    mockParams = { type: 'bottle' };
    await show(<EntryEditorScreen />);
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(screen.getByText('Fill this in.')).toBeTruthy();
    expect(writes('INSERT')).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId('entry-ml'), '120');
    await fireEvent.press(screen.getByTestId('entry-save'));
    const [insert] = writes('INSERT INTO care_events');
    expect(insert?.params.slice(3, 6)).toEqual(['bottle', '2026-12-01T10:00:00.000Z', '2026-12-01T10:00:00.000Z']);
    expect(insert?.params[7]).toBe('{"ml":120,"content":"formula"}');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('records a medication with the parent’s own interval and shows that Ourfold never suggests one', async () => {
    mockParams = { type: 'medication' };
    await show(<EntryEditorScreen />);
    expect(screen.getByText(/never suggests doses or intervals/)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('entry-med-name'), 'Drops');
    await fireEvent.changeText(screen.getByTestId('entry-dose'), '2,5');
    await fireEvent.changeText(screen.getByTestId('entry-unit'), 'ml');
    await fireEvent.changeText(screen.getByTestId('entry-interval'), '6');
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(JSON.parse(String(writes('INSERT INTO care_events')[0]?.params[7]))).toEqual({
      name: 'Drops',
      dose: 2.5,
      unit: 'ml',
      minIntervalHours: 6,
    });
  });

  it('logs a medicine again from the last dose, with a calm line before the interval (and still saves)', async () => {
    mockRows.care = [dropsAt('2026-12-01T08:00:00Z')];
    mockParams = { from: 'm1' };
    await show(<EntryEditorScreen />);
    expect(screen.getByText('Your interval allows the next dose from 4:00 PM. You can still log it.')).toBeTruthy();
    expect(screen.getByTestId('entry-med-name').props.value).toBe('Drops');
    await fireEvent.press(screen.getByTestId('entry-save'));
    const [insert] = writes('INSERT INTO care_events');
    expect(insert?.params[3]).toBe('medication');
    expect(JSON.parse(String(insert?.params[7]))).toEqual(DROPS);
  });

  it('has no interval line once the interval has passed', async () => {
    mockRows.care = [dropsAt('2026-12-01T02:00:00Z')];
    mockParams = { from: 'm1' };
    await show(<EntryEditorScreen />);
    expect(screen.queryByText(/Your interval allows/)).toBeNull();
  });

  it('edits an entry (only what changed) and deletes it', async () => {
    mockRows.care = [
      careRow('b1', 'bottle', '2026-12-01T08:00:00Z', '2026-12-01T08:00:00Z', { ml: 90, content: 'formula' }),
    ];
    mockParams = { id: 'b1' };
    await show(<EntryEditorScreen />);
    await fireEvent.changeText(screen.getByTestId('entry-ml'), '100');
    await fireEvent.press(screen.getByTestId('entry-save'));
    expect(mockCalls).toEqual([
      { sql: 'UPDATE care_events SET data = ? WHERE id = ?', params: ['{"ml":100,"content":"formula"}', 'b1'] },
    ]);
    await fireEvent.press(screen.getByTestId('entry-delete'));
    expect(writes('UPDATE care_events SET deleted_at')).toHaveLength(1);
  });

  it('says so when the entry was deleted', async () => {
    mockParams = { id: 'gone' };
    await show(<EntryEditorScreen />);
    expect(screen.getByText('This entry was deleted.')).toBeTruthy();
  });
});

describe('growth', () => {
  it('lists measurements newest first with a weight chart, and deletes with undo', async () => {
    mockRows.growth = [
      { id: 'g1', child_id: 'ada', measured_on: '2026-10-01', weight_g: 3400, length_mm: 500, head_mm: null },
      { id: 'g2', child_id: 'ada', measured_on: '2026-11-30', weight_g: 4870, length_mm: null, head_mm: 380 },
    ];
    await show(<GrowthScreen />);
    expect(screen.getByText('4.87 kg · Head 38 cm')).toBeTruthy();
    expect(screen.getByText('3.4 kg · 50 cm')).toBeTruthy();
    expect(screen.getByTestId('growth-chart')).toBeTruthy();
    expect(screen.getByText('Percentile curves come later.')).toBeTruthy();
    await fireEvent(screen.getByTestId('growth-open-g2'), 'accessibilityAction', {
      nativeEvent: { actionName: 'Delete' },
    });
    await act(async () => undefined);
    expect(writes('UPDATE growth_measurements SET deleted_at')[0]?.params[1]).toBe('g2');
  });

  it('adds a measurement in kg and cm', async () => {
    await show(<MeasurementEditorScreen />);
    await fireEvent.changeText(screen.getByTestId('growth-weight'), '487');
    await fireEvent.press(screen.getByTestId('growth-save'));
    expect(screen.getByText('Check the weight: kilograms, e.g. 4.87.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('growth-weight'), '4,87');
    await fireEvent.changeText(screen.getByTestId('growth-head'), '38');
    await fireEvent.press(screen.getByTestId('growth-save'));
    expect(writes('INSERT INTO growth_measurements')[0]?.params.slice(2, 7)).toEqual([
      'ada',
      '2026-12-01',
      4870,
      null,
      380,
    ]);
  });
});

// --- notes (D10) ----------------------------------------------------------------------------------------------

function noteRow(id: string, kind: string, text: string, createdAt: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    child_id: 'ada',
    kind,
    text,
    pinned: 0,
    measurement_id: null,
    created_at: createdAt,
    created_by: 'sam',
    edited_by: null,
    weight_g: null,
    length_mm: null,
    measured_on: null,
    ...extra,
  };
}

const MEMBERS = [
  { id: 'm-a', user_id: 'alina', role: 'owner', display_name: 'Alina', color: '#5F6D2F' },
  { id: 'm-s', user_id: 'sam', role: 'adult', display_name: 'Sam', color: '#4F6D8F' },
];

describe('notes (D10)', () => {
  it('the Baby tab shows the last weight, the newest two pinned notes, "See all" and "Add a note"', async () => {
    mockRows.members = MEMBERS;
    mockRows.growth = [
      { id: 'g1', child_id: 'ada', measured_on: '2026-11-27', weight_g: 4900, length_mm: 560, head_mm: null, created_by: 'sam' },
    ];
    mockRows.notes = [
      noteRow('n1', 'other', 'Paediatrician: Dr Lee.', '2026-11-30T09:00:00Z', { pinned: 1 }),
      noteRow('n2', 'feeding', 'Slower teat on bottles.', '2026-11-29T09:00:00Z', { pinned: 1, created_by: 'alina' }),
      noteRow('n3', 'sleep', 'White noise helps.', '2026-11-28T09:00:00Z', { pinned: 1 }),
      noteRow('n4', 'health', 'Check-up went well.', '2026-11-27T09:00:00Z'),
    ];
    await show(<InfantPanel />);
    expect(screen.getByText('4.9 kg · 56 cm')).toBeTruthy();
    expect(screen.getByText('Last weight · Nov 27, 2026 · Sam')).toBeTruthy();
    expect(screen.getByText('Paediatrician: Dr Lee.')).toBeTruthy();
    expect(screen.getByText('Pinned · Feeding · Alina')).toBeTruthy();
    expect(screen.queryByText('White noise helps.')).toBeNull();
    await fireEvent.press(screen.getByLabelText('See all notes, 4'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/infant/notes');
    await fireEvent.press(screen.getByTestId('notes-pinned-n1'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/infant/notes/n1');
    await fireEvent.press(screen.getByTestId('notes-add'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/infant/notes/new');
  });

  it('with no notes yet, the Baby tab offers "Add a note" only, and the Notes screen says where notes go', async () => {
    const panel = await show(<InfantPanel />);
    expect(screen.getByTestId('notes-add')).toBeTruthy();
    expect(screen.queryByText(/See all/)).toBeNull();
    await panel.unmount();
    await show(<NotesScreen />);
    expect(screen.getByText('Notes you add about Ada stay here.')).toBeTruthy();
  });

  it('lists pinned notes first, then by month, with "edited by", the numbers and the change', async () => {
    mockRows.members = MEMBERS;
    mockRows.growth = [
      { id: 'g0', child_id: 'ada', measured_on: '2026-11-13', weight_g: 4400, length_mm: null, head_mm: null },
      { id: 'g1', child_id: 'ada', measured_on: '2026-11-27', weight_g: 4900, length_mm: 560, head_mm: null },
    ];
    mockRows.notes = [
      noteRow('n1', 'other', 'Dr Lee, Tuesdays.', '2026-12-01T09:00:00Z', { pinned: 1, edited_by: 'alina' }),
      noteRow('n2', 'weight', 'Weighed at the clinic.', '2026-11-27T09:00:00Z', {
        measurement_id: 'g1',
        weight_g: 4900,
        length_mm: 560,
        measured_on: '2026-11-27',
      }),
    ];
    await show(<NotesScreen />);
    expect(screen.getByText('Ada · shared with Sam')).toBeTruthy();
    expect(screen.getByTestId('notes-group-pinned')).toBeTruthy();
    expect(screen.getByText('November')).toBeTruthy();
    expect(screen.getByText('edited by Alina')).toBeTruthy();
    expect(screen.getByText('4.9 kg · 56 cm')).toBeTruthy();
    expect(screen.getByText('+0.5 kg since Nov 13, 2026')).toBeTruthy();
  });

  it('shows calm empty lines for a search and a filter, and "+" adds a note of the chosen kind', async () => {
    await show(<NotesScreen />);
    await fireEvent.changeText(screen.getByTestId('notes-search'), 'Weight');
    expect(screen.getByText('No notes match “Weight”.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('notes-search'), '');
    await fireEvent.press(screen.getByTestId('notes-filter-pinned'));
    expect(screen.getByText('No notes here yet.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('notes-fab'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/infant/notes/new');
    await fireEvent.press(screen.getByTestId('notes-filter-health'));
    await fireEvent.press(screen.getByTestId('notes-fab'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/infant/notes/new?kind=health');
  });

  it('pins and unpins, and deletes with Undo', async () => {
    mockRows.notes = [noteRow('n1', 'other', 'Dr Lee.', '2026-12-01T09:00:00Z')];
    await show(<NotesScreen />);
    await fireEvent.press(screen.getByLabelText('Pin to the top'));
    expect(writes('UPDATE child_notes SET pinned')[0]?.params).toEqual([1, 'n1']);
    await fireEvent(screen.getByTestId('note-open-n1'), 'accessibilityAction', {
      nativeEvent: { actionName: 'Delete note' },
    });
    await act(async () => undefined);
    expect(writes('UPDATE child_notes SET deleted_at')[0]?.params).toEqual([clock.now(), 'n1']);
    expect(screen.getByText('Note deleted')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    await act(async () => undefined);
    expect(writes('UPDATE child_notes SET deleted_at')[1]?.params).toEqual([null, 'n1']);
  });

  it('blocks an empty note with a calm line and writes nothing', async () => {
    await show(<NoteEditorScreen />);
    expect(screen.getByText('New note')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('note-save'));
    expect(screen.getByText('Write a few words first.')).toBeTruthy();
    expect(mockCalls).toEqual([]);
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('saves a note, goes back, and the Baby tab offers Undo', async () => {
    const editor = await show(<NoteEditorScreen />);
    await fireEvent.press(screen.getByTestId('note-kind-health'));
    await fireEvent.changeText(screen.getByTestId('note-text'), 'Check-up went well.');
    await fireEvent(screen.getByTestId('note-pin'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('note-save'));
    const [insert] = writes('INSERT INTO child_notes');
    expect(insert?.params.slice(1, 7)).toEqual(['fam', 'ada', 'health', 'Check-up went well.', 1, null]);
    expect(writes('INSERT INTO growth_measurements')).toEqual([]);
    expect(mockRouter.back).toHaveBeenCalled();
    await editor.unmount();

    await show(<InfantScreen />);
    expect(screen.getByText('Note saved')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    await act(async () => undefined);
    expect(writes('UPDATE child_notes SET deleted_at')[0]?.params[1]).toBe(insert?.params[0]);
  });

  it('a weight note starts at the last weight, steps 0.1 kg, and writes one measurement plus one linked note', async () => {
    mockParams = { kind: 'weight' };
    mockRows.growth = [
      { id: 'g1', child_id: 'ada', measured_on: '2026-11-27', weight_g: 4900, length_mm: 560, head_mm: null },
    ];
    await show(<NoteEditorScreen />);
    expect(screen.getByTestId('note-weight').props.value).toBe('4.9');
    expect(screen.getByTestId('note-length').props.value).toBe('56');
    await fireEvent.press(screen.getByTestId('note-weight-more'));
    await fireEvent.press(screen.getByTestId('note-length-more'));
    expect(screen.getByTestId('note-weight').props.value).toBe('5');
    expect(screen.getByText('Starts at the last weight. Tap a number to type it.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('note-save'));
    const measurements = writes('INSERT INTO growth_measurements');
    const notes = writes('INSERT INTO child_notes');
    expect(measurements).toHaveLength(1);
    expect(notes).toHaveLength(1);
    expect(measurements[0]?.params.slice(2, 6)).toEqual(['ada', '2026-12-01', 5000, 570]);
    expect(notes[0]?.params[6]).toBe(measurements[0]?.params[0]);
  });

  it('a first weight note has empty steppers (no suggested weight) and needs a number', async () => {
    mockParams = { kind: 'weight' };
    await show(<NoteEditorScreen />);
    expect(screen.getByTestId('note-weight').props.value).toBe('');
    await fireEvent.press(screen.getByTestId('note-save'));
    expect(screen.getByText('Enter a weight or a length first.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('note-weight'), '49');
    await fireEvent.press(screen.getByTestId('note-save'));
    expect(screen.getByText('Check the weight: kilograms, e.g. 4.87.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('note-weight'), '3,45');
    await fireEvent.press(screen.getByTestId('note-save'));
    expect(writes('INSERT INTO growth_measurements')[0]?.params[4]).toBe(3450);
  });

  it('edits a note as this parent ("edited by") and deletes it with Undo offered back on the list', async () => {
    mockParams = { id: 'n1' };
    mockRows.notes = [noteRow('n1', 'other', 'Dr Lee.', '2026-12-01T09:00:00Z')];
    await show(<NoteEditorScreen />);
    expect(screen.getByText('Edit note')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('note-text'), 'Dr Lee, Tuesdays.');
    await fireEvent.press(screen.getByTestId('note-save'));
    expect(writes('UPDATE child_notes SET text')[0]).toEqual({
      sql: 'UPDATE child_notes SET text = ?, edited_by = ? WHERE id = ?',
      params: ['Dr Lee, Tuesdays.', 'alina', 'n1'],
    });
    await fireEvent.press(screen.getByTestId('note-delete'));
    expect(writes('UPDATE child_notes SET deleted_at')[0]?.params).toEqual([clock.now(), 'n1']);
    expect(useNoteUndo.getState().pending?.message).toBe('Note deleted');
  });
});
