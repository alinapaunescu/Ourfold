// App lock settings (D13): on this phone only, in SecureStore (the Keychain / Keystore), never synced. Read
// synchronously at start so a locked app never shows a frame of the family's data first.
import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';

import { DEFAULT_LOCK_SETTINGS, LOCK_AFTER_MINUTES, type LockSettings } from './decision';

export const LOCK_SETTINGS_KEY = 'ourfold.appLock';

const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const schema = z.object({
  enabled: z.boolean().catch(DEFAULT_LOCK_SETTINGS.enabled),
  afterMinutes: z
    .number()
    .refine((value) => (LOCK_AFTER_MINUTES as readonly number[]).includes(value))
    .catch(DEFAULT_LOCK_SETTINGS.afterMinutes),
  nightOpen: z.boolean().catch(DEFAULT_LOCK_SETTINGS.nightOpen),
});

/** Anything unreadable counts as the defaults (lock off). */
export function parseLockSettings(raw: string | null | undefined): LockSettings {
  if (!raw) return DEFAULT_LOCK_SETTINGS;
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? (parsed.data as LockSettings) : DEFAULT_LOCK_SETTINGS;
  } catch {
    return DEFAULT_LOCK_SETTINGS;
  }
}

export function readLockSettings(): LockSettings {
  try {
    return parseLockSettings(SecureStore.getItem(LOCK_SETTINGS_KEY, options));
  } catch {
    return DEFAULT_LOCK_SETTINGS;
  }
}

export async function writeLockSettings(settings: LockSettings): Promise<void> {
  await SecureStore.setItemAsync(LOCK_SETTINGS_KEY, JSON.stringify(settings), options);
}
