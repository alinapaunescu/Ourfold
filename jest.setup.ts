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

// @gorhom/bottom-sheet needs Reanimated worklets at import time; use the library's own Jest mock.
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual<object>('@gorhom/bottom-sheet/mock'));
