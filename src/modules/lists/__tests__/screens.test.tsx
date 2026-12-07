// Smoke tests (R29) for the Lists screens. Only the boundaries are doubles (R30): PowerSync
// (query results by table, recorded writes) and the router. The repo, logic and components are the real ones.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ModulesContext, type ModulesValue } from '@/core/modules/context';
import { FixedClock, instant, timeZoneId } from '@/core/time';

import { listsManifest } from '../manifest';
import AddToListScreen from '../screens/AddToListScreen';
import ListScreen from '../screens/ListScreen';
import ListsScreen from '../screens/ListsScreen';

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
  registry: [listsManifest],
  states: [],
  enabled: new Set(['lists']),
  enabledManifests: [listsManifest],
  ctx: {
    userId: 'alex',
    familyId: 'fam',
    children: [],
    clock,
    timeZone: timeZoneId('Europe/Bucharest'),
    enabledModules: new Set(['lists']),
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

// --- Lists --------------------------------------------------------------------------------------------

describe('Lists', () => {
  it('groups the lists by kind with what is left, "Shared with Sam", and creates one', async () => {
    mockRows.lists = [
      {
        id: 'l1',
        name: 'Groceries',
        kind: 'shopping',
        sort_key: 'a0',
        open_count: 2,
        total_count: 3,
      },
      { id: 'l2', name: 'Weekend', kind: 'packing', sort_key: 'a1', open_count: 4, total_count: 6 },
      { id: 'l3', name: 'House', kind: 'todo', sort_key: 'a2', open_count: 0, total_count: 0 },
    ];
    await show(<ListsScreen />);
    expect(screen.getByText('Shared with Sam')).toBeTruthy();
    expect(screen.getByTestId('lists-shopping')).toHaveTextContent(/Shopping.*Groceries.*2 to get/);
    expect(screen.getByTestId('lists-todo')).toHaveTextContent(/To-do.*House.*Nothing on it yet/);
    expect(screen.getByTestId('lists-packing')).toHaveTextContent(
      /Packing.*Weekend.*2 of 6 packed/,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Open Groceries' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/list/l1');

    await fireEvent.press(screen.getByTestId('new-list-open'));
    await fireEvent.press(screen.getByTestId('new-list-create'));
    expect(screen.getByText('Give the list a name.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('new-list-name'), 'Holiday');
    await fireEvent.press(screen.getByRole('tab', { name: 'Packing' }));
    await fireEvent.press(screen.getByTestId('new-list-create'));
    const insert = writesTo('INSERT INTO lists')[0]!;
    expect(insert.params.slice(1, 4)).toEqual(['fam', 'Holiday', 'packing']);
    expect(mockRouter.push).toHaveBeenCalledWith(`/list/${String(insert.params[0])}`);
    expect(screen.queryByTestId('new-list')).toBeNull();
  });

  it('screen readers can reorder lists within their kind with Move down', async () => {
    mockRows.lists = [
      {
        id: 'l1',
        name: 'Groceries',
        kind: 'shopping',
        sort_key: 'a0',
        open_count: 0,
        total_count: 2,
      },
      {
        id: 'l2',
        name: 'Pharmacy',
        kind: 'shopping',
        sort_key: 'a1',
        open_count: 0,
        total_count: 1,
      },
    ];
    await show(<ListsScreen />);
    expect(screen.getAllByText('All done')).toHaveLength(2);
    await fireEvent(screen.getByTestId('lists-order-shopping-handle-l1'), 'accessibilityAction', {
      nativeEvent: { actionName: 'moveDown' },
    });
    expect(writesTo('UPDATE lists SET sort_key')[0]?.params).toEqual(['a2', 'l1']);
  });

  it('deletes a list with a swipe (or the screen reader), with Undo', async () => {
    mockRows.lists = [
      {
        id: 'l1',
        name: 'Groceries',
        kind: 'shopping',
        sort_key: 'a0',
        open_count: 1,
        total_count: 1,
      },
    ];
    await show(<ListsScreen />);
    await fireEvent(screen.getByRole('button', { name: 'Open Groceries' }), 'accessibilityAction', {
      nativeEvent: { actionName: 'Delete' },
    });
    expect(writesTo('UPDATE lists SET deleted_at')[0]?.params).toEqual([clock.now(), 'l1']);
    expect(screen.getByText('List “Groceries” deleted')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('screen-undo-undo'));
    expect(writesTo('UPDATE lists SET deleted_at')[1]?.params).toEqual([null, 'l1']);
  });

  it('shows the empty state with no lists', async () => {
    await show(<ListsScreen />);
    expect(screen.getByTestId('lists-empty')).toBeTruthy();
  });
});

// --- List -----------------------------------------------------------------------------------------------------

describe('List screen', () => {
  beforeEach(() => {
    mockParams = { id: 'l1' };
    mockRows.lists = [
      {
        id: 'l1',
        name: 'Groceries',
        kind: 'shopping',
        sort_key: 'a0',
        open_count: 0,
        total_count: 0,
      },
    ];
    mockRows.items = [
      {
        id: 'i1',
        list_id: 'l1',
        text: 'Milk',
        checked_at: null,
        checked_by: null,
        assignee_user_id: null,
        sort_key: 'a0',
        created_by: 'sam',
      },
      {
        id: 'i2',
        list_id: 'l1',
        text: 'Eggs',
        checked_at: null,
        checked_by: null,
        assignee_user_id: null,
        sort_key: 'a1',
        created_by: 'alex',
      },
      {
        id: 'i3',
        list_id: 'l1',
        text: 'Bread',
        checked_at: '2027-03-17T09:00:00Z',
        checked_by: 'sam',
        assignee_user_id: null,
        sort_key: 'a2',
        created_by: null,
      },
    ];
  });

  it('adds an item at the top and keeps the field ready for the next', async () => {
    await show(<ListScreen />);
    expect(screen.getByText('Groceries')).toBeTruthy();
    expect(screen.getByText('2 to get')).toBeTruthy();
    expect(screen.getByTestId('items-checked')).toHaveTextContent(/In the basket · 1.*Bread/);
    expect(screen.getByTestId('items')).toHaveTextContent(/Milk.*Eggs/);
    await fireEvent.changeText(screen.getByTestId('item-text'), 'Butter');
    await fireEvent(screen.getByTestId('item-text'), 'submitEditing');
    const insert = writesTo('INSERT INTO list_items')[0]!;
    expect(insert.params.slice(1, 4)).toEqual(['fam', 'l1', 'Butter']);
    expect(screen.getByTestId('item-text').props.value).toBe('');
    await fireEvent.changeText(screen.getByTestId('item-text'), 'Jam');
    await fireEvent.press(screen.getByRole('button', { name: 'Add to Groceries' }));
    expect(writesTo('INSERT INTO list_items')[1]?.params[3]).toBe('Jam');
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
    expect(writesTo('UPDATE list_items SET checked_at')[0]?.params).toEqual([
      clock.now(),
      'alex',
      'i1',
    ]);
    expect(screen.getByText('In the basket: Milk')).toBeTruthy();
    await fireEvent(screen.getByTestId('item-i3-swipe'), 'swipeableWillOpen', 'right');
    expect(writesTo('UPDATE list_items SET checked_at')[1]?.params).toEqual([null, null, 'i3']);
    expect(screen.getByText('“Bread” unchecked')).toBeTruthy();
    await fireEvent(screen.getByTestId('item-i2-swipe'), 'swipeableWillOpen', 'left');
    expect(screen.getByText('“Eggs” deleted')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('screen-undo-undo'));
    expect(writesTo('UPDATE list_items SET deleted_at')[1]?.params).toEqual([null, 'i2']);
  });

  it('screen-reader delete action on an item', async () => {
    await show(<ListScreen />);
    await fireEvent(screen.getByRole('checkbox', { name: 'Check “Eggs”' }), 'accessibilityAction', {
      nativeEvent: { actionName: 'Delete' },
    });
    expect(writesTo('UPDATE list_items SET deleted_at')[0]?.params).toEqual([clock.now(), 'i2']);
  });

  it('Clear removes the ticked items in one go, with Undo', async () => {
    await show(<ListScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Clear 1 ticked item' }));
    expect(writesTo('UPDATE list_items SET deleted_at')[0]?.params).toEqual([clock.now(), 'i3']);
    expect(screen.getByText('Cleared 1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('screen-undo-undo'));
    expect(writesTo('UPDATE list_items SET deleted_at')[1]?.params).toEqual([null, 'i3']);
  });

  it('a packing list keeps its ticks (no Clear) and says "Packed"', async () => {
    mockRows.lists = [
      { id: 'l1', name: 'Weekend', kind: 'packing', sort_key: 'a0', open_count: 0, total_count: 0 },
    ];
    await show(<ListScreen />);
    expect(screen.getByTestId('items-checked')).toHaveTextContent(/Packed · 1/);
    expect(screen.queryByRole('button', { name: 'Clear 1 ticked item' })).toBeNull();
  });

  it('screen readers can reorder items with Move down', async () => {
    await show(<ListScreen />);
    await fireEvent(screen.getByTestId('items-order-handle-i1'), 'accessibilityAction', {
      nativeEvent: { actionName: 'moveDown' },
    });
    expect(writesTo('UPDATE list_items SET sort_key')[0]?.params).toEqual(['a2', 'i1']);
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

// --- Add to list (Quick-Log) -------------------------------------------------------------------------------

describe('Add to list', () => {
  it('adds to the shopping list by default, or the one picked', async () => {
    mockRows.lists = [
      { id: 'l0', name: 'To-do', kind: 'todo', sort_key: 'a0', open_count: 0, total_count: 0 },
      {
        id: 'l1',
        name: 'Groceries',
        kind: 'shopping',
        sort_key: 'a1',
        open_count: 0,
        total_count: 0,
      },
    ];
    await show(<AddToListScreen />);
    await fireEvent.changeText(screen.getByTestId('add-to-list-text'), 'Milk');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(writesTo('INSERT INTO list_items')[0]?.params.slice(1, 4)).toEqual([
      'fam',
      'l1',
      'Milk',
    ]);
    expect(screen.getByText('Added to Groceries')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'To-do' }));
    await fireEvent.changeText(screen.getByTestId('add-to-list-text'), 'Call school');
    await fireEvent(screen.getByTestId('add-to-list-text'), 'submitEditing');
    expect(writesTo('INSERT INTO list_items')[1]?.params.slice(1, 4)).toEqual([
      'fam',
      'l0',
      'Call school',
    ]);
  });

  it('without lists, it sends you to make one', async () => {
    await show(<AddToListScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Make a list' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/list');
  });
});
