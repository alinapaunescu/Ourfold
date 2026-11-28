// The device keychain (iOS) / Keystore-backed storage (Android), wrapped for the auth session and the DB key.
import * as SecureStore from 'expo-secure-store';

import { createChunkedStorage, type KeyValueBackend } from './chunkedStorage';

// Readable after the first unlock, so a background token refresh works; never synced to other devices.
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const secureBackend: KeyValueBackend = {
  getItemAsync: (key) => SecureStore.getItemAsync(key, options),
  setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, options),
  deleteItemAsync: (key) => SecureStore.deleteItemAsync(key, options),
};

/** Storage for the Supabase session. */
export const sessionStorage = createChunkedStorage(secureBackend);
