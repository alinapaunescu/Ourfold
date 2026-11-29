// The Calendar tab. Until the shared calendar (Phase 6) it lists the next two weeks of items merged from every
// enabled module's calendar sources, which proves the merging end to end.
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { addDays, formatCalendarDate, type CalendarDate } from '@/core/time';
import { Card, EmptyState, Screen, Text, radii, sizes, spacing, useTheme } from '@/ui';

import { CalendarSourcesProvider, useCalendarItems } from '../components/CalendarSourcesProvider';
import { useModuleContext } from '../context';
import type { CalendarItem } from '../types';

const DAYS_SHOWN = 14;

function Agenda() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const items = useCalendarItems();

  const byDate = useMemo(() => {
    const groups = new Map<CalendarDate, CalendarItem[]>();
    for (const item of items) groups.set(item.date, [...(groups.get(item.date) ?? []), item]);
    return [...groups.entries()];
  }, [items]);

  if (byDate.length === 0) {
    return <EmptyState title={t('calendar.emptyTitle')} message={t('calendar.emptyBody')} />;
  }
  return (
    <>
      {byDate.map(([date, dayItems]) => (
        <Card key={date}>
          <Text variant="label">{formatCalendarDate(date)}</Text>
          {dayItems.map((item) => (
            <View
              key={`${item.moduleId}:${item.id}`}
              style={styles.item}
              testID={`calendar-item-${item.id}`}
            >
              <View style={[styles.dot, { backgroundColor: item.color ?? colors.primary }]} />
              <Text>{item.title}</Text>
            </View>
          ))}
        </Card>
      ))}
    </>
  );
}

export default function CalendarScreen() {
  const { timeZone, clock } = useModuleContext();
  const today = clock.today(timeZone);
  const range = useMemo(() => ({ from: today, to: addDays(today, DAYS_SHOWN - 1) }), [today]);
  return (
    <Screen edges={[]} testID="calendar-screen">
      <CalendarSourcesProvider range={range}>
        <Agenda />
      </CalendarSourcesProvider>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: sizes.statusDot, height: sizes.statusDot, borderRadius: radii.pill },
});
