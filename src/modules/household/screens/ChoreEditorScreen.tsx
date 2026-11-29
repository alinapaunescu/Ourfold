// New chore (/household/chore/new) or edit one (/household/chore/<id>): title, notes, who, effort, repeat and
// date. Saving an edit writes only the fields that changed (§7), so the other parent's edits survive.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { useModuleContext } from '@/core/modules';
import type { CalendarDate } from '@/core/time';
import {
  Button,
  ChoiceChips,
  DateField,
  EmptyState,
  LoadingView,
  Screen,
  SegmentedControl,
  Text,
  TextField,
} from '@/ui';

import { useMemberDirectory } from '../components/members';
import { repeatToRrule, rruleToRepeat, WEEKDAYS, type Repeat, type RepeatKind, type Weekday } from '../logic/repeat';
import { useChore, useHouseholdWrites, type Chore, type ChoreInput } from '../repo';

const ANYONE = 'anyone';
const EFFORTS = ['1', '2', '3'] as const;
type EffortText = (typeof EFFORTS)[number];
const EDITABLE_KINDS = ['none', 'daily', 'weekly', 'monthly'] as const;

interface FormProps {
  chore: Chore | null;
  today: CalendarDate;
  onSaved: () => void;
}

function ChoreForm({ chore, today, onSaved }: FormProps) {
  const { t } = useTranslation();
  const writes = useHouseholdWrites();
  const { members } = useMemberDirectory();

  const [title, setTitle] = useState(chore?.title ?? '');
  const [notes, setNotes] = useState(chore?.notes ?? '');
  const [assignee, setAssignee] = useState<string>(chore?.assigneeUserId ?? ANYONE);
  const [effort, setEffort] = useState<EffortText>(chore ? (String(chore.effort) as EffortText) : '1');
  const [repeat, setRepeat] = useState<Repeat>(rruleToRepeat(chore?.rrule ?? null));
  const [startDate, setStartDate] = useState<CalendarDate>(chore?.startDate ?? today);
  const [dueDate, setDueDate] = useState<CalendarDate | null>(chore ? chore.dueDate : today);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const weeklyDays = repeat.kind === 'weekly' ? repeat.days : [];
  const changeKind = (kind: RepeatKind) => {
    if (kind === 'weekly') setRepeat({ kind, days: weeklyDays });
    else if (kind === 'none' || kind === 'daily' || kind === 'monthly') setRepeat({ kind });
  };
  const toggleDay = (day: Weekday) => {
    const days = weeklyDays.includes(day) ? weeklyDays.filter((d) => d !== day) : [...weeklyDays, day];
    setRepeat({ kind: 'weekly', days });
  };

  const save = async () => {
    if (title.trim().length === 0) {
      setError(t('household.editor.titleRequired'));
      return;
    }
    const repeating = repeat.kind !== 'none';
    const input: ChoreInput = {
      title,
      notes,
      assigneeUserId: assignee === ANYONE ? null : assignee,
      effort: effort === '3' ? 3 : effort === '2' ? 2 : 1,
      rrule: repeatToRrule(repeat, startDate),
      // A one-off keeps its start date (the day it was planned): it keys an "any time" chore's completion.
      startDate: repeating ? startDate : (chore?.startDate ?? today),
      dueDate: repeating ? null : dueDate,
    };
    setSaving(true);
    try {
      if (chore) await writes.updateChore(chore, input);
      else await writes.createChore(input);
      onSaved();
    } catch {
      setError(t('common.saveFailed'));
      setSaving(false);
    }
  };

  return (
    <>
      <Text variant="title">{chore ? t('household.editor.editTitle') : t('household.editor.newTitle')}</Text>
      <TextField
        label={t('household.editor.title')}
        value={title}
        onChangeText={setTitle}
        error={error}
        maxLength={120}
        autoFocus={chore === null}
        testID="chore-title"
      />
      <ChoiceChips
        label={t('household.editor.assignee')}
        choices={[
          { value: ANYONE, label: t('household.editor.anyone') },
          ...members.map((member) => ({ value: member.userId, label: member.name, color: member.color })),
        ]}
        selected={[assignee]}
        onToggle={setAssignee}
        testID="chore-assignee"
      />
      <Text variant="label">{t('household.editor.effort')}</Text>
      <SegmentedControl
        segments={EFFORTS.map((value) => ({ value, label: t(`household.editor.effortLevels.${value}`) }))}
        value={effort}
        onChange={setEffort}
        testID="chore-effort"
      />
      <Text variant="label">{t('household.editor.repeat')}</Text>
      <SegmentedControl<RepeatKind>
        segments={EDITABLE_KINDS.map((value) => ({ value, label: t(`household.editor.repeatKinds.${value}`) }))}
        value={repeat.kind}
        onChange={changeKind}
        testID="chore-repeat"
      />
      {repeat.kind === 'custom' ? <Text color="textMuted">{t('household.editor.repeatCustom')}</Text> : null}
      {repeat.kind === 'monthly' ? <Text color="textMuted">{t('household.editor.monthlyHint')}</Text> : null}
      {repeat.kind === 'weekly' ? (
        <ChoiceChips<`${Weekday}`>
          label={t('household.editor.weekdays')}
          multiple
          choices={WEEKDAYS.map((day) => ({
            value: `${day}`,
            label: t(`household.weekdays.${day}`),
            accessibilityLabel: t(`household.weekdaysLong.${day}`),
          }))}
          selected={weeklyDays.map((day) => `${day}` as const)}
          onToggle={(value) => toggleDay(WEEKDAYS.find((day) => `${day}` === value) ?? 1)}
          testID="chore-weekdays"
        />
      ) : null}
      {repeat.kind === 'none' ? (
        <DateField
          label={t('household.editor.dueDate')}
          value={dueDate}
          onChange={setDueDate}
          placeholder={t('household.editor.noDueDate')}
          clearLabel={t('household.editor.clearDueDate')}
          initial={today}
          testID="chore-due"
        />
      ) : (
        <DateField
          label={t('household.editor.startDate')}
          value={startDate}
          onChange={(value) => setStartDate(value ?? startDate)}
          placeholder={t('household.editor.startDate')}
          initial={today}
          testID="chore-start"
        />
      )}
      <TextField
        label={t('household.editor.notes')}
        value={notes}
        onChangeText={setNotes}
        maxLength={2000}
        multiline
        testID="chore-notes"
      />
      <Button
        label={t('household.editor.save')}
        onPress={() => void save()}
        disabled={saving}
        testID="chore-save"
      />
    </>
  );
}

export default function ChoreEditorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { clock, timeZone } = useModuleContext();
  const today = clock.today(timeZone);
  const { chore, isLoading } = useChore(id ?? '');

  if (id !== undefined && chore === null) {
    return isLoading ? (
      <LoadingView label={t('common.loading')} />
    ) : (
      <Screen edges={[]} testID="chore-editor">
        <EmptyState title={t('household.chores.notFound')} message="" />
      </Screen>
    );
  }
  return (
    <Screen edges={['bottom']} testID="chore-editor">
      <ChoreForm key={chore?.id ?? 'new'} chore={chore} today={today} onSaved={() => router.back()} />
    </Screen>
  );
}
