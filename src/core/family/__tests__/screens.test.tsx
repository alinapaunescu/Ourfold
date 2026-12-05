// Smoke tests (R29): each Phase 3 screen renders and its primary action calls the (mocked) repo / auth layer.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/core/i18n';
import AccountScreen from '@/core/auth/screens/AccountScreen';
import SignInScreen from '@/core/auth/screens/SignInScreen';
import VerifyCodeScreen from '@/core/auth/screens/VerifyCodeScreen';
import { useAuthStore } from '@/core/auth/store';
import DebugScreen from '@/core/db/DebugScreen';

import AddChildScreen from '../screens/AddChildScreen';
import ConsentScreen from '../screens/ConsentScreen';
import CreateFamilyScreen from '../screens/CreateFamilyScreen';
import EditChildScreen from '../screens/EditChildScreen';
import FamilyScreen from '../screens/FamilyScreen';
import JoinFamilyScreen from '../screens/JoinFamilyScreen';
import StartScreen from '../screens/StartScreen';
import SyncingScreen from '../screens/SyncingScreen';
import WelcomeScreen from '../screens/WelcomeScreen';

const safeAreaMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ id: 'child-1' }),
  Redirect: () => null,
  useIsFocused: () => true,
}));

const mockAuth = {
  signInWithGoogle: jest.fn(async () => ({ ok: true })),
  sendEmailCode: jest.fn(async (_email: string) => ({ ok: true })),
  verifyEmailCode: jest.fn(async (_email: string, _code: string) => ({ ok: true })),
  listSignInMethods: jest.fn(async () => ['google']),
  signOut: jest.fn(async () => undefined),
};
jest.mock('@/core/auth/google', () => ({
  signInWithGoogle: () => mockAuth.signInWithGoogle(),
  linkGoogle: jest.fn(),
  signOutOfGoogle: jest.fn(),
}));
jest.mock('@/core/auth/email', () => ({
  ...jest.requireActual<object>('@/core/auth/email'),
  sendEmailCode: (email: string) => mockAuth.sendEmailCode(email),
  verifyEmailCode: (email: string, code: string) => mockAuth.verifyEmailCode(email, code),
}));
jest.mock('@/core/auth/account', () => ({
  listSignInMethods: () => mockAuth.listSignInMethods(),
  signOut: () => mockAuth.signOut(),
}));
jest.mock('@/core/auth/supabase', () => ({ getSupabase: jest.fn() }));

const mockWrites = {
  addChild: jest.fn(async () => 'new-child'),
  updateChild: jest.fn(async () => undefined),
  updateProfile: jest.fn(async () => undefined),
  grantConsent: jest.fn(async () => undefined),
};
const mockApi = {
  createFamily: jest.fn(async () => 'family-1'),
  acceptInvite: jest.fn(async () => 'family-1'),
  createInvite: jest.fn(async () => 'ABC234'),
};
const family = { id: 'family-1', name: 'Demo Family', home_timezone: 'Europe/Bucharest', role: 'owner' };
jest.mock('../repo', () => ({
  ...jest.requireActual<object>('../repo'),
  useActiveFamily: () => ({ family, isLoading: false }),
  useHasConsent: () => ({ granted: false, isLoading: false }),
  useMyProfile: () => ({ id: 'user-1', display_name: 'Alex', color: '#3E8E7E' }),
  useMembers: () => ({
    rows: [
      { id: 'm1', user_id: 'user-1', role: 'owner', display_name: 'Alex', color: '#3E8E7E' },
      { id: 'm2', user_id: 'user-2', role: 'adult', display_name: 'Sam', color: '#C9845B' },
    ],
    isLoading: false,
    error: undefined,
  }),
  useChildren: () => ({
    rows: [{ id: 'child-1', name: 'Robin', birth_date: '2026-10-03', due_date: '2026-10-17' }],
    isLoading: false,
    error: undefined,
  }),
  useChild: () => ({
    child: { id: 'child-1', name: 'Robin', birth_date: '2026-10-03', due_date: '2026-10-17' },
    isLoading: false,
  }),
  useFamilyWrites: () => mockWrites,
  getFamilyApi: () => mockApi,
}));


beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: 'signedIn', userId: 'user-1', pendingEmail: null });
});

describe('auth screens', () => {
  it('sign-in: Google button signs in', async () => {
    await render(<SignInScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(mockAuth.signInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it('sign-in: email code goes to the verify screen without putting the address in the URL', async () => {
    await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByTestId('sign-in-email'), ' Alex@Example.com ');
    await fireEvent.press(screen.getByRole('button', { name: 'Email me a code' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/verify-code'));
    expect(mockAuth.sendEmailCode).toHaveBeenCalledWith('alex@example.com');
    expect(useAuthStore.getState().pendingEmail).toBe('alex@example.com');
  });

  it('sign-in: rejects a malformed email locally', async () => {
    await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByTestId('sign-in-email'), 'nope');
    await fireEvent.press(screen.getByRole('button', { name: 'Email me a code' }));
    expect(mockAuth.sendEmailCode).not.toHaveBeenCalled();
    expect(screen.getByText('That doesn’t look like an email address.')).toBeTruthy();
  });

  it('verify: submits the code', async () => {
    useAuthStore.setState({ pendingEmail: 'alex@example.com' });
    await render(<VerifyCodeScreen />);
    await fireEvent.changeText(screen.getByTestId('verify-code'), '123 456');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(mockAuth.verifyEmailCode).toHaveBeenCalledWith('alex@example.com', '123456');
  });

  it('account: lists linked methods and offers the missing ones', async () => {
    await render(<AccountScreen />);
    expect(await screen.findByText('Google')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Google' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add email' })).toBeTruthy();
  });
});

describe('onboarding screens', () => {
  it('welcome: saves name and colour, then asks for consent', async () => {
    await render(<WelcomeScreen />);
    await fireEvent.changeText(screen.getByTestId('welcome-name'), 'Alexandra');
    await fireEvent.press(screen.getByRole('radio', { name: 'Blue' }));
    await fireEvent.press(screen.getByTestId('welcome-next'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/consent'));
    expect(mockWrites.updateProfile).toHaveBeenCalledWith('Alexandra', '#5B7FC9');
  });

  it('consent: records the consent', async () => {
    await render(<ConsentScreen />);
    await fireEvent.press(screen.getByTestId('consent-agree'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/start'));
    expect(mockWrites.grantConsent).toHaveBeenCalledWith('health_data', expect.any(String));
  });

  it('start: offers create and join', async () => {
    await render(<StartScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start a family' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/life-stage');
  });

  it('create family: calls the RPC with the name and zone', async () => {
    await render(<CreateFamilyScreen />);
    await fireEvent.changeText(screen.getByTestId('create-family-name'), '  The Parkers ');
    await fireEvent.press(screen.getByRole('button', { name: 'Create family' }));
    await waitFor(() => expect(mockApi.createFamily).toHaveBeenCalledWith('The Parkers', expect.any(String)));
    expect(await screen.findByText('Setting up your family…')).toBeTruthy();
  });

  it('join family: normalises the code and calls the RPC', async () => {
    await render(<JoinFamilyScreen />);
    const join = screen.getByRole('button', { name: 'Join family' });
    await fireEvent.changeText(screen.getByTestId('join-code'), 'abc 23');
    await fireEvent.press(join);
    expect(mockApi.acceptInvite).not.toHaveBeenCalled(); // too short: button disabled
    await fireEvent.changeText(screen.getByTestId('join-code'), 'abc 234');
    await fireEvent.press(screen.getByRole('button', { name: 'Join family' }));
    await waitFor(() => expect(mockApi.acceptInvite).toHaveBeenCalledWith('ABC234'));
  });

  it('syncing: renders', async () => {
    await render(<SyncingScreen />);
    expect(screen.getByText('Getting your family’s data…')).toBeTruthy();
  });
});

describe('app screens', () => {
  it('family: shows members and children, and creates an invite', async () => {
    await render(<FamilyScreen />);
    expect(screen.getByText('Demo Family')).toBeTruthy();
    expect(screen.getByText('Alex (you)')).toBeTruthy();
    expect(screen.getByText('Sam')).toBeTruthy();
    expect(screen.getByText('Robin')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('family-invite'));
    expect(await screen.findByText('ABC234')).toBeTruthy();
    expect(mockApi.createInvite).toHaveBeenCalledWith('family-1');
  });

  it('family: signs out straight away when nothing is waiting to upload', async () => {
    await render(<FamilyScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  });

  it('add child: save stays disabled until there is a name and a date', async () => {
    await render(<AddChildScreen />);
    await fireEvent.changeText(screen.getByTestId('child-name'), 'Kit');
    await fireEvent.press(screen.getByTestId('child-save'));
    expect(mockWrites.addChild).not.toHaveBeenCalled();
    expect(screen.getByText('Add a due date, a birth date, or both.')).toBeTruthy();
  });

  it('edit child: saves a rename', async () => {
    await render(<EditChildScreen />);
    await fireEvent.changeText(screen.getByTestId('child-name'), 'Robin Jr');
    await fireEvent.press(screen.getByTestId('child-save'));
    await waitFor(() => expect(mockWrites.updateChild).toHaveBeenCalled());
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('debug: renders sync and time-zone checks and the UI kit', async () => {
    await render(
      // The app root provides it (src/app/_layout.tsx); the UI kit's undo toast reads the safe area.
      <SafeAreaProvider initialMetrics={safeAreaMetrics}>
        <DebugScreen />
      </SafeAreaProvider>,
    );
    expect(screen.getByText(/Europe\/Bucharest: /)).toBeTruthy();
    expect(screen.getByText(/Intl.PluralRules: yes/)).toBeTruthy();
    expect(screen.getByText('plural 2: 2 days ago')).toBeTruthy();
    expect(screen.getByTestId('ui-kit')).toBeTruthy();
  });
});
