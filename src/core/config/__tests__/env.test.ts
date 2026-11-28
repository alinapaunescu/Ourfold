import { parseEnv } from '../env';

const valid = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://abcdefgh.supabase.co',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_0123456789abcdef',
  EXPO_PUBLIC_POWERSYNC_URL: 'https://example.powersync.journeyapps.com',
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '1234-abcd.apps.googleusercontent.com',
};

describe('parseEnv', () => {
  it('accepts a complete configuration without the iOS client id', () => {
    expect(parseEnv(valid)).toEqual({ ok: true, env: valid });
  });

  it('treats an empty iOS client id as not set', () => {
    expect(parseEnv({ ...valid, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: ' ' })).toEqual({ ok: true, env: valid });
  });

  it('keeps a valid iOS client id', () => {
    const ios = '5678-efgh.apps.googleusercontent.com';
    expect(parseEnv({ ...valid, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: ios })).toEqual({
      ok: true,
      env: { ...valid, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: ios },
    });
  });

  it('lists every missing variable', () => {
    expect(parseEnv({})).toEqual({
      ok: false,
      missing: [
        'EXPO_PUBLIC_SUPABASE_URL',
        'EXPO_PUBLIC_SUPABASE_ANON_KEY',
        'EXPO_PUBLIC_POWERSYNC_URL',
        'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
      ],
    });
  });

  it('rejects a malformed URL or client id', () => {
    expect(parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_URL: 'not a url' })).toEqual({
      ok: false,
      missing: ['EXPO_PUBLIC_SUPABASE_URL'],
    });
    expect(parseEnv({ ...valid, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: 'nope' })).toEqual({
      ok: false,
      missing: ['EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID'],
    });
  });
});
