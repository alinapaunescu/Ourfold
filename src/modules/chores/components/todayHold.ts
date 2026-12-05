// While a chore ticked on a Today card can still be undone, that card keeps the rank it had (D5, found on device):
// ticking the last overdue or one-off chore otherwise ranks the card away, and its Undo with it, under the thumb.
import { create } from 'zustand';

import type { TodayRank } from '@/core/modules';

import type { ChoreAudience } from '../logic/occurrences';

interface HoldState {
  held: Partial<Record<ChoreAudience, TodayRank>>;
  hold: (audience: ChoreAudience, rank: TodayRank | null) => void;
  release: (audience: ChoreAudience) => void;
}

export const useTodayHold = create<HoldState>((set) => ({
  held: {},
  hold: (audience, rank) =>
    set((state) => (rank === null ? state : { held: { ...state.held, [audience]: rank } })),
  release: (audience) =>
    set((state) => {
      if (state.held[audience] === undefined) return state;
      const held = { ...state.held };
      delete held[audience];
      return { held };
    }),
}));
