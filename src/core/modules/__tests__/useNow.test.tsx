// useNow drives every live display (running timers, "last feed … ago", the calendar's "Next up"). Jest compiles with the React Compiler
// like Metro does (jest.config.js), because the compiler once memoized `clock.now()` here so timers froze at 0:00
// on the phones while plain-React tests still passed.
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { ModulesContext, type ModulesValue } from '@/core/modules/context';
import { FixedClock, instant, timeZoneId } from '@/core/time';

import { MINUTE_MS, SECOND_MS, useNow, useToday } from '../useNow';

let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));

const clock = new FixedClock(instant('2026-12-01T10:00:00Z'));

const value: ModulesValue = {
  registry: [],
  states: [],
  enabled: new Set(),
  enabledManifests: [],
  ctx: {
    userId: 'alina',
    familyId: 'fam',
    children: [],
    clock,
    timeZone: timeZoneId('Europe/Bucharest'),
    enabledModules: new Set(),
  },
  isLoading: false,
  writes: { setEnabled: jest.fn(), setHiddenForMe: jest.fn(), applyChanges: jest.fn() },
};

function Wrapper({ children }: { children: ReactNode }) {
  return <ModulesContext.Provider value={value}>{children}</ModulesContext.Provider>;
}

let appStateListener: ((state: AppStateStatus) => void) | null = null;
const mockedCurrentState = Object.getOwnPropertyDescriptor(AppState, 'currentState');

beforeEach(() => {
  jest.useFakeTimers();
  clock.set('2026-12-01T10:00:00Z');
  mockFocused = true;
  appStateListener = null;
  // In the app, JS starts while the app is in the foreground (React Native's jest mock has no state here).
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true, writable: true });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: AppStateStatus) => void;
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  if (mockedCurrentState) Object.defineProperty(AppState, 'currentState', mockedCurrentState);
});

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

describe('useNow', () => {
  it('reads the clock again on every tick', async () => {
    const { result } = await renderHook(() => useNow(SECOND_MS), { wrapper: Wrapper });
    expect(result.current).toBe(instant('2026-12-01T10:00:00Z'));

    clock.set('2026-12-01T10:00:01Z');
    await advance(SECOND_MS);
    expect(result.current).toBe(instant('2026-12-01T10:00:01Z'));

    clock.set('2026-12-01T10:00:05Z');
    await advance(SECOND_MS);
    expect(result.current).toBe(instant('2026-12-01T10:00:05Z'));
  });

  it('does not tick in the background, and reads the clock again when the app comes back', async () => {
    const { result } = await renderHook(() => useNow(SECOND_MS), { wrapper: Wrapper });
    await act(async () => appStateListener?.('background'));

    clock.set('2026-12-01T10:10:00Z');
    await advance(5 * SECOND_MS);
    expect(result.current).toBe(instant('2026-12-01T10:00:00Z'));

    await act(async () => appStateListener?.('active'));
    await advance(0);
    expect(result.current).toBe(instant('2026-12-01T10:10:00Z'));
  });
});

describe('useToday', () => {
  it('moves on at midnight, and re-renders only when the date changes', async () => {
    clock.set('2026-12-01T21:58:00Z'); // 23:58 in Bucharest
    let renders = 0;
    const { result } = await renderHook(
      () => {
        renders += 1;
        return useToday();
      },
      { wrapper: Wrapper },
    );
    await advance(0);
    expect(result.current).toBe('2026-12-01');
    const before = renders;

    clock.set('2026-12-01T21:59:00Z');
    await advance(MINUTE_MS);
    expect(result.current).toBe('2026-12-01');
    expect(renders).toBe(before);

    clock.set('2026-12-01T22:00:00Z'); // midnight
    await advance(MINUTE_MS);
    expect(result.current).toBe('2026-12-02');
  });

  it('follows the zone it is given', async () => {
    clock.set('2026-12-01T23:00:00Z'); // 1:00 on 2 December in Bucharest, still 1 December in New York
    const { result, rerender } = await renderHook(
      ({ zone }: { zone: ReturnType<typeof timeZoneId> | undefined }) => useToday(zone),
      { wrapper: Wrapper, initialProps: { zone: undefined } },
    );
    expect(result.current).toBe('2026-12-02');
    await rerender({ zone: timeZoneId('America/New_York') });
    await advance(0);
    expect(result.current).toBe('2026-12-01');
  });
});
