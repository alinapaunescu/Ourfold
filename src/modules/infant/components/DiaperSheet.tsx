// Diaper at night in two taps (D9): Diaper, then Wet, Dirty or Both, as three big buttons in a sheet.
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Sheet, spacing } from '@/ui';

import { DIAPER_KINDS, type DiaperKind } from '../logic/dataSchemas';
import { NightTile } from './NightTile';
import { useCareText } from './useCareText';

export interface DiaperSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  onPick: (kind: DiaperKind) => void;
}

export function DiaperSheet({ open, onClose, title, onPick }: DiaperSheetProps) {
  const { t } = useTranslation();
  const text = useCareText();
  return (
    <Sheet open={open} onClose={onClose} title={title} action={{ label: t('common.cancel'), onPress: onClose }} testID="diaper-sheet">
      <View style={styles.grid}>
        {DIAPER_KINDS.map((kind) => (
          <NightTile
            key={kind}
            label={text.diaperKind(kind)}
            icon={kind === 'wet' ? 'diaperWet' : kind === 'dirty' ? 'diaperDirty' : 'diaper'}
            accessibilityLabel={t('infant.quick.diaperKindLabel', { kind: text.diaperKind(kind) })}
            onPress={() => onPick(kind)}
            testID={`night-diaper-${kind}`}
          />
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } });
