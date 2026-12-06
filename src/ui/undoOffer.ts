// One Undo per screen (G4, D9). The screen holds the offer (useUndoOffers) and draws it where it can't push the
// content: a floating UndoToast by day, a fixed footer row in the night look. Cards and panels inside it reach it
// through UndoOfferProvider / useUndoOffer, so the screen below them never moves when an offer comes or goes.
// After a log with Undo, screen readers hear "Feed started, left. Undo available." (G8).
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { announce } from './haptics';
import { UNDO_TOAST_MS, UndoToast } from './UndoToast';

export type UndoAction = () => Promise<void> | void;
export type ShowUndo = (message: string, undo?: UndoAction | null) => void;

export interface PendingUndo {
  id: number;
  message: string;
  undo: UndoAction | null;
}

const UndoContext = createContext<ShowUndo | null>(null);

/** The surrounding screen's Undo, or null outside one (the card then shows its own line). */
export function useUndoOffer(): ShowUndo | null {
  return useContext(UndoContext);
}

export function UndoOfferProvider({ show, children }: { show: ShowUndo; children: ReactNode }) {
  return createElement(UndoContext.Provider, { value: show }, children);
}

/**
 * A screen's Undo state: the latest offer, for 6 seconds. `undoAvailable` is the translated "Undo available."
 * added to the announcement when there is something to undo. `toast` is the floating toast to draw over the
 * screen's content by day; the night look draws `offer` in its footer instead.
 */
export function useUndoOffers({ undoLabel, undoAvailable }: { undoLabel: string; undoAvailable: string }) {
  const [offer, setOffer] = useState<PendingUndo | null>(null);
  const counter = useRef(0);

  useEffect(() => {
    if (offer === null) return;
    const timer = setTimeout(() => setOffer(null), UNDO_TOAST_MS);
    return () => clearTimeout(timer);
  }, [offer]);

  const show = useCallback<ShowUndo>(
    (message, undo = null) => {
      counter.current += 1;
      setOffer({ id: counter.current, message, undo });
      announce(undo ? `${message}. ${undoAvailable}` : message);
    },
    [undoAvailable],
  );
  const dismiss = useCallback(() => setOffer(null), []);
  const runUndo = useCallback(() => {
    const undo = offer?.undo;
    setOffer(null);
    if (undo) void undo();
  }, [offer]);

  const toast = createElement(UndoToast, {
    key: offer?.id ?? 0,
    message: offer?.message ?? null,
    undoLabel,
    onUndo: offer?.undo ? runUndo : null,
    onDismiss: dismiss,
    liveRegion: false,
    testID: 'screen-undo',
  });

  return { offer, show, dismiss, runUndo, toast };
}
