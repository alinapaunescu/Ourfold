// One undo toast per screen: show(message, undo) replaces whatever was offered before. Labels come in as props
// (src/ui has no strings of its own).
import { useCallback, useRef, useState } from 'react';

import { UndoToast } from './UndoToast';

export interface UndoOffer {
  /** Offers Undo for 6 seconds; a new offer replaces the old one. */
  show: (message: string, undo: () => Promise<void> | void) => void;
  /** The toast to render once per screen. */
  element: React.JSX.Element;
}

interface Offer {
  id: number;
  message: string;
  undo: () => Promise<void> | void;
}

export function useUndo(undoLabel: string): UndoOffer {
  const [offer, setOffer] = useState<Offer | null>(null);
  const counter = useRef(0);

  const show = useCallback((message: string, undo: () => Promise<void> | void) => {
    counter.current += 1;
    setOffer({ id: counter.current, message, undo });
  }, []);
  const dismiss = useCallback(() => setOffer(null), []);
  const runUndo = useCallback(() => {
    if (offer) void offer.undo();
    setOffer(null);
  }, [offer]);

  const element = (
    <UndoToast
      key={offer?.id ?? 0}
      message={offer?.message ?? null}
      undoLabel={undoLabel}
      onUndo={runUndo}
      onDismiss={dismiss}
    />
  );
  return { show, element };
}
