import { parseEnv } from '../env';

const valid = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://abcdefgh.supabase.co',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_0123456789abcdef',
  EXPO_PUBLIC_POWERSYNC_URL: 'https://example.powersync.journeyapps.com',
};

describe('parseEnv', () => {
  it('accepts a complete configuration', () => {
    expect(parseEnv(valid)).toEqual({ ok: true, env: valid });
  });

  it('lists every missing variable', () => {
    expect(parseEnv({})).toEqual({
      ok: false,
      missing: [
        'EXPO_PUBLIC_SUPABASE_URL',
        'EXPO_PUBLIC_SUPABASE_ANON_KEY',
        'EXPO_PUBLIC_POWERSYNC_URL',
      ],
    });
  });

  it('rejects a malformed URL', () => {
    expect(parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_URL: 'not a url' })).toEqual({
      ok: false,
      missing: ['EXPO_PUBLIC_SUPABASE_URL'],
    });
  });
});
