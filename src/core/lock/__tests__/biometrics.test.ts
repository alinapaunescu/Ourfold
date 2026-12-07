// The face or fingerprint check (D13): support states, and never locking someone out when the phone can't check.
import { authenticate, lockSupport } from '../biometrics';

const mockAuth = {
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  authenticateAsync: jest.fn(async (_options: object): Promise<{ success: boolean; error?: string }> => ({
    success: true,
  })),
};
jest.mock('expo-local-authentication', () => mockAuth);
jest.mock('expo', () => ({ requireOptionalNativeModule: () => ({}) }));

const labels = { promptMessage: 'Open Ourfold', cancelLabel: 'Cancel' };

beforeEach(() => jest.clearAllMocks());

it('lockSupport: ready, not enrolled, no hardware', async () => {
  expect(await lockSupport()).toBe('ready');
  mockAuth.isEnrolledAsync.mockResolvedValueOnce(false);
  expect(await lockSupport()).toBe('notEnrolled');
  mockAuth.hasHardwareAsync.mockResolvedValueOnce(false);
  expect(await lockSupport()).toBe('noHardware');
  mockAuth.hasHardwareAsync.mockRejectedValueOnce(new Error('native'));
  expect(await lockSupport()).toBe('unavailable');
});

it('authenticate keeps the phone’s PIN as the fallback', async () => {
  expect(await authenticate(labels)).toBe('ok');
  expect(mockAuth.authenticateAsync).toHaveBeenCalledWith({ ...labels, disableDeviceFallback: false });
});

it.each([
  ['user_cancel', 'cancelled'],
  ['system_cancel', 'cancelled'],
  ['lockout', 'cancelled'],
  ['authentication_failed', 'cancelled'],
  ['not_enrolled', 'cantLock'],
  ['passcode_not_set', 'cantLock'],
  ['not_available', 'cantLock'],
])('%s → %s', async (error, expected) => {
  mockAuth.authenticateAsync.mockResolvedValueOnce({ success: false, error });
  expect(await authenticate(labels)).toBe(expected);
});
