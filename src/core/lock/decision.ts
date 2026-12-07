// The app lock's decisions (D13). Pure: the gate feeds in the device-only settings, the clock and the night look's
// answer, and draws what these return.
//   * On start, and on coming back after "Lock after" (at once / 1 min / 5 min), Ourfold is locked.
//   * Locked, with "Night look opens without the lock" on and the night look due now (your night hours; your night
//     shift from Phase 12), only the night look opens. Everything else stays locked.
import { instantToMillis, type Instant } from '@/core/time';

export const LOCK_AFTER_MINUTES = [0, 1, 5] as const;
export type LockAfterMinutes = (typeof LOCK_AFTER_MINUTES)[number];

/** Settings for this phone only (SecureStore, never synced). */
export interface LockSettings {
  enabled: boolean;
  afterMinutes: LockAfterMinutes;
  nightOpen: boolean;
}

export const DEFAULT_LOCK_SETTINGS: LockSettings = { enabled: false, afterMinutes: 1, nightOpen: true };

/** Coming back to the app: lock again when the lock is on and it was away at least "Lock after". */
export function shouldLockOnReturn(settings: LockSettings, backgroundedAt: Instant | null, now: Instant): boolean {
  if (!settings.enabled || backgroundedAt === null) return false;
  const awayMs = instantToMillis(now) - instantToMillis(backgroundedAt);
  // A clock set backwards while away counts as long enough: when in doubt, lock.
  return awayMs < 0 || awayMs >= settings.afterMinutes * 60_000;
}

/** What the gate shows: the app, the locked screen, or only the night look. */
export type GateView = 'open' | 'locked' | 'nightOnly';

export interface GateInput {
  settings: LockSettings;
  /** Locked since the start or the last return, and not opened since. */
  locked: boolean;
  /** `shouldShowNightLook` now. */
  night: boolean;
  /** An enabled module has a night look to open (the Baby module's). */
  hasNightLook: boolean;
}

export function gateView({ settings, locked, night, hasNightLook }: GateInput): GateView {
  if (!settings.enabled || !locked) return 'open';
  return settings.nightOpen && night && hasNightLook ? 'nightOnly' : 'locked';
}

/** Whether `pathname` is one of the night look's routes (or below one), which open while only the night look may. */
export function isNightLookRoute(pathname: string, routes: readonly string[]): boolean {
  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}
