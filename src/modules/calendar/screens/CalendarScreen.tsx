// The Calendar tab (D6, ourfold-calendar.html): Day · Month · List over the items of every enabled module (the
// calendar's own events, chores, …), filtered by whose they are and by source. "+" makes a new event on the shown
// day; "Today" comes back to today.
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import {
  CalendarSourcesProvider,
  useCalendarItems,
  useModuleContext,
  useToday,
  type CalendarItem,
} from '@/core/modules';
import {
  addDays,
  addMonthsClamped,
  calendarDateFromParts,
  datePartsOf,
  formatDayHeading,
  type CalendarDate,
  type LocalDateTime,
} from '@/core/time';
import {
  Button,
  Icon,
  Screen,
  ScreenHeader,
  SegmentedControl,
  UndoToast,
  minTouchTarget,
  radii,
  spacing,
  useTheme,
} from '@/ui';

import { useCalendarStore, type CalendarView } from '../components/calendarStore';
import { DayView } from '../components/DayView';
import { FilterBar } from '../components/FilterBar';
import { ListView } from '../components/ListView';
import { MonthView } from '../components/MonthView';
import { MemberDirectoryProvider } from '../components/members';
import { applyFilters } from '../logic/display';

const LIST_DAYS = 30;
const VIEWS: readonly CalendarView[] = ['day', 'month', 'list'];

function firstOfMonth(date: CalendarDate): CalendarDate {
  const { year, month } = datePartsOf(date);
  return calendarDateFromParts(year, month, 1);
}

/** The days whose items a view needs (month: with the neighbouring weeks the grid shows; day: its week and on). */
export function rangeFor(
  view: CalendarView,
  anchor: CalendarDate,
): { from: CalendarDate; to: CalendarDate } {
  switch (view) {
    case 'month': {
      const first = firstOfMonth(anchor);
      return { from: addDays(first, -7), to: addDays(addMonthsClamped(first, 1), 13) };
    }
    case 'day':
      return { from: addDays(anchor, -7), to: addDays(anchor, 14) };
    case 'list':
      return { from: anchor, to: addDays(anchor, LIST_DAYS - 1) };
  }
}

function newEventHref(date: CalendarDate, at: LocalDateTime | null): Href {
  return (at ? `/calendar/event/new?start=${at}` : `/calendar/event/new?date=${date}`) as Href;
}

interface ViewsProps {
  view: CalendarView;
  anchor: CalendarDate;
  today: CalendarDate;
  jump: number;
  range: { from: CalendarDate; to: CalendarDate };
  setAnchor: (date: CalendarDate) => void;
  jumpTo: (date: CalendarDate) => void;
}

function Views({ view, anchor, today, jump, range, setAnchor, jumpTo }: ViewsProps) {
  const router = useRouter();
  const filters = useCalendarStore((state) => state.filters);
  const setView = useCalendarStore((state) => state.setView);
  const all = useCalendarItems();
  const items = useMemo(() => applyFilters(all, filters), [all, filters]);
  // Day summaries (the baby's "6 feeds · 5 diapers") belong to the Day view only.
  const onCalendar = useMemo(() => items.filter((item) => item.summary !== true), [items]);
  const open = (item: CalendarItem) => {
    if (item.href) router.push(item.href as Href);
  };

  if (view === 'month') {
    return (
      <MonthView
        items={onCalendar}
        range={range}
        shown={anchor}
        today={today}
        onOpenDay={(date) => {
          jumpTo(date);
          setView('day');
        }}
        onMonthChange={setAnchor}
      />
    );
  }
  if (view === 'list') return <ListView items={onCalendar} range={range} />;
  return (
    <DayView
      items={items}
      shown={anchor}
      today={today}
      jump={jump}
      onPick={jumpTo}
      onVisibleDate={setAnchor}
      onOpen={open}
      onPressSlot={(at) => router.push(newEventHref(anchor, at))}
    />
  );
}

export default function CalendarScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { clock, timeZone } = useModuleContext();
  const today = useToday(timeZone);
  const view = useCalendarStore((state) => state.view);
  const setView = useCalendarStore((state) => state.setView);
  const undo = useCalendarStore((state) => state.undo);
  const clearUndo = useCalendarStore((state) => state.clearUndo);
  const [anchor, setAnchor] = useState<CalendarDate>(() => clock.today(timeZone));
  const [jump, setJump] = useState(0);
  const range = useMemo(() => rangeFor(view, anchor), [view, anchor]);
  const jumpTo = (date: CalendarDate) => {
    setAnchor(date);
    setJump((n) => n + 1);
  };
  const subtitle =
    view === 'day'
      ? formatDayHeading(anchor)
      : view === 'list'
        ? t('calendar.comingUp')
        : undefined;

  const header = (
    <>
      <ScreenHeader
        title={t('tabs.calendar')}
        {...(subtitle ? { subtitle } : {})}
        right={
          <View style={styles.actions}>
            <Button
              label={t('calendar.today')}
              variant="ghost"
              onPress={() => jumpTo(today)}
              testID="calendar-today"
            />
            {/* Olive, not terracotta: terracotta "+" is the quick log's (G3). */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('calendar.newEvent')}
              onPress={() => router.push(newEventHref(anchor, null))}
              hitSlop={spacing.xs}
              style={({ pressed }) => [
                styles.plus,
                { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
              ]}
              testID="calendar-new-event"
            >
              <Icon name="plus" colorToken="primaryText" weight="bold" />
            </Pressable>
          </View>
        }
        testID="calendar-header"
      />
      <SegmentedControl
        segments={VIEWS.map((value) => ({ value, label: t(`calendar.views.${value}`) }))}
        value={view}
        onChange={setView}
        testID="calendar-views"
      />
      <FilterBar />
    </>
  );
  const views = (
    <Views
      view={view}
      anchor={anchor}
      today={today}
      jump={jump}
      range={range}
      setAnchor={setAnchor}
      jumpTo={jumpTo}
    />
  );

  return (
    // One members query for every row, avatar and dot on the screen.
    <MemberDirectoryProvider>
      <View style={styles.fill}>
        <CalendarSourcesProvider range={range}>
          {view === 'day' ? (
            <Screen edges={['top']} scroll={false} testID="calendar-screen">
              {header}
              {views}
            </Screen>
          ) : (
            <Screen edges={['top']} testID="calendar-screen">
              {header}
              {views}
            </Screen>
          )}
        </CalendarSourcesProvider>
        <UndoToast
          key={undo?.id ?? 0}
          message={undo?.message ?? null}
          undoLabel={t('common.undo')}
          onUndo={() => {
            if (undo) void undo.undo();
            clearUndo();
          }}
          onDismiss={clearUndo}
        />
      </View>
    </MemberDirectoryProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  plus: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
