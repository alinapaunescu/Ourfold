// Smoke tests (R29) for the D12 Settings screens: the root rows, the colour lock on You, the notification switches
// and units writing the person's prefs, sign-out waiting for unsent logs, and the invite needing a connection.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import '@/core/i18n';
import { DEFAULT_LOCK_SETTINGS, useLockStore } from '@/core/lock';
import { resolvePrefs, type Prefs } from '@/core/prefs/prefs';

import AppearanceScreen from '../screens/AppearanceScreen';
import InviteScreen from '../screens/InviteScreen';
import NotificationsSettingsScreen from '../screens/NotificationsSettingsScreen';
import PrivacyScreen from '../screens/PrivacyScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SettingsScreen from '../screens/SettingsScreen';
import SignOutScreen from '../screens/SignOutScreen';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  useIsFocused: () => true,
}));

const mockSignOut = jest.fn(async () => undefined);
jest.mock('@/core/auth', () => ({
  signOut: () => mockSignOut(),
  useAccountEmail: () => 'alina@example.com',
  listSignInMethods: async () => ['email'],
  useUserId: () => 'alina',
}));

let mockPending = 0;
let mockOnline = true;
jest.mock('@/core/db', () => ({
  usePendingUploads: () => mockPending,
  useStatus: () => ({ connected: mockOnline }),
}));
jest.mock('@/core/db/SyncStatusBadge', () => ({ SyncStatusBadge: () => null }));

let mockPrefs: Prefs = {};
const mockSetPrefs = jest.fn(async (patch: Partial<Prefs>) => {
  mockPrefs = { ...mockPrefs, ...patch };
});
jest.mock('@/core/prefs', () => {
  const actual = jest.requireActual<typeof import('@/core/prefs/prefs')>('@/core/prefs/prefs');
  return {
    ...actual,
    usePrefs: () => ({ prefs: mockPrefs, setPrefs: mockSetPrefs }),
    useResolvedPrefs: () => actual.resolvePrefs(mockPrefs),
  };
});

jest.mock('@/core/modules', () => ({
  useEnabledManifests: () => [
    { id: 'infant', scope: 'family', nameKey: 'infant.name' },
    { id: 'chores', scope: 'family', nameKey: 'chores.name' },
  ],
  usePinning: () => ({ tab: null }),
}));

jest.mock('@/core/notifications', () => ({ ReminderTimingCard: () => null }));

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
  getItem: () => null,
  setItemAsync: jest.fn(async () => undefined),
}));
let mockSupport: 'ready' | 'notEnrolled' | 'noHardware' | 'unavailable' = 'ready';
const mockAuthenticate = jest.fn(async (): Promise<'ok' | 'cancelled' | 'cantLock'> => 'ok');
jest.mock('@/core/lock/biometrics', () => ({
  lockSupport: async () => mockSupport,
  authenticate: () => mockAuthenticate(),
}));

const mockWrites = {
  updateMyName: jest.fn(async (_name: string) => undefined),
  updateMyColor: jest.fn(async (_memberId: string | null, _color: string) => undefined),
};
const mockCreateInvite = jest.fn(async (_familyId: string) => 'K7M2QX');
jest.mock('@/core/family/repo', () => ({
  useFamilyWrites: () => mockWrites,
  getFamilyApi: () => ({ createInvite: (familyId: string) => mockCreateInvite(familyId) }),
}));

const alina = { id: 'm1', user_id: 'alina', role: 'owner', display_name: 'Alina', color: '#3E8E7E' };
const alex = { id: 'm2', user_id: 'alex', role: 'adult', display_name: 'Alex', color: '#5B7FC9' };
let mockMembers = [alina, alex];
jest.mock('../useSettingsFamily', () => ({
  useSettingsFamily: () => {
    const others = mockMembers.filter((member) => member.user_id !== 'alina');
    return {
      userId: 'alina',
      family: { id: 'family-1', name: 'The Paunescus', home_timezone: 'Europe/Bucharest', role: 'owner' },
      isLoading: false,
      members: mockMembers,
      me: mockMembers.find((member) => member.user_id === 'alina') ?? null,
      adults: mockMembers,
      others,
      partnerJoined: others.length > 0,
      children: [{ id: 'c1', name: 'Robin' }],
    };
  },
  useIsOnline: () => mockOnline,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockPending = 0;
  mockOnline = true;
  mockPrefs = {};
  mockMembers = [alina, alex];
  mockSupport = 'ready';
  useLockStore.setState({ settings: DEFAULT_LOCK_SETTINGS, locked: false, authenticating: false });
});

describe('Settings root', () => {
  it('shows the You card and every group’s rows, each saying where it stands', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText('Alina')).toBeTruthy();
    expect(screen.getByText('Name and colour · alina@example.com')).toBeTruthy();
    expect(screen.getByText('The Paunescus · Robin')).toBeTruthy();
    expect(screen.getByText('Every night 22:00–06:00')).toBeTruthy();
    expect(screen.getByText('System · kg, cm, ml')).toBeTruthy();
    for (const id of ['settings-family', 'open-modules-settings', 'settings-notifications', 'settings-night',
      'settings-privacy', 'settings-appearance', 'settings-about', 'settings-sign-out']) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('settings-you'));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings/profile');
  });

  it('says "Waiting for your partner" until another adult joins', async () => {
    mockMembers = [alina];
    await render(<SettingsScreen />);
    expect(screen.getByText('Waiting for your partner')).toBeTruthy();
  });

  it('signs out at once with nothing unsent, and asks first when logs are still on the phone', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-sign-out'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);

    mockPending = 3;
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-sign-out'));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings/sign-out');
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});

describe('You', () => {
  it('locks the partner’s colour, with their name, and saves a free one', async () => {
    await render(<ProfileScreen />);
    const locked = screen.getByTestId('swatch-5B7FC9');
    expect(locked.props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByLabelText(/, Alex’s colour$/)).toBeTruthy();
    expect(screen.getByText('Alex')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('swatch-9B6BC2'));
    expect(mockWrites.updateMyColor).toHaveBeenCalledWith('m1', '#9B6BC2');
  });

  it('saves the name on submit and refuses an empty one', async () => {
    await render(<ProfileScreen />);
    await fireEvent.changeText(screen.getByTestId('profile-name'), '   ');
    await fireEvent(screen.getByTestId('profile-name'), 'submitEditing');
    expect(screen.getByText('Your name can’t be empty.')).toBeTruthy();
    expect(mockWrites.updateMyName).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('profile-name'), 'Alina P');
    await fireEvent(screen.getByTestId('profile-name'), 'submitEditing');
    expect(mockWrites.updateMyName).toHaveBeenCalledWith('Alina P');
    expect(await screen.findByText('Email')).toBeTruthy();
  });
});

describe('Notifications', () => {
  it('each switch writes only that switch; partner logs start off', async () => {
    await render(<NotificationsSettingsScreen />);
    expect(screen.getByTestId('notif-partner').props.value).toBe(false);
    expect(screen.getByTestId('notif-hide').props.value).toBe(false);
    await fireEvent(screen.getByTestId('notif-hide'), 'valueChange', true);
    expect(mockSetPrefs).toHaveBeenCalledWith({
      notifications: { tasks: true, reminders: true, handoverBrief: true, partnerLogs: false, hideDetails: true },
    });
    expect(resolvePrefs(mockPrefs).notifications.hideDetails).toBe(true);
  });
});

describe('Appearance and units', () => {
  it('switching to lb, fl oz and Sunday writes the person’s prefs', async () => {
    await render(<AppearanceScreen />);
    await fireEvent.press(screen.getByTestId('segment-lb'));
    await fireEvent.press(screen.getByTestId('segment-oz'));
    await fireEvent.press(screen.getByTestId('segment-sun'));
    expect(mockSetPrefs).toHaveBeenCalledWith({ weightUnit: 'lb' });
    expect(mockSetPrefs).toHaveBeenCalledWith({ volumeUnit: 'oz' });
    expect(mockSetPrefs).toHaveBeenCalledWith({ weekStart: 'sun' });
  });
});

describe('Sign out with unsent logs', () => {
  it('"Wait and sign out" signs out once the logs have reached the family', async () => {
    mockPending = 3;
    const view = await render(<SignOutScreen />);
    expect(screen.getByText('3 logs haven’t reached the family yet.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sign-out-wait'));
    expect(mockSignOut).not.toHaveBeenCalled();
    mockPending = 0;
    await view.rerender(<SignOutScreen />);
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
  });

  it('"Sign out anyway" signs out now', async () => {
    mockPending = 1;
    await render(<SignOutScreen />);
    expect(screen.getByText('1 log hasn’t reached the family yet.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sign-out-anyway'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});

describe('Invite', () => {
  it('makes a code when it opens with a connection', async () => {
    await render(<InviteScreen />);
    expect(await screen.findByText('K7M2QX')).toBeTruthy();
    expect(mockCreateInvite).toHaveBeenCalledWith('family-1');
    expect(screen.getByText('Valid for 72 hours · works once')).toBeTruthy();
  });

  it('offline it says "Needs a connection" and makes nothing', async () => {
    mockOnline = false;
    await render(<InviteScreen />);
    await act(async () => undefined);
    expect(screen.getAllByText('Needs a connection').length).toBeGreaterThan(0);
    expect(mockCreateInvite).not.toHaveBeenCalled();
  });
});

describe('Privacy and security › App lock (D13)', () => {
  it('turning the lock on asks for a face or fingerprint first, then shows Lock after and the night look switch', async () => {
    await render(<PrivacyScreen />);
    expect(await screen.findByText('Asks when Ourfold opens')).toBeTruthy();
    expect(screen.queryByTestId('lock-after')).toBeNull();
    await fireEvent(screen.getByTestId('lock-enabled'), 'valueChange', true);
    await waitFor(() => expect(useLockStore.getState().settings.enabled).toBe(true));
    expect(mockAuthenticate).toHaveBeenCalledTimes(1);
    expect(useLockStore.getState().locked).toBe(false);

    await fireEvent.press(screen.getByTestId('segment-5'));
    expect(useLockStore.getState().settings.afterMinutes).toBe(5);
    expect(screen.getByTestId('lock-night-open').props.value).toBe(true);
    await fireEvent(screen.getByTestId('lock-night-open'), 'valueChange', false);
    expect(useLockStore.getState().settings.nightOpen).toBe(false);
  });

  it('a cancelled check leaves the lock off', async () => {
    mockAuthenticate.mockResolvedValueOnce('cancelled');
    await render(<PrivacyScreen />);
    await screen.findByText('Asks when Ourfold opens');
    await fireEvent(screen.getByTestId('lock-enabled'), 'valueChange', true);
    await act(async () => undefined);
    expect(useLockStore.getState().settings.enabled).toBe(false);
  });

  it('without a fingerprint or face set up, the switch is off and says why', async () => {
    mockSupport = 'notEnrolled';
    await render(<PrivacyScreen />);
    expect(await screen.findByText('Set up a fingerprint or face unlock in your phone’s settings first.')).toBeTruthy();
    expect(screen.getByTestId('lock-enabled').props.disabled).toBe(true);
  });

  it('the Settings root says whether it is on', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText('App lock off')).toBeTruthy();
    useLockStore.setState({ settings: { ...DEFAULT_LOCK_SETTINGS, enabled: true } });
    await render(<SettingsScreen />);
    expect(screen.getByText('App lock on')).toBeTruthy();
  });
});
