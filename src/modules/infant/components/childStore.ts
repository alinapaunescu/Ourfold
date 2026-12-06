// Which baby the infant screens show (Phase 7 task 8), and whether quick logs go to every baby at once ("log for
// both", twins), and when the night look last showed. Ephemeral UI state (Zustand), per device; the first baby is
// shown until someone picks another.
import { create } from 'zustand';

import type { Instant } from '@/core/time';

interface ChildState {
  selectedChildId: string | null;
  logForAll: boolean;
  select: (childId: string) => void;
  setLogForAll: (value: boolean) => void;
  /** When the night look last showed (D9: it opens by itself once per night). */
  nightShownAt: Instant | null;
  markNightShown: (at: Instant) => void;
}

export const useChildStore = create<ChildState>((set) => ({
  selectedChildId: null,
  logForAll: false,
  select: (childId) => set({ selectedChildId: childId }),
  setLogForAll: (value) => set({ logForAll: value }),
  nightShownAt: null,
  markNightShown: (at) => set({ nightShownAt: at }),
}));
