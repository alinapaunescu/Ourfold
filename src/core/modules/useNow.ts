// "Now" and "today" for screens that stay open: running timers, "last feed … ago", the calendar's "Next up", the
// chores due today. Timers derive elapsed time from started_at and this clock, never by counting in state (Phase 7
// pitfall). Both tick only while the screen is focused and the app is in the foreground, and are read afresh when
// either comes back.
//
// The clock's value lives in state, set from the timers. Reading `clock.now()` or `clock.today()` in render (or in a
// useMemo keyed on a tick) doesn't work: the React Compiler memoizes the call on `clock` alone, which froze timers
// at 0:00 and kept yesterday's date on screens left open past midnight.
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { dayPart, type CalendarDate, type Clock, type DayPart, type Instant, type TimeZoneId } from '@/core/time';

import { useModuleContext } from './context';

export const SECOND_MS = 1000;
export const MINUTE_MS = 60_000;

/** True while the screen is focused and the app is in the foreground. */
function useVisible(): boolean {
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);

  return focused && active;
}

/** Calls `read` right away (the screen or the app just became visible), then every `intervalMs`. */
function every(intervalMs: number, read: () => void): () => void {
  const first = setTimeout(read, 0);
  const timer = setInterval(read, intervalMs);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}

export function useNow(intervalMs: number): Instant {
  const { clock } = useModuleContext();
  const visible = useVisible();
  const [now, setNow] = useState(() => clock.now());

  useEffect(() => {
    if (!visible) return;
    return every(intervalMs, () => setNow(clock.now()));
  }, [clock, visible, intervalMs]);

  return now;
}

/**
 * The calendar day it is in `timeZone` (default: the module context's zone), moving on at midnight. It checks every
 * minute but re-renders only when the date changes.
 */
export function useToday(timeZone?: TimeZoneId): CalendarDate {
  const { clock, timeZone: contextZone } = useModuleContext();
  return useTodayOn(clock, timeZone ?? contextZone);
}

/** useToday for screens outside the module context (the family's child forms): the clock is passed in. */
export function useTodayOn(clock: Clock, timeZone: TimeZoneId): CalendarDate {
  const visible = useVisible();
  const [today, setToday] = useState(() => clock.today(timeZone));

  useEffect(() => {
    if (!visible) return;
    return every(MINUTE_MS, () => setToday(clock.today(timeZone)));
  }, [clock, timeZone, visible]);

  return today;
}

/** The time band it is in `timeZone` (default: the module context's zone): morning, day, evening or night (D5). */
export function useDayPart(timeZone?: TimeZoneId): DayPart {
  const { timeZone: contextZone } = useModuleContext();
  const now = useNow(MINUTE_MS);
  return dayPart(now, timeZone ?? contextZone);
}
