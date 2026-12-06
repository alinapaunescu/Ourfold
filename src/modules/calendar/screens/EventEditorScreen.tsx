// New event (/calendar/event/new?date=… or ?start=…) or edit one (/calendar/event/<id>, with ?occurrence=<key>
// when opened from one occurrence of a repeating event). Times are shown and entered in the user's current zone.
// For a repeating event the user picks "This event" (stored as an override) or "All events" (the series).
// D6: the fields sit in cards (When · Who’s going · Details · Reminder), as in ourfold-calendar.html.
// D7: "For" picks people or "Whole family"; up to two reminders (an old single reminder shows until replaced).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useModuleContext } from '@/core/modules';
import { ensureNotificationPermission } from '@/core/notifications';
import { ReminderPicker, remindersFor } from '@/core/notifications/ReminderPicker';
import { sameReminders } from '@/core/notifications/reminders';
import {
  formatCalendarDateLong,
  parseCalendarDate,
  parseLocalDateTime,
  splitLocal,
  type CalendarDate,
  type TimeZoneId,
} from '@/core/time';
import {
  Button,
  Card,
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
  spacing,
} from '@/ui';

import { useCalendarStore } from '../components/calendarStore';
import { useMemberDirectory } from '../components/members';
import { formForEvent, formForNew, validateForm, type EventForm } from '../logic/edit';
import { occurrenceAt, type CalendarEvent } from '../logic/occurrences';
import { WEEKDAYS, type RepeatKind, type Weekday } from '../logic/repeat';
import { useCalendarWrites, useEvent, useOverride } from '../repo';

type Scope = 'this' | 'all';
const NONE = 'none';
const WHOLE_FAMILY = 'whole-family';
const REPEAT_KINDS = ['none', 'daily', 'weekly', 'monthly', 'yearly'] as const;
/** The old single reminder's choices (before D7), for the note on an event that still has one. */
const OLD_REMINDERS = new Set(['0', '10', '30', '60', '1440', '-540', '360']);

interface FormProps {
  event: CalendarEvent | null;
  /** The opened occurrence of a repeating event. */
  occurrenceKey: string | null;
  initial: EventForm;
  timeZone: TimeZoneId;
  onDone: () => void;
}

function EventFormView({ event, occurrenceKey, initial, timeZone, onDone }: FormProps) {
  const { t } = useTranslation();
  const writes = useCalendarWrites();
  const { members } = useMemberDirectory();
  const { children } = useModuleContext();
  const offerUndo = useCalendarStore((state) => state.offerUndo);

  const [form, setForm] = useState<EventForm>(initial);
  const repeating = event !== null && event.rrule !== null && occurrenceKey !== null;
  const [scope, setScope] = useState<Scope>(repeating ? 'this' : 'all');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<EventForm>) => setForm((current) => ({ ...current, ...patch }));

  const single = repeating && scope === 'this';
  const weeklyDays = form.repeat.kind === 'weekly' ? form.repeat.days : [];
  const changeKind = (kind: RepeatKind) => {
    if (kind === 'weekly') set({ repeat: { kind, days: weeklyDays } });
    else if (kind !== 'custom') set({ repeat: { kind } });
  };
  const toggleDay = (day: Weekday) =>
    set({
      repeat: {
        kind: 'weekly',
        days: weeklyDays.includes(day) ? weeklyDays.filter((d) => d !== day) : [...weeklyDays, day],
      },
    });
  // "Whole family" is nobody picked; picking it clears the people.
  const toggleFor = (value: string) =>
    set({
      attendeeIds:
        value === WHOLE_FAMILY
          ? []
          : form.attendeeIds.includes(value)
            ? form.attendeeIds.filter((id) => id !== value)
            : [...form.attendeeIds, value],
    });
  const oldReminder =
    form.reminderMinutes !== null && sameReminders(form.reminders, initial.reminders)
      ? String(form.reminderMinutes)
      : null;
  const setStartDate = (date: CalendarDate) =>
    set({ startDate: date, endDate: form.endDate < date ? date : form.endDate });

  const timingTouched =
    form.allDay !== initial.allDay ||
    form.startDate !== initial.startDate ||
    form.startTime !== initial.startTime ||
    form.endDate !== initial.endDate ||
    form.endTime !== initial.endTime;
  const otherZone = event?.timing.kind === 'timed' && event.timing.tzid !== timeZone ? event.timing.tzid : null;

  const save = async () => {
    const problem = validateForm(form);
    if (problem) {
      setError(t(`calendar.editor.${problem}`));
      return;
    }
    setSaving(true);
    try {
      // Asked the first time someone sets a reminder (never at launch). Refusing still saves the event.
      if (form.reminders.length > 0 && !sameReminders(form.reminders, initial.reminders)) {
        await ensureNotificationPermission().catch(() => false);
      }
      if (event === null) await writes.createEvent(form);
      else if (single && occurrenceKey !== null) await writes.updateOccurrence(event, occurrenceKey, initial, form);
      else await writes.updateSeries(event, initial, form);
      onDone();
    } catch {
      setError(t('common.saveFailed'));
      setSaving(false);
    }
  };

  const remove = async () => {
    if (event === null) return;
    setSaving(true);
    try {
      if (single && occurrenceKey !== null) {
        await writes.setOccurrenceCancelled(event, occurrenceKey, true);
        offerUndo(
          t('calendar.editor.skipped', { title: form.title, date: formatCalendarDateLong(initial.startDate) }),
          () => writes.setOccurrenceCancelled(event, occurrenceKey, false),
        );
      } else {
        await writes.deleteEvent(event.id);
        offerUndo(t('calendar.editor.deleted', { title: event.title }), () => writes.restoreEvent(event.id));
      }
      onDone();
    } catch {
      setError(t('common.saveFailed'));
      setSaving(false);
    }
  };

  return (
    <>
      <Text variant="title">{event ? t('calendar.editor.editTitle') : t('calendar.editor.newTitle')}</Text>
      {repeating ? (
        <Card style={styles.card}>
          <Text variant="label">{t('calendar.editor.scope')}</Text>
          <SegmentedControl<Scope>
            segments={[
              { value: 'this', label: t('calendar.editor.scopeThis') },
              { value: 'all', label: t('calendar.editor.scopeAll') },
            ]}
            value={scope}
            onChange={setScope}
            testID="event-scope"
          />
          {single ? <Text color="textMuted">{t('calendar.editor.scopeHint')}</Text> : null}
        </Card>
      ) : null}
      <TextField
        label={t('calendar.editor.title')}
        value={form.title}
        onChangeText={(title) => set({ title })}
        error={error}
        maxLength={120}
        autoFocus={event === null}
        testID="event-title"
      />
      <Group label={t('calendar.editor.groups.when')}>
        {single ? null : (
          <ToggleRow
            label={t('calendar.editor.allDay')}
            value={form.allDay}
            onValueChange={(allDay) =>
              set({ allDay, reminders: remindersFor(form.reminders, !allDay) })
            }
            testID="event-all-day"
          />
        )}
        <View style={styles.row}>
          <DateField
            label={t('calendar.editor.startDate')}
            value={form.startDate}
            onChange={(value) => setStartDate(value ?? form.startDate)}
            placeholder={t('calendar.editor.startDate')}
            initial={form.startDate}
            testID="event-start-date"
          />
          {form.allDay ? null : (
            <TimeField
              label={t('calendar.editor.startTime')}
              value={form.startTime}
              onChange={(startTime) => set({ startTime })}
              testID="event-start-time"
            />
          )}
        </View>
        <View style={styles.row}>
          <DateField
            label={t('calendar.editor.endDate')}
            value={form.endDate}
            onChange={(value) => set({ endDate: value ?? form.endDate })}
            placeholder={t('calendar.editor.endDate')}
            initial={form.endDate}
            minimum={form.startDate}
            testID="event-end-date"
          />
          {form.allDay ? null : (
            <TimeField
              label={t('calendar.editor.endTime')}
              value={form.endTime}
              onChange={(endTime) => set({ endTime })}
              testID="event-end-time"
            />
          )}
        </View>
        {otherZone ? (
          <Text color="textMuted">{t('calendar.editor.zoneNote', { zone: otherZone, mine: timeZone })}</Text>
        ) : null}
        {repeating && scope === 'all' && timingTouched ? (
          <Text color="textMuted">{t('calendar.editor.resetWarning')}</Text>
        ) : null}
        {single ? null : (
          <>
            <ChoiceChips<RepeatKind>
              label={t('calendar.editor.repeat')}
              choices={REPEAT_KINDS.map((value) => ({ value, label: t(`calendar.editor.repeatKinds.${value}`) }))}
              selected={[form.repeat.kind]}
              onToggle={changeKind}
              testID="event-repeat"
            />
            {form.repeat.kind === 'custom' ? <Text color="textMuted">{t('calendar.editor.repeatCustom')}</Text> : null}
            {form.repeat.kind === 'monthly' ? <Text color="textMuted">{t('calendar.editor.monthlyHint')}</Text> : null}
            {form.repeat.kind === 'weekly' ? (
              <ChoiceChips<`${Weekday}`>
                label={t('calendar.editor.weekdays')}
                multiple
                choices={WEEKDAYS.map((day) => ({
                  value: `${day}`,
                  label: t(`calendar.weekdays.${day}`),
                  accessibilityLabel: t(`calendar.weekdaysLong.${day}`),
                }))}
                selected={weeklyDays.map((day) => `${day}` as const)}
                onToggle={(value) => toggleDay(WEEKDAYS.find((day) => `${day}` === value) ?? 1)}
                testID="event-weekdays"
              />
            ) : null}
          </>
        )}
      </Group>
      <Group label={t('calendar.editor.groups.who')}>
        <ChoiceChips
          label={t('calendar.editor.for')}
          multiple
          choices={[
            { value: WHOLE_FAMILY, label: t('calendar.wholeFamily') },
            ...members.map((m) => ({ value: m.userId, label: m.name, color: m.color })),
          ]}
          selected={form.attendeeIds.length === 0 ? [WHOLE_FAMILY] : form.attendeeIds}
          onToggle={toggleFor}
          testID="event-attendees"
        />
        {single || children.length === 0 ? null : (
          <ChoiceChips
            label={t('calendar.editor.child')}
            choices={[
              { value: NONE, label: t('calendar.editor.noChild') },
              ...children.map((child) => ({ value: child.id, label: child.name })),
            ]}
            selected={[form.childId ?? NONE]}
            onToggle={(value) => set({ childId: value === NONE ? null : value })}
            testID="event-child"
          />
        )}
      </Group>
      <Group label={t('calendar.editor.groups.details')}>
        <TextField
          label={t('calendar.editor.location')}
          value={form.location}
          onChangeText={(location) => set({ location })}
          maxLength={200}
          testID="event-location"
        />
        <TextField
          label={t('calendar.editor.notes')}
          value={form.notes}
          onChangeText={(notes) => set({ notes })}
          maxLength={2000}
          multiline
          testID="event-notes"
        />
      </Group>
      {single ? null : (
        <Group label={t('calendar.editor.groups.remind')}>
          <ReminderPicker
            value={form.reminders}
            onChange={(reminders) => set({ reminders })}
            hasTime={!form.allDay}
            testID="event-reminder"
          />
          {oldReminder !== null ? (
            <Text variant="caption" color="textMuted" testID="event-old-reminder">
              {t('calendar.editor.oldReminder', {
                when: OLD_REMINDERS.has(oldReminder)
                  ? t(`calendar.editor.reminders.${oldReminder}`)
                  : t('calendar.editor.oldReminderOther'),
              })}
            </Text>
          ) : null}
        </Group>
      )}
      <Button label={t('calendar.editor.save')} onPress={() => void save()} disabled={saving} testID="event-save" />
      {event ? (
        <Button
          label={single ? t('calendar.editor.deleteThis') : t('calendar.editor.delete')}
          variant="ghost"
          onPress={() => void remove()}
          disabled={saving}
          testID="event-delete"
        />
      ) : null}
    </>
  );
}

/** A labelled card of fields. */
function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text variant="overline" color="textMuted">
        {label}
      </Text>
      <Card style={styles.card}>{children}</Card>
    </View>
  );
}

export default function EventEditorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; occurrence?: string; date?: string; start?: string }>();
  const { clock, timeZone } = useModuleContext();
  const id = params.id;
  const key = typeof params.occurrence === 'string' && params.occurrence.length > 0 ? params.occurrence : null;
  const { event, isLoading } = useEvent(id ?? '');
  const overrideState = useOverride(id ?? '', key);
  const eventLoaded = event !== null;

  const initial = useMemo<EventForm | null>(() => {
    if (id === undefined) {
      const start = params.start ? parseLocalDateTime(params.start) : null;
      if (start) {
        const { date, time } = splitLocal(start);
        return formForNew(date, time, clock.now(), timeZone);
      }
      const date = (params.date ? parseCalendarDate(params.date) : null) ?? clock.today(timeZone);
      return formForNew(date, null, clock.now(), timeZone);
    }
    if (event === null || overrideState.isLoading) return null;
    const occurrence = key !== null && event.rrule !== null ? occurrenceAt(event, overrideState.override, key) : null;
    if (key !== null && event.rrule !== null && occurrence === null) return null;
    return formForEvent(event, occurrence, timeZone);
    // The form opens once with what is there; later sync changes don't reset what the user is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, eventLoaded, overrideState.isLoading]);

  if (initial === null) {
    return isLoading || overrideState.isLoading ? (
      <LoadingView label={t('common.loading')} />
    ) : (
      <Screen edges={[]} testID="event-editor">
        <EmptyState title={t('calendar.editor.notFound')} message="" />
      </Screen>
    );
  }
  return (
    <Screen edges={['bottom']} testID="event-editor">
      <EventFormView
        key={`${event?.id ?? 'new'}|${key ?? ''}`}
        event={id === undefined ? null : event}
        occurrenceKey={event?.rrule ? key : null}
        initial={initial}
        timeZone={timeZone}
        onDone={() => router.back()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  card: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
});
