// "Undo instead of confirm" inside a card (G4): a line under the card's rows that says what just happened, with
// Undo, for 6 seconds. Inside a screen that offers its own Undo (UndoOfferProvider: Today's floating toast, D9) the
// offer goes there instead and the card draws nothing, so the cards below don't move. Labels come in as props
// (src/ui has no strings of its own).
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Text } from './Text';
import { spacing } from './theme';
import { UNDO_TOAST_MS } from './UndoToast';
import { useUndoOffer } from './undoOffer';

interface Offer {
  id: number;
  message: string;
  undo: () => Promise<void> | void;
}

export interface InlineUndo {
  /** Offers Undo for 6 seconds; a new offer replaces the old one. */
  show: (message: string, undo: () => Promise<void> | void) => void;
  /** The line to render inside the card (null while nothing is offered). */
  element: React.JSX.Element | null;
  /** True while Undo is offered. */
  showing: boolean;
}

export function useInlineUndo(undoLabel: string, testID = 'inline-undo'): InlineUndo {
  const screen = useUndoOffer();
  const [offer, setOffer] = useState<Offer | null>(null);
  const counter = useRef(0);

  useEffect(() => {
    if (offer === null) return;
    const timer = setTimeout(() => setOffer(null), UNDO_TOAST_MS);
    return () => clearTimeout(timer);
  }, [offer]);

  const show = useCallback(
    (message: string, undo: () => Promise<void> | void) => {
      counter.current += 1;
      setOffer({ id: counter.current, message, undo });
      screen?.(message, undo);
    },
    [screen],
  );

  const element =
    offer === null || screen !== null ? null : (
      <View style={styles.row} testID={testID}>
        <Text style={styles.message} accessibilityLiveRegion="polite" accessibilityRole="alert">
          {offer.message}
        </Text>
        <Button
          label={undoLabel}
          variant="ghost"
          onPress={() => {
            setOffer(null);
            void offer.undo();
          }}
          testID={`${testID}-undo`}
        />
      </View>
    );
  return { show, element, showing: offer !== null };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  message: { flex: 1 },
});
