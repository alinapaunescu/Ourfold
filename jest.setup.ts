// Global Jest setup. Only boundaries are mocked here (R30): native modules that have no JS implementation.

// expo-crypto's Jest mock returns undefined for randomUUID; use Node's real Web Crypto implementation.
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<object>('expo-crypto'),
  randomUUID: () => crypto.randomUUID(),
}));

// PowerSync's React Native SDK loads native SQLite on import. Tests get inert stand-ins; a test that needs
// query results overrides `useQuery` / `usePowerSync` with jest.mocked(...).
jest.mock('@powersync/react-native', () => {
  // Plain constructor functions: Babel's mock-scope check trips over TS parameter properties.
  function Table(this: { columns: unknown }, columns: unknown) {
    this.columns = columns;
  }
  function Schema(this: { tables: unknown }, tables: unknown) {
    this.tables = tables;
  }
  return {
    column: { text: 'TEXT', integer: 'INTEGER', real: 'REAL' },
    Table,
    Schema,
    PowerSyncDatabase: jest.fn(),
    SyncStreamConnectionMethod: { HTTP: 'http', WEB_SOCKET: 'web-socket' },
  };
});

jest.mock('@powersync/react', () => ({
  PowerSyncContext: { Provider: ({ children }: { children: unknown }) => children },
  useQuery: jest.fn(() => ({ data: [], isLoading: false, isFetching: false, error: undefined })),
  usePowerSync: jest.fn(() => ({
    execute: jest.fn(async () => ({})),
    getUploadQueueStats: jest.fn(async () => ({ count: 0 })),
  })),
  useStatus: jest.fn(() => ({
    connected: true,
    connecting: false,
    uploading: false,
    downloading: false,
    hasSynced: true,
    uploadError: undefined,
    downloadError: undefined,
  })),
}));

// Gesture handler's swipeable row runs on Reanimated worklets, which can't start in Jest. Stand-in: a host element
// that keeps the swipe callback, so tests can fire `swipeableWillOpen` with 'right' (start action) or 'left' (end).
// Only `onSwipeableWillOpen` is kept: SwipeableRow acts on it (see there), so a regression to `onSwipeableOpen`
// fails the tests. Gesture handler's own Jest setup (detectors, native module) is loaded in jest.config.js.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  function Swipeable(props: {
    children?: import('react').ReactNode;
    testID?: string;
    onSwipeableWillOpen?: unknown;
  }) {
    return createElement(
      'RNSwipeable',
      { testID: props.testID, onSwipeableWillOpen: props.onSwipeableWillOpen },
      props.children,
    );
  }
  return { __esModule: true, default: Swipeable, SwipeDirection: { LEFT: 'left', RIGHT: 'right' } };
});

// @gorhom/bottom-sheet needs Reanimated worklets at import time; use the library's own Jest mock.
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual<object>('@gorhom/bottom-sheet/mock'));

// victory-native draws on Skia, which has no Jest renderer here: the charts become plain host elements that keep
// their data, and Skia's font lookup returns nothing (labels are drawn natively only).
jest.mock('victory-native', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const host = (name: string) =>
    function ChartPart(props: { children?: unknown; data?: unknown }) {
      return createElement(name, { data: props.data });
    };
  return {
    CartesianChart: host('CartesianChart'),
    Bar: host('Bar'),
    Line: host('Line'),
    Scatter: host('Scatter'),
  };
});
jest.mock('@shopify/react-native-skia', () => ({ matchFont: () => null }));
