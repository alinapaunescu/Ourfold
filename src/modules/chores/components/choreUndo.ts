// The Undo the chore editor hands back when it closes (D11): "Skipped this time" with Undo shows on the Chores
// screen the parent returns to, which takes it once. Ephemeral UI state: an offer nobody takes within the Undo
// window (the editor was opened from Calendar, say) lapses, like any Undo.
import { useEffect } from 'react';
import { create } from 'zustand';

import { UNDO_TOAST_MS, type ShowUndo, type UndoAction } from '@/ui';

interface PendingChoreUndo {
  message: string;
  undo: UndoAction;
}

interface ChoreUndoState {
  pending: PendingChoreUndo | null;
  offer: (pending: PendingChoreUndo) => void;
  take: () => PendingChoreUndo | null;
}

let lapse: ReturnType<typeof setTimeout> | null = null;

export const useChoreUndo = create<ChoreUndoState>((set, get) => ({
  pending: null,
  offer: (pending) => {
    if (lapse !== null) clearTimeout(lapse);
    set({ pending });
    lapse = setTimeout(() => {
      lapse = null;
      if (get().pending === pending) set({ pending: null });
    }, UNDO_TOAST_MS);
  },
  take: () => {
    const { pending } = get();
    if (lapse !== null) clearTimeout(lapse);
    lapse = null;
    if (pending) set({ pending: null });
    return pending;
  },
}));

/** Shows a pending chore Undo on this screen while it is in front. */
export function useTakeChoreUndo(focused: boolean, show: ShowUndo) {
  const pending = useChoreUndo((state) => state.pending);
  const take = useChoreUndo((state) => state.take);
  useEffect(() => {
    if (!focused || pending === null) return;
    const offer = take();
    if (offer) show(offer.message, offer.undo);
  }, [focused, show, pending, take]);
}
