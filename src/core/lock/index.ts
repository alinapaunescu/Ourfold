export { authenticate, lockSupport, type LockSupport, type UnlockResult } from './biometrics';
export {
  DEFAULT_LOCK_SETTINGS,
  LOCK_AFTER_MINUTES,
  gateView,
  isNightLookRoute,
  shouldLockOnReturn,
  type GateView,
  type LockAfterMinutes,
  type LockSettings,
} from './decision';
export { LockGate, useUnlock, type LockGateProps } from './LockGate';
export { useLockStore } from './store';
