// Notes (/infant/notes, D10, ourfold-baby.html "Notes"): the selected baby's notes, shared by both parents. A
// search field (the words, the kind and the numbers, matched in SQL), filter chips (All, Pinned, then each kind),
// pinned notes first, then by month, newest first. Tap a note to edit it, the pin to pin or unpin, swipe (or the
// screen reader's action) to delete with Undo, "+" to add one.
import { useIsFocused, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useModuleContext, useToday } from '@/core/modules';
import { formatMonthHeading } from '@/core/time';
import {
  ChoiceChips,
  EmptyState,
  GroupedList,
  Icon,
  ModuleScreen,
  minTouchTarget,
  radii,
  spacing,
  typography,
  useTheme,
  useUndoOffers,
  type Choice,
} from '@/ui';

import { ChildSwitcher } from '../components/ChildSwitcher';
import { NoteItem } from '../components/NoteItem';
import { useTakeNoteUndo } from '../components/noteUndo';
import { useInfantChildren } from '../components/useInfantChildren';
import { useNoteText } from '../components/useNoteText';
import { groupNotes, NOTE_FILTERS, type ChildNote, type NoteFilter } from '../logic/notes';
import { useChildNotes, useInfantWrites, useMeasurements } from '../repo';

function SearchField({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Icon name="search" colorToken="textMuted" />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChange}
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="while-editing"
        style={[styles.searchInput, { color: colors.text }]}
        testID="notes-search"
      />
    </View>
  );
}

export default function NotesScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const { timeZone } = useModuleContext();
  const today = useToday();
  const text = useNoteText();
  const { t } = text;
  const writes = useInfantWrites();
  const { selected } = useInfantChildren();
  const childId = selected?.id ?? '';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<NoteFilter>('all');
  const undo = useUndoOffers({
    undoLabel: t('infant.undo'),
    undoAvailable: t('common.undoAvailable'),
  });
  useTakeNoteUndo(focused, undo.show);

  const { rows: notes, isLoading } = useChildNotes(childId, {
    query,
    kind: filter === 'all' || filter === 'pinned' ? null : filter,
    pinnedOnly: filter === 'pinned',
  });
  const { rows: measurements } = useMeasurements(childId);
  const searching = query.trim() !== '';
  const groups = groupNotes(notes, timeZone, filter === 'all' && !searching);
  const thisYear = today.slice(0, 4);

  const choices: Choice<NoteFilter>[] = NOTE_FILTERS.map((value) => ({
    value,
    label:
      value === 'all' || value === 'pinned'
        ? t(`infant.notes.filters.${value}`)
        : t(`infant.notes.kinds.${value}`),
  }));

  const remove = async (note: ChildNote) => {
    await writes.deleteNote(note);
    undo.show(t('infant.notes.deleted'), () => writes.restoreNote(note));
  };

  const addHref =
    filter !== 'all' && filter !== 'pinned'
      ? `/infant/notes/new?kind=${filter}`
      : '/infant/notes/new';

  const subtitle = selected
    ? text.partner
      ? t('infant.notes.subtitle', { name: selected.name, partner: text.partner })
      : selected.name
    : '';

  const empty = (() => {
    if (searching)
      return {
        title: t('infant.notes.noMatch', { query: query.trim() }),
        message: t('infant.notes.tapPlus'),
      };
    if (filter !== 'all')
      return { title: t('infant.notes.noneHere'), message: t('infant.notes.tapPlus') };
    return {
      title: t('infant.notes.empty', { name: selected?.name ?? '' }),
      message: t('infant.notes.tapPlus'),
    };
  })();

  return (
    <ModuleScreen
      title={t('infant.notes.title')}
      {...(subtitle ? { subtitle } : {})}
      isTabRoot={false}
      chips={
        <View style={styles.controls}>
          <ChildSwitcher showLogForAll={false} />
          <SearchField value={query} onChange={setQuery} label={t('infant.notes.search')} />
          <ChoiceChips
            label={t('infant.notes.filters.label')}
            choices={choices}
            selected={[filter]}
            onToggle={setFilter}
            testID="notes-filter"
          />
        </View>
      }
      fab={{
        accessibilityLabel: t('infant.notes.add'),
        icon: 'plus',
        onPress: () => router.push(addHref as Href),
        testID: 'notes-fab',
      }}
      overlay={undo.toast}
      edges={['bottom']}
      testID="infant-notes-screen"
    >
      {!isLoading && notes.length === 0 ? (
        <EmptyState icon="note" title={empty.title} message={empty.message} testID="notes-empty" />
      ) : (
        groups.map((group) => (
          <GroupedList
            key={group.key}
            label={
              'month' in group
                ? formatMonthHeading(group.month, group.month.slice(0, 4) !== thisYear)
                : t('infant.notes.groupPinned')
            }
            testID={`notes-group-${group.key}`}
          >
            {group.notes.map((note) => (
              <NoteItem
                key={note.id}
                note={note}
                measurements={measurements}
                text={text}
                onOpen={() => router.push(`/infant/notes/${note.id}` as Href)}
                onTogglePin={() => void writes.setNotePinned(note.id, !note.pinned)}
                onDelete={() => void remove(note)}
              />
            ))}
          </GroupedList>
        ))
      )}
    </ModuleScreen>
  );
}

const styles = StyleSheet.create({
  controls: { gap: spacing.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    minHeight: minTouchTarget,
  },
  searchInput: {
    ...typography.body,
    flex: 1,
    minHeight: minTouchTarget,
    paddingVertical: spacing.sm,
  },
});
