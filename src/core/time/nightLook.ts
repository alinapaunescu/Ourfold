// When the Baby screen opens in the night look (D9, ourfold-baby.html "When the night look turns on"):
//   1. with Night shifts (Phase 12): only for the parent on duty, and never for the other one;
//   2. otherwise in the night window, 22:00–06:00 on the wall clock in the family's zone by default (changeable in
//      Settings after D12, or off);
//   3. or by hand, any time (the "Night" button; not decided here).
// Read from the wall clock, so a DST night is still night at 03:30 either side of the jump. Pure (R23).
import { wallTime, wallTimeToMinutes } from './calendarDate';
import type { Instant, TimeZoneId, WallTime } from './types';
import { instantToLocal } from './zones';

export interface NightLookPrefs {
  /** From `from` up to `to` (may cross midnight); null = the night window is off. */
  window: { from: WallTime; to: WallTime } | null;
}

export const DEFAULT_NIGHT_LOOK: NightLookPrefs = {
  window: { from: wallTime('22:00'), to: wallTime('06:00') },
};

export interface NightLookInput {
  now: Instant;
  tz: TimeZoneId;
  prefs: NightLookPrefs;
  /** True or false while Night shifts plan tonight (Phase 12); null without shifts. */
  onDuty: boolean | null;
}

/** True when the wall clock in `tz` is in [from, to). A window crossing midnight wraps; from = to is empty. */
export function inNightWindow(now: Instant, tz: TimeZoneId, window: { from: WallTime; to: WallTime }): boolean {
  const minutes = wallTimeToMinutes(instantToLocal(now, tz).time);
  const from = wallTimeToMinutes(window.from);
  const to = wallTimeToMinutes(window.to);
  if (from === to) return false;
  return from < to ? minutes >= from && minutes < to : minutes >= from || minutes < to;
}

/** Should the Baby screen open in the night look now? */
export function shouldShowNightLook({ now, tz, prefs, onDuty }: NightLookInput): boolean {
  if (onDuty !== null) return onDuty;
  return prefs.window !== null && inNightWindow(now, tz, prefs.window);
}
