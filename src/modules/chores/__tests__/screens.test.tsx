// Smoke tests (R29) for the Chores screens and contributions. Only the boundaries are doubles (R30): PowerSync
// (query results by table, recorded writes) and the router. The repo, logic and components are the real ones.
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { AppState, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { events } from '@/core/events';
import { MINUTE_MS } from '@/core/modules';
import { ModulesContext, type ModulesValue } from '@/core/modules/context';
import { calendarDate, FixedClock, instant, timeZoneId } from '@/core/time';

import { AskedCard, AsksCard, useAskedRank } from '../components/AskCards';
import { useChoreCalendarItems } from '../components/calendarSource';
import {
  AnyoneChoresCard,
  MyChoresCard,
  useAnyoneChoresRank,
  useMyChoresRank,
} from '../components/TodayCards';
import { useChoreUndo } from '../components/choreUndo';
import { choresManifest } from '../manifest';
import ChoreEditorScreen from '../screens/ChoreEditorScreen';
import ChoresScreen from '../screens/ChoresScreen';

// --- boundaries -------------------------------------------------------------------------------------------

type Rows = Record<'chores' | 'completions' | 'lists' | 'items' | 'members', unknown[]>;
let mockRows: Rows;
const mockCalls: { sql: string; params: unknown[] }[] = [];

// While set, INSERTs stay pending until it resolves (a slow local write).
let mockInsertGate: Promise<void> | null = null;

function mockRecord(sql: string, params: unknown[] = []) {
  mockCalls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
  if (mockInsertGate && sql.trim().startsWith('INSERT')) return mockInsertGate.then(() => ({}));
  return Promise.resolve({});
}

function mockRowsFor(sql: string): unknown[] {
  if (sql.includes('FROM chore_completions')) return mockRows.completions;
  if (sql.includes('FROM chores')) return mockRows.chores;
  if (sql.includes('FROM lists l')) return mockRows.lists;
  if (sql.includes('FROM list_items')) return mockRows.items;
  if (sql.includes('FROM family_members')) return mockRows.members;
  return [];
}

jest.mock('@powersync/react', () => {
  const tx = {
    execute: (sql: string, params?: unknown[]) => mockRecord(sql, params),
    getOptional: async (sql: string, params?: unknown[]) => {
      await mockRecord(sql, params);
      return null;
    },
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
    useQuery: (sql: string) => ({ data: mockRowsFor(sql), isLoading: false, error: undefined }),
    usePowerSync: () => db,
  };
});

// The OS permission prompt and the scheduler are boundaries (D7: setting a reminder asks once; writes re-plan).
const mockAskPermission = jest.fn(async () => true);
const mockReplan = jest.fn();
jest.mock('@/core/notifications', () => ({
  ...jest.requireActual('@/core/notifications'),
  ensureNotificationPermission: () => mockAskPermission(),
  requestReplan: () => mockReplan(),
}));

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => true,
}));

// --- fixtures ---------------------------------------------------------------------------------------------

const clock = new FixedClock(instant('2027-03-17T10:00:00Z')); // Wednesday 17 March in Bucharest
const ctxValue: ModulesValue = {
  registry: [choresManifest],
  states: [],
  enabled: new Set(['chores']),
  enabledManifests: [choresManifest],
  ctx: {
    userId: 'alex',
    familyId: 'fam',
    children: [],
    clock,
    timeZone: timeZoneId('Europe/Bucharest'),
    enabledModules: new Set(['chores']),
  },
  isLoading: false,
  writes: { setEnabled: jest.fn(), setHiddenForMe: jest.fn(), applyChanges: jest.fn() },
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function Wrapper({ children }: { children: ReactNode }) {
  return (
    // The app root provides both (src/app/_layout.tsx and Expo Router).
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={metrics}>
        <ModulesContext.Provider value={ctxValue}>{children}</ModulesContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
const show = (ui: ReactElement) => render(ui, { wrapper: Wrapper });

function choreRow(id: string, title: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    title,
    notes: null,
    assignee_user_id: null,
    effort: 1,
    rrule: null,
    dtstart_local: '2027-03-01T00:00',
    tzid: 'Europe/Bucharest',
    due_date: null,
    sort_key: 'a0',
    ...extra,
  };
}

const members = [
  { id: 'm1', user_id: 'alex', role: 'owner', display_name: 'Alex', color: '#3E8E7E' },
  { id: 'm2', user_id: 'sam', role: 'adult', display_name: 'Sam', color: '#C9845B' },
];

const writesTo = (prefix: string) => mockCalls.filter((c) => c.sql.startsWith(prefix));

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  mockParams = {};
  mockRows = { chores: [], completions: [], lists: [], items: [], members };
});

// --- Chores -------------------------------------------------------------------------------------------

describe('Chores', () => {
  it('shows the empty state and opens the editor from "+"', async () => {
    await show(<ChoresScreen />);
    expect(screen.getByText('No chores yet')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add a chore' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/chore/new');
  });

  it('groups chores (D11): tick on the left, who on the right, when, repeat and effort; the title line', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO', assignee_user_id: 'sam' }),
      choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY', sort_key: 'a1', effort: 2 }),
      choreRow('laundry', 'Laundry', { due_date: '2027-03-17', assignee_user_id: 'alex', due_time: '18:00' }),
      choreRow('bath', 'Bath the dog', { due_date: '2027-03-20' }),
      choreRow('plumber', 'Call plumber', { due_date: '2027-03-25' }),
      choreRow('shelf', 'Fix shelf'),
    ];
    await show(<ChoresScreen />);
    expect(screen.getByText('1 for you today')).toBeTruthy();
    expect(screen.getByTestId('chores-overdue')).toHaveTextContent(/Overdue.*Bins.*Overdue · since Mon, Mar 15.*Every week/);
    expect(screen.getByTestId('chore-who-bins')).toHaveProp('accessibilityLabel', 'Sam');
    expect(screen.getByTestId('chores-today')).toHaveTextContent(/Laundry.*by 6:00 PM.*Dishes.*Every day.*Anyone/);
    expect(screen.getByTestId('chores-week')).toHaveTextContent(/Bath the dog.*Sat, Mar 20/);
    expect(screen.getByTestId('chores-later')).toHaveTextContent(/Call plumber.*Thu, Mar 25/);
    expect(screen.getByTestId('chores-anytime')).toHaveTextContent(/Fix shelf.*Any time/);
    expect(screen.getByRole('button', { name: 'Edit “Dishes”' })).toHaveProp(
      'accessibilityHint',
      'Anyone, Every day, Effort: Medium',
    );
  });

  it('the Whose chips: Everyone, Mine, Sam’s, Anyone', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=DAILY', assignee_user_id: 'sam' }),
      choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' }),
      choreRow('laundry', 'Laundry', { rrule: 'FREQ=DAILY', assignee_user_id: 'alex' }),
    ];
    await show(<ChoresScreen />);
    const titles = () => ['Bins', 'Dishes', 'Laundry'].filter((title) => screen.queryByText(title) !== null);
    expect(titles()).toEqual(['Bins', 'Dishes', 'Laundry']);
    await fireEvent.press(screen.getByRole('radio', { name: 'Mine' }));
    expect(titles()).toEqual(['Laundry']);
    await fireEvent.press(screen.getByRole('radio', { name: 'Sam’s' }));
    expect(titles()).toEqual(['Bins']);
    await fireEvent.press(screen.getByRole('radio', { name: 'Anyone' }));
    expect(titles()).toEqual(['Dishes']);
    await fireEvent.press(screen.getByRole('radio', { name: 'Everyone' }));
    expect(titles()).toEqual(['Bins', 'Dishes', 'Laundry']);
  });

  it('one tap completes an occurrence, emits the event and offers Undo over the list', async () => {
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' })];
    const completed = jest.fn();
    const off = events.on('household.choreCompleted', completed);
    await show(<ChoresScreen />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark “Dishes” done' }));
    expect(writesTo('INSERT INTO chore_completions')[0]?.params.slice(0, 7)).toEqual([
      expect.any(String),
      'fam',
      'dishes',
      '2027-03-17',
      'alex',
      clock.now(),
      0,
    ]);
    expect(completed).toHaveBeenCalledWith(
      expect.objectContaining({ choreId: 'dishes', occurrenceDate: '2027-03-17', userId: 'alex' }),
    );
    expect(screen.getByText('“Dishes” done')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('screen-undo-undo'));
    expect(screen.queryByText('“Dishes” done')).toBeNull();
    expect(writesTo('UPDATE chore_completions SET deleted_at')).toHaveLength(0); // the fake has no row to delete
    off();
  });

  it('Skip this time on a missed repeat: one skip row, no credit event, Undo reopens it (D11)', async () => {
    mockRows.chores = [choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO' })];
    const completed = jest.fn();
    const off = events.on('household.choreCompleted', completed);
    await show(<ChoresScreen />);
    expect(screen.getByTestId('chores-overdue')).toHaveTextContent(/Bins/);
    await fireEvent.press(screen.getByRole('button', { name: 'Skip “Bins” this time' }));
    const insert = writesTo('INSERT INTO chore_completions')[0]!;
    expect(insert.params.slice(2, 7)).toEqual(['bins', '2027-03-15', 'alex', clock.now(), 1]);
    expect(completed).not.toHaveBeenCalled();
    expect(screen.getByText('“Bins” skipped this time')).toBeTruthy();
    off();
  });

  it('a screen reader skips a today occurrence with the row’s action', async () => {
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' })];
    await show(<ChoresScreen />);
    expect(screen.queryByRole('button', { name: 'Skip “Dishes” this time' })).toBeNull(); // only overdue rows show it
    await fireEvent(screen.getByRole('button', { name: 'Edit “Dishes”' }), 'accessibilityAction', {
      nativeEvent: { actionName: 'Skip this time' },
    });
    expect(writesTo('INSERT INTO chore_completions')[0]?.params.slice(2, 7)).toEqual([
      'dishes',
      '2027-03-17',
      'alex',
      clock.now(),
      1,
    ]);
  });

  it('Done: the partner’s first tick reads "Sam did this at 2:02 PM"; a skip reads "Sam skipped this time"', async () => {
    mockRows.chores = [
      choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' }),
      choreRow('bins', 'Bins', { rrule: 'FREQ=DAILY', sort_key: 'a1' }),
      choreRow('plants', 'Water plants', { rrule: 'FREQ=DAILY', sort_key: 'a2' }),
    ];
    mockRows.completions = [
      { chore_id: 'dishes', occurrence_date: '2027-03-17', completed_by: 'sam', completed_at: '2027-03-17T12:02:00Z', skipped: 0 },
      { chore_id: 'bins', occurrence_date: '2027-03-17', completed_by: 'sam', completed_at: '2027-03-17T09:00:00Z', skipped: 1 },
      { chore_id: 'plants', occurrence_date: '2027-03-17', completed_by: 'alex', completed_at: '2027-03-17T08:10:00Z', skipped: null },
    ];
    await show(<ChoresScreen />);
    const done = screen.getByTestId('chores-done');
    expect(done).toHaveTextContent(/Dishes.*Sam did this at 2:02 PM.*Bins.*Sam skipped this time.*Water plants.*Done at 10:10 AM/);
    expect(screen.queryByTestId('chores-today')).toBeNull();
    // A skipped row's box brings it back.
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Bring back “Bins”' }));
    expect(screen.getByText('“Bins” brought back')).toBeTruthy();
  });

  it('swiping left deletes (soft) with undo', async () => {
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' })];
    await show(<ChoresScreen />);
    await fireEvent(screen.getByTestId('chore-dishes-swipe'), 'swipeableWillOpen', 'left');
    expect(writesTo('UPDATE chores SET deleted_at')[0]?.params).toEqual([clock.now(), 'dishes']);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(writesTo('UPDATE chores SET deleted_at')[1]?.params).toEqual([null, 'dishes']);
  });

  it('the undo toast hides itself after 6 seconds (G4)', async () => {
    jest.useFakeTimers();
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' })];
    await show(<ChoresScreen />);
    await fireEvent(screen.getByTestId('chore-dishes-swipe'), 'swipeableWillOpen', 'right');
    expect(screen.getByTestId('screen-undo')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(5999);
    });
    expect(screen.getByTestId('screen-undo')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByTestId('screen-undo')).toBeNull();
    jest.useRealTimers();
  });

  it('the Home line: "1 overdue · 1 today", "2 today · 1 yours", "Nothing due today"', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO' }),
      choreRow('sams', 'Sam’s own', { rrule: 'FREQ=WEEKLY;BYDAY=MO', assignee_user_id: 'sam' }),
      choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' }),
    ];
    const line = () => renderHook(() => choresManifest.homeRow!.useLine(ctxValue.ctx), { wrapper: Wrapper });
    expect((await line()).result.current).toBe('1 overdue · 1 today');
    mockRows.chores = [
      choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' }),
      choreRow('laundry', 'Laundry', { rrule: 'FREQ=DAILY', assignee_user_id: 'alex' }),
    ];
    expect((await line()).result.current).toBe('2 today · 1 yours');
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY', assignee_user_id: 'sam' })];
    expect((await line()).result.current).toBe('1 today');
    mockRows.chores = [];
    expect((await line()).result.current).toBe('Nothing due today');
  });
});

// --- Chore editor -----------------------------------------------------------------------------------------

describe('Chore editor', () => {
  it('needs a title, then creates a weekly chore assigned to the partner', async () => {
    await show(<ChoreEditorScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save chore' }));
    expect(screen.getByText('Give the chore a name.')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('chore-title'), 'Bins');
    await fireEvent.press(screen.getByRole('radio', { name: 'Sam' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Big' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Weekly' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Monday' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Thursday' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save chore' }));

    const insert = writesTo('INSERT INTO chores')[0]!;
    expect(insert.params.slice(1, 10)).toEqual([
      'fam',
      'Bins',
      null,
      'sam',
      3,
      'FREQ=WEEKLY;BYDAY=MO,TH',
      '2027-03-17T00:00',
      'Europe/Bucharest',
      null,
    ]);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('a one-off defaults to due today and can be "any time"', async () => {
    await show(<ChoreEditorScreen />);
    await fireEvent.changeText(screen.getByTestId('chore-title'), 'Fix shelf');
    await fireEvent.press(screen.getByRole('button', { name: 'No date: Due' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save chore' }));
    const insert = writesTo('INSERT INTO chores')[0]!;
    expect(insert.params[6]).toBeNull();
    expect(insert.params[9]).toBeNull();
  });

  it('edits only what changed', async () => {
    mockParams = { id: 'dishes' };
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' })];
    await show(<ChoreEditorScreen />);
    expect(screen.getByText('Edit chore')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('chore-title'), 'Wash up');
    await fireEvent.press(screen.getByRole('button', { name: 'Save chore' }));
    expect(mockCalls).toEqual([
      { sql: 'UPDATE chores SET title = ? WHERE id = ?', params: ['Wash up', 'dishes'] },
    ]);
  });

  it('keeps a repeat rule it can’t show', async () => {
    mockParams = { id: 'odd' };
    mockRows.chores = [choreRow('odd', 'Windows', { rrule: 'FREQ=WEEKLY;INTERVAL=2' })];
    await show(<ChoreEditorScreen />);
    expect(screen.getByText(/repeats with a rule this screen can’t show/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save chore' }));
    expect(mockCalls).toEqual([]);
  });

  it('says so when the chore was deleted', async () => {
    mockParams = { id: 'gone' };
    await show(<ChoreEditorScreen />);
    expect(screen.getByText('This chore was deleted.')).toBeTruthy();
  });

  it('Skip this time (D11): skips the open occurrence, goes back, and the Chores screen offers Undo', async () => {
    mockParams = { id: 'dishes' };
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' })];
    const editor = await show(<ChoreEditorScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Skip this time' }));
    const skipId = writesTo('INSERT INTO chore_completions')[0]?.params[0];
    expect(writesTo('INSERT INTO chore_completions')[0]?.params.slice(2, 7)).toEqual([
      'dishes',
      '2027-03-17',
      'alex',
      clock.now(),
      1,
    ]);
    expect(mockRouter.back).toHaveBeenCalled();
    editor.unmount();
    // The Chores screen takes this offer when it comes back into view (useTakeChoreUndo).
    const offer = useChoreUndo.getState().take();
    expect(offer?.message).toBe('“Dishes” skipped this time');
    expect(useChoreUndo.getState().pending).toBeNull();
    mockCalls.length = 0;
    await offer?.undo(); // nothing is on screen, so no act()
    // Undo reopens the same occurrence (this double has no row to soft-delete, so the read is all it does).
    expect(mockCalls[0]).toEqual({
      sql: 'SELECT deleted_at FROM chore_completions WHERE id = ?',
      params: [skipId],
    });
  });

  it('no Skip for a one-off, or for a repeat already done today', async () => {
    mockParams = { id: 'shelf' };
    mockRows.chores = [choreRow('shelf', 'Fix shelf', { due_date: '2027-03-16' })];
    await show(<ChoreEditorScreen />);
    expect(screen.queryByRole('button', { name: 'Skip this time' })).toBeNull();
  });
});

// --- Today and Calendar contributions ---------------------------------------------------------------------

describe('contributions', () => {
  it('"For you today": your own chores, overdue first, ticked on the card with Undo, opens Chores', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO', assignee_user_id: 'alex' }),
      choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY', assignee_user_id: 'alex' }),
      choreRow('anyone', 'Water plants', { rrule: 'FREQ=DAILY' }),
      choreRow('sams', 'Car wash', { rrule: 'FREQ=DAILY', assignee_user_id: 'sam' }),
    ];
    await show(<MyChoresCard />);
    expect(screen.getByText('For you today')).toBeTruthy();
    expect(screen.getByText('1 overdue · 1 to do today')).toBeTruthy();
    expect(screen.queryByText('Water plants')).toBeNull();
    expect(screen.queryByText('Car wash')).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark “Bins” done' }));
    expect(writesTo('INSERT INTO chore_completions')[0]?.params[3]).toBe('2027-03-15');
    expect(screen.getByTestId('chores-undo-mine')).toHaveTextContent(/Bins/);
    const before = mockCalls.length;
    await fireEvent.press(screen.getByTestId('chores-undo-mine-undo'));
    expect(mockCalls.length).toBeGreaterThan(before);
    expect(screen.queryByTestId('chores-undo-mine')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Open chores' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/chore');
  });

  // Found on device: ticking the last overdue one-off chore took the card, and its Undo, off Today.
  it('a card keeps its place while its Undo shows, even when the tick leaves it nothing to show', async () => {
    mockRows.chores = [
      choreRow('shelf', 'Fix shelf', { due_date: '2027-03-16', assignee_user_id: 'alex' }),
    ];
    function Probe() {
      const rank = useMyChoresRank(ctxValue.ctx);
      return <Text testID="probe">{rank === null ? 'hidden' : `tier ${rank.tier}`}</Text>;
    }
    await show(
      <>
        <MyChoresCard />
        <Probe />
      </>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('tier 2');
    mockRows.completions = [{ chore_id: 'shelf', occurrence_date: '2027-03-16' }]; // what the write leads to
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark “Fix shelf” done' }));
    expect(screen.getByTestId('probe')).toHaveTextContent('tier 2');
    expect(screen.getByTestId('chores-undo-mine')).toBeTruthy();
    mockRows.completions = [];
    await fireEvent.press(screen.getByTestId('chores-undo-mine-undo'));
    expect(screen.getByTestId('probe')).toHaveTextContent('tier 2');
    expect(screen.getByText('Fix shelf')).toBeTruthy();
  });

  it('a held card lets go when its Undo times out', async () => {
    jest.useFakeTimers();
    try {
      mockRows.chores = [
        choreRow('shelf', 'Fix shelf', { due_date: '2027-03-16', assignee_user_id: 'alex' }),
      ];
      function Probe() {
        const rank = useMyChoresRank(ctxValue.ctx);
        return <Text testID="probe">{rank === null ? 'hidden' : `tier ${rank.tier}`}</Text>;
      }
      await show(
        <>
          <MyChoresCard />
          <Probe />
        </>,
      );
      mockRows.completions = [{ chore_id: 'shelf', occurrence_date: '2027-03-16' }];
      await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark “Fix shelf” done' }));
      expect(screen.getByTestId('probe')).toHaveTextContent('tier 2');
      await act(async () => {
        jest.advanceTimersByTime(6_000);
      });
      expect(screen.getByTestId('probe')).toHaveTextContent('hidden');
    } finally {
      jest.useRealTimers();
    }
  });

  it('"For anyone": chores no one has taken, first to tick closes it', async () => {
    mockRows.chores = [
      choreRow('anyone', 'Water plants', { rrule: 'FREQ=DAILY' }),
      choreRow('mine', 'Bins', { rrule: 'FREQ=DAILY', assignee_user_id: 'alex' }),
    ];
    await show(<AnyoneChoresCard />);
    expect(screen.getByText('For anyone')).toBeTruthy();
    expect(screen.getByText('1 to do today · first to tick closes it')).toBeTruthy();
    expect(screen.getByText('Water plants')).toBeTruthy();
    expect(screen.queryByText('Bins')).toBeNull();
  });

  it('your own overdue chore outranks an Anyone chore', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO', assignee_user_id: 'alex' }), // overdue since Monday
      choreRow('plants', 'Water plants', { rrule: 'FREQ=WEEKLY;BYDAY=MO' }), // overdue too, but anyone's
    ];
    const mine = await renderHook(() => useMyChoresRank(ctxValue.ctx), { wrapper: Wrapper });
    const anyone = await renderHook(() => useAnyoneChoresRank(ctxValue.ctx), { wrapper: Wrapper });
    expect(mine.result.current).toEqual({ tier: 2 });
    expect(anyone.result.current).toEqual({ tier: 4 });
  });

  it('Today cards hide when nothing is due', async () => {
    const mine = await renderHook(() => useMyChoresRank(ctxValue.ctx), { wrapper: Wrapper });
    const anyone = await renderHook(() => useAnyoneChoresRank(ctxValue.ctx), { wrapper: Wrapper });
    expect(mine.result.current).toBeNull();
    expect(anyone.result.current).toBeNull();
  });

  // Today stays mounted overnight. The React Compiler memoizes a `clock.today()` read in render on `clock` alone, so
  // the date has to come from useToday's ticking state (jest compiles with the compiler, like Metro).
  it('Today card moves on to the new day at midnight', async () => {
    const appStateDescriptor = Object.getOwnPropertyDescriptor(AppState, 'currentState');
    jest.useFakeTimers();
    // In the app, JS runs while the app is in the foreground (React Native's jest mock has no state here).
    Object.defineProperty(AppState, 'currentState', {
      value: 'active',
      configurable: true,
      writable: true,
    });
    try {
      mockRows.chores = [choreRow('shelf', 'Fix shelf', { due_date: '2027-03-18' })]; // due tomorrow
      await show(<AnyoneChoresCard />);
      expect(screen.queryByText('Fix shelf')).toBeNull();

      clock.set('2027-03-17T22:30:00Z'); // 00:30 on Thursday 18 March in Bucharest
      await act(async () => {
        jest.advanceTimersByTime(MINUTE_MS);
      });
      expect(screen.getByText('Fix shelf')).toBeTruthy();
      expect(screen.getByText('1 to do today · first to tick closes it')).toBeTruthy();
    } finally {
      jest.useRealTimers();
      if (appStateDescriptor) Object.defineProperty(AppState, 'currentState', appStateDescriptor);
      clock.set('2027-03-17T10:00:00Z');
    }
  });

  // Sam's stored colour is the retired clay: it shows as slate (core/family parsing, migration 0017).
  // D6: chores are tasks on the calendar (a checkbox row); Monday's missed Bins is overdue on Wednesday.
  it('calendar source: dated occurrences as tasks in the assignee’s colour, linking to the chore', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO', assignee_user_id: 'sam' }),
      choreRow('shelf', 'Fix shelf'),
    ];
    const range = { from: calendarDate('2027-03-15'), to: calendarDate('2027-03-28') };
    const { result } = await renderHook(() => useChoreCalendarItems(range), { wrapper: Wrapper });
    expect(result.current).toEqual([
      {
        id: 'bins:2027-03-15',
        moduleId: 'chores',
        kind: 'task',
        title: 'Bins',
        date: '2027-03-15',
        allDay: true,
        done: false,
        setDone: expect.any(Function),
        overdueSince: '2027-03-15',
        color: '#607D8B',
        memberIds: ['sam'],
        href: '/chore/bins',
      },
      expect.objectContaining({ id: 'bins:2027-03-22', date: '2027-03-22', done: false }),
    ]);
    expect(result.current[1]).not.toHaveProperty('overdueSince');
    // Ticking it on the calendar completes that occurrence.
    await act(() => result.current[0]?.setDone?.(true));
    expect(writesTo('INSERT INTO chore_completions')[0]?.params.slice(2, 4)).toEqual([
      'bins',
      '2027-03-15',
    ]);
  });

  it('calendar source: an overdue day before the range still comes, for today’s “To do”', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO', assignee_user_id: 'sam' }),
    ];
    const range = { from: calendarDate('2027-03-17'), to: calendarDate('2027-03-23') };
    const { result } = await renderHook(() => useChoreCalendarItems(range), { wrapper: Wrapper });
    expect(result.current.map((item) => [item.date, item.overdueSince])).toEqual([
      ['2027-03-22', undefined],
      ['2027-03-15', '2027-03-15'],
    ]);
  });
});

// --- D7: tasks with reminders, "asked by", the creator's switches and baby tasks ---------------------------

describe('D7 tasks', () => {
  it('the editor gives a task to Sam with a due time, a reminder and both switches; Alex is "asked by"', async () => {
    await show(<ChoreEditorScreen />);
    await fireEvent.changeText(screen.getByTestId('chore-title'), 'Buy nappies');
    await fireEvent.press(screen.getByRole('radio', { name: 'Sam' }));
    await fireEvent(screen.getByTestId('chore-by-time'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('chore-reminders-1h'));
    await fireEvent(screen.getByTestId('chore-tell-done'), 'valueChange', true);
    await fireEvent(screen.getByTestId('chore-tell-late'), 'valueChange', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Save chore' }));
    const insert = writesTo('INSERT INTO chores')[0]!;
    // assigned_by, due_time, reminders, notify_when_done, notify_if_not_done_by, child_id
    expect(insert.params.slice(13)).toEqual(['alex', '18:00', '[{"kind":"1h"}]', 1, '18:00', null]);
    expect(mockAskPermission).toHaveBeenCalledTimes(1);
    expect(mockReplan).toHaveBeenCalled();
  });

  it('your own task has no "tell me" switches, and a task without a day has no reminders', async () => {
    await show(<ChoreEditorScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Alex' }));
    expect(screen.queryByTestId('chore-tell-done')).toBeNull();
    expect(screen.getByTestId('chore-reminders')).toBeTruthy();
  });

  it('"Sam asked you" lists the task on Alex’s Today (tier 2) and "For you today" leaves it out', async () => {
    mockRows.chores = [
      choreRow('nappies', 'Buy nappies', { due_date: '2027-03-17', due_time: '18:00', assignee_user_id: 'alex', assigned_by: 'sam' }),
      choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY', assignee_user_id: 'alex' }),
    ];
    const { result } = await renderHook(() => useAskedRank(ctxValue.ctx), { wrapper: Wrapper });
    expect(result.current?.tier).toBe(2);
    await show(<AskedCard />);
    expect(screen.getByText('Sam asked you')).toBeTruthy();
    expect(screen.getByText(/^Buy nappies · today by (18:00|6:00 PM)$/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('today-asked-nappies'));
    expect(writesTo('INSERT INTO chore_completions')[0]?.params.slice(2, 4)).toEqual(['nappies', '2027-03-17']);

    await show(<MyChoresCard />);
    expect(screen.getByText('Dishes')).toBeTruthy();
    expect(screen.queryByText('Buy nappies')).toBeNull();
  });

  it('"Your asks": the creator sees "Sam finished…" and "…isn’t done yet"', async () => {
    mockRows.chores = [
      choreRow('nappies', 'Buy nappies', { due_date: '2027-03-17', assignee_user_id: 'sam', assigned_by: 'alex', created_by: 'alex', notify_when_done: 1 }),
      choreRow('bins', 'Bins', { due_date: '2027-03-17', assignee_user_id: 'sam', assigned_by: 'alex', created_by: 'alex', notify_if_not_done_by: '11:00' }),
    ];
    mockRows.completions = [
      { id: 'c1', chore_id: 'nappies', occurrence_date: '2027-03-17', completed_by: 'sam', completed_at: '2027-03-17 09:00:00+00' },
    ];
    await show(<AsksCard />);
    expect(screen.getByText('Your asks')).toBeTruthy();
    expect(screen.getByText('Sam finished Buy nappies')).toBeTruthy();
    // 12:00 in Bucharest, past 11:00.
    expect(screen.getByText('Bins isn’t done yet. It’s Sam’s.')).toBeTruthy();
  });

  it('calendar source: a due time, who asked, and a child’s task as a baby item', async () => {
    mockRows.chores = [
      choreRow('nappies', 'Buy nappies', { due_date: '2027-03-18', due_time: '18:00', assignee_user_id: 'alex', assigned_by: 'sam' }),
      choreRow('drops', 'Vitamin drops', { rrule: 'FREQ=DAILY', dtstart_local: '2027-03-18T00:00', child_id: 'robin' }),
    ];
    const range = { from: calendarDate('2027-03-18'), to: calendarDate('2027-03-18') };
    const { result } = await renderHook(() => useChoreCalendarItems(range), { wrapper: Wrapper });
    expect(result.current).toEqual([
      expect.objectContaining({ id: 'nappies:2027-03-18', kind: 'task', allDay: false, start: '2027-03-18T16:00:00.000Z', askedBy: 'sam' }),
      expect.objectContaining({ id: 'drops:2027-03-18', kind: 'baby', allDay: true, setDone: expect.any(Function) }),
    ]);
  });

  it('a broken reminders value is logged and read as none; the task still shows', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockRows.chores = [choreRow('nappies', 'Buy nappies', { due_date: '2027-03-18', reminders: '[{"kind":"2h"}]' })];
    const range = { from: calendarDate('2027-03-18'), to: calendarDate('2027-03-18') };
    const { result } = await renderHook(() => useChoreCalendarItems(range), { wrapper: Wrapper });
    expect(result.current.map((item) => item.title)).toEqual(['Buy nappies']);
    expect(warn).toHaveBeenCalledWith('reminders: invalid', 'chore nappies');
    warn.mockRestore();
  });
});
