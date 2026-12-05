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
  it('lists the family lists, creates one and opens it', async () => {
    mockRows.lists = [{ id: 'l1', name: 'Groceries', kind: 'shopping', sort_key: 'a0', open_count: 2 }];
    await show(<ListsScreen />);
    expect(screen.getByRole('button', { name: 'Open Groceries' })).toBeTruthy();
    expect(screen.getByText('Shopping · 2 to go')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('new-list-create'));
    expect(screen.getByText('Give the list a name.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('new-list-name'), 'Holiday');
    await fireEvent.press(screen.getByRole('tab', { name: 'Packing' }));
    await fireEvent.press(screen.getByTestId('new-list-create'));
    const insert = writesTo('INSERT INTO lists')[0]!;
    expect(insert.params.slice(1, 4)).toEqual(['fam', 'Holiday', 'packing']);
    expect(mockRouter.push).toHaveBeenCalledWith(`/list/${String(insert.params[0])}`);
  });

  it('screen readers can reorder lists with Move down', async () => {
    mockRows.lists = [
      { id: 'l1', name: 'Groceries', kind: 'shopping', sort_key: 'a0', open_count: 0 },
      { id: 'l2', name: 'Chores', kind: 'todo', sort_key: 'a1', open_count: 0 },
    ];
    await show(<ListsScreen />);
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
    expect(mockRouter.replace).toHaveBeenCalledWith('/list');
  });
});

