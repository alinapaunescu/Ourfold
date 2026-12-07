// Face, fingerprint or the phone's own unlock, through expo-local-authentication (D13, tech_stack §5.4). Loaded
// on first use, not imported: the package asks for its native module as soon as it loads, and a dev build made
// before D13 has none. Metro reports a failing require to the global error handler (a red screen in development,
// a crash in a release build) instead of throwing it, so the native module is looked up first, without throwing.
// Without it App lock is simply unavailable.
import { requireOptionalNativeModule } from 'expo';

type LocalAuthentication = typeof import('expo-local-authentication');

let loaded: LocalAuthentication | null | undefined;

async function load(): Promise<LocalAuthentication | null> {
  if (loaded === undefined) {
    loaded =
      requireOptionalNativeModule('ExpoLocalAuthentication') === null
        ? null
        : // Only reached when the native module exists, so loading the package can't fail (see above).
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          (require('expo-local-authentication') as LocalAuthentication);
  }
  return loaded;
}

/** Whether App lock can be turned on: `ready`, or why not. */
export type LockSupport = 'ready' | 'notEnrolled' | 'noHardware' | 'unavailable';

export async function lockSupport(): Promise<LockSupport> {
  const auth = await load();
  if (!auth) return 'unavailable';
  try {
    if (!(await auth.hasHardwareAsync())) return 'noHardware';
    return (await auth.isEnrolledAsync()) ? 'ready' : 'notEnrolled';
  } catch {
    return 'unavailable';
  }
}

/**
 * `ok` when the person proved it's them; `cancelled` when they (or the system) stopped; `cantLock` when this phone
 * can no longer check (no face, fingerprint or screen lock left): the app then opens rather than locking someone out
 * of their own data.
 */
export type UnlockResult = 'ok' | 'cancelled' | 'cantLock';

const CANT_CHECK = new Set(['not_enrolled', 'not_available', 'passcode_not_set']);

export async function authenticate(labels: { promptMessage: string; cancelLabel: string }): Promise<UnlockResult> {
  const auth = await load();
  if (!auth) return 'cantLock';
  try {
    // The phone's PIN or pattern stays allowed as the fallback (disableDeviceFallback: false).
    const result = await auth.authenticateAsync({ ...labels, disableDeviceFallback: false });
    if (result.success) return 'ok';
    return CANT_CHECK.has(result.error) ? 'cantLock' : 'cancelled';
  } catch {
    return 'cancelled';
  }
}
