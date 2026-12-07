// Smoke tests (R29): each Phase 3 screen renders and its primary action calls the (mocked) repo / auth layer.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/core/i18n';
import AccountScreen from '@/core/auth/screens/AccountScreen';
import SignInScreen from '@/core/auth/screens/SignInScreen';
import VerifyCodeScreen from '@/core/auth/screens/VerifyCodeScreen';
import { useAuthStore } from '@/core/auth/store';
import DebugScreen from '@/core/db/DebugScreen';

import { usePresetStore } from '@/core/modules';

import { emptyDraft } from '../flow';
import { useInviteStore } from '../inviteStore';
import { useOnboardingStore } from '../onboardingStore';
import AboutYouScreen from '../screens/AboutYouScreen';
import AddChildScreen from '../screens/AddChildScreen';
import ConsentScreen from '../screens/ConsentScreen';
import CreateFamilyScreen from '../screens/CreateFamilyScreen';
import EditChildScreen from '../screens/EditChildScreen';
import InviteScreen from '../screens/InviteScreen';
import JoinConfirmScreen from '../screens/JoinConfirmScreen';
import JoinFamilyScreen from '../screens/JoinFamilyScreen';
import LifeStageScreen from '../screens/LifeStageScreen';
import SyncingScreen from '../screens/SyncingScreen';
import WelcomeScreen from '../screens/WelcomeScreen';

const safeAreaMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useCanGoBack: () => true,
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

let mockOnline = true;
jest.mock('@/core/db', () => ({
  ...jest.requireActual<object>('@/core/db'),
  useStatus: () => ({ connected: mockOnline, hasSynced: true }),
}));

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
  previewInvite: jest.fn(async (_code: string) => preview),
};
const preview = {
  family: { name: 'The Os' },
  members: [{ display_name: 'Sam', color: '#9B6BC2', role: 'owner' as const }],
  children: [{ name: 'Robin', birth_date: null, due_date: '2027-03-20' }],
};
const family = { id: 'family-1', name: 'Demo Family', home_timezone: 'Europe/Bucharest', role: 'owner' };
let mockFamily: typeof family | null = family;
let mockConsent = false;
jest.mock('../repo', () => ({
  ...jest.requireActual<object>('../repo'),
  useActiveFamily: () => ({ family: mockFamily, isLoading: false }),
  useHasConsent: () => ({ granted: mockConsent, isLoading: false }),
  useMyProfile: () => ({ id: 'user-1', display_name: 'Alex', color: '#3E8E7E' }),
  useMembers: () => ({
    rows: [
      { id: 'm1', user_id: 'user-1', role: 'owner', display_name: 'Alex', color: '#3E8E7E' },
      { id: 'm2', user_id: 'user-2', role: 'adult', display_name: 'Sam', color: '#5B7FC9' },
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
  useOnboardingStore.getState().reset();
  useInviteStore.setState({ pendingCode: null });
  usePresetStore.setState({ pendingPreset: null });
  mockFamily = family;
  mockConsent = false;
  mockOnline = true;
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

describe('onboarding screens (D15)', () => {
  it('welcome, signed out: Start a family leads to sign-in', async () => {
    useAuthStore.setState({ status: 'signedOut', userId: null });
    await render(<WelcomeScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start a family' }));
    expect(useOnboardingStore.getState().intent).toBe('start');
    expect(mockRouter.push).toHaveBeenCalledWith('/sign-in');
  });

  it('welcome: with an invite link, Start a family asks first and the code stays one tap away', async () => {
    useAuthStore.setState({ status: 'signedOut', userId: null });
    useInviteStore.getState().setPendingCode('ABC234');
    await render(<WelcomeScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start a family' }));
    expect(screen.getByText('Joining someone? Use the code they shared instead.')).toBeTruthy();
    expect(mockRouter.push).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Use the code' }));
    expect(useOnboardingStore.getState().intent).toBe('join');
    expect(mockRouter.push).toHaveBeenCalledWith('/sign-in');
  });

  it('about you: saves name and colour, then Your data', async () => {
    mockFamily = null;
    useOnboardingStore.getState().setIntent('start');
    await render(<AboutYouScreen />);
    expect(screen.getByText('1 of 5')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('about-you-name'), 'Alexandra');
    await fireEvent.press(screen.getByRole('radio', { name: 'Blue' }));
    await fireEvent.press(screen.getByTestId('about-you-next'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/consent'));
    expect(mockWrites.updateProfile).toHaveBeenCalledWith('Alexandra', '#5B7FC9');
  });

  it('about you, joining: the partner’s colour is taken', async () => {
    await render(<AboutYouScreen />);
    expect(screen.getByText('3 of 4')).toBeTruthy();
    expect(screen.getByTestId('swatch-5B7FC9')).toBeDisabled();
  });

  it('your data: records the consent', async () => {
    mockFamily = null;
    useOnboardingStore.getState().setIntent('start');
    await render(<ConsentScreen />);
    expect(screen.getByText('Not medical advice')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('consent-agree'));
    await waitFor(() => expect(mockWrites.grantConsent).toHaveBeenCalledWith('health_data', expect.any(String)));
  });

  it('life stage: each stage asks only what it needs', async () => {
    await render(<LifeStageScreen />);
    // Baby is here: a name and a birth date before Continue.
    expect(screen.getByTestId('stage-baby-name')).toBeTruthy();
    expect(screen.getByTestId('stage-next')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('stage-add-twin'));
    expect(screen.getByTestId('stage-second-name')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: /^Expecting/ }));
    expect(screen.queryByTestId('stage-baby-name')).toBeNull();
    expect(screen.getByTestId('stage-due-date')).toBeTruthy();
    expect(screen.getByTestId('stage-next')).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: /^Family with kids/ }));
    expect(screen.getByText('Add children in Settings › Family whenever you like.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('stage-next'));
    expect(useOnboardingStore.getState().draft?.stage).toBe('familyWithKids');
    expect(mockRouter.push).toHaveBeenCalledWith('/create-family');
  });

  it('your family: creates it, adds the baby, keeps the preset, then Invite', async () => {
    mockFamily = null;
    const birthDate = '2026-10-15' as never;
    useOnboardingStore.getState().setDraft({ ...emptyDraft('newBaby'), babyName: 'Robin', birthDate });
    await render(<CreateFamilyScreen />);
    await fireEvent.changeText(screen.getByTestId('create-family-name'), '  The Parkers ');
    await fireEvent.press(screen.getByRole('button', { name: 'Create the family' }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/invite'));
    expect(mockApi.createFamily).toHaveBeenCalledWith('The Parkers', expect.any(String));
    expect(mockWrites.addChild).toHaveBeenCalledWith(
      'family-1',
      { name: 'Robin', birthDate, dueDate: null },
      expect.any(String),
    );
    expect(usePresetStore.getState().pendingPreset).toBe('newBaby');
    expect(useOnboardingStore.getState().createdFamilyId).toBe('family-1');
  });

  it('your family: offline the button says so and what was typed stays', async () => {
    mockOnline = false;
    await render(<CreateFamilyScreen />);
    await fireEvent.changeText(screen.getByTestId('create-family-name'), 'The Parkers');
    expect(screen.getByRole('button', { name: 'Needs a connection' })).toBeDisabled();
    expect(screen.getByDisplayValue('The Parkers')).toBeTruthy();
  });

  it('invite: shows a code; Do this later opens the app once the family is here', async () => {
    useOnboardingStore.getState().setCreatedFamilyId('family-1');
    await render(<InviteScreen />);
    expect(await screen.findByText('ABC234')).toBeTruthy();
    expect(mockApi.createInvite).toHaveBeenCalledWith('family-1');
    await fireEvent.press(screen.getByRole('button', { name: 'Do this later' }));
    await waitFor(() => expect(useOnboardingStore.getState().createdFamilyId).toBeNull());
  });

  it('join: upper-cases as typed, points out look-alikes, then checks the code', async () => {
    mockFamily = null;
    useOnboardingStore.getState().setIntent('join');
    await render(<JoinFamilyScreen />);
    await fireEvent.changeText(screen.getByTestId('join-code'), 'ab0');
    expect(screen.getByText('Codes never use O, 0, I or 1. Check that one with your partner.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('join-code'), 'abc 234');
    expect(screen.getByDisplayValue('ABC234')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('join-continue'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/join-confirm'));
    expect(mockApi.previewInvite).toHaveBeenCalledWith('ABC234');
    expect(mockApi.acceptInvite).not.toHaveBeenCalled();
  });

  it('join: wrong and expired codes get the same words', async () => {
    mockFamily = null;
    const { FamilyApiError } = jest.requireActual<typeof import('../api')>('../api');
    mockApi.previewInvite.mockRejectedValueOnce(new FamilyApiError('invite_expired'));
    await render(<JoinFamilyScreen />);
    await fireEvent.changeText(screen.getByTestId('join-code'), 'ABC234');
    await fireEvent.press(screen.getByTestId('join-continue'));
    expect(
      await screen.findByText('That code didn’t work. Check it with your partner, or ask them for a new one.'),
    ).toBeTruthy();
  });

  it('join a family?: shows who is in it, joins only on Join, then About you', async () => {
    mockFamily = null;
    useOnboardingStore.getState().setIntent('join');
    useOnboardingStore.getState().setPreview({ code: 'ABC234', preview });
    const view = await render(<JoinConfirmScreen />);
    expect(screen.getByText('Join The Os?')).toBeTruthy();
    expect(screen.getByTestId('join-confirm-line').props.children).toMatch(/^Sam · owner · baby due /);
    expect(screen.getByText('Sam’s private things, like Cycle, stay private.')).toBeTruthy();
    expect(mockApi.acceptInvite).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('join-confirm'));
    await waitFor(() => expect(mockApi.acceptInvite).toHaveBeenCalledWith('ABC234'));
    expect(await screen.findByText('Joining your family…')).toBeTruthy();
    mockFamily = family;
    await view.rerender(<JoinConfirmScreen />);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/about-you'));
  });

  it('syncing: renders', async () => {
    await render(<SyncingScreen />);
    expect(screen.getByText('Getting your family’s data…')).toBeTruthy();
  });
});

describe('app screens', () => {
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
