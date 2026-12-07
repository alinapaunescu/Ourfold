// Month view (react-native-calendars; D6, ourfold-calendar.html): one dot per member colour on each day, today
// filled in olive, and a legend that puts an initial and a name to each colour. Tapping a day opens it in the Day
// view.
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Calendar, type DateData } from 'react-native-calendars';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, type CalendarItem } from '@/core/modules';
import { useResolvedPrefs } from '@/core/prefs';
import { parseCalendarDate, type CalendarDate } from '@/core/time';
import {
  Avatar,
  FamilyMark,
  Text,
  displayMemberColor,
  radii,
  sizes,
  spacing,
  typography,
  useTheme,
} from '@/ui';

import { monthMarks, type MonthMarks } from '../logic/display';
import { useSharedMembers } from './members';

const LEGEND_MARK = 20;

export interface MonthViewProps {
  items: readonly CalendarItem[];
  range: { from: CalendarDate; to: CalendarDate };
  /** The month shown is the one this day is in. */
  shown: CalendarDate;
  today: CalendarDate;
  onOpenDay: (date: CalendarDate) => void;
  /** Called with the first day of the month swiped or paged to. */
  onMonthChange: (firstDay: CalendarDate) => void;
}

export function MonthView({
  items,
  range,
  shown,
  today,
  onOpenDay,
  onMonthChange,
}: MonthViewProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const { timeZone } = useModuleContext();
  // Settings › Week starts on (D12).
  const firstDay = useResolvedPrefs().weekStart === 'sun' ? 0 : 1;
  const { members, byId } = useSharedMembers();

  const marks = useMemo<MonthMarks & Record<string, object>>(() => {
    const colorOf = (id: string) => displayMemberColor(byId.get(id)?.color ?? null);
    const base = monthMarks(items, range.from, range.to, timeZone, colorOf, colors.primary);
    // Today is the olive circle, so an olive dot (whole-family items) turns to the text on olive there.
    const dots = (base[today]?.dots ?? []).map((dot) =>
      dot.color === colors.primary ? { ...dot, selectedDotColor: colors.primaryText } : dot,
    );
    return { ...base, [today]: { dots, selected: true, selectedColor: colors.primary } };
  }, [items, range.from, range.to, timeZone, byId, colors.primary, colors.primaryText, today]);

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
        current={shown}
        firstDay={firstDay}
        enableSwipeMonths
        // React 19 ignores the header's defaultProps, so the format is passed explicitly.
        monthFormat="MMMM yyyy"
        markingType="multi-dot"
        markedDates={marks}
        onDayPress={pick(onOpenDay)}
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
      <View
        style={styles.legend}
        accessibilityLabel={t('calendar.legend')}
        testID="calendar-month-legend"
      >
        {members.map((member) => (
          <View key={member.userId} style={styles.legendItem}>
            <Avatar name={member.name} color={member.color} size={LEGEND_MARK} />
            <Text variant="caption" numberOfLines={1}>
              {member.name}
            </Text>
          </View>
        ))}
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <FamilyMark label={t('calendar.wholeFamily')} size={LEGEND_MARK} />
          <Text variant="caption" numberOfLines={1}>
            {t('calendar.wholeFamily')}
          </Text>
        </View>
      </View>
      <Text variant="caption" color="textMuted">
        {t('calendar.monthHint')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  calendar: { borderRadius: radii.md, borderWidth: 1, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexShrink: 0 },
  dot: { width: sizes.statusDot, height: sizes.statusDot, borderRadius: radii.pill },
});
