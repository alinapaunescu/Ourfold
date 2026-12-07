// Growth (/infant/growth, Phase 7 task 9): the selected baby's measurements, newest first, and a simple weight
// chart. No percentiles yet (WHO reference tables are a later content task; R4).
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { gramsToPounds, useUnits } from '@/core/prefs';
import { formatCalendarDate, formatCalendarDateLong } from '@/core/time';
import {
  Button,
  Card,
  EmptyState,
  GroupedList,
  LineChart,
  Screen,
  SwipeableRow,
  Text,
  minTouchTarget,
  spacing,
  swipeAccessibility,
  useTheme,
} from '@/ui';

import { ChildSwitcher } from '../components/ChildSwitcher';
import { useInfantChildren } from '../components/useInfantChildren';
import { useUndoToast } from '../components/useUndoToast';
import {
  growthSeries,
  sortNewestFirst,
  type Measurement,
} from '../logic/growth';
import { useInfantWrites, useMeasurements } from '../repo';

export default function GrowthScreen() {
  const { t } = useTranslation();
  const units = useUnits();
  const router = useRouter();
  const { colors } = useTheme();
  const { selected } = useInfantChildren();
  const writes = useInfantWrites();
  const undo = useUndoToast();
  const { rows } = useMeasurements(selected?.id ?? '');
  const sorted = sortNewestFirst(rows);
  const weights = growthSeries(rows, 'weightG');

  const remove = async (row: Measurement) => {
    // A weight note is the same record (D10): it goes too, and Undo brings both back.
    const { noteIds } = await writes.deleteMeasurement(row.id);
    undo.show(t('infant.toast.measurementDeleted'), () => writes.restoreMeasurement(row.id, noteIds));
  };

  const values = (row: Measurement) =>
    [
      row.weightG !== null ? units.weight(row.weightG) : null,
      row.lengthMm !== null ? units.length(row.lengthMm) : null,
      row.headMm !== null ? t('infant.growth.headValue', { value: units.length(row.headMm) }) : null,
    ]
      .filter((value): value is string => value !== null)
      .join(' · ');

  return (
    <View style={styles.fill}>
      <Screen edges={['bottom']} testID="infant-growth">
        <ChildSwitcher showLogForAll={false} />
        <Button
          label={t('infant.growth.add')}
          onPress={() => router.push('/infant/growth/new' as Href)}
          testID="growth-add"
        />
        {weights.length > 1 ? (
          <Card>
            <Text variant="label">{t('infant.growth.chartWeight')}</Text>
            <LineChart
              data={weights.map((point) => ({
                label: formatCalendarDate(point.date),
                // In the person's unit (D12): kilograms or pounds.
                value: units.weightUnit === 'kg' ? point.value / 1000 : gramsToPounds(point.value),
              }))}
              labelEvery={Math.max(1, Math.ceil(weights.length / 4))}
              accessibilityLabel={`${t('infant.growth.chartWeight')}: ${weights
                .map(
                  (point) =>
                    `${formatCalendarDate(point.date)} ${units.weight(point.value)}`,
                )
                .join(', ')}`}
              testID="growth-chart"
            />
            <Text variant="caption" color="textMuted">
              {t('infant.growth.noPercentiles')}
            </Text>
          </Card>
        ) : null}
        {sorted.length === 0 ? (
          <EmptyState title={t('infant.growth.empty')} message={t('infant.growth.emptyBody')} />
        ) : (
          <GroupedList label={t('infant.growth.title')}>
            {sorted.map((row) => {
              const date = formatCalendarDateLong(row.measuredOn, true);
              const del = {
                label: t('infant.growth.delete'),
                onAction: () => void remove(row),
                colorToken: 'danger' as const,
              };
              return (
                <SwipeableRow key={row.id} endAction={del} testID={`growth-${row.id}`}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('infant.growth.edit', { date })}
                    onPress={() => router.push(`/infant/growth/${row.id}` as Href)}
                    {...swipeAccessibility([del])}
                    style={[styles.row, { backgroundColor: colors.surface }]}
                    testID={`growth-open-${row.id}`}
                  >
                    <Text variant="label">{date}</Text>
                    <Text color="textMuted">{values(row)}</Text>
                  </Pressable>
                </SwipeableRow>
              );
            })}
          </GroupedList>
        )}
      </Screen>
      {undo.element}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: spacing.xxs,
  },
});
