// The Day view's timeline (@howljs/calendar-kit, one day at a time; D6 removed the 7-column week on phones). Timed
// events arrive as instants and the kit draws them in the viewer's zone, each as a bar in its member's colour
// (shapes.tsx). All-day items and tasks are listed above it by DayView. Tapping an event opens it; tapping an
// empty slot starts a new event there; swiping moves a day. Dragging events is off: edits go through the editor
// (and its "This event / All events" choice).
import {
  CalendarBody,
  CalendarContainer,
  type EventItem,
  type PackedEvent,
} from '@howljs/calendar-kit';
import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useModuleContext, type CalendarItem } from '@/core/modules';
import { useResolvedPrefs } from '@/core/prefs';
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
import { radii, spacing, typography, useTheme } from '@/ui';

import { EventBlock, tint, useBarColor } from './shapes';

/** Items shorter than this are drawn this long, so they stay tappable (the kit drops zero-length events). */
const MIN_DRAWN_MINUTES = 30;

export interface TimelineViewProps {
  /** Timed events (others are skipped). */
  items: readonly CalendarItem[];
  /** The day the timeline opens on (later changes come back through onVisibleDate). */
  initialDate: CalendarDate;
  onVisibleDate: (date: CalendarDate) => void;
  onOpen: (item: CalendarItem) => void;
  /** A tap on an empty slot: its local date-time, rounded down to the half hour. */
  onPressSlot: (at: LocalDateTime) => void;
}

export function TimelineView({
  items,
  initialDate,
  onVisibleDate,
  onOpen,
  onPressSlot,
}: TimelineViewProps) {
  const { colors, scheme } = useTheme();
  const { timeZone } = useModuleContext();
  // Settings › Week starts on (D12).
  const firstDay = useResolvedPrefs().weekStart === 'sun' ? 0 : 1;
  const barColor = useBarColor();

  const { events, byKitId } = useMemo(() => {
    const map = new Map<string, CalendarItem>();
    const list: EventItem[] = [];
    for (const item of items) {
      if (item.allDay || !item.start || item.kind === 'task') continue;
      const kitId = `${item.moduleId}:${item.id}`;
      map.set(kitId, item);
      const minimumEnd = addMinutes(item.start, MIN_DRAWN_MINUTES);
      const end = item.end && compareInstants(item.end, minimumEnd) > 0 ? item.end : minimumEnd;
      list.push({
        id: kitId,
        title: item.title,
        color: tint(barColor(item), colors.background),
        titleColor: colors.text,
        start: { dateTime: item.start },
        end: { dateTime: end },
      });
    }
    return { events: list, byKitId: map };
  }, [items, barColor, colors.text, colors.background]);

  const renderEvent = useCallback(
    (event: PackedEvent) => {
      const item = byKitId.get(event.id);
      return item ? <EventBlock item={item} compact /> : null;
    },
    [byKitId],
  );

  const toLocal = (iso: string) => {
    const at = parseInstant(iso);
    return at === null ? null : instantToLocal(at, timeZone);
  };

  return (
    <View style={styles.fill} testID="calendar-day">
      <CalendarContainer
        // The kit reads its theme once; remount on a light/dark change.
        key={scheme}
        numberOfDays={1}
        scrollByDay
        firstDay={firstDay}
        initialDate={initialDate}
        timeZone={timeZone}
        events={events}
        scrollToNow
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
          // Today is olive (the now line); nothing on the timeline is terracotta (G3).
          nowIndicatorColor: colors.primary,
          hourTextStyle: {
            color: colors.textMuted,
            fontSize: typography.caption.fontSize,
            fontFamily: typography.caption.fontFamily,
          },
          eventContainerStyle: { borderRadius: radii.sm, padding: spacing.xs },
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
        <CalendarBody hourFormat="HH:mm" renderEvent={renderEvent} />
      </CalendarContainer>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
