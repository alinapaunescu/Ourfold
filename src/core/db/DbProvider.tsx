// Opens the database once, connects it while someone is signed in, and wipes it on sign-out so the next
// account on this phone never sees the previous one's data.
import { PowerSyncContext } from '@powersync/react';
import { SyncStreamConnectionMethod, type PowerSyncDatabase, type Schema } from '@powersync/react-native';
import { useEffect, useState, type ReactNode } from 'react';

import { getSupabase, useAuthStore } from '@/core/auth';
import { getEnv } from '@/core/config/env';
import { systemClock } from '@/core/time';

import { createConnector, type SupabaseLike } from './connector';
import { openDatabase } from './database';
import { UPLOADABLE_TABLES } from './tables';

/** The open database, for code that runs outside React (a module's notification provider). */
let activeDatabase: PowerSyncDatabase | null = null;

export function getActiveDatabase(): PowerSyncDatabase | null {
  return activeDatabase;
}

export interface DbProviderProps {
  schema: Schema;
  /** Shown until the database is open (a fraction of a second after the first launch). */
  fallback: ReactNode;
  children: ReactNode;
}

export function DbProvider({ schema, fallback, children }: DbProviderProps) {
  const [db, setDb] = useState<PowerSyncDatabase | null>(null);
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.userId);

  useEffect(() => {
    let opened: PowerSyncDatabase | null = null;
    let active = true;
    void openDatabase(schema).then((database) => {
      opened = database;
      if (active) {
        activeDatabase = database;
        setDb(database);
      } else {
        void database.close();
      }
    });
    return () => {
      active = false;
      if (activeDatabase === opened) activeDatabase = null;
      void opened?.close();
    };
  }, [schema]);

  useEffect(() => {
    if (!db) return;
    if (status === 'signedIn' && userId !== null) {
      const config = getEnv();
      if (!config.ok) return;
      const supabase: SupabaseLike = getSupabase();
      void db.connect(
        createConnector({
          supabase,
          powersyncUrl: config.env.EXPO_PUBLIC_POWERSYNC_URL,
          uploadable: UPLOADABLE_TABLES,
          clock: systemClock,
        }),
        // WebSocket, not HTTP streaming: in Android dev builds expo-dev-launcher's network inspector
        // wraps OkHttp and holds streamed responses, so the HTTP stream never starts (ADR 004).
        { connectionMethod: SyncStreamConnectionMethod.WEB_SOCKET },
      );
    } else if (status === 'signedOut') {
      void db.disconnectAndClear().then(() => db.execute('DELETE FROM sync_errors'));
    }
  }, [db, status, userId]);

  if (!db) return fallback;
  return <PowerSyncContext.Provider value={db}>{children}</PowerSyncContext.Provider>;
}
