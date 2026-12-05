// One live copy of the prefs for the signed-in app (AppShell mounts PrefsProvider). Outside it, for example in a
// screen test, usePrefs() returns "nothing chosen yet" and writes do nothing.
import { createContext, useContext, type ReactNode } from 'react';

import { useStoredPrefs, type PrefsValue } from './repo';

const EMPTY: PrefsValue = { prefs: {}, isLoading: false, setPrefs: async () => {} };

export const PrefsContext = createContext<PrefsValue>(EMPTY);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const value = useStoredPrefs();
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): PrefsValue {
  return useContext(PrefsContext);
}
