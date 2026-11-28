// Synced / syncing / offline / errors, for the Family tab header (§7).
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Text, radii, sizes, spacing, useTheme, type ColorToken } from '@/ui';

import { useSyncStatus } from './useSyncStatus';
import type { SyncIndicator } from './syncStatus';

const dotColor: Record<SyncIndicator, ColorToken> = {
  synced: 'primary',
  syncing: 'accent',
  offline: 'textMuted',
  errors: 'danger',
};

export function SyncStatusBadge() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { indicator } = useSyncStatus();
  const label = t(`sync.status.${indicator}`);
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={t('sync.statusLabel', { status: label })}
      style={styles.row}
    >
      <View style={[styles.dot, { backgroundColor: colors[dotColor[indicator]] }]} />
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md },
  dot: { width: sizes.statusDot, height: sizes.statusDot, borderRadius: radii.pill },
});
