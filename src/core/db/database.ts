// Opens the on-device database: SQLite through OP-SQLite with SQLCipher (enabled in package.json → "op-sqlite").
// The 256-bit key is generated once per install and kept in the keychain/keystore, never in the file system.
import { getRandomBytes } from 'expo-crypto';
import { PowerSyncDatabase, type Schema } from '@powersync/react-native';

import { secureBackend } from '@/core/auth';

const DB_FILENAME = 'ourfold.db';
const DB_KEY_NAME = 'ourfold.db-key';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function getOrCreateDbKey(): Promise<string> {
  const existing = await secureBackend.getItemAsync(DB_KEY_NAME);
  if (existing) return existing;
  const key = toHex(getRandomBytes(32));
  await secureBackend.setItemAsync(DB_KEY_NAME, key);
  return key;
}

export async function openDatabase(schema: Schema): Promise<PowerSyncDatabase> {
  const encryptionKey = await getOrCreateDbKey();
  const db = new PowerSyncDatabase({
    schema,
    database: { dbFilename: DB_FILENAME, sqliteOptions: { encryptionKey } },
  });
  await db.init();
  return db;
}
