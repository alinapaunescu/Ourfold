// Bottle in two taps (D8, ourfold-baby.html): Bottle, then Save. The amount and the milk are last time's; − and +
// change it in 10 ml steps. The first bottle ever goes through the full form instead (Ourfold suggests no amount,
// G11), so this sheet only opens with a last bottle to start from.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Button, SegmentedControl, Sheet, Text, minTouchTarget, radii, spacing, useTheme } from '@/ui';

import { BOTTLE_CONTENTS } from '../logic/dataSchemas';
import type { BottleContent } from './useCareActions';

export const BOTTLE_STEP_ML = 10;
const MIN_ML = BOTTLE_STEP_ML;
const MAX_ML = 1000;

export interface LastBottle {
  ml: number;
  content: BottleContent;
}

/** The next amount for − or +: in 10 ml steps, between 10 and 1000 ml. */
export function stepBottle(ml: number, direction: -1 | 1): number {
  return Math.min(MAX_ML, Math.max(MIN_ML, ml + direction * BOTTLE_STEP_ML));
}

export interface BottleSheetProps {
  open: boolean;
  onClose: () => void;
  last: LastBottle | null;
  /** "Bottle · both" with "Log for both" on. */
  title: string;
  onSave: (ml: number, content: BottleContent) => void;
}

function BottleForm({ last, onSave }: { last: LastBottle; onSave: BottleSheetProps['onSave'] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [ml, setMl] = useState(last.ml);
  const [content, setContent] = useState<BottleContent>(last.content);
  const step = (direction: -1 | 1) => (
    <Button
      label={direction < 0 ? '−' : '+'}
      variant="secondary"
      accessibilityLabel={t(direction < 0 ? 'infant.bottle.less' : 'infant.bottle.more', { ml: BOTTLE_STEP_ML })}
      onPress={() => setMl((value) => stepBottle(value, direction))}
      testID={direction < 0 ? 'bottle-less' : 'bottle-more'}
    />
  );
  return (
    <View style={styles.form}>
      <View style={styles.amount}>
        {step(-1)}
        <View
          style={[styles.value, { backgroundColor: colors.surfaceMuted }]}
          accessible
          accessibilityLabel={t('infant.bottle.amountLabel', { ml })}
          accessibilityLiveRegion="polite"
        >
          <Text variant="title" testID="bottle-ml">
            {ml}
          </Text>
          <Text variant="caption" color="textMuted">
            {ml === last.ml ? t('infant.bottle.sameAsLast') : t('infant.bottle.ml')}
          </Text>
        </View>
        {step(1)}
      </View>
      <SegmentedControl
        segments={BOTTLE_CONTENTS.map((value) => ({ value, label: t(`infant.bottleContents.${value}`) }))}
        value={content}
        onChange={setContent}
        testID="bottle-content"
      />
      <Button label={t('infant.bottle.save', { ml })} onPress={() => onSave(ml, content)} testID="bottle-save" />
    </View>
  );
}

export function BottleSheet({ open, onClose, last, title, onSave }: BottleSheetProps) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={title} action={{ label: t('common.cancel'), onPress: onClose }} testID="bottle-sheet">
      {open && last ? <BottleForm last={last} onSave={onSave} /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  amount: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  value: {
    flex: 1,
    minHeight: minTouchTarget * 1.5,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
  },
});
