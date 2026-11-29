// One undo toast per screen: show(message, undo) replaces whatever was offered before.
import { useCallback, useRef, useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { UndoToast } from '@/ui';

interface Offer {
  id: number;
  message: string;
  undo: () => Promise<void> | void;
}

export function useUndo() {
  const { t } = useTranslation();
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
      undoLabel={t('household.undo')}
      onUndo={runUndo}
      onDismiss={dismiss}
    />
  );
  return { show, element };
}
