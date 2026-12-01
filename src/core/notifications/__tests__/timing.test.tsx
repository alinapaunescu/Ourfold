// "Reminders on time" (ADR 008): Android's exact-alarm state, the card that opens the system setting, and the
// timing mode the scheduler fingerprints.
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { expoNotificationBackend, getExactAlarmStatus, openExactAlarmSettings } from '../expoBackend';
import { ReminderTimingCard } from '../ReminderTimingCard';
import { onReplanRequested } from '../replan';

jest.mock('expo-notifications', () => ({
  getExactAlarmPermissionsAsync: jest.fn(),
  requestExactAlarmPermissionsAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
  AndroidNotificationVisibility: { PRIVATE: 0, PUBLIC: 1 },
}));

const getExact = jest.mocked(Notifications.getExactAlarmPermissionsAsync);
const requestExact = jest.mocked(Notifications.requestExactAlarmPermissionsAsync);
const response = (granted: boolean) =>
  ({ granted, status: granted ? 'granted' : 'denied', canAskAgain: true, expires: 'never' }) as Awaited<
    ReturnType<typeof Notifications.getExactAlarmPermissionsAsync>
  >;

beforeEach(() => {
  getExact.mockReset();
  requestExact.mockReset();
});

describe('on iPhone', () => {
  it('has nothing to allow and shows no card', async () => {
    expect(await getExactAlarmStatus()).toBe('notApplicable');
    expect(await openExactAlarmSettings()).toBe('notApplicable');
    expect(await expoNotificationBackend.timingMode?.()).toBe('default');
    await render(<ReminderTimingCard />);
    expect(screen.queryByTestId('reminder-timing')).toBeNull();
    expect(getExact).not.toHaveBeenCalled();
  });
});

describe('on Android', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
  });

  it('reports exact or inexact timing to the scheduler', async () => {
    getExact.mockResolvedValueOnce(response(true)).mockResolvedValueOnce(response(false));
    expect(await expoNotificationBackend.timingMode?.()).toBe('exact');
    expect(await expoNotificationBackend.timingMode?.()).toBe('inexact');
  });

  it('when not allowed, explains and opens the system setting, then re-plans', async () => {
    getExact.mockResolvedValue(response(false));
    requestExact.mockResolvedValue(response(true));
    const replans = jest.fn();
    const off = onReplanRequested(replans);
    await render(<ReminderTimingCard />);
    expect(await screen.findByText(/Android may deliver reminders late/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Allow in system settings'));
    expect(requestExact).toHaveBeenCalled();
    expect(await screen.findByText(/at the exact minute/)).toBeTruthy();
    expect(replans).toHaveBeenCalledTimes(1);
    off();
  });

  it('when allowed, says so and still offers the setting', async () => {
    getExact.mockResolvedValue(response(true));
    await render(<ReminderTimingCard />);
    expect(await screen.findByText('Open system settings')).toBeTruthy();
  });
});
