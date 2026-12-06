// The night look's small rules (D9). Pure.
import { instantToMillis, shouldShowNightLook, type Instant, type NightLookPrefs, type TimeZoneId } from '@/core/time';

/** "2 h 04" (hours and zero-padded minutes) from 60 minutes on, else whole minutes: read it half-asleep. */
export function sinceParts(minutes: number): { hours: number; minutes: string } | { minutes: number } {
  const whole = Math.max(0, Math.floor(minutes));
  if (whole < 60) return { minutes: whole };
  return { hours: Math.floor(whole / 60), minutes: String(whole % 60).padStart(2, '0') };
}

/** Longer than any night window: a night look shown this long ago belongs to another night. */
const SAME_NIGHT_MS = 12 * 60 * 60_000;

/**
 * Should the Baby screen open the night look by itself now? In the night window (or on duty), and only once
 * per night: after "Day look" or Android back it stays in the day look until the next night.
 */
export function shouldAutoOpenNightLook(
  now: Instant,
  tz: TimeZoneId,
  prefs: NightLookPrefs,
  onDuty: boolean | null,
  lastShownAt: Instant | null,
): boolean {
  if (!shouldShowNightLook({ now, tz, prefs, onDuty })) return false;
  if (lastShownAt === null) return true;
  const sameNight =
    instantToMillis(now) - instantToMillis(lastShownAt) < SAME_NIGHT_MS &&
    shouldShowNightLook({ now: lastShownAt, tz, prefs, onDuty });
  return !sameNight;
}
