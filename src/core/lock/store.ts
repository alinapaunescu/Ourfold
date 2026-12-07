// The app lock's state (D13): this phone's settings, whether the app is locked now, and whether a face or
// fingerprint check is on screen (the system prompt, or the PIN screen behind it, can send the app to the
// background; that must not count as leaving the app, or it would lock again straight after opening).
import { create } from 'zustand';

import { type LockSettings } from './decision';
import { readLockSettings, writeLockSettings } from './settings';

interface LockState {
  settings: LockSettings;
  locked: boolean;
  authenticating: boolean;
  /** Saves this phone's settings (SecureStore) and applies them at once. */
  setSettings: (patch: Partial<LockSettings>) => Promise<void>;
  lock: () => void;
  unlock: () => void;
  setAuthenticating: (value: boolean) => void;
}

const initial = readLockSettings();

export const useLockStore = create<LockState>((set, get) => ({
  settings: initial,
  // A cold start with the lock on starts locked.
  locked: initial.enabled,
  authenticating: false,
  setSettings: async (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    await writeLockSettings(settings);
  },
  lock: () => set({ locked: true }),
  unlock: () => set({ locked: false }),
  setAuthenticating: (value) => set({ authenticating: value }),
}));
