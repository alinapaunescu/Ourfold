// A dev build made before D13 has no native module: App lock is unavailable, and opening never fails (D13).
import { authenticate, lockSupport } from '../biometrics';

const mockLoaded = jest.fn();
jest.mock('expo', () => ({ requireOptionalNativeModule: () => null }));
jest.mock('expo-local-authentication', () => {
  mockLoaded();
  return {};
});

it('reports "unavailable", opens rather than locks, and never loads the package', async () => {
  expect(await lockSupport()).toBe('unavailable');
  expect(await authenticate({ promptMessage: 'Open Ourfold', cancelLabel: 'Cancel' })).toBe('cantLock');
  expect(mockLoaded).not.toHaveBeenCalled();
});
