// Smoke tests (R29) for the Household screens and contributions. Only the boundaries are doubles (R30): PowerSync
// (query results by table, recorded writes) and the router. The repo, logic and components are the real ones.
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { events } from '@/core/events';
import { MINUTE_MS } from '@/core/modules';
import { ModulesContext, type ModulesValue } from '@/core/modules/context';
import { calendarDate, FixedClock, instant, timeZoneId } from '@/core/time';

import { useChoreCalendarItems } from '../components/calendarSource';
import { DueTodayCard, useDueTodayPriority } from '../components/DueTodayCard';
import { householdManifest } from '../manifest';
import AddToListScreen from '../screens/AddToListScreen';
import ChoreEditorScreen from '../screens/ChoreEditorScreen';
import HomeScreen from '../screens/HomeScreen';
import ListScreen from '../screens/ListScreen';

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
  registry: [householdManifest],
  states: [],
  enabled: new Set(['household']),
  enabledManifests: [householdManifest],
  ctx: {
    userId: 'alex',
    familyId: 'fam',
    children: [],
    clock,
    timeZone: timeZoneId('Europe/Bucharest'),
    enabledModules: new Set(['household']),
  },
  isLoading: false,
  writes: { setEnabled: jest.fn(), setHiddenForMe: jest.fn(), applyChanges: jest.fn() },
};

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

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

// --- Home: chores -------------------------------------------------------------------------------------------

describe('Home → Chores', () => {
  it('shows the empty state and opens the editor', async () => {
    await show(<HomeScreen />);
    expect(screen.getByText('No chores yet')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add a chore' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/household/chore/new');
  });

  it('sorts chores into sections with who and when', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO', assignee_user_id: 'sam' }),
      choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY', sort_key: 'a1' }),
      choreRow('plumber', 'Call plumber', { due_date: '2027-03-25' }),
      choreRow('shelf', 'Fix shelf'),
    ];
    await show(<HomeScreen />);
    expect(screen.getByTestId('chores-overdue')).toHaveTextContent(/Bins.*Sam · Due/);
    expect(screen.getByTestId('chores-today')).toHaveTextContent(/Dishes.*Anyone · Every day · Quick/);
    expect(screen.getByTestId('chores-upcoming')).toHaveTextContent(/Call plumber/);
    expect(screen.getByTestId('chores-anytime')).toHaveTextContent(/Fix shelf/);
  });

  it('one tap completes an occurrence, emits the event and offers undo', async () => {
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' })];
    const completed = jest.fn();
    const off = events.on('household.choreCompleted', completed);
    await show(<HomeScreen />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark “Dishes” done' }));
    expect(writesTo('INSERT INTO chore_completions')[0]?.params.slice(0, 5)).toEqual([
      expect.any(String),
      'fam',
      'dishes',
      '2027-03-17',
      'alex',
    ]);
    expect(completed).toHaveBeenCalledWith(
      expect.objectContaining({ choreId: 'dishes', occurrenceDate: '2027-03-17', userId: 'alex' }),
    );
    expect(screen.getByText('“Dishes” done')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('undo-toast-undo'));
    expect(screen.queryByText('“Dishes” done')).toBeNull();
    off();
  });

  it('swiping left deletes (soft) with undo', async () => {
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' })];
    await show(<HomeScreen />);
    await fireEvent(screen.getByTestId('chore-dishes-swipe'), 'swipeableWillOpen', 'left');
    expect(writesTo('UPDATE chores SET deleted_at')[0]?.params).toEqual([clock.now(), 'dishes']);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(writesTo('UPDATE chores SET deleted_at')[1]?.params).toEqual([null, 'dishes']);
  });

  it('the undo toast hides itself after 6 seconds (G4)', async () => {
    jest.useFakeTimers();
    mockRows.chores = [choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' })];
    await show(<HomeScreen />);
    await fireEvent(screen.getByTestId('chore-dishes-swipe'), 'swipeableWillOpen', 'right');
    expect(screen.getByTestId('undo-toast')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(5999);
    });
    expect(screen.getByTestId('undo-toast')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByTestId('undo-toast')).toBeNull();
    jest.useRealTimers();
  });
});

// --- Home: lists --------------------------------------------------------------------------------------------

describe('Home → Lists', () => {
  it('lists the family lists, creates one and opens it', async () => {
    mockRows.lists = [{ id: 'l1', name: 'Groceries', kind: 'shopping', sort_key: 'a0', open_count: 2 }];
    await show(<HomeScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Lists' }));
    expect(screen.getByRole('button', { name: 'Open Groceries' })).toBeTruthy();
    expect(screen.getByText('Shopping · 2 to go')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('new-list-create'));
    expect(screen.getByText('Give the list a name.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('new-list-name'), 'Holiday');
    await fireEvent.press(screen.getByRole('tab', { name: 'Packing' }));
    await fireEvent.press(screen.getByTestId('new-list-create'));
    const insert = writesTo('INSERT INTO lists')[0]!;
    expect(insert.params.slice(1, 4)).toEqual(['fam', 'Holiday', 'packing']);
    expect(mockRouter.push).toHaveBeenCalledWith(`/household/list/${String(insert.params[0])}`);
  });

  it('screen readers can reorder lists with Move down', async () => {
    mockRows.lists = [
      { id: 'l1', name: 'Groceries', kind: 'shopping', sort_key: 'a0', open_count: 0 },
      { id: 'l2', name: 'Chores', kind: 'todo', sort_key: 'a1', open_count: 0 },
    ];
    await show(<HomeScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Lists' }));
    expect(screen.getAllByText(/All done/)).toHaveLength(2);
    await fireEvent(screen.getByTestId('lists-handle-l1'), 'accessibilityAction', {
      nativeEvent: { actionName: 'moveDown' },
    });
    expect(writesTo('UPDATE lists SET sort_key')[0]?.params).toEqual(['a2', 'l1']);
  });
});

// --- List -----------------------------------------------------------------------------------------------------

describe('List screen', () => {
  beforeEach(() => {
    mockParams = { id: 'l1' };
    mockRows.lists = [{ id: 'l1', name: 'Groceries', kind: 'shopping', sort_key: 'a0', open_count: 0 }];
    mockRows.items = [
      { id: 'i1', list_id: 'l1', text: 'Milk', checked_at: null, checked_by: null, assignee_user_id: null, sort_key: 'a0' },
      { id: 'i2', list_id: 'l1', text: 'Eggs', checked_at: null, checked_by: null, assignee_user_id: null, sort_key: 'a1' },
      {
        id: 'i3',
        list_id: 'l1',
        text: 'Bread',
        checked_at: '2027-03-17T09:00:00Z',
        checked_by: 'sam',
        assignee_user_id: null,
        sort_key: 'a2',
      },
    ];
  });

  it('adds an item and keeps the field ready for the next', async () => {
    await show(<ListScreen />);
    expect(screen.getByText('Groceries')).toBeTruthy();
    expect(screen.getByText('Done (1)')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('item-text'), 'Butter');
    await fireEvent(screen.getByTestId('item-text'), 'submitEditing');
    expect(writesTo('INSERT INTO list_items')[0]?.params.slice(1, 4)).toEqual(['fam', 'l1', 'Butter']);
    expect(screen.getByTestId('item-text').props.value).toBe('');
  });

  it('clears the field before the write, so typing on starts the next item (found on device)', async () => {
    let release = () => {};
    mockInsertGate = new Promise((resolve) => {
      release = resolve;
    });
    try {
      await show(<ListScreen />);
      const field = () => screen.getByTestId('item-text');
      await fireEvent.changeText(field(), 'Eggs');
      await fireEvent(field(), 'submitEditing');
      await fireEvent(field(), 'submitEditing'); // a double Enter while the write is pending
      expect(field().props.value).toBe('');
      await fireEvent.changeText(field(), 'Bre');
      await act(async () => release());
      expect(field().props.value).toBe('Bre');
      expect(writesTo('INSERT INTO list_items').map((c) => c.params[3])).toEqual(['Eggs']);
    } finally {
      mockInsertGate = null;
    }
  });

  it('checks with a tap, unchecks with a swipe, deletes with undo', async () => {
    await show(<ListScreen />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Check “Milk”' }));
    expect(writesTo('UPDATE list_items SET checked_at')[0]?.params).toEqual([clock.now(), 'alex', 'i1']);
    expect(screen.getByText('“Milk” checked')).toBeTruthy();
    await fireEvent(screen.getByTestId('item-i3-swipe'), 'swipeableWillOpen', 'right');
    expect(writesTo('UPDATE list_items SET checked_at')[1]?.params).toEqual([null, null, 'i3']);
    await fireEvent(screen.getByTestId('item-i2-swipe'), 'swipeableWillOpen', 'left');
    expect(screen.getByText('“Eggs” deleted')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(writesTo('UPDATE list_items SET deleted_at')[1]?.params).toEqual([null, 'i2']);
  });

  it('screen-reader delete action on an item', async () => {
    await show(<ListScreen />);
    await fireEvent(screen.getByRole('checkbox', { name: 'Check “Eggs”' }), 'accessibilityAction', {
      nativeEvent: { actionName: 'Delete' },
    });
    expect(writesTo('UPDATE list_items SET deleted_at')[0]?.params).toEqual([clock.now(), 'i2']);
  });

  it('renames the list', async () => {
    await show(<ListScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Rename list' }));
    await fireEvent.changeText(screen.getByTestId('list-name'), 'Food');
    await fireEvent.press(screen.getByTestId('list-name-save'));
    expect(writesTo('UPDATE lists SET name')[0]?.params).toEqual(['Food', 'l1']);
  });

  it('says so when the list was deleted', async () => {
    mockRows.lists = [];
    await show(<ListScreen />);
    expect(screen.getByText('This list was deleted.')).toBeTruthy();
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
    expect(mockCalls).toEqual([{ sql: 'UPDATE chores SET title = ? WHERE id = ?', params: ['Wash up', 'dishes'] }]);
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
});

// --- Add to list (Quick-Log) -------------------------------------------------------------------------------

describe('Add to list', () => {
  it('adds to the shopping list by default, or the one picked', async () => {
    mockRows.lists = [
      { id: 'l0', name: 'To-do', kind: 'todo', sort_key: 'a0', open_count: 0 },
      { id: 'l1', name: 'Groceries', kind: 'shopping', sort_key: 'a1', open_count: 0 },
    ];
    await show(<AddToListScreen />);
    await fireEvent.changeText(screen.getByTestId('add-to-list-text'), 'Milk');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(writesTo('INSERT INTO list_items')[0]?.params.slice(1, 4)).toEqual(['fam', 'l1', 'Milk']);
    expect(screen.getByText('Added to Groceries')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'To-do' }));
    await fireEvent.changeText(screen.getByTestId('add-to-list-text'), 'Call school');
    await fireEvent(screen.getByTestId('add-to-list-text'), 'submitEditing');
    expect(writesTo('INSERT INTO list_items')[1]?.params.slice(1, 4)).toEqual(['fam', 'l0', 'Call school']);
  });

  it('without lists, it sends you to make one', async () => {
    await show(<AddToListScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Make a list' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/home');
  });
});

// --- Today and Calendar contributions ---------------------------------------------------------------------

describe('contributions', () => {
  it('Today card: overdue first, ticks chores, links to Home; priority follows the overdue count', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO' }),
      choreRow('dishes', 'Dishes', { rrule: 'FREQ=DAILY' }),
    ];
    await show(<DueTodayCard />);
    expect(screen.getByText('1 overdue · 1 to do today')).toBeTruthy();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark “Bins” done' }));
    expect(writesTo('INSERT INTO chore_completions')[0]?.params[3]).toBe('2027-03-15');
    await fireEvent.press(screen.getByRole('button', { name: 'Open chores' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/home');

    const { result } = await renderHook(() => useDueTodayPriority(ctxValue.ctx), { wrapper: Wrapper });
    expect(result.current).toBe(81);
  });

  it('Today card hides when nothing is due', async () => {
    const { result } = await renderHook(() => useDueTodayPriority(ctxValue.ctx), { wrapper: Wrapper });
    expect(result.current).toBeNull();
  });

  // Today stays mounted overnight. The React Compiler memoizes a `clock.today()` read in render on `clock` alone, so
  // the date has to come from useToday's ticking state (jest compiles with the compiler, like Metro).
  it('Today card moves on to the new day at midnight', async () => {
    const appStateDescriptor = Object.getOwnPropertyDescriptor(AppState, 'currentState');
    jest.useFakeTimers();
    // In the app, JS runs while the app is in the foreground (React Native's jest mock has no state here).
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true, writable: true });
    try {
      mockRows.chores = [choreRow('shelf', 'Fix shelf', { due_date: '2027-03-18' })]; // due tomorrow
      await show(<DueTodayCard />);
      expect(screen.queryByText('Fix shelf')).toBeNull();

      clock.set('2027-03-17T22:30:00Z'); // 00:30 on Thursday 18 March in Bucharest
      await act(async () => {
        jest.advanceTimersByTime(MINUTE_MS);
      });
      expect(screen.getByText('Fix shelf')).toBeTruthy();
      expect(screen.getByText('1 to do today')).toBeTruthy();
    } finally {
      jest.useRealTimers();
      if (appStateDescriptor) Object.defineProperty(AppState, 'currentState', appStateDescriptor);
      clock.set('2027-03-17T10:00:00Z');
    }
  });

  // Sam's stored colour is the retired clay: it shows as slate (core/family parsing, migration 0017).
  it('calendar source: dated occurrences in the assignee’s colour, linking to the chore', async () => {
    mockRows.chores = [
      choreRow('bins', 'Bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO', assignee_user_id: 'sam' }),
      choreRow('shelf', 'Fix shelf'),
    ];
    const range = { from: calendarDate('2027-03-15'), to: calendarDate('2027-03-28') };
    const { result } = await renderHook(() => useChoreCalendarItems(range), { wrapper: Wrapper });
    expect(result.current).toEqual([
      {
        id: 'bins:2027-03-15',
        moduleId: 'household',
        title: 'Bins',
        date: '2027-03-15',
        allDay: true,
        color: '#607D8B',
        memberIds: ['sam'],
        href: '/household/chore/bins',
      },
      expect.objectContaining({ id: 'bins:2027-03-22', date: '2027-03-22' }),
    ]);
  });
});
