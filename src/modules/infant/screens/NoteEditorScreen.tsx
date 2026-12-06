// New note (/infant/notes/new, optionally ?kind=weight) or edit one (/infant/notes/<id>) (D10, the "New note"
// sheet of ourfold-baby.html). The kind, then for Weight and size two steppers (0.1 kg and 1 cm, starting at the
// baby's last values; tap a number to type it), the words, "Pin to the top", Save. Saving an empty note is
// blocked with a calm line, never red. A weight note writes one growth measurement and the note in one
// transaction, so Growth shows it too. Saving or deleting goes back and offers Undo there.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import {
  Button,
  Card,
  ChoiceChips,
  EmptyState,
  LoadingView,
  Screen,
  Text,
  TextField,
  ToggleRow,
  hapticSuccess,
  minTouchTarget,
  radii,
  spacing,
  typography,
  useTheme,
  type Choice,
} from '@/ui';

import { useNoteUndo } from '../components/noteUndo';
import { useInfantChildren } from '../components/useInfantChildren';
import { useNoteText } from '../components/useNoteText';
import { GROWTH_LIMITS, formatCm, formatKg, parseDecimal } from '../logic/growth';
import {
  NOTE_KINDS,
  NOTE_TEXT_MAX,
  isNoteKind,
  noteError,
  stepLength,
  stepWeight,
  stepperStart,
  type ChildNote,
  type NoteKind,
} from '../logic/notes';
import { useChildNote, useInfantWrites, useMeasurements } from '../repo';

type FormError = 'empty' | 'noMeasurement' | 'tooLong' | 'weight' | 'length';

/** Form text → stored units: null when empty, NaN when it isn't a number in the server's range. */
function toStored(
  textValue: string,
  factor: number,
  limits: { min: number; max: number },
): number | null {
  const value = parseDecimal(textValue);
  if (value === null) return null;
  const stored = Math.round(value * factor);
  return Number.isNaN(stored) || stored < limits.min || stored > limits.max ? Number.NaN : stored;
}

function Stepper({
  value,
  onChange,
  unit,
  fieldLabel,
  lessLabel,
  moreLabel,
  onStep,
  testID,
}: {
  value: string;
  onChange: (value: string) => void;
  unit: string;
  fieldLabel: string;
  lessLabel: string;
  moreLabel: string;
  onStep: (direction: 1 | -1) => void;
  testID: string;
}) {
  const { colors } = useTheme();
  const empty = value.trim() === '';
  return (
    <View
      style={[styles.stepper, { borderColor: colors.border, backgroundColor: colors.background }]}
    >
      <Button
        label="−"
        variant="secondary"
        accessibilityLabel={lessLabel}
        onPress={() => onStep(-1)}
        disabled={empty}
        testID={`${testID}-less`}
      />
      <View style={styles.stepValue}>
        <TextInput
          accessibilityLabel={fieldLabel}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          placeholder="–"
          placeholderTextColor={colors.textMuted}
          style={[styles.stepInput, { color: colors.text }]}
          testID={testID}
        />
        <Text variant="caption" color="textMuted">
          {unit}
        </Text>
      </View>
      <Button
        label="+"
        variant="secondary"
        accessibilityLabel={moreLabel}
        onPress={() => onStep(1)}
        disabled={empty}
        testID={`${testID}-more`}
      />
    </View>
  );
}

function NoteForm({
  note,
  childId,
  childName,
  initialKind,
  start,
  onDone,
}: {
  note: ChildNote | null;
  childId: string;
  childName: string | null;
  initialKind: NoteKind;
  start: { weightG: number | null; lengthMm: number | null };
  onDone: () => void;
}) {
  const text = useNoteText();
  const { t } = text;
  const writes = useInfantWrites();
  const offerUndo = useNoteUndo((state) => state.offer);
  const [kind, setKind] = useState<NoteKind>(note?.kind ?? initialKind);
  const [words, setWords] = useState(note?.text ?? '');
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [weight, setWeight] = useState(formatKg(note ? note.weightG : start.weightG));
  const [length, setLength] = useState(formatCm(note ? note.lengthMm : start.lengthMm));
  const [error, setError] = useState<FormError | null>(null);
  const [saving, setSaving] = useState(false);
  const isWeight = kind === 'weight';

  const choices: Choice<NoteKind>[] = NOTE_KINDS.map((value) => ({
    value,
    label: t(`infant.notes.kinds.${value}`),
  }));

  const step =
    (current: string, factor: number, stepper: (v: number, d: 1 | -1) => number) =>
    (direction: 1 | -1) => {
      const value = parseDecimal(current);
      if (value === null || Number.isNaN(value)) return null;
      return stepper(Math.round(value * factor), direction);
    };

  const save = async () => {
    const weightG = isWeight ? toStored(weight, 1000, GROWTH_LIMITS.weightG) : null;
    const lengthMm = isWeight ? toStored(length, 10, GROWTH_LIMITS.lengthMm) : null;
    if (weightG !== null && Number.isNaN(weightG)) return setError('weight');
    if (lengthMm !== null && Number.isNaN(lengthMm)) return setError('length');
    const problem = noteError({ kind, text: words, weightG, lengthMm });
    if (problem) return setError(problem);
    setSaving(true);
    try {
      const input = {
        kind,
        text: words,
        pinned,
        measurement: isWeight ? { weightG, lengthMm } : null,
      };
      if (note) {
        await writes.updateNote(note, input);
      } else {
        const added = await writes.addNote({ ...input, childId });
        offerUndo({ message: t('infant.notes.saved'), undo: () => writes.undoAddNote(added) });
      }
      hapticSuccess();
      onDone();
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!note) return;
    await writes.deleteNote(note);
    offerUndo({ message: t('infant.notes.deleted'), undo: () => writes.restoreNote(note) });
    onDone();
  };

  const title = note
    ? t('infant.notes.editTitle')
    : childName
      ? t('infant.notes.newTitleFor', { name: childName })
      : t('infant.notes.newTitle');
  const footer = text.partner
    ? t(isWeight ? 'infant.notes.sharedWeight' : 'infant.notes.shared', { partner: text.partner })
    : t(isWeight ? 'infant.notes.aloneWeight' : 'infant.notes.alone');

  return (
    <Screen edges={['bottom']} testID="infant-note-editor">
      <Text variant="heading">{title}</Text>
      <ChoiceChips
        label={t('infant.notes.kindLabel')}
        choices={choices}
        selected={[kind]}
        onToggle={(value) => {
          setKind(value);
          setError(null);
        }}
        testID="note-kind"
      />
      {isWeight ? (
        <Card>
          <View style={styles.steppers}>
            <Stepper
              value={weight}
              onChange={(value) => {
                setWeight(value);
                setError(null);
              }}
              unit={t('infant.notes.kg')}
              fieldLabel={t('infant.notes.weightField')}
              lessLabel={t('infant.notes.kgLess')}
              moreLabel={t('infant.notes.kgMore')}
              onStep={(direction) => {
                const next = step(weight, 1000, stepWeight)(direction);
                if (next !== null) setWeight(formatKg(next));
              }}
              testID="note-weight"
            />
            <Stepper
              value={length}
              onChange={(value) => {
                setLength(value);
                setError(null);
              }}
              unit={t('infant.notes.cmLong')}
              fieldLabel={t('infant.notes.lengthField')}
              lessLabel={t('infant.notes.cmLess')}
              moreLabel={t('infant.notes.cmMore')}
              onStep={(direction) => {
                const next = step(length, 10, stepLength)(direction);
                if (next !== null) setLength(formatCm(next));
              }}
              testID="note-length"
            />
          </View>
          <Text variant="caption" color="textMuted">
            {start.weightG !== null || note
              ? t('infant.notes.stepperHint')
              : t('infant.notes.stepperHintFirst')}
          </Text>
        </Card>
      ) : null}
      <TextField
        label={t('infant.notes.text')}
        value={words}
        onChangeText={(value) => {
          setWords(value);
          if (error === 'empty' || error === 'tooLong') setError(null);
        }}
        placeholder={t(`infant.notes.placeholders.${kind}`)}
        multiline
        maxLength={NOTE_TEXT_MAX}
        textAlignVertical="top"
        testID="note-text"
      />
      {error ? (
        <Text color="accent" accessibilityLiveRegion="polite" testID="note-error">
          {t(`infant.notes.errors.${error}`)}
        </Text>
      ) : null}
      <ToggleRow
        label={t('infant.notes.pinToTop')}
        value={pinned}
        onValueChange={setPinned}
        testID="note-pin"
      />
      <Text variant="caption" color="textMuted">
        {footer}
      </Text>
      <Button
        label={t('infant.notes.save')}
        onPress={() => void save()}
        disabled={saving}
        testID="note-save"
      />
      {note ? (
        <Button
          label={t('infant.notes.delete')}
          variant="ghost"
          onPress={() => void remove()}
          testID="note-delete"
        />
      ) : null}
    </Screen>
  );
}

export default function NoteEditorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; kind?: string }>();
  const id = typeof params.id === 'string' ? params.id : null;
  const initialKind =
    typeof params.kind === 'string' && isNoteKind(params.kind) ? params.kind : 'other';
  const { selected } = useInfantChildren();
  const { note, isLoading } = useChildNote(id ?? '');
  const childId = note?.childId ?? selected?.id ?? '';
  const { rows: measurements, isLoading: measurementsLoading } = useMeasurements(childId);
  const { children } = useInfantChildren();

  if ((id !== null && isLoading) || measurementsLoading)
    return <LoadingView label={t('common.loading')} />;
  if (id !== null && note === null) return <EmptyState title={t('infant.notes.notFound')} />;
  if (childId === '') return null;
  return (
    <NoteForm
      key={note?.id ?? 'new'}
      note={note}
      childId={childId}
      childName={children.length > 1 ? (selected?.name ?? null) : null}
      initialKind={initialKind}
      start={stepperStart(measurements)}
      onDone={() => router.back()}
    />
  );
}

const styles = StyleSheet.create({
  steppers: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stepper: {
    flex: 1,
    minWidth: minTouchTarget * 3.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.xs,
  },
  stepValue: { flex: 1, alignItems: 'center' },
  stepInput: { ...typography.heading, textAlign: 'center', minWidth: minTouchTarget, padding: 0 },
});
