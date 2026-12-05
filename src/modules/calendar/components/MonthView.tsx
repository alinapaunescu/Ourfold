// Month view (react-native-calendars): one dot per member colour on each day, and the picked day's items below.
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Calendar, type DateData } from 'react-native-calendars';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, type CalendarItem } from '@/core/modules';
import { formatCalendarDateLong, parseCalendarDate, type CalendarDate } from '@/core/time';
import { Card, Text, radii, spacing, typography, useTheme } from '@/ui';

import { itemsByDay, monthMarks, type MonthMarks } from '../logic/display';
import { ItemRow } from './ItemRow';
import { useMemberDirectory } from './members';

export interface MonthViewProps {
  items: readonly CalendarItem[];
  range: { from: CalendarDate; to: CalendarDate };
  selected: CalendarDate;
  onSelect: (date: CalendarDate) => void;
  /** Called with the first day of the month swiped or paged to. */
  onMonthChange: (firstDay: CalendarDate) => void;
}

export function MonthView({ items, range, selected, onSelect, onMonthChange }: MonthViewProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const { timeZone } = useModuleContext();
  const { byId } = useMemberDirectory();

  const marks = useMemo<MonthMarks & Record<string, object>>(() => {
    const base = monthMarks(items, range.from, range.to, timeZone, (id) => byId.get(id)?.color ?? null, colors.primary);
    // On the picked day the circle is the primary colour, so a primary dot (whole-family items) would vanish.
    const dots = (base[selected]?.dots ?? []).map((dot) =>
      dot.color === colors.primary ? { ...dot, selectedDotColor: colors.primaryText } : dot,
    );
    return { ...base, [selected]: { dots, selected: true, selectedColor: colors.primary } };
  }, [items, range.from, range.to, timeZone, byId, colors.primary, colors.primaryText, selected]);

  const dayItems = useMemo(
    () => itemsByDay(items, selected, selected, timeZone).get(selected) ?? [],
    [items, selected, timeZone],
  );

  const pick = (handler: (date: CalendarDate) => void) => (day: DateData) => {
    const date = parseCalendarDate(day.dateString);
    if (date) handler(date);
  };

  return (
    <View style={styles.wrap}>
      <Calendar
        // The library reads its theme once; remount when light/dark changes.
        key={scheme}
        testID="calendar-month"
        current={selected}
        firstDay={1}
        enableSwipeMonths
        // React 19 ignores the header's defaultProps, so the format is passed explicitly.
        monthFormat="MMMM yyyy"
        markingType="multi-dot"
        markedDates={marks}
        onDayPress={pick(onSelect)}
        onMonthChange={pick(onMonthChange)}
        style={[styles.calendar, { borderColor: colors.border }]}
        theme={{
          calendarBackground: colors.surface,
          backgroundColor: colors.surface,
          dayTextColor: colors.text,
          monthTextColor: colors.text,
          textSectionTitleColor: colors.textMuted,
          textDisabledColor: colors.textMuted,
          todayTextColor: colors.primary,
          arrowColor: colors.primary,
          selectedDayBackgroundColor: colors.primary,
          selectedDayTextColor: colors.primaryText,
          textDayFontSize: typography.body.fontSize,
          textDayFontFamily: typography.body.fontFamily,
          textDayHeaderFontFamily: typography.caption.fontFamily,
          textMonthFontSize: typography.heading.fontSize,
          textMonthFontFamily: typography.heading.fontFamily,
        }}
      />
      <Card testID="calendar-day-items">
        <Text variant="label">{formatCalendarDateLong(selected)}</Text>
        {dayItems.length === 0 ? (
          <Text color="textMuted">{t('calendar.emptyDay')}</Text>
        ) : (
          dayItems.map((item) => <ItemRow key={`${item.moduleId}:${item.id}`} item={item} />)
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  calendar: { borderRadius: radii.md, borderWidth: 1, overflow: 'hidden' },
});
