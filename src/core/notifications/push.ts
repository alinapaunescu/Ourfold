// Push token registration (Phase 4 task 6): this device's Expo push token → push_tokens, through the online-only
// RPCs in supabase/migrations/0013. Android push needs the owner's Firebase setup (manual_tasks H6); until that
// is in the build, push is skipped on Android with a dev-only warning and local notifications still work.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getSupabase } from '@/core/auth';

export type PushPlatform = 'ios' | 'android';

export type PushSkipReason = 'unsupportedPlatform' | 'noPermission' | 'noProjectId';

export interface PushFacts {
  platform: string;
  permissionGranted: boolean;
  projectId: string | null;
}

/** Why push can't be registered on this device, or null when it can. Pure. */
export function pushSkipReason(facts: PushFacts): PushSkipReason | null {
  if (facts.platform !== 'ios' && facts.platform !== 'android') return 'unsupportedPlatform';
  if (!facts.permissionGranted) return 'noPermission';
  if (!facts.projectId) return 'noProjectId';
  return null;
}

function projectId(): string | null {
  const fromConfig: unknown = Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof fromConfig === 'string' && fromConfig.length > 0) return fromConfig;
  return Constants.easConfig?.projectId ?? null;
}

let registeredToken: string | null = null;

/**
 * Registers this device for push if it can. Never throws: push is a nice-to-have on top of local notifications.
 * Returns the token, or null when skipped or failed.
 */
export async function registerPushToken(permissionGranted: boolean): Promise<string | null> {
  const facts: PushFacts = {
    platform: Platform.OS,
    permissionGranted,
    projectId: projectId(),
  };
  if (pushSkipReason(facts) !== null) return null;
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId: facts.projectId ?? '',
    });
    const { error } = await getSupabase().rpc('register_push_token', {
      p_token: token,
      p_platform: facts.platform,
    });
    if (error) {
      console.warn('push token registration failed', error.code ?? 'unknown');
      return null;
    }
    registeredToken = token;
    return token;
  } catch {
    // On Android this is what happens until the build includes google-services.json (FCM).
    if (__DEV__ && facts.platform === 'android') {
      console.warn(
        'push skipped: Firebase (FCM) is not set up for Android yet (manual_tasks.md H6)',
      );
    } else {
      console.warn('push token unavailable');
    }
    return null;
  }
}

/** Removes this device's token from the account (called before sign-out). */
export async function unregisterPushToken(): Promise<void> {
  const token = registeredToken;
  if (token === null) return;
  registeredToken = null;
  try {
    await getSupabase().rpc('unregister_push_token', { p_token: token });
  } catch {
    console.warn('push token removal failed');
  }
}
