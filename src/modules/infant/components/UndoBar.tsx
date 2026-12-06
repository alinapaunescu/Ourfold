// Inline "undo instead of confirm" for cards: a line under the buttons that says what was just logged, with Undo,
// for 6 seconds. Inside a screen with its own Undo (UndoOfferProvider: Today's and Baby's floating toast, the night
// look's footer, D9) the offer goes there and nothing is drawn here, so the content below never moves.
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Button, Text, UNDO_TOAST_MS, spacing, useUndoOffer } from '@/ui';

interface Offer {
  id: number;
  message: string;
  undo: (() => Promise<void> | void) | null;
}

export function useUndoBar() {
  const { t } = useTranslation();
  const screen = useUndoOffer();
  const [offer, setOffer] = useState<Offer | null>(null);
  const counter = useRef(0);

  useEffect(() => {
    if (offer === null) return;
    const timer = setTimeout(() => setOffer(null), UNDO_TOAST_MS);
    return () => clearTimeout(timer);
  }, [offer]);

  /** Shows `message`; with `undo`, an Undo button. */
  const show = useCallback(
    (message: string, undo: (() => Promise<void> | void) | null = null) => {
      if (screen) {
        screen(message, undo);
        return;
      }
      counter.current += 1;
      setOffer({ id: counter.current, message, undo });
    },
    [screen],
  );

  const element =
    offer === null || screen !== null ? null : (
      <View style={styles.row} testID="infant-undo-bar">
        <Text style={styles.message} accessibilityLiveRegion="polite" accessibilityRole="alert">
          {offer.message}
        </Text>
        {offer.undo ? (
          <Button
            label={t('infant.undo')}
            variant="ghost"
            onPress={() => {
              const undo = offer.undo;
              setOffer(null);
              if (undo) void undo();
            }}
            testID="infant-undo"
          />
        ) : null}
      </View>
    );
  return { show, element };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  message: { flex: 1 },
});
