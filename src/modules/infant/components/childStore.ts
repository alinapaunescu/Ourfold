// Which baby the infant screens show (Phase 7 task 8), and whether quick logs go to every baby at once ("log for
// both", twins). Ephemeral UI state (Zustand), per device; the first baby is shown until someone picks another.
import { create } from 'zustand';

interface ChildState {
  selectedChildId: string | null;
  logForAll: boolean;
  select: (childId: string) => void;
  setLogForAll: (value: boolean) => void;
}

export const useChildStore = create<ChildState>((set) => ({
  selectedChildId: null,
  logForAll: false,
  select: (childId) => set({ selectedChildId: childId }),
  setLogForAll: (value) => set({ logForAll: value }),
}));
