import { CHUNK_SIZE, createChunkedStorage, type KeyValueBackend } from '../chunkedStorage';
import { normalizeCode, normalizeEmail } from '../email';
import { classifyAuthError } from '../errors';

function memoryBackend(): KeyValueBackend & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItemAsync: async (key) => map.get(key) ?? null,
    setItemAsync: async (key, value) => {
      map.set(key, value);
    },
    deleteItemAsync: async (key) => {
      map.delete(key);
    },
  };
}

describe('chunked secure storage', () => {
  it('round-trips small, empty and multi-chunk values', async () => {
    const backend = memoryBackend();
    const storage = createChunkedStorage(backend);
    for (const value of ['', 'short', 'x'.repeat(CHUNK_SIZE), 'y'.repeat(CHUNK_SIZE * 3 + 7)]) {
      await storage.setItem('sb-session', value);
      expect(await storage.getItem('sb-session')).toBe(value);
    }
  });

  it('keeps every stored value under the chunk size', async () => {
    const backend = memoryBackend();
    await createChunkedStorage(backend).setItem('k', 'z'.repeat(5000));
    for (const value of backend.map.values()) expect(value.length).toBeLessThanOrEqual(CHUNK_SIZE);
  });

  it('removes leftover chunks when a value shrinks', async () => {
    const backend = memoryBackend();
    const storage = createChunkedStorage(backend);
    await storage.setItem('k', 'a'.repeat(CHUNK_SIZE * 3));
    await storage.setItem('k', 'b');
    expect([...backend.map.keys()].sort()).toEqual(['k.0', 'k.n']);
    expect(await storage.getItem('k')).toBe('b');
  });

  it('returns null for missing, removed or half-written values', async () => {
    const backend = memoryBackend();
    const storage = createChunkedStorage(backend);
    expect(await storage.getItem('k')).toBeNull();
    await storage.setItem('k', 'c'.repeat(CHUNK_SIZE * 2));
    backend.map.delete('k.1');
    expect(await storage.getItem('k')).toBeNull();
    backend.map.set('k.n', 'garbage');
    expect(await storage.getItem('k')).toBeNull();
    await storage.removeItem('k');
    expect(backend.map.size).toBe(1); // only the orphaned k.0 from the corrupted count
  });

  it('removes all of a value', async () => {
    const backend = memoryBackend();
    const storage = createChunkedStorage(backend);
    await storage.setItem('k', 'd'.repeat(CHUNK_SIZE * 2 + 1));
    await storage.removeItem('k');
    expect(backend.map.size).toBe(0);
  });
});

describe('classifyAuthError', () => {
  it.each<[object, string]>([
    [{ name: 'AuthRetryableFetchError', status: 0 }, 'network'],
    [{ code: 'over_email_send_rate_limit', status: 429 }, 'rateLimited'],
    [{ status: 429 }, 'rateLimited'],
    [{ code: 'otp_expired', status: 403 }, 'codeInvalid'],
    [{ code: 'email_address_invalid', status: 400 }, 'emailInvalid'],
    [{ code: 'identity_already_exists', status: 422 }, 'alreadyLinked'],
    [{ code: 'manual_linking_disabled', status: 404 }, 'linkingDisabled'],
    [{ code: 'email_address_not_authorized', status: 400 }, 'emailSignInUnavailable'],
    [{ code: 'provider_disabled', status: 400 }, 'googleConfig'],
    [{ code: 'something_new', status: 500 }, 'unknown'],
  ])('%j → %s', (error, expected) => {
    expect(classifyAuthError(error)).toBe(expected);
  });
});

describe('normalizeEmail / normalizeCode', () => {
  it.each([
    ['  Alex@Example.com ', 'alex@example.com'],
    ['not-an-email', null],
    ['', null],
  ])('email %j → %j', (input, expected) => {
    expect(normalizeEmail(input)).toBe(expected);
  });

  it.each([
    ['123456', '123456'],
    ['123 456', '123456'],
    ['12345', null],
    ['12345a', null],
    ['12345678', '12345678'],
  ])('code %j → %j', (input, expected) => {
    expect(normalizeCode(input)).toBe(expected);
  });
});
