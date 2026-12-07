// The week strip over the Day view (D6, ourfold-calendar.html): Monday to Sunday of the shown day's week, each with
// its date in a circle (the shown day filled olive, today ringed in olive) and up to three dots for whose things
// are on it. Tapping a day shows it.
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, type CalendarItem } from '@/core/modules';
import { useResolvedPrefs } from '@/core/prefs';
import { addDays, datePartsOf, formatDayHeading, isoWeekday, startOfWeek, type CalendarDate } from '@/core/time';
import {
  Text,
  displayMemberColor,
  fonts,
  minTouchTarget,
  radii,
  sizes,
  spacing,
  useTheme,
} from '@/ui';

import { itemColors, itemsByDay } from '../logic/display';
import { useSharedMembers } from './members';

const DOTS = 3;
const CIRCLE = 34;

export interface WeekStripProps {
  items: readonly CalendarItem[];
  shown: CalendarDate;
  today: CalendarDate;
  onPick: (date: CalendarDate) => void;
}

export function WeekStrip({ items, shown, today, onPick }: WeekStripProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { timeZone } = useModuleContext();
  const { byId } = useSharedMembers();
  // The week starts on Monday or Sunday, as the person chose in Settings (D12).
  const first = startOfWeek(shown, useResolvedPrefs().weekStart);
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const last = addDays(first, 6);

  // The React Compiler memoises this.
  const byDay = itemsByDay(items, first, last, timeZone);
  const colorOf = (id: string) => byId.get(id)?.color ?? null;
  const dots = new Map(
    [...byDay.entries()].map(([day, dayItems]) => [
      day,
      [
        ...new Set(
          dayItems
            .flatMap((item) => itemColors(item, colorOf, colors.primary))
            .map((c) => displayMemberColor(c)),
        ),
      ].slice(0, DOTS),
    ]),
  );

  return (
    <View style={styles.row} testID="calendar-week-strip">
      {days.map((day) => {
        const selected = day === shown;
        const isToday = day === today;
        const heading = formatDayHeading(day);
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={isToday ? t('calendar.dayButtonToday', { date: heading }) : heading}
            accessibilityState={{ selected }}
            onPress={() => onPick(day)}
            style={styles.day}
            testID={`calendar-strip-${day}`}
          >
            <Text variant="caption" color={isToday ? 'primary' : 'textMuted'}>
              {t(`calendar.weekdays.${isoWeekday(day)}`)}
            </Text>
            <View
              style={[
                styles.circle,
                selected
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { borderColor: isToday ? colors.primary : 'transparent' },
              ]}
            >
              <Text
                style={styles.number}
                color={selected ? 'primaryText' : isToday ? 'primary' : 'text'}
                allowFontScaling={false}
              >
                {datePartsOf(day).day}
              </Text>
            </View>
            <View style={styles.dots}>
              {(dots.get(day) ?? []).map((color) => (
                <View key={color} style={[styles.dot, { backgroundColor: color }]} />
              ))}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xxs,
    minHeight: minTouchTarget,
    paddingVertical: spacing.xxs,
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { fontFamily: fonts.semiBold },
  dots: { flexDirection: 'row', gap: spacing.xxs, height: sizes.statusDot / 2 + 1 },
  dot: {
    width: sizes.statusDot / 2 + 1,
    height: sizes.statusDot / 2 + 1,
    borderRadius: radii.pill,
  },
});
