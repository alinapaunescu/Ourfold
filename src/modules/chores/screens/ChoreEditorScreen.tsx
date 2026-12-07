// New chore (/chore/new) or edit one (/chore/<id>): title, notes, who, effort, repeat and
// date. Saving an edit writes only the fields that changed (§7), so the other parent's edits survive.
// D7: "For" a person or Anyone (a child can be attached, making it a baby task, but never does it), an optional
// "by" time, up to two reminders (on the doer's phone), and the creator's switches "Tell me when it's done" and
// "If it's not done by …, tell me" when someone else may do it. Giving it to someone else records you as "asked by".
// D11: a repeating chore with an open occurrence (overdue or due today) has "Skip this time": it moves on with no
// credit to anyone, and the Chores screen offers Undo.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, useToday } from '@/core/modules';
import { ensureNotificationPermission } from '@/core/notifications';
import { ReminderPicker, remindersFor } from '@/core/notifications/ReminderPicker';
import { sameReminders, type Reminder } from '@/core/notifications/reminders';
import { wallTime, type CalendarDate, type WallTime } from '@/core/time';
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
  TimeField,
  ToggleRow,
} from '@/ui';

import { useMemberDirectory } from '../components/members';
import { repeatToRrule, rruleToRepeat, WEEKDAYS, type Repeat, type RepeatKind, type Weekday } from '../logic/repeat';
import { useChoreUndo } from '../components/choreUndo';
import { canSkip } from '../logic/groups';
import { useChore, useChoresForDate, useChoreWrites, type Chore, type ChoreInput } from '../repo';

const ANYONE = 'anyone';
const NO_CHILD = 'none';
const DEFAULT_DUE = wallTime('18:00');
const EFFORTS = ['1', '2', '3'] as const;
type EffortText = (typeof EFFORTS)[number];
const EDITABLE_KINDS = ['none', 'daily', 'weekly', 'monthly'] as const;

interface FormProps {
  chore: Chore | null;
  today: CalendarDate;
  onSaved: () => void;
}

/** "Skip this time" for the chore's open occurrence (overdue or today), if it repeats and has one. */
function SkipThisTime({ chore, today, onSkipped }: { chore: Chore; today: CalendarDate; onSkipped: () => void }) {
  const { t } = useTranslation();
  const writes = useChoreWrites();
  const plan = useChoresForDate(today);
  const entry = [...plan.overdue, ...plan.today].find(
    (candidate) => candidate.chore.id === chore.id && canSkip(candidate, today),
  );
  if (!entry) return null;
  const skip = async () => {
    if ((await writes.skipOccurrence(chore.id, entry.date)) !== 'none') {
      useChoreUndo.getState().offer({
        message: t('chores.chores.skippedToast', { title: chore.title }),
        undo: async () => {
          await writes.setChoreCompleted(chore.id, entry.date, false);
        },
      });
    }
    onSkipped();
  };
  return (
    <>
      <Button label={t('chores.chores.skip')} variant="secondary" onPress={() => void skip()} testID="chore-skip" />
      <Text variant="caption" color="textMuted">
        {t('chores.editor.skipHint')}
      </Text>
    </>
  );
}

function ChoreForm({ chore, today, onSaved }: FormProps) {
  const { t } = useTranslation();
  const writes = useChoreWrites();
  const { members } = useMemberDirectory();
  const { userId, children } = useModuleContext();

  const [title, setTitle] = useState(chore?.title ?? '');
  const [notes, setNotes] = useState(chore?.notes ?? '');
  const [assignee, setAssignee] = useState<string>(chore?.assigneeUserId ?? ANYONE);
  const [effort, setEffort] = useState<EffortText>(chore ? (String(chore.effort) as EffortText) : '1');
  const [repeat, setRepeat] = useState<Repeat>(rruleToRepeat(chore?.rrule ?? null));
  const [startDate, setStartDate] = useState<CalendarDate>(chore?.startDate ?? today);
  const [dueDate, setDueDate] = useState<CalendarDate | null>(chore ? chore.dueDate : today);
  const [dueTime, setDueTime] = useState<WallTime | null>(chore?.dueTime ?? null);
  const [childId, setChildId] = useState<string | null>(chore?.childId ?? null);
  const [reminders, setReminders] = useState<Reminder[]>([...(chore?.reminders ?? [])]);
  const [notifyWhenDone, setNotifyWhenDone] = useState(chore?.notifyWhenDone ?? false);
  const [notDoneBy, setNotDoneBy] = useState<WallTime | null>(chore?.notifyIfNotDoneBy ?? null);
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

  const dated = repeat.kind !== 'none' || dueDate !== null;
  // The creator's switches: only theirs to set, and only when someone else may do it.
  const mine = chore === null || chore.createdBy === null || chore.createdBy === userId;
  const watchable = mine && assignee !== userId;
  const changeDueTime = (time: WallTime | null) => {
    setDueTime(time);
    setReminders((current) => remindersFor(current, time !== null));
  };

  const save = async () => {
    if (title.trim().length === 0) {
      setError(t('chores.editor.titleRequired'));
      return;
    }
    const repeating = repeat.kind !== 'none';
    const keptReminders = dated ? reminders : [];
    const input: ChoreInput = {
      title,
      notes,
      assigneeUserId: assignee === ANYONE ? null : assignee,
      effort: effort === '3' ? 3 : effort === '2' ? 2 : 1,
      rrule: repeatToRrule(repeat, startDate),
      // A one-off keeps its start date (the day it was planned): it keys an "any time" chore's completion.
      startDate: repeating ? startDate : (chore?.startDate ?? today),
      dueDate: repeating ? null : dueDate,
      dueTime: dated ? dueTime : null,
      reminders: keptReminders,
      notifyWhenDone: watchable ? notifyWhenDone : (chore?.notifyWhenDone ?? false),
      notifyIfNotDoneBy: watchable ? notDoneBy : (chore?.notifyIfNotDoneBy ?? null),
      childId,
    };
    setSaving(true);
    try {
      // Asked the first time someone sets a reminder (never at launch). Refusing still saves the task.
      if (keptReminders.length > 0 && !sameReminders(keptReminders, chore?.reminders ?? [])) {
        await ensureNotificationPermission().catch(() => false);
      }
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
      <Text variant="title">{chore ? t('chores.editor.editTitle') : t('chores.editor.newTitle')}</Text>
      <TextField
        label={t('chores.editor.title')}
        value={title}
        onChangeText={setTitle}
        error={error}
        maxLength={120}
        autoFocus={chore === null}
        testID="chore-title"
      />
      <ChoiceChips
        label={t('chores.editor.for')}
        choices={[
          { value: ANYONE, label: t('chores.editor.anyone') },
          ...members.map((member) => ({ value: member.userId, label: member.name, color: member.color })),
        ]}
        selected={[assignee]}
        onToggle={setAssignee}
        testID="chore-assignee"
      />
      {children.length > 0 ? (
        <ChoiceChips
          label={t('chores.editor.child')}
          choices={[
            { value: NO_CHILD, label: t('chores.editor.noChild') },
            ...children.map((child) => ({ value: child.id, label: child.name })),
          ]}
          selected={[childId ?? NO_CHILD]}
          onToggle={(value) => setChildId(value === NO_CHILD ? null : value)}
          testID="chore-child"
        />
      ) : null}
      <Text variant="label">{t('chores.editor.effort')}</Text>
      <SegmentedControl
        segments={EFFORTS.map((value) => ({ value, label: t(`chores.editor.effortLevels.${value}`) }))}
        value={effort}
        onChange={setEffort}
        testID="chore-effort"
      />
      <Text variant="label">{t('chores.editor.repeat')}</Text>
      <SegmentedControl<RepeatKind>
        segments={EDITABLE_KINDS.map((value) => ({ value, label: t(`chores.editor.repeatKinds.${value}`) }))}
        value={repeat.kind}
        onChange={changeKind}
        testID="chore-repeat"
      />
      {repeat.kind === 'custom' ? <Text color="textMuted">{t('chores.editor.repeatCustom')}</Text> : null}
      {repeat.kind === 'monthly' ? <Text color="textMuted">{t('chores.editor.monthlyHint')}</Text> : null}
      {repeat.kind === 'weekly' ? (
        <ChoiceChips<`${Weekday}`>
          label={t('chores.editor.weekdays')}
          multiple
          choices={WEEKDAYS.map((day) => ({
            value: `${day}`,
            label: t(`chores.weekdays.${day}`),
            accessibilityLabel: t(`chores.weekdaysLong.${day}`),
          }))}
          selected={weeklyDays.map((day) => `${day}` as const)}
          onToggle={(value) => toggleDay(WEEKDAYS.find((day) => `${day}` === value) ?? 1)}
          testID="chore-weekdays"
        />
      ) : null}
      {repeat.kind === 'none' ? (
        <DateField
          label={t('chores.editor.dueDate')}
          value={dueDate}
          onChange={setDueDate}
          placeholder={t('chores.editor.noDueDate')}
          clearLabel={t('chores.editor.clearDueDate')}
          initial={today}
          testID="chore-due"
        />
      ) : (
        <DateField
          label={t('chores.editor.startDate')}
          value={startDate}
          onChange={(value) => setStartDate(value ?? startDate)}
          placeholder={t('chores.editor.startDate')}
          initial={today}
          testID="chore-start"
        />
      )}
      {dated ? (
        <>
          <ToggleRow
            label={t('chores.editor.byTime')}
            value={dueTime !== null}
            onValueChange={(on) => changeDueTime(on ? DEFAULT_DUE : null)}
            testID="chore-by-time"
          />
          {dueTime !== null ? (
            <TimeField label={t('chores.editor.dueTime')} value={dueTime} onChange={changeDueTime} testID="chore-due-time" />
          ) : null}
          <ReminderPicker value={reminders} onChange={setReminders} hasTime={dueTime !== null} testID="chore-reminders" />
          <Text variant="caption" color="textMuted">
            {assignee === ANYONE ? t('chores.editor.remindAnyone') : t('chores.editor.remindDoer')}
          </Text>
        </>
      ) : (
        <Text variant="caption" color="textMuted">
          {t('chores.editor.remindNeedsDay')}
        </Text>
      )}
      {watchable ? (
        <>
          <ToggleRow
            label={t('chores.editor.tellDone')}
            value={notifyWhenDone}
            onValueChange={setNotifyWhenDone}
            testID="chore-tell-done"
          />
          <ToggleRow
            label={t('chores.editor.tellLate')}
            value={notDoneBy !== null}
            onValueChange={(on) => setNotDoneBy(on ? (dueTime ?? DEFAULT_DUE) : null)}
            testID="chore-tell-late"
          />
          {notDoneBy !== null ? (
            <TimeField label={t('chores.editor.lateTime')} value={notDoneBy} onChange={setNotDoneBy} testID="chore-late-time" />
          ) : null}
          <Text variant="caption" color="textMuted">
            {t('chores.editor.tellHint')}
          </Text>
        </>
      ) : null}
      <TextField
        label={t('chores.editor.notes')}
        value={notes}
        onChangeText={setNotes}
        maxLength={2000}
        multiline
        testID="chore-notes"
      />
      <Button
        label={t('chores.editor.save')}
        onPress={() => void save()}
        disabled={saving}
        testID="chore-save"
      />
      {chore ? <SkipThisTime chore={chore} today={today} onSkipped={onSaved} /> : null}
    </>
  );
}

export default function ChoreEditorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const today = useToday();
  const { chore, isLoading } = useChore(id ?? '');

  if (id !== undefined && chore === null) {
    return isLoading ? (
      <LoadingView label={t('common.loading')} />
    ) : (
      <Screen edges={[]} testID="chore-editor">
        <EmptyState title={t('chores.chores.notFound')} message="" />
      </Screen>
    );
  }
  return (
    <Screen edges={['bottom']} testID="chore-editor">
      <ChoreForm key={chore?.id ?? 'new'} chore={chore} today={today} onSaved={() => router.back()} />
    </Screen>
  );
}
