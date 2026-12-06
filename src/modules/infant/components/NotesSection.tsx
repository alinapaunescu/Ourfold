// The Notes section on the Baby tab (D10, `.nsec`): the last weight (from a note or from Growth: one record),
// the newest two pinned notes, and "Add a note"; "See all N" opens the Notes screen.
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { GroupedList, Icon, Text, minTouchTarget, spacing } from '@/ui';

import { pinnedForBabyTab } from '../logic/notes';
import { useChildNotes, useLastWeight } from '../repo';
import { NOTE_KIND_ICONS } from './NoteItem';
import { useNoteText } from './useNoteText';

export function NotesSection({ childId }: { childId: string }) {
  const router = useRouter();
  const text = useNoteText();
  const { t } = text;
  const { rows: notes } = useChildNotes(childId);
  const lastWeight = useLastWeight(childId);
  const pinned = pinnedForBabyTab(notes);

  const lastWeightLine = lastWeight
    ? (() => {
        const who = text.nameOf(lastWeight.createdBy);
        const date = text.day(lastWeight.measuredOn);
        return who
          ? t('infant.notes.lastWeightBy', { date, who })
          : t('infant.notes.lastWeight', { date });
      })()
    : null;

  return (
    <GroupedList
      label={t('infant.notes.title')}
      {...(notes.length > 0
        ? {
            action: {
              label: t('infant.notes.seeAll', { count: notes.length }),
              accessibilityLabel: t('infant.notes.seeAllLabel', { count: notes.length }),
              onPress: () => router.push('/infant/notes' as Href),
            },
          }
        : {})}
      testID="infant-notes"
    >
      {lastWeight && lastWeightLine ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${text.numbers(lastWeight)}. ${lastWeightLine}`}
          onPress={() => router.push('/infant/growth' as Href)}
          style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
          testID="notes-last-weight"
        >
          <Icon name="growth" colorToken="primary" size={18} />
          <View style={styles.text}>
            <Text variant="label">{text.numbers(lastWeight)}</Text>
            <Text variant="caption" color="textMuted">
              {lastWeightLine}
            </Text>
          </View>
        </Pressable>
      ) : null}
      {pinned.map((note) => {
        const who = text.nameOf(note.createdBy);
        const kind = text.kind(note);
        const line = who
          ? t('infant.notes.pinnedLineBy', { kind, who })
          : t('infant.notes.pinnedLine', { kind });
        const words = note.text || text.numbers(note);
        return (
          <Pressable
            key={note.id}
            accessibilityRole="button"
            accessibilityLabel={`${words}. ${line}`}
            onPress={() => router.push(`/infant/notes/${note.id}` as Href)}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
            testID={`notes-pinned-${note.id}`}
          >
            <Icon name="pin" colorToken="primary" weight="fill" size={18} />
            <View style={styles.text}>
              <Text>{words}</Text>
              <Text variant="caption" color="textMuted">
                {line}
              </Text>
            </View>
            <Icon name={NOTE_KIND_ICONS[note.kind]} colorToken="textMuted" size={18} />
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('infant.notes.add')}
        onPress={() => router.push('/infant/notes/new' as Href)}
        style={({ pressed }) => [styles.row, styles.add, { opacity: pressed ? 0.6 : 1 }]}
        testID="notes-add"
      >
        <Icon name="plus" colorToken="primary" size={18} weight="bold" />
        <Text variant="label" color="primary">
          {t('infant.notes.add')}
        </Text>
      </Pressable>
    </GroupedList>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  add: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
});
