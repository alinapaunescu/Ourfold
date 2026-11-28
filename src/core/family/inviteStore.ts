// An invite code that arrived by deep link (ourfold://join/CODE) before the user could use it, e.g. while
// signed out. Memory only: it never needs to survive an app restart.
import { create } from 'zustand';

import { isWellFormedInviteCode, normalizeInviteCode } from './api';

interface InviteState {
  pendingCode: string | null;
  setPendingCode: (code: string | null) => void;
}

export const useInviteStore = create<InviteState>()((set) => ({
  pendingCode: null,
  setPendingCode: (code) => {
    if (code === null) {
      set({ pendingCode: null });
      return;
    }
    const normalized = normalizeInviteCode(code);
    set({ pendingCode: isWellFormedInviteCode(normalized) ? normalized : null });
  },
}));
