// TODO(phase-4): tests of the temporary demo module; deleted with it.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import '@/core/i18n';
import { FixedClock, instant, timeZoneId } from '@/core/time';
import type { ModuleContext, ModuleId } from '@/core/modules';

import { demoManifest as demo } from '../manifest';
import { useDemoReminderStore } from '../reminderStore';
import DemoScreen from '../screens/DemoScreen';

const mockPermission = jest.fn(async () => true);
const mockReplan = jest.fn();
jest.mock('@/core/notifications', () => ({
  ensureNotificationPermission: () => mockPermission(),
  requestReplan: () => mockReplan(),
}));
const NOW = instant('2027-03-14T10:00:00Z');
jest.mock('@/core/modules/context', () => {
  const time = jest.requireActual<typeof import('@/core/time')>('@/core/time');
  return {
    ...jest.requireActual<object>('@/core/modules/context'),
    useModuleContext: () => ({ clock: new time.FixedClock(time.instant('2027-03-14T10:00:00Z')) }),
  };
});
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const ctx = (children: ModuleContext['children']): ModuleContext => ({
  userId: 'u',
  familyId: 'f',
  children,
  clock: new FixedClock(NOW),
  timeZone: timeZoneId('UTC'),
  enabledModules: new Set<ModuleId>(['demo']),
});

describe('demo module', () => {
  beforeEach(() => {
    useDemoReminderStore.setState({ remindAt: null });
    jest.clearAllMocks();
  });

  it('needs a child', () => {
    expect(demo.requirement?.(ctx([]))).toMatchObject({ ok: false, fixHref: '/children/add' });
    expect(
      demo.requirement?.(ctx([{ id: 'c', name: 'R', birthDate: null, dueDate: null }])),
    ).toEqual({ ok: true });
  });

  it('contributes every surface type', () => {
    expect(demo.trackHub).toBeDefined();
    expect(demo.todayWidgets?.length).toBeGreaterThan(0);
    expect(demo.calendarSources?.length).toBeGreaterThan(0);
    expect(demo.quickActions?.length).toBeGreaterThan(0);
    expect(demo.notifications).toBeDefined();
  });

  it('the reminder widget is hidden until a reminder is set', () => {
    const reminder = demo.todayWidgets?.find((w) => w.id === 'reminder');
    expect(reminder?.priority(ctx([]))).toBeNull();
    useDemoReminderStore.setState({ remindAt: NOW });
    expect(reminder?.priority(ctx([]))).toBe(80);
  });

  it('asks for permission when a reminder is first turned on, then asks the scheduler to re-plan', async () => {
    await render(<DemoScreen />);
    await fireEvent.press(screen.getByTestId('demo-remind'));
    await waitFor(() => expect(mockReplan).toHaveBeenCalledTimes(1));
    expect(mockPermission).toHaveBeenCalledTimes(1);
    expect(useDemoReminderStore.getState().remindAt).toBe('2027-03-14T10:01:00.000Z');
    const requests = await demo.notifications?.(ctx([]));
    expect(requests).toEqual([
      expect.objectContaining({ id: 'reminder', fireAt: '2027-03-14T10:01:00.000Z', url: '/demo' }),
    ]);
  });

  it('does not set a reminder when notifications are refused', async () => {
    mockPermission.mockResolvedValueOnce(false);
    await render(<DemoScreen />);
    await fireEvent.press(screen.getByTestId('demo-remind'));
    expect(await screen.findByText(/Notifications are off/)).toBeTruthy();
    expect(useDemoReminderStore.getState().remindAt).toBeNull();
    expect(mockReplan).not.toHaveBeenCalled();
  });

  it('turning it off forgets the reminder but deletes nothing', async () => {
    useDemoReminderStore.setState({ remindAt: NOW });
    await demo.onDisable?.(ctx([]));
    expect(useDemoReminderStore.getState().remindAt).toBeNull();
    expect(demo.tables).toEqual([]);
  });
});
