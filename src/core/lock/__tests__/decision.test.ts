// The app lock's decisions (D13): locked × nightOpen × night × time since leaving the app.
import { addMinutes, instant } from '@/core/time';

import {
  DEFAULT_LOCK_SETTINGS,
  gateView,
  isNightLookRoute,
  shouldLockOnReturn,
  type GateView,
  type LockAfterMinutes,
  type LockSettings,
} from '../decision';
import { parseLockSettings } from '../settings';

jest.mock('expo-secure-store', () => ({ AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0 }));

const on = (fields: Partial<LockSettings> = {}): LockSettings => ({ ...DEFAULT_LOCK_SETTINGS, enabled: true, ...fields });
const LEFT = instant('2026-12-08T01:00:00Z');

describe('gateView', () => {
  it.each<[string, LockSettings, boolean, boolean, boolean, GateView]>([
    ['lock off', DEFAULT_LOCK_SETTINGS, true, true, true, 'open'],
    ['lock on, unlocked', on(), false, true, true, 'open'],
    ['locked by day', on(), true, false, true, 'locked'],
    ['locked at night, night look allowed', on(), true, true, true, 'nightOnly'],
    ['locked at night, night look locked too', on({ nightOpen: false }), true, true, true, 'locked'],
    ['locked at night, no Baby module', on(), true, true, false, 'locked'],
    ['unlocked at night', on(), false, true, true, 'open'],
  ])('%s', (_, settings, locked, night, hasNightLook, expected) => {
    expect(gateView({ settings, locked, night, hasNightLook })).toBe(expected);
  });

  it('every combination: only the night look ever opens while locked, and only when allowed and due', () => {
    for (const enabled of [false, true]) {
      for (const locked of [false, true]) {
        for (const nightOpen of [false, true]) {
          for (const night of [false, true]) {
            const view = gateView({ settings: on({ enabled, nightOpen }), locked, night, hasNightLook: true });
            if (!enabled || !locked) expect(view).toBe('open');
            else expect(view).toBe(nightOpen && night ? 'nightOnly' : 'locked');
          }
        }
      }
    }
  });
});

describe('shouldLockOnReturn', () => {
  it.each<[LockAfterMinutes, number, boolean]>([
    [0, 0, true],
    [0, 0.1, true],
    [1, 0.5, false],
    [1, 1, true],
    [5, 4.9, false],
    [5, 5, true],
    [5, 60, true],
  ])('lock after %s min, away %s min → %s', (afterMinutes, away, expected) => {
    expect(shouldLockOnReturn(on({ afterMinutes }), LEFT, addMinutes(LEFT, away))).toBe(expected);
  });

  it('never with the lock off, or without having left', () => {
    expect(shouldLockOnReturn(DEFAULT_LOCK_SETTINGS, LEFT, addMinutes(LEFT, 60))).toBe(false);
    expect(shouldLockOnReturn(on(), null, addMinutes(LEFT, 60))).toBe(false);
  });

  it('a clock set backwards while away locks', () => {
    expect(shouldLockOnReturn(on({ afterMinutes: 5 }), LEFT, addMinutes(LEFT, -30))).toBe(true);
  });
});

it('isNightLookRoute', () => {
  const routes = ['/infant/night', '/infant/entry/new'];
  expect(isNightLookRoute('/infant/night', routes)).toBe(true);
  expect(isNightLookRoute('/infant/entry/new', routes)).toBe(true);
  expect(isNightLookRoute('/infant', routes)).toBe(false);
  expect(isNightLookRoute('/infant/nightly', routes)).toBe(false);
  expect(isNightLookRoute('/settings', routes)).toBe(false);
  expect(isNightLookRoute('/infant/night', [])).toBe(false);
});

describe('parseLockSettings', () => {
  it.each<[string | null, LockSettings]>([
    [null, DEFAULT_LOCK_SETTINGS],
    ['not json', DEFAULT_LOCK_SETTINGS],
    ['{"enabled":true,"afterMinutes":5,"nightOpen":false}', { enabled: true, afterMinutes: 5, nightOpen: false }],
    ['{"enabled":true,"afterMinutes":3}', { enabled: true, afterMinutes: 1, nightOpen: true }],
    ['{"enabled":"yes"}', DEFAULT_LOCK_SETTINGS],
  ])('%s', (raw, expected) => {
    expect(parseLockSettings(raw)).toEqual(expected);
  });

  it('defaults: off, after 1 minute, night look open', () => {
    expect(DEFAULT_LOCK_SETTINGS).toEqual({ enabled: false, afterMinutes: 1, nightOpen: true });
  });
});
