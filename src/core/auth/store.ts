// Auth status for the UI (Zustand). Status only: no tokens, no profile data.
import { create } from 'zustand';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

export interface AuthState {
  status: AuthStatus;
  userId: string | null;
  /** Set between "send code" and "verify code" so the address never travels in a route param. */
  pendingEmail: string | null;
  setSession: (userId: string | null) => void;
  setPendingEmail: (email: string | null) => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  status: 'loading',
  userId: null,
  pendingEmail: null,
  setSession: (userId) =>
    set(userId === null ? { status: 'signedOut', userId: null } : { status: 'signedIn', userId }),
  setPendingEmail: (pendingEmail) => set({ pendingEmail }),
}));

/** The signed-in user's id. Only call this below the signed-in guard. */
export function useUserId(): string {
  const userId = useAuthStore((state) => state.userId);
  if (userId === null) throw new Error('useUserId called while signed out');
  return userId;
}
