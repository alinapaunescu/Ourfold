// Whether the Quick-Log sheet is open (ephemeral UI state, Zustand per tech_stack §3.2).
import { create } from 'zustand';

interface QuickLogState {
  open: boolean;
  setOpen: (open: boolean) => void;
}

export const useQuickLogStore = create<QuickLogState>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
