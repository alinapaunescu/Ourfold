// The app lock gate on screen (D13): locked at start, unlocking, "only the night look" at night, and locking again
// after "Lock after" when the app comes back. Bucharest; 12:00 is day, 03:00 is in the default 22:00–06:00 window.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import '@/core/i18n';
import { FixedClock, timeZoneId } from '@/core/time';

import { DEFAULT_LOCK_SETTINGS, type LockSettings } from '../decision';
import { LockGate } from '../LockGate';
import { useLockStore } from '../store';

const mockRouter = { push: jest.fn() };
let mockPath = '/home';
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, usePathname: () => mockPath }));
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
  getItem: () => null,
  setItemAsync: jest.fn(async () => undefined),
}));
const mockAuthenticate = jest.fn(async (): Promise<'ok' | 'cancelled' | 'cantLock'> => 'ok');
jest.mock('../biometrics', () => ({ authenticate: () => mockAuthenticate() }));
jest.mock('@/core/prefs', () => {
  const actual = jest.requireActual<typeof import('@/core/prefs/prefs')>('@/core/prefs/prefs');
  return { nightLookPrefsOf: actual.nightLookPrefsOf, useResolvedPrefs: () => actual.resolvePrefs({}) };
});

const TZ = timeZoneId('Europe/Bucharest');
const DAY = '2026-12-08T10:00:00Z'; // 12:00 in Bucharest
const NIGHT = '2026-12-08T01:00:00Z'; // 03:00
const ROUTES = ['/infant/night', '/infant/entry/new'] as const;

let appStateHandler: ((state: AppStateStatus) => void) | null = null;
beforeEach(() => {
  jest.clearAllMocks();
  mockPath = '/home';
  mockAuthenticate.mockResolvedValue('ok');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    appStateHandler = handler as (state: AppStateStatus) => void;
    return { remove: jest.fn() } as never;
  });
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
});

function setLock(settings: Partial<LockSettings>, locked: boolean) {
  useLockStore.setState({ settings: { ...DEFAULT_LOCK_SETTINGS, ...settings }, locked, authenticating: false });
}

async function show(clock: FixedClock, routes: readonly `/${string}`[] = ROUTES) {
  return render(
    <LockGate clock={clock} timeZone={TZ} nightLookRoutes={routes}>
      <Text>Family data</Text>
    </LockGate>,
  );
}

async function appState(state: AppStateStatus) {
  await act(async () => appStateHandler?.(state));
}

it('with the lock off, the app opens straight away', async () => {
  setLock({ enabled: false }, false);
  await show(new FixedClock(DAY));
  expect(screen.getByText('Family data')).toBeTruthy();
  expect(screen.queryByTestId('app-locked')).toBeNull();
});

it('locked at start: "Ourfold is locked" asks at once, and a face or fingerprint opens it', async () => {
  setLock({ enabled: true }, true);
  mockAuthenticate.mockResolvedValueOnce('cancelled');
  await show(new FixedClock(DAY));
  expect(screen.getByText('Ourfold is locked')).toBeTruthy();
  expect(mockAuthenticate).toHaveBeenCalledTimes(1);
  // Cancelled: still locked, and the content is hidden from screen readers.
  await act(async () => undefined);
  expect(screen.getByTestId('app-locked')).toBeTruthy();
  expect(screen.queryByText('Family data')).toBeNull();
  await fireEvent.press(screen.getByTestId('app-unlock'));
  expect(mockAuthenticate).toHaveBeenCalledTimes(2);
  expect(screen.queryByTestId('app-locked')).toBeNull();
  expect(screen.getByText('Family data')).toBeTruthy();
});

it('opens when this phone can no longer check (no face, fingerprint or screen lock left)', async () => {
  setLock({ enabled: true }, true);
  mockAuthenticate.mockResolvedValueOnce('cantLock');
  await show(new FixedClock(DAY));
  await act(async () => undefined);
  expect(screen.queryByTestId('app-locked')).toBeNull();
});

describe('at 03:00 with "Night look opens without the lock"', () => {
  it('goes straight to the night look, which shows without the lock', async () => {
    setLock({ enabled: true, nightOpen: true }, true);
    await show(new FixedClock(NIGHT));
    expect(mockRouter.push).toHaveBeenCalledWith('/infant/night');
    expect(mockAuthenticate).not.toHaveBeenCalled();

    mockPath = '/infant/night';
    await show(new FixedClock(NIGHT));
    expect(screen.queryByTestId('app-locked')).toBeNull();
    expect(screen.getByText('Family data')).toBeTruthy();
  });

  it('everything else (Settings) stays locked, with a way back to the night look', async () => {
    setLock({ enabled: true, nightOpen: true }, true);
    mockPath = '/settings';
    await show(new FixedClock(NIGHT));
    expect(screen.getByTestId('app-locked')).toBeTruthy();
    expect(mockAuthenticate).not.toHaveBeenCalled();
    jest.clearAllMocks();
    await fireEvent.press(screen.getByTestId('app-open-night'));
    expect(mockRouter.push).toHaveBeenCalledWith('/infant/night');
  });

  it('with the switch off, the night look is locked too', async () => {
    setLock({ enabled: true, nightOpen: false }, true);
    mockAuthenticate.mockResolvedValueOnce('cancelled');
    await show(new FixedClock(NIGHT));
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(screen.getByText('The night look is locked too.')).toBeTruthy();
    expect(screen.queryByTestId('app-open-night')).toBeNull();
  });

  it('without the Baby module there is no night look to open', async () => {
    setLock({ enabled: true, nightOpen: true }, true);
    mockAuthenticate.mockResolvedValueOnce('cancelled');
    await show(new FixedClock(NIGHT), []);
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(screen.getByTestId('app-locked')).toBeTruthy();
  });

  it('by day the night look is locked like everything else', async () => {
    setLock({ enabled: true, nightOpen: true }, true);
    mockPath = '/infant/night';
    mockAuthenticate.mockResolvedValueOnce('cancelled');
    await show(new FixedClock(DAY));
    expect(screen.getByTestId('app-locked')).toBeTruthy();
  });
});

describe('coming back to the app', () => {
  it('locks again once "Lock after" (1 min) has passed, not before', async () => {
    setLock({ enabled: true, afterMinutes: 1 }, false);
    const clock = new FixedClock(DAY);
    mockAuthenticate.mockResolvedValue('cancelled');
    await show(clock);
    await appState('background');
    clock.advanceMinutes(0.5);
    await appState('active');
    expect(screen.queryByTestId('app-locked')).toBeNull();

    await appState('background');
    clock.advanceMinutes(2);
    await appState('active');
    expect(screen.getByTestId('app-locked')).toBeTruthy();
    expect(mockAuthenticate).toHaveBeenCalledTimes(1);
  });

  it('"At once" locks after any time away', async () => {
    setLock({ enabled: true, afterMinutes: 0 }, false);
    mockAuthenticate.mockResolvedValue('cancelled');
    await show(new FixedClock(DAY));
    await appState('background');
    await appState('active');
    expect(screen.getByTestId('app-locked')).toBeTruthy();
  });

  it('the face or fingerprint prompt itself sending the app to the background doesn’t lock it again', async () => {
    setLock({ enabled: true, afterMinutes: 0 }, false);
    await show(new FixedClock(DAY));
    useLockStore.setState({ authenticating: true });
    await appState('background');
    useLockStore.setState({ authenticating: false });
    await appState('active');
    expect(screen.queryByTestId('app-locked')).toBeNull();
  });
});
