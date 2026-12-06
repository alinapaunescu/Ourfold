// Up to two reminders for a task or an event (D7): "Morning of, 9:00", "1 hour before", "At the time", "At a set
// time" (with its time). Items without a time of day only offer the morning and a set time. Shared by the Chores and
// Calendar editors (a module can't import another, R11).
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { formatWallTime, wallTime, type WallTime } from '@/core/time';
import { ChoiceChips, Text, TimeField, spacing } from '@/ui';

import {
  MAX_REMINDERS,
  MORNING_TIME,
  REMINDER_KINDS,
  needsItemTime,
  type Reminder,
  type ReminderKind,
} from './reminders';

const DEFAULT_SET_TIME = wallTime('08:00');

export interface ReminderPickerProps {
  value: readonly Reminder[];
  onChange: (value: Reminder[]) => void;
  /** Whether the item has a time of day ("1 hour before" and "At the time" need one). */
  hasTime: boolean;
  testID?: string;
}

/** The reminders that still apply once an item loses its time of day. */
export function remindersFor(value: readonly Reminder[], hasTime: boolean): Reminder[] {
  return hasTime ? [...value] : value.filter((reminder) => !needsItemTime(reminder.kind));
}

export function ReminderPicker({ value, onChange, hasTime, testID = 'reminders' }: ReminderPickerProps) {
  const { t } = useTranslation();
  const kinds = REMINDER_KINDS.filter((kind) => hasTime || !needsItemTime(kind));
  const selected = value.map((reminder) => reminder.kind);
  const setTime = value.find((reminder) => reminder.kind === 'time')?.time ?? DEFAULT_SET_TIME;
  const full = value.length >= MAX_REMINDERS;

  const toggle = (kind: ReminderKind) => {
    if (selected.includes(kind)) {
      onChange(value.filter((reminder) => reminder.kind !== kind));
    } else if (!full) {
      onChange([...value, kind === 'time' ? { kind, time: setTime } : { kind }]);
    }
  };
  const changeTime = (time: WallTime) =>
    onChange(value.map((reminder) => (reminder.kind === 'time' ? { kind: 'time', time } : reminder)));

  return (
    <View style={styles.wrap}>
      <ChoiceChips<ReminderKind>
        label={t('notifications.reminders.label')}
        multiple
        choices={kinds.map((kind) => ({
          value: kind,
          label:
            kind === 'morning'
              ? t('notifications.reminders.morning', { time: formatWallTime(MORNING_TIME) })
              : t(`notifications.reminders.${kind}`),
        }))}
        selected={selected}
        onToggle={toggle}
        testID={testID}
      />
      <Text variant="caption" color="textMuted">
        {full ? t('notifications.reminders.full') : t('notifications.reminders.hint')}
      </Text>
      {selected.includes('time') ? (
        <TimeField
          label={t('notifications.reminders.setTime')}
          value={setTime}
          onChange={changeTime}
          testID={`${testID}-time`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.xs } });
