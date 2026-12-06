// History (/infant/history, Phase 7 task 6, D8 look): the selected baby's entries grouped by local day (viewer's
// zone), newest first, in a FlashList, each with its glyph. "Add earlier" logs a past entry. Tap to edit; swipe left
// to delete, with Undo. A banner hints at probable
// duplicates (both parents logged the same thing within 3 minutes, §7) and offers to remove the later one.
import { FlashList } from '@shopify/flash-list';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useMembers } from '@/core/family/repo';
import { MINUTE_MS, useModuleContext, useNow } from '@/core/modules';
import { formatCalendarDateLong, type CalendarDate } from '@/core/time';
import {
  Banner,
  Button,
  EmptyState,
  Icon,
  SwipeableRow,
  Text,
  minTouchTarget,
  spacing,
  swipeAccessibility,
  useTheme,
} from '@/ui';

import { careIcon } from '../components/careIcons';
import { ChildSwitcher } from '../components/ChildSwitcher';
import { useRecentSince } from '../components/useBabyData';
import { useCareText } from '../components/useCareText';
import { useInfantChildren } from '../components/useInfantChildren';
import { useUndoToast } from '../components/useUndoToast';
import { findDuplicates, groupByDay, type DuplicatePair } from '../logic/history';
import type { CareEvent } from '../logic/timers';
import { useCareEvents, useInfantWrites } from '../repo';

/** Days loaded at first; "Show older" adds as many again. */
const PAGE_DAYS = 30;

type Item = { kind: 'day'; date: CalendarDate } | { kind: 'entry'; event: CareEvent };

function useLoggerName() {
  const { userId, familyId } = useModuleContext();
  const { rows } = useMembers(familyId);
  const text = useCareText();
  return (loggedBy: string | null) => {
    if (loggedBy === userId) return text.t('infant.history.you');
    const member = rows.find((row) => row.user_id === loggedBy);
    return member?.display_name || text.t('infant.history.someone');
  };
}

export default function HistoryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const text = useCareText();
  const { t } = text;
  const { timeZone } = useModuleContext();
  const { selected } = useInfantChildren();
  const writes = useInfantWrites();
  const undo = useUndoToast();
  const loggerName = useLoggerName();
  const now = useNow(MINUTE_MS);
  const [days, setDays] = useState(PAGE_DAYS);
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const since = useRecentSince(days);
  const { rows } = useCareEvents(selected ? [selected.id] : [], since);

  const items = useMemo<Item[]>(
    () =>
      groupByDay(rows, timeZone).flatMap((day) => [
        { kind: 'day' as const, date: day.date },
        ...day.events.map((event) => ({ kind: 'entry' as const, event })),
      ]),
    [rows, timeZone],
  );
  const duplicates = useMemo(
    () => findDuplicates(rows).filter((pair) => !kept.has(pair.key)),
    [rows, kept],
  );

  const remove = async (event: CareEvent) => {
    await writes.deleteEntry(event.id);
    undo.show(t('infant.toast.deleted'), () => writes.restoreEntry(event.id));
  };

  const duplicateBanner = (pair: DuplicatePair) => (
    <View key={pair.key} style={styles.duplicate} testID={`duplicate-${pair.key}`}>
      <Banner
        message={t('infant.history.duplicate', {
          first: loggerName(pair.first.loggedBy),
          second: loggerName(pair.second.loggedBy),
          what: text.what(pair.first.type),
          time: text.time(pair.first.startedAt, timeZone),
        })}
      />
      <View style={styles.buttons}>
        <Button
          label={t('infant.history.keepBoth')}
          variant="secondary"
          onPress={() => setKept((current) => new Set([...current, pair.key]))}
          testID={`duplicate-keep-${pair.key}`}
        />
        <Button
          label={t('infant.history.removeSecond', { name: loggerName(pair.second.loggedBy) })}
          variant="ghost"
          onPress={() => void remove(pair.second)}
          testID={`duplicate-remove-${pair.key}`}
        />
      </View>
    </View>
  );

  const renderItem = ({ item }: { item: Item }) => {
    if (item.kind === 'day') {
      return (
        <Text variant="overline" color="textMuted" style={styles.day} accessibilityRole="header">
          {formatCalendarDateLong(item.date)}
        </Text>
      );
    }
    const event = item.event;
    const time = text.time(event.startedAt, timeZone);
    const what = text.what(event.type);
    const del = {
      label: t('infant.editor.delete'),
      onAction: () => void remove(event),
      colorToken: 'danger' as const,
    };
    return (
      <SwipeableRow endAction={del} testID={`entry-${event.id}`}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('infant.history.edit', { what, time })}
          onPress={() => router.push(`/infant/entry/${event.id}` as Href)}
          {...swipeAccessibility([del])}
          style={[styles.row, { backgroundColor: colors.background }]}
          testID={`entry-open-${event.id}`}
        >
          <Text variant="label" style={styles.time}>
            {time}
          </Text>
          <Icon name={careIcon(event)} size={18} />
          <View style={styles.rowText}>
            <Text>{what}</Text>
            <Text variant="caption" color="textMuted">
              {text.details(event, now)}
            </Text>
          </View>
        </Pressable>
      </SwipeableRow>
    );
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]} testID="infant-history">
      <FlashList
        data={items}
        renderItem={renderItem}
        keyExtractor={(item) => (item.kind === 'day' ? `day-${item.date}` : item.event.id)}
        getItemType={(item) => item.kind}
        extraData={now}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <ChildSwitcher showLogForAll={false} />
            <Button
              label={t('infant.history.addEarlier')}
              variant="secondary"
              onPress={() => router.push('/infant/entry/new' as Href)}
              testID="history-add-earlier"
            />
            {duplicates.map(duplicateBanner)}
          </View>
        }
        ListEmptyComponent={
          <EmptyState title={t('infant.history.empty')} message={t('infant.history.emptyBody')} />
        }
        ListFooterComponent={
          items.length > 0 ? (
            <Button
              label={t('infant.history.older')}
              variant="ghost"
              onPress={() => setDays((value) => value + PAGE_DAYS)}
              testID="history-older"
            />
          ) : null
        }
      />
      {undo.element}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.lg },
  header: { gap: spacing.md, paddingBottom: spacing.sm },
  duplicate: { gap: spacing.sm },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  day: { paddingTop: spacing.lg, paddingBottom: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    paddingVertical: spacing.sm,
  },
  time: { minWidth: minTouchTarget * 1.5 },
  rowText: { flex: 1, gap: spacing.xxs },
});
