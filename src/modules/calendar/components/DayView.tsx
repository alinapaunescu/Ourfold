// The Day view (D6, ourfold-calendar.html): the week strip, then the shown day's all-day items, baby items and
// "To do" (tasks, with today's overdue ones first), then the timeline of timed events. The list above the timeline
// scrolls on its own and is capped, so the timeline always keeps most of the screen.
import { useMemo } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, type CalendarItem } from '@/core/modules';
import type { CalendarDate, LocalDateTime } from '@/core/time';
import { Text, spacing } from '@/ui';

import { itemsByDay } from '../logic/display';
import { AllDayRow, BabyChip, DaySummaryLine, TaskRow } from './shapes';
import { TimelineView } from './TimelineView';
import { WeekStrip } from './WeekStrip';

/** The list over the timeline takes at most this share of the window. */
const LIST_SHARE = 0.3;

export interface DayViewProps {
  items: readonly CalendarItem[];
  shown: CalendarDate;
  today: CalendarDate;
  /** Bumped when the shown day jumps (strip, Today, a month day): the timeline reads its first day once. */
  jump: number;
  onPick: (date: CalendarDate) => void;
  onVisibleDate: (date: CalendarDate) => void;
  onOpen: (item: CalendarItem) => void;
  onPressSlot: (at: LocalDateTime) => void;
}

/**
 * What's above the timeline on a day: the day's summary lines (D7: the baby's logs), all-day events, baby items and
 * tasks (overdue ones first, on today).
 */
export function dayLists(
  items: readonly CalendarItem[],
  day: CalendarDate,
  today: CalendarDate,
  onDay: readonly CalendarItem[],
) {
  const allDay = onDay.filter(
    (item) => item.kind !== 'task' && item.kind !== 'baby' && (item.allDay || !item.start),
  );
  const summaries = onDay.filter((item) => item.summary === true);
  const baby = onDay.filter((item) => item.kind === 'baby' && item.summary !== true);
  const dayTasks = onDay.filter((item) => item.kind === 'task');
  const late =
    day === today
      ? items.filter(
          (item) =>
            item.kind === 'task' &&
            item.overdueSince !== undefined &&
            !item.done &&
            item.date < today,
        )
      : [];
  return { summaries, allDay, baby, tasks: [...late, ...dayTasks.filter((item) => !late.includes(item))] };
}

export function DayView({
  items,
  shown,
  today,
  jump,
  onPick,
  onVisibleDate,
  onOpen,
  onPressSlot,
}: DayViewProps) {
  const { t } = useTranslation();
  const { timeZone } = useModuleContext();
  const { height } = useWindowDimensions();
  const onDay = useMemo(
    () => itemsByDay(items, shown, shown, timeZone).get(shown) ?? [],
    [items, shown, timeZone],
  );
  const { summaries, allDay, baby, tasks } = useMemo(
    () => dayLists(items, shown, today, onDay),
    [items, shown, today, onDay],
  );
  const timed =
    onDay.length -
    summaries.length -
    allDay.length -
    baby.length -
    onDay.filter((item) => item.kind === 'task').length;
  const open = tasks.filter((item) => !item.done).length;
  const timelineItems = useMemo(
    () => items.filter((item) => item.kind !== 'task' && item.kind !== 'baby'),
    [items],
  );
  const empty = summaries.length + allDay.length + baby.length + tasks.length + timed === 0;
  // The strip's dots are for things on the calendar, not the day's summary lines.
  const stripItems = useMemo(() => items.filter((item) => item.summary !== true), [items]);

  return (
    <View style={styles.fill}>
      <WeekStrip items={stripItems} shown={shown} today={today} onPick={onPick} />
      <ScrollView
        style={[styles.list, { maxHeight: height * LIST_SHARE }]}
        contentContainerStyle={styles.listContent}
        testID="calendar-day-list"
      >
        {empty ? <Text color="textMuted">{t('calendar.emptyDay')}</Text> : null}
        {summaries.map((item) => (
          <DaySummaryLine key={`${item.moduleId}:${item.id}`} item={item} />
        ))}
        {allDay.map((item) => (
          <AllDayRow key={`${item.moduleId}:${item.id}`} item={item} />
        ))}
        {baby.map((item) => (
          <BabyChip key={`${item.moduleId}:${item.id}`} item={item} />
        ))}
        {tasks.length > 0 ? (
          <View style={styles.label}>
            <Text variant="overline" color="textMuted">
              {t('calendar.toDo')}
            </Text>
            <Text variant="caption" color="textMuted">
              {open === 0 ? t('calendar.allDone') : t('calendar.openCount', { count: open })}
            </Text>
          </View>
        ) : null}
        {tasks.map((item) => (
          <TaskRow key={`${item.moduleId}:${item.id}`} item={item} />
        ))}
      </ScrollView>
      <TimelineView
        // The timeline reads its first day once: a jump remounts it there. Swipes come back via onVisibleDate.
        key={jump}
        items={timelineItems}
        initialDate={shown}
        onVisibleDate={onVisibleDate}
        onOpen={onOpen}
        onPressSlot={onPressSlot}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, gap: spacing.sm },
  list: { flexGrow: 0 },
  listContent: { gap: spacing.xs },
  label: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: spacing.xs,
  },
});
