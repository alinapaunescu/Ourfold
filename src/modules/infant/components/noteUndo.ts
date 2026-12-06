// The Undo a note editor hands back when it closes (D10): "Note saved" or "Note deleted" with Undo shows on the
// screen the parent returns to (the Notes screen or the Baby tab), which takes it once. Ephemeral UI state.
import { useEffect } from 'react';
import { create } from 'zustand';

import type { ShowUndo, UndoAction } from '@/ui';

interface PendingNoteUndo {
  message: string;
  undo: UndoAction;
}

interface NoteUndoState {
  pending: PendingNoteUndo | null;
  offer: (pending: PendingNoteUndo) => void;
  take: () => PendingNoteUndo | null;
}

export const useNoteUndo = create<NoteUndoState>((set, get) => ({
  pending: null,
  offer: (pending) => set({ pending }),
  take: () => {
    const { pending } = get();
    if (pending) set({ pending: null });
    return pending;
  },
}));

/** Shows a pending note Undo on this screen while it is in front. */
export function useTakeNoteUndo(focused: boolean, show: ShowUndo | null) {
  const pending = useNoteUndo((state) => state.pending);
  const take = useNoteUndo((state) => state.take);
  useEffect(() => {
    if (!focused || show === null || pending === null) return;
    const offer = take();
    if (offer) show(offer.message, offer.undo);
  }, [focused, show, pending, take]);
}
