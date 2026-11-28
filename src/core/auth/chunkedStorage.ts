// Session storage for Supabase Auth on top of the device keychain/keystore (expo-secure-store).
// SecureStore warns above ~2 KB per value on Android, and a Supabase session (two JWTs + the user object) can
// be larger, so values are split into chunks: `<key>.n` holds the count, `<key>.0`, `<key>.1`... the parts.

/** The subset of expo-secure-store this needs, so tests can pass an in-memory map. */
export interface KeyValueBackend {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

/** Matches Supabase's `SupportedStorage` shape. */
export interface AsyncStorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const CHUNK_SIZE = 1800;
const MAX_CHUNKS = 64;

const countKey = (key: string) => `${key}.n`;
const chunkKey = (key: string, index: number) => `${key}.${index}`;

function splitIntoChunks(value: string): string[] {
  const chunks: string[] = [];
  for (let start = 0; start < value.length; start += CHUNK_SIZE) {
    chunks.push(value.slice(start, start + CHUNK_SIZE));
  }
  return chunks.length > 0 ? chunks : [''];
}

async function readCount(backend: KeyValueBackend, key: string): Promise<number | null> {
  const raw = await backend.getItemAsync(countKey(key));
  if (raw === null) return null;
  const count = Number(raw);
  return Number.isInteger(count) && count >= 1 && count <= MAX_CHUNKS ? count : null;
}

export function createChunkedStorage(backend: KeyValueBackend): AsyncStorageLike {
  return {
    async getItem(key) {
      const count = await readCount(backend, key);
      if (count === null) return null;
      const parts: string[] = [];
      for (let i = 0; i < count; i += 1) {
        const part = await backend.getItemAsync(chunkKey(key, i));
        if (part === null) return null; // incomplete write: treat as no session
        parts.push(part);
      }
      return parts.join('');
    },

    async setItem(key, value) {
      const chunks = splitIntoChunks(value);
      if (chunks.length > MAX_CHUNKS) throw new Error('value too large for secure storage');
      const previous = (await readCount(backend, key)) ?? 0;
      for (const [i, chunk] of chunks.entries()) await backend.setItemAsync(chunkKey(key, i), chunk);
      await backend.setItemAsync(countKey(key), String(chunks.length));
      for (let i = chunks.length; i < previous; i += 1) await backend.deleteItemAsync(chunkKey(key, i));
    },

    async removeItem(key) {
      const count = (await readCount(backend, key)) ?? 0;
      await backend.deleteItemAsync(countKey(key));
      for (let i = 0; i < count; i += 1) await backend.deleteItemAsync(chunkKey(key, i));
    },
  };
}
