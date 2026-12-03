// "Now" for live displays: running timers, "last feed … ago", the calendar's "Next up". Timers derive elapsed time
// from started_at and this clock, never by counting in state (Phase 7 pitfall). It ticks only while the screen is
// focused and the app is in the foreground, and is read afresh when either comes back.
//
// The clock's value lives in state, set from the timers. Reading `clock.now()` in render (or in a useMemo keyed on
// a tick) doesn't work: the React Compiler memoizes the call on `clock` alone, which froze timers at 0:00.
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { Instant } from '@/core/time';

import { useModuleContext } from './context';

export const SECOND_MS = 1000;
export const MINUTE_MS = 60_000;

export function useNow(intervalMs: number): Instant {
  const { clock } = useModuleContext();
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [now, setNow] = useState(() => clock.now());

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!focused || !active) return;
    const read = () => setNow(clock.now());
    // Right away when the screen or the app becomes visible, then on every tick.
    const first = setTimeout(read, 0);
    const timer = setInterval(read, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [clock, focused, active, intervalMs]);

  return now;
}
