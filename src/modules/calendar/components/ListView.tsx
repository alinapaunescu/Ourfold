// The List view (D6, ourfold-calendar.html "Coming up"): the coming days that have something on them, from the
// shown day, each with its items in their shapes (event bars, task rows, baby chips).
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, useToday, type CalendarItem } from '@/core/modules';
import { formatCalendarDateLong, type CalendarDate } from '@/core/time';
import { EmptyState, Text, spacing } from '@/ui';

import { itemsByDay } from '../logic/display';
import { ItemShape } from './shapes';

export interface ListViewProps {
  items: readonly CalendarItem[];
  range: { from: CalendarDate; to: CalendarDate };
}

export function ListView({ items, range }: ListViewProps) {
  const { t } = useTranslation();
  const { timeZone } = useModuleContext();
  const today = useToday(timeZone);
  const days = useMemo(
    () => [...itemsByDay(items, range.from, range.to, timeZone).entries()],
    [items, range.from, range.to, timeZone],
  );

  if (days.length === 0) {
    return <EmptyState title={t('calendar.emptyTitle')} message={t('calendar.emptyBody')} />;
  }
  return (
    <>
      {days.map(([date, dayItems]) => (
        <View key={date} style={styles.day} testID={`list-day-${date}`}>
          <Text variant="overline" color={date === today ? 'primary' : 'textMuted'}>
            {date === today
              ? t('calendar.todayWithDate', { date: formatCalendarDateLong(date) })
              : formatCalendarDateLong(date)}
          </Text>
          {dayItems.map((item) => (
            <ItemShape key={`${item.moduleId}:${item.id}`} item={item} />
          ))}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({ day: { gap: spacing.xs } });
