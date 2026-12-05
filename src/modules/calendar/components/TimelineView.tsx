// Week and Day timelines (@howljs/calendar-kit). Items arrive already expanded (instants for timed items, dates
// for all-day ones); the kit draws them in the viewer's zone. Tapping an item opens it; tapping an empty slot
// starts a new event there. Dragging events is off: edits go through the editor (and its "This event / All
// events" choice).
import { CalendarBody, CalendarContainer, CalendarHeader, type EventItem } from '@howljs/calendar-kit';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useModuleContext, type CalendarItem } from '@/core/modules';
import {
  addMinutes,
  combineLocal,
  compareInstants,
  instantToLocal,
  parseInstant,
  wallTimeFromMinutes,
  wallTimeToMinutes,
  type CalendarDate,
  type LocalDateTime,
} from '@/core/time';
import { sizes, typography, useTheme } from '@/ui';

import { itemColors } from '../logic/display';
import { useMemberDirectory } from './members';

/** Items shorter than this are drawn this long, so they stay tappable (the kit drops zero-length events). */
const MIN_DRAWN_MINUTES = 30;

export interface TimelineViewProps {
  days: 1 | 7;
  items: readonly CalendarItem[];
  /** The day the timeline opens on (later changes come back through onVisibleDate). */
  initialDate: CalendarDate;
  onVisibleDate: (date: CalendarDate) => void;
  onOpen: (item: CalendarItem) => void;
  /** A tap on an empty slot: its local date-time, rounded down to the half hour. */
  onPressSlot: (at: LocalDateTime) => void;
}

export function TimelineView({ days, items, initialDate, onVisibleDate, onOpen, onPressSlot }: TimelineViewProps) {
  const { colors, scheme } = useTheme();
  const { timeZone } = useModuleContext();
  const { byId } = useMemberDirectory();

  const { events, byKitId } = useMemo(() => {
    const map = new Map<string, CalendarItem>();
    const list: EventItem[] = [];
    for (const item of items) {
      const kitId = `${item.moduleId}:${item.id}`;
      map.set(kitId, item);
      const [color = colors.primary] = itemColors(item, (id) => byId.get(id)?.color ?? null, colors.primary);
      if (item.allDay || !item.start) {
        list.push({
          id: kitId,
          title: item.title,
          color,
          titleColor: colors.primaryText,
          start: { date: item.date },
          end: { date: item.endDate ?? item.date },
        });
        continue;
      }
      const minimumEnd = addMinutes(item.start, MIN_DRAWN_MINUTES);
      const end = item.end && compareInstants(item.end, minimumEnd) > 0 ? item.end : minimumEnd;
      list.push({
        id: kitId,
        title: item.title,
        color,
        titleColor: colors.primaryText,
        start: { dateTime: item.start },
        end: { dateTime: end },
      });
    }
    return { events: list, byKitId: map };
  }, [items, byId, colors.primary, colors.primaryText]);

  const toLocal = (iso: string) => {
    const at = parseInstant(iso);
    return at === null ? null : instantToLocal(at, timeZone);
  };

  return (
    <View style={styles.fill} testID={days === 7 ? 'calendar-week' : 'calendar-day'}>
      <CalendarContainer
        // The kit reads its theme and first day once; remount on a light/dark or view change.
        key={`${scheme}-${days}`}
        numberOfDays={days}
        scrollByDay={days === 1}
        firstDay={1}
        initialDate={initialDate}
        timeZone={timeZone}
        events={events}
        scrollToNow
        // All-day items (chores, holidays) go in the bar under the day names (off by default in the kit).
        useAllDayEvent
        useHaptic={false}
        allowDragToEdit={false}
        allowDragToCreate={false}
        allowPinchToZoom
        theme={{
          colors: {
            primary: colors.primary,
            onPrimary: colors.primaryText,
            background: colors.background,
            onBackground: colors.text,
            border: colors.border,
            text: colors.text,
            surface: colors.surface,
            onSurface: colors.textMuted,
          },
          hourTextStyle: {
            color: colors.textMuted,
            fontSize: typography.caption.fontSize,
            fontFamily: typography.caption.fontFamily,
          },
          eventTitleStyle: { fontSize: typography.caption.fontSize, fontFamily: typography.caption.fontFamily },
        }}
        onDateChanged={(iso) => {
          const local = toLocal(iso);
          if (local) onVisibleDate(local.date);
        }}
        onPressEvent={(event) => {
          const item = byKitId.get(event.id);
          if (item) onOpen(item);
        }}
        onPressBackground={(slot) => {
          const local = slot.dateTime ? toLocal(slot.dateTime) : null;
          if (!local) return;
          const halfHour = Math.floor(wallTimeToMinutes(local.time) / 30) * 30;
          onPressSlot(combineLocal(local.date, wallTimeFromMinutes(halfHour)));
        }}
      >
        <CalendarHeader dayBarHeight={sizes.dayBarHeight} />
        <CalendarBody hourFormat="HH:mm" />
      </CalendarContainer>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
