// "Now" for live displays (Phase 7 pitfall): timers derive elapsed time from started_at and this clock, never by
// counting in state. It ticks only while the screen is focused and the app is in the foreground, and is read
// afresh when either comes back.
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { useModuleContext } from '@/core/modules';
import type { Instant } from '@/core/time';

export const SECOND_MS = 1000;
export const MINUTE_MS = 60_000;

export function useNow(intervalMs: number): Instant {
  const { clock } = useModuleContext();
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!focused || !active) return;
    const timer = setInterval(() => setTick((n) => n + 1), intervalMs);
    return () => clearInterval(timer);
  }, [focused, active, intervalMs]);

  // Read again on every tick and whenever the screen or the app becomes visible.
  return useMemo(() => {
    void tick;
    void focused;
    void active;
    return clock.now();
  }, [clock, tick, focused, active]);
}
