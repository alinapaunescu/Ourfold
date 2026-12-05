// The Calendar tab: Month · Week · Day · Agenda over the items of every enabled module (the calendar's own
// events, chores, …), filtered by member and by source. "+" makes a new event on the picked day.
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import {
  CalendarSourcesProvider,
  useCalendarItems,
  useModuleContext,
  type CalendarItem,
} from '@/core/modules';
import {
  addDays,
  addMonthsClamped,
  calendarDateFromParts,
  datePartsOf,
  type CalendarDate,
  type LocalDateTime,
} from '@/core/time';
import { Button, Screen, ScreenHeader, SegmentedControl, UndoToast, spacing } from '@/ui';

import { useCalendarStore, type CalendarView } from '../components/calendarStore';
import { AgendaView } from '../components/AgendaView';
import { FilterBar } from '../components/FilterBar';
import { MonthView } from '../components/MonthView';
import { TimelineView } from '../components/TimelineView';
import { applyFilters } from '../logic/display';

const AGENDA_DAYS = 30;
const VIEWS: readonly CalendarView[] = ['month', 'week', 'day', 'agenda'];

function firstOfMonth(date: CalendarDate): CalendarDate {
  const { year, month } = datePartsOf(date);
  return calendarDateFromParts(year, month, 1);
}

/** The days whose items a view needs (month: with the neighbouring weeks the grid shows). */
export function rangeFor(view: CalendarView, anchor: CalendarDate): { from: CalendarDate; to: CalendarDate } {
  switch (view) {
    case 'month': {
      const first = firstOfMonth(anchor);
      return { from: addDays(first, -7), to: addDays(addMonthsClamped(first, 1), 13) };
    }
    case 'week':
    case 'day':
      return { from: addDays(anchor, -7), to: addDays(anchor, 14) };
    case 'agenda':
      return { from: anchor, to: addDays(anchor, AGENDA_DAYS - 1) };
  }
}

function newEventHref(date: CalendarDate, at: LocalDateTime | null): Href {
  return (at ? `/calendar/event/new?start=${at}` : `/calendar/event/new?date=${date}`) as Href;
}

function Views({
  view,
  anchor,
  range,
  setAnchor,
}: {
  view: CalendarView;
  anchor: CalendarDate;
  range: { from: CalendarDate; to: CalendarDate };
  setAnchor: (date: CalendarDate) => void;
}) {
  const router = useRouter();
  const filters = useCalendarStore((state) => state.filters);
  const all = useCalendarItems();
  const items = useMemo(() => applyFilters(all, filters), [all, filters]);
  const open = (item: CalendarItem) => {
    if (item.href) router.push(item.href as Href);
  };

  if (view === 'month') {
    return (
      <MonthView items={items} range={range} selected={anchor} onSelect={setAnchor} onMonthChange={setAnchor} />
    );
  }
  if (view === 'agenda') return <AgendaView items={items} range={range} />;
  return (
    <TimelineView
      days={view === 'week' ? 7 : 1}
      items={items}
      initialDate={anchor}
      onVisibleDate={setAnchor}
      onOpen={open}
      onPressSlot={(at) => router.push(newEventHref(anchor, at))}
    />
  );
}

export default function CalendarScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { clock, timeZone } = useModuleContext();
  const view = useCalendarStore((state) => state.view);
  const setView = useCalendarStore((state) => state.setView);
  const undo = useCalendarStore((state) => state.undo);
  const clearUndo = useCalendarStore((state) => state.clearUndo);
  const [anchor, setAnchor] = useState<CalendarDate>(() => clock.today(timeZone));
  const [jumps, setJumps] = useState(0);
  const range = useMemo(() => rangeFor(view, anchor), [view, anchor]);
  const timeline = view === 'week' || view === 'day';

  const header = (
    <>
      {/* D4: the tab bar has no header any more; D6 restyles this screen. */}
      <ScreenHeader title={t('tabs.calendar')} testID="calendar-header" />
      <SegmentedControl
        segments={VIEWS.map((value) => ({ value, label: t(`calendar.views.${value}`) }))}
        value={view}
        onChange={setView}
        testID="calendar-views"
      />
      <View style={styles.actions}>
        <Button
          label={t('calendar.today')}
          variant="ghost"
          onPress={() => {
            setAnchor(clock.today(timeZone));
            setJumps((n) => n + 1);
          }}
          testID="calendar-today"
        />
        <Button
          label={t('calendar.newEvent')}
          onPress={() => router.push(newEventHref(anchor, null))}
          testID="calendar-new-event"
        />
      </View>
      <FilterBar />
    </>
  );

  return (
    <View style={styles.fill}>
      <CalendarSourcesProvider range={range}>
        {timeline ? (
          <Screen edges={['top']} scroll={false} testID="calendar-screen">
            {header}
            {/* The timeline reads its start day once: 'Today' remounts it there. */}
            <Views key={jumps} view={view} anchor={anchor} range={range} setAnchor={setAnchor} />
          </Screen>
        ) : (
          <Screen edges={['top']} testID="calendar-screen">
            {header}
            <Views view={view} anchor={anchor} range={range} setAnchor={setAnchor} />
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
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
});
