// TODO(phase-4): demo module, deleted after the owner's on-device check. Memory-only reminder time.
import { create } from 'zustand';

import type { Instant } from '@/core/time';

interface DemoReminderState {
  remindAt: Instant | null;
  setRemindAt: (at: Instant | null) => void;
}

export const useDemoReminderStore = create<DemoReminderState>()((set) => ({
  remindAt: null,
  setRemindAt: (remindAt) => set({ remindAt }),
}));
