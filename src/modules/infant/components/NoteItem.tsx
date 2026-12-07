// One note in the Notes screen's list (D10, `.nitem`): the kind's glyph, "Kind · date · who", a weight note's
// numbers and how they changed, the words, "edited by Sam", and a pin button. Tap to edit; swipe (or the screen
// reader's "Delete" action) to delete, with Undo.
import { Pressable, StyleSheet, View } from 'react-native';

import {
  Avatar,
  Icon,
  IconButton,
  SwipeableRow,
  Text,
  minTouchTarget,
  spacing,
  swipeAccessibility,
  useTheme,
  type IconName,
} from '@/ui';

import type { Measurement } from '../logic/growth';
import { weightChange, type ChildNote, type NoteKind } from '../logic/notes';
import type { useNoteText } from './useNoteText';

export const NOTE_KIND_ICONS: Record<NoteKind, IconName> = {
  weight: 'growth',
  health: 'heart',
  feeding: 'bottle',
  sleep: 'sleep',
  other: 'note',
};

export interface NoteItemProps {
  note: ChildNote;
  measurements: readonly Measurement[];
  text: ReturnType<typeof useNoteText>;
  onOpen: () => void;
  onTogglePin: () => void;
  onDelete: () => void;
}

export function NoteItem({
  note,
  measurements,
  text,
  onOpen,
  onTogglePin,
  onDelete,
}: NoteItemProps) {
  const { colors } = useTheme();
  const { t } = text;
  const author = text.member(note.createdBy);
  const authorName = text.nameOf(note.createdBy);
  const editor = note.editedBy !== null ? text.nameOf(note.editedBy) : null;
  const numbers = text.numbers(note);
  const change = weightChange(note, measurements);
  const kind = text.kind(note);
  const date = text.written(note);
  const del = {
    label: t('infant.notes.delete'),
    onAction: onDelete,
    colorToken: 'danger' as const,
  };
  const body = [numbers, note.text, editor ? t('infant.notes.editedBy', { name: editor }) : null]
    .filter((part): part is string => Boolean(part))
    .join('. ');

  return (
    <SwipeableRow endAction={del} testID={`note-${note.id}`}>
      <View style={[styles.row, { backgroundColor: colors.surface }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('infant.notes.openLabel', {
            kind,
            date,
            who: authorName ? t('infant.notes.byWho', { name: authorName }) : '',
            body,
          })}
          {...swipeAccessibility([del])}
          onPress={onOpen}
          style={({ pressed }) => [styles.main, { opacity: pressed ? 0.6 : 1 }]}
          testID={`note-open-${note.id}`}
        >
          <Icon name={NOTE_KIND_ICONS[note.kind]} colorToken="primary" size={20} />
          <View style={styles.text}>
            <View style={styles.meta}>
              <Text variant="caption" color="textMuted" style={styles.metaText}>
                {`${kind} · ${date}`}
              </Text>
              {author?.display_name ? (
                <Avatar name={author.display_name} color={author.color} size={18} />
              ) : null}
            </View>
            {numbers ? <Text variant="heading">{numbers}</Text> : null}
            {change ? (
              <Text variant="caption" color="textMuted">
                {text.change(change.deltaG, change.since)}
              </Text>
            ) : null}
            {note.text ? <Text>{note.text}</Text> : null}
            {editor ? (
              <Text variant="caption" color="textMuted">
                {t('infant.notes.editedBy', { name: editor })}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <IconButton
          icon={
            <Icon
              name="pin"
              colorToken={note.pinned ? 'primary' : 'textMuted'}
              weight={note.pinned ? 'fill' : 'regular'}
            />
          }
          accessibilityLabel={note.pinned ? t('infant.notes.unpin') : t('infant.notes.pin')}
          onPress={onTogglePin}
          testID={`note-pin-${note.id}`}
        />
      </View>
    </SwipeableRow>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingRight: spacing.xs },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
  },
  text: { flex: 1, gap: spacing.xxs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  // Fills the row (the avatar sits at its end): shrink-wrapped text here lost its last word on some Android
  // screens, measured a hair too narrow and wrapped onto a clipped second line.
  metaText: { flex: 1 },
});
