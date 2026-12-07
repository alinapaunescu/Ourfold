// The item shapes of the calendar (D6, ourfold-calendar.html): an event is a bar in its member's colour, a task a
// row with a checkbox, a baby item a rounded chip with the baby glyph, an all-day event a soft band. Every shape says
// whose it is (avatars, or the two-circles mark for the whole family). Rows open the item's own screen.
import { useRouter, type Href } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, type CalendarItem } from '@/core/modules';
import { formatWallTime, instantToLocal, isoWeekday } from '@/core/time';
import {
  Checkbox,
  Icon,
  Text,
  displayMemberColor,
  hapticTap,
  minTouchTarget,
  radii,
  sizes,
  spacing,
  useTheme,
} from '@/ui';

import { itemColors } from '../logic/display';
import { useCalendarStore } from './calendarStore';
import { useItemWhen } from './itemText';
import { useSharedMembers } from './members';
import { useWhoText, WhoMarks } from './who';

const BAR_WIDTH = 4;
/** Wide enough for "12:00 PM" on one line. */
const TIME_COLUMN = 72;
/** The soft fill behind an event bar: its colour at 16% over the background. */
const TINT = 0.16;
const HEX = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

/** The item's colour: its first member's (retired colours shown as their replacement), else its own, else olive. */
export function useBarColor(): (item: CalendarItem) => string {
  const { colors } = useTheme();
  const { byId } = useSharedMembers();
  return useCallback(
    (item: CalendarItem) =>
      displayMemberColor(
        itemColors(item, (id) => byId.get(id)?.color ?? null, colors.primary)[0] ?? colors.primary,
      ),
    [byId, colors.primary],
  );
}

/**
 * The colour mixed into the background at TINT, as a solid #RRGGBB: solid, so the timeline's hour lines don't show
 * through. Anything but two #RRGGBB colours gives the background.
 */
export function tint(color: string, background: string): string {
  const fg = HEX.exec(color);
  const bg = HEX.exec(background);
  if (!fg || !bg) return background;
  const mix = [1, 2, 3].map((i) =>
    Math.round(parseInt(fg[i] ?? '0', 16) * TINT + parseInt(bg[i] ?? '0', 16) * (1 - TINT)),
  );
  return `#${mix.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function OpenRow({
  item,
  style,
  children,
}: {
  item: CalendarItem;
  style: object;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const when = useItemWhen()(item);
  const href = item.href;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('calendar.openItem', { title: item.title, when })}
      disabled={!href}
      onPress={() => {
        if (href) router.push(href as Href);
      }}
      style={({ pressed }) => [style, { opacity: pressed ? 0.6 : 1 }]}
      testID={`calendar-item-${item.id}`}
    >
      {children}
    </Pressable>
  );
}

/** The inside of an event bar: the colour stripe, title and who it's for. Also drawn inside the day timeline. */
export function EventBlock({ item, compact = false }: { item: CalendarItem; compact?: boolean }) {
  const barColor = useBarColor()(item);
  const who = useWhoText()(item);
  return (
    <View style={styles.block}>
      <View style={[styles.bar, { backgroundColor: barColor }]} />
      <View style={styles.blockText}>
        <Text variant="label" numberOfLines={compact ? 1 : 2}>
          {item.title}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {who}
        </Text>
      </View>
      {compact ? null : <WhoMarks item={item} />}
    </View>
  );
}

/** A timed event in a list: start and end on the left, then the bar. */
export function EventRow({ item }: { item: CalendarItem }) {
  const { timeZone } = useModuleContext();
  const { colors } = useTheme();
  const barColor = useBarColor()(item);
  const start = item.start ? formatWallTime(instantToLocal(item.start, timeZone).time) : null;
  const end =
    item.end && item.end !== item.start
      ? formatWallTime(instantToLocal(item.end, timeZone).time)
      : null;
  return (
    <OpenRow item={item} style={styles.eventRow}>
      <View style={styles.times}>
        {start ? (
          <Text variant="caption" numberOfLines={1}>
            {start}
          </Text>
        ) : null}
        {end ? (
          <Text variant="caption" color="textMuted">
            {end}
          </Text>
        ) : null}
      </View>
      <View style={[styles.eventFill, { backgroundColor: tint(barColor, colors.background) }]}>
        <EventBlock item={item} />
      </View>
    </OpenRow>
  );
}

/** An all-day event: a soft band with whose it is. */
export function AllDayRow({ item }: { item: CalendarItem }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const who = useWhoText()(item);
  return (
    <OpenRow item={item} style={[styles.allDay, { backgroundColor: colors.primarySoft }]}>
      <WhoMarks item={item} />
      <View style={styles.blockText}>
        <Text variant="label" numberOfLines={2}>
          {item.title}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {t('calendar.allDayWho', { who })}
        </Text>
      </View>
    </OpenRow>
  );
}

/** The checkbox of a task or baby task (when its module lets the calendar tick it), with Undo after a tick. */
function TaskCheck({ item }: { item: CalendarItem }) {
  const { t } = useTranslation();
  const offerUndo = useCalendarStore((state) => state.offerUndo);
  const done = item.done === true;
  const setDone = item.setDone;
  if (!setDone) return null;
  return (
    <Checkbox
      checked={done}
      accessibilityLabel={t(done ? 'calendar.markNotDone' : 'calendar.markDone', {
        title: item.title,
      })}
      onPress={() => {
        hapticTap();
        void setDone(!done);
        if (!done) offerUndo(t('calendar.taskDone', { title: item.title }), () => setDone(false));
      }}
      testID={`calendar-task-check-${item.id}`}
    />
  );
}

/**
 * A task: a checkbox, the title, when ("by 18:00" or "Any time"), whose, and who asked (D7). Overdue in
 * terracotta.
 */
export function TaskRow({ item }: { item: CalendarItem }) {
  const { t } = useTranslation();
  const { timeZone } = useModuleContext();
  const { byId } = useSharedMembers();
  const who = useWhoText()(item);
  const done = item.done === true;
  const overdue = item.overdueSince !== undefined && !done;
  const when =
    item.start && !item.allDay
      ? t('calendar.byTime', { time: formatWallTime(instantToLocal(item.start, timeZone).time) })
      : t('calendar.anyTime');
  // Someone no longer in the family reads "a former member" (D12).
  const asker = item.askedBy ? (byId.get(item.askedBy)?.name ?? t('family.formerMember')) : undefined;
  const meta = overdue
    ? t('calendar.overdueSince', {
        day: t(`calendar.weekdays.${isoWeekday(item.overdueSince ?? item.date)}`),
      })
    : [done ? t('calendar.doneLabel') : when, who, asker ? t('calendar.askedBy', { name: asker }) : null]
        .filter(Boolean)
        .join(' · ');

  return (
    <View style={styles.task}>
      <TaskCheck item={item} />
      <OpenRow item={item} style={styles.taskBody}>
        <View style={styles.blockText}>
          <Text
            variant="label"
            color={done ? 'textMuted' : 'text'}
            style={done ? styles.struck : undefined}
            numberOfLines={2}
          >
            {item.title}
          </Text>
          <Text variant="caption" color={overdue ? 'accent' : 'textMuted'} numberOfLines={1}>
            {meta}
          </Text>
        </View>
        <WhoMarks item={item} />
      </OpenRow>
    </View>
  );
}

/** A baby item (D7: a baby task, e.g. a repeating dose): a rounded chip with the baby glyph, tickable when a task. */
export function BabyChip({ item }: { item: CalendarItem }) {
  const { colors } = useTheme();
  const when = useItemWhen()(item);
  const done = item.done === true;
  const chip = (
    <OpenRow
      item={item}
      style={[styles.chip, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
    >
      <Icon name="baby" size={sizes.rowLeadIcon} colorToken="primary" />
      <View style={styles.blockText}>
        <Text
          variant="label"
          color={done ? 'textMuted' : 'text'}
          style={done ? styles.struck : undefined}
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {when}
        </Text>
      </View>
      <WhoMarks item={item} size={sizes.rowLeadIcon + spacing.xs} />
    </OpenRow>
  );
  if (!item.setDone) return chip;
  return (
    <View style={styles.task}>
      <TaskCheck item={item} />
      <View style={styles.fill}>{chip}</View>
    </View>
  );
}

/** A day's summary line (D7: the baby's "6 feeds · 5 diapers"), quiet, opening the module's history. */
export function DaySummaryLine({ item }: { item: CalendarItem }) {
  return (
    <OpenRow item={item} style={styles.summary}>
      <Icon name="baby" size={sizes.rowLeadIcon} colorToken="textMuted" />
      <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.fill}>
        {item.title}
      </Text>
    </OpenRow>
  );
}

/** Any item in its shape. */
export function ItemShape({ item }: { item: CalendarItem }) {
  if (item.kind === 'task') return <TaskRow item={item} />;
  if (item.kind === 'baby') return <BabyChip item={item} />;
  if (item.allDay || !item.start) return <AllDayRow item={item} />;
  return <EventRow item={item} />;
}

const styles = StyleSheet.create({
  block: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bar: { width: BAR_WIDTH, alignSelf: 'stretch', borderRadius: radii.pill },
  blockText: { flex: 1, gap: spacing.xxs },
  eventRow: { flexDirection: 'row', gap: spacing.sm, minHeight: minTouchTarget },
  times: { width: TIME_COLUMN, paddingTop: spacing.sm },
  eventFill: { flex: 1, borderRadius: radii.sm, padding: spacing.sm, paddingLeft: spacing.xs },
  allDay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.sm,
    padding: spacing.sm,
    minHeight: minTouchTarget,
  },
  task: { flexDirection: 'row', alignItems: 'center', minHeight: minTouchTarget },
  taskBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
  },
  struck: { textDecorationLine: 'line-through' },
  fill: { flex: 1 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouchTarget },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: minTouchTarget,
  },
});
