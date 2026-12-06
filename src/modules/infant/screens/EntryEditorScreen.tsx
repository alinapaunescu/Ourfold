// Log something earlier (/infant/entry/new[?type=bottle]), log again with an earlier entry's details
// (/infant/entry/new?from=<id>, a medicine's next dose), or edit an entry (/infant/entry/<id>). Times are entered in
// the viewer's zone. Saving an edit writes only what changed (§7); changing the times marks the row as edited so
// the server doesn't treat it as a second timer stop. Medication: the parent's own dose and interval, never a
// suggestion (R4).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useAppHeader, useModuleContext, type AppHeaderOptions } from '@/core/modules';
import {
  combineLocal,
  instantToMillis,
  localToInstant,
  type CalendarDate,
  type Instant,
  type WallTime,
} from '@/core/time';
import {
  Banner,
  Button,
  Card,
  ChoiceChips,
  DateField,
  EmptyState,
  LoadingView,
  NightTheme,
  Screen,
  TextField,
  Text,
  TimeField,
  ToggleRow,
  hapticSuccess,
  palette,
  spacing,
} from '@/ui';

import { useBabyData } from '../components/useBabyData';
import { useCareText } from '../components/useCareText';
import { useInfantChildren } from '../components/useInfantChildren';
import {
  BOTTLE_CONTENTS,
  CARE_TYPES,
  DIAPER_KINDS,
  FEED_SIDES,
  isCareType,
  isTimerType,
  type CareType,
} from '../logic/dataSchemas';
import {
  buildCareData,
  buildTimes,
  emptyFields,
  fieldsFromEvent,
  wallTimesOf,
  type EntryFields,
  type FieldErrors,
  type TimesError,
} from '../logic/entryForm';
import { medicationStatus } from '../logic/summaries';
import type { CareEvent } from '../logic/timers';
import { useCareEvent, useInfantWrites } from '../repo';

interface FormProps {
  event: CareEvent | null;
  /** "Log again": a new entry that starts with this one's details (not its time or note). */
  copy: CareEvent | null;
  initialType: CareType;
  now: Instant;
  onDone: () => void;
}

/** A card with a small label over a group of fields (the D6 event editor's look). */
function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card>
      <Text variant="overline" color="textMuted" accessibilityRole="header">
        {label}
      </Text>
      {children}
    </Card>
  );
}

function EntryForm({ event, copy, initialType, now, onDone }: FormProps) {
  const text = useCareText();
  const { t } = text;
  const { timeZone } = useModuleContext();
  const writes = useInfantWrites();
  const { children, targets, selected } = useInfantChildren();
  const recent = useBabyData(selected?.id ?? null).events;

  const start = wallTimesOf(event?.startedAt ?? now, timeZone);
  const end = wallTimesOf(event?.endedAt ?? event?.startedAt ?? now, timeZone);
  const [type, setType] = useState<CareType>(event?.type ?? copy?.type ?? initialType);
  const [childIds, setChildIds] = useState<string[]>(
    event ? [event.childId] : targets.map((child) => child.id),
  );
  const [date, setDate] = useState<CalendarDate>(start.date);
  const [startTime, setStartTime] = useState<WallTime>(start.time);
  const [endTime, setEndTime] = useState<WallTime>(end.time);
  const [running, setRunning] = useState(event !== null && event.endedAt === null);
  const [fields, setFields] = useState<EntryFields>(() => {
    if (event) return fieldsFromEvent(event, now);
    if (copy) return { ...fieldsFromEvent(copy, now), note: '' };
    return emptyFields();
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [timesError, setTimesError] = useState<TimesError | null>(null);
  const [saving, setSaving] = useState(false);

  const set =
    <K extends keyof EntryFields>(key: K) =>
    (value: EntryFields[K]) =>
      setFields((current) => ({ ...current, [key]: value }));
  const errorOf = (key: keyof EntryFields) =>
    errors[key] ? t(`infant.editor.errors.${errors[key]}`) : null;
  const timer = isTimerType(type);
  const runningFeed = running && type === 'breastfeed';

  const toggleChild = (id: string) => {
    if (event) {
      setChildIds([id]);
      return;
    }
    setChildIds((current) =>
      current.includes(id)
        ? current.length > 1
          ? current.filter((c) => c !== id)
          : current
        : [...current, id],
    );
  };

  const save = async () => {
    const data = buildCareData(type, fields, event && event.type === type ? event : null);
    const times = buildTimes({
      type,
      date,
      start: startTime,
      end: endTime,
      running,
      tz: timeZone,
      now,
    });
    setErrors(data.ok ? {} : data.errors);
    setTimesError(times.ok ? null : times.error);
    if (!data.ok || !times.ok || childIds.length === 0) return;
    setSaving(true);
    try {
      if (event) {
        await writes.updateEntry(event, {
          childId: childIds[0] ?? event.childId,
          value: data.value,
          startedAt: times.startedAt,
          endedAt: times.endedAt,
        });
      } else {
        await writes.createEntries(childIds, {
          value: data.value,
          startedAt: times.startedAt,
          endedAt: times.endedAt,
        });
      }
      hapticSuccess();
      onDone();
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!event) return;
    await writes.deleteEntry(event.id);
    onDone();
  };

  const nextDay = timer && !running && endTime < startTime;

  // Before the parent's own interval has passed: a calm line, never a block or a warning (D8, G11).
  const dueFrom = (() => {
    if (type !== 'medication' || fields.medName.trim() === '') return null;
    const at = localToInstant(combineLocal(date, startTime), timeZone);
    const others = recent.filter((e) => e.id !== event?.id && instantToMillis(e.startedAt) < instantToMillis(at));
    const same = medicationStatus(others, at).find(
      (med) => med.name.trim().toLocaleLowerCase() === fields.medName.trim().toLocaleLowerCase(),
    );
    return same && same.nextAllowedAt && !same.allowedNow ? same.nextAllowedAt : null;
  })();

  return (
    <Screen edges={['bottom']} testID="infant-entry-editor">
      {event === null || children.length > 1 ? (
        <Section label={t('infant.editor.sectionWhat')}>
          {event === null ? (
            <ChoiceChips
              label={t('infant.editor.type')}
              choices={CARE_TYPES.map((value) => ({ value, label: text.what(value) }))}
              selected={[type]}
              onToggle={setType}
              testID="entry-type"
            />
          ) : null}
          {children.length > 1 ? (
            <ChoiceChips
              label={t('infant.editor.child')}
              choices={children.map((child) => ({ value: child.id, label: child.name }))}
              selected={childIds}
              onToggle={toggleChild}
              multiple={event === null}
              testID="entry-child"
            />
          ) : null}
        </Section>
      ) : null}

      <Section label={t('infant.editor.sectionWhen')}>
        <DateField
          label={t('infant.editor.startDate')}
          value={date}
          onChange={(value) => value && setDate(value)}
          placeholder={t('infant.editor.startDate')}
          initial={date}
          maximum={wallTimesOf(now, timeZone).date}
          testID="entry-date"
        />
        <View style={styles.row}>
          <TimeField
            label={timer ? t('infant.editor.startTime') : t('infant.editor.at')}
            value={startTime}
            onChange={setStartTime}
            testID="entry-start"
          />
          {timer && !running ? (
            <TimeField
              label={t('infant.editor.endTime')}
              value={endTime}
              onChange={setEndTime}
              testID="entry-end"
            />
          ) : null}
        </View>
        {nextDay ? <Banner message={t('infant.editor.nextDayHint')} /> : null}
        {timer && (event === null || event.endedAt === null) ? (
          <ToggleRow
            label={t('infant.editor.running')}
            value={running}
            onValueChange={setRunning}
            testID="entry-running"
          />
        ) : null}
        {timesError ? (
          <Banner tone="error" message={t(`infant.editor.errors.${timesError}`)} />
        ) : null}
      </Section>

      <Section label={t('infant.editor.sectionDetails')}>
        {type === 'breastfeed' && !runningFeed ? (
          <>
            <ChoiceChips
              label={t('infant.editor.side')}
              choices={FEED_SIDES.map((value) => ({ value, label: text.side(value) }))}
              selected={[fields.side]}
              onToggle={set('side')}
              testID="entry-side"
            />
            <View style={styles.row}>
              <TextField
                label={t('infant.editor.leftMinutes')}
                value={fields.leftMinutes}
                onChangeText={set('leftMinutes')}
                keyboardType="numeric"
                error={errorOf('leftMinutes')}
                testID="entry-left"
              />
              <TextField
                label={t('infant.editor.rightMinutes')}
                value={fields.rightMinutes}
                onChangeText={set('rightMinutes')}
                keyboardType="numeric"
                error={errorOf('rightMinutes')}
                testID="entry-right"
              />
            </View>
          </>
        ) : null}
        {type === 'bottle' || type === 'pump' ? (
          <TextField
            label={t('infant.editor.ml')}
            value={fields.ml}
            onChangeText={set('ml')}
            keyboardType="numeric"
            error={errorOf('ml')}
            testID="entry-ml"
          />
        ) : null}
        {type === 'bottle' ? (
          <ChoiceChips
            label={t('infant.editor.content')}
            choices={BOTTLE_CONTENTS.map((value) => ({
              value,
              label: t(`infant.bottleContents.${value}`),
            }))}
            selected={[fields.content]}
            onToggle={set('content')}
            testID="entry-content"
          />
        ) : null}
        {type === 'pump' ? (
          <ChoiceChips
            label={t('infant.editor.side')}
            choices={FEED_SIDES.map((value) => ({ value, label: text.side(value) }))}
            selected={[fields.side]}
            onToggle={set('side')}
            testID="entry-pump-side"
          />
        ) : null}
        {type === 'solids' ? (
          <TextField
            label={t('infant.editor.food')}
            value={fields.food}
            onChangeText={set('food')}
            testID="entry-food"
          />
        ) : null}
        {type === 'sleep' ? (
          <TextField
            label={t('infant.editor.location')}
            value={fields.location}
            onChangeText={set('location')}
            testID="entry-location"
          />
        ) : null}
        {type === 'diaper' ? (
          <ChoiceChips
            label={t('infant.editor.kind')}
            choices={DIAPER_KINDS.map((value) => ({ value, label: text.diaperKind(value) }))}
            selected={[fields.kind]}
            onToggle={set('kind')}
            testID="entry-kind"
          />
        ) : null}
        {type === 'medication' ? (
          <>
            <TextField
              label={t('infant.editor.medName')}
              value={fields.medName}
              onChangeText={set('medName')}
              error={errorOf('medName')}
              testID="entry-med-name"
            />
            <View style={styles.row}>
              <TextField
                label={t('infant.editor.dose')}
                value={fields.dose}
                onChangeText={set('dose')}
                keyboardType="numeric"
                error={errorOf('dose')}
                testID="entry-dose"
              />
              <TextField
                label={t('infant.editor.unit')}
                value={fields.unit}
                onChangeText={set('unit')}
                placeholder={t('infant.editor.unitPlaceholder')}
                error={errorOf('unit')}
                testID="entry-unit"
              />
            </View>
            <TextField
              label={t('infant.editor.interval')}
              hint={t('infant.editor.intervalHint')}
              value={fields.interval}
              onChangeText={set('interval')}
              keyboardType="numeric"
              error={errorOf('interval')}
              testID="entry-interval"
            />
          </>
        ) : null}
        {type === 'temperature' ? (
          <TextField
            label={t('infant.editor.celsius')}
            value={fields.celsius}
            onChangeText={set('celsius')}
            keyboardType="numeric"
            error={errorOf('celsius')}
            testID="entry-celsius"
          />
        ) : null}
        <TextField
          label={t('infant.editor.note')}
          value={fields.note}
          onChangeText={set('note')}
          multiline
          error={errorOf('note')}
          testID="entry-note"
        />
        {dueFrom ? (
          <Banner message={t('infant.editor.intervalFrom', { time: text.time(dueFrom, timeZone) })} />
        ) : null}
      </Section>

      <Button
        label={t('infant.editor.save')}
        onPress={() => void save()}
        disabled={saving}
        testID="entry-save"
      />
      {event ? (
        <Button
          label={t('infant.editor.delete')}
          variant="ghost"
          onPress={() => void remove()}
          testID="entry-delete"
        />
      ) : null}
    </Screen>
  );
}

export default function EntryEditorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { clock } = useModuleContext();
  const params = useLocalSearchParams<{ id?: string; type?: string; from?: string; night?: string }>();
  // Opened from the night look (D9): the same form in the night colours, header included (no white at night).
  const night = params.night === '1';
  useAppHeader(night ? NIGHT_HEADER : null);
  const id = typeof params.id === 'string' ? params.id : null;
  const from = typeof params.from === 'string' && id === null ? params.from : null;
  const copy = useCareEvent(from ?? '');
  const initialType =
    typeof params.type === 'string' && isCareType(params.type) ? params.type : 'diaper';
  const { event, isLoading } = useCareEvent(id ?? '');
  const [now] = useState(() => clock.now());

  let content: ReactNode;
  if ((id !== null && isLoading) || (from !== null && copy.isLoading)) {
    content = <LoadingView label={t('common.loading')} />;
  } else if (id !== null && event === null) {
    content = <EmptyState title={t('infant.editor.notFound')} />;
  } else {
    content = (
      <EntryForm
        key={event?.id ?? copy.event?.id ?? 'new'}
        event={event}
        copy={copy.event}
        initialType={initialType}
        now={now}
        onDone={() => router.back()}
      />
    );
  }
  return <NightTheme on={night}>{content}</NightTheme>;
}

const NIGHT_HEADER: AppHeaderOptions = {
  headerStyle: { backgroundColor: palette.night.background },
  headerTintColor: palette.night.text,
  headerShadowVisible: false,
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
});
