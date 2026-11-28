// Date-only field on the native pickers (R38): Android opens the system dialog, iOS shows the compact picker
// inline. The picker always runs in UTC so a CalendarDate never shifts with the device zone (core/time/picker).
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import {
  calendarDateToPickerValue,
  formatCalendarDate,
  pickerValueToCalendarDate,
  type CalendarDate,
} from '@/core/time';

import { Button } from './Button';
import { Text } from './Text';
import { minTouchTarget, radii, sizes, spacing, useTheme } from './theme';

export interface DateFieldProps {
  label: string;
  value: CalendarDate | null;
  onChange: (value: CalendarDate | null) => void;
  /** Shown when there is no value, e.g. "Not set". */
  placeholder: string;
  /** Label of the button that clears the value. Omit to make the field required. */
  clearLabel?: string;
  /** The date the picker opens on when there is no value. */
  initial: CalendarDate;
  minimum?: CalendarDate;
  maximum?: CalendarDate;
  testID?: string;
}

export function DateField({
  label,
  value,
  onChange,
  placeholder,
  clearLabel,
  initial,
  minimum,
  maximum,
  testID,
}: DateFieldProps) {
  const { colors } = useTheme();
  const pickerValue = calendarDateToPickerValue(value ?? initial);
  const limits = {
    ...(minimum ? { minimumDate: calendarDateToPickerValue(minimum) } : {}),
    ...(maximum ? { maximumDate: calendarDateToPickerValue(maximum) } : {}),
  };
  const display = value ? formatCalendarDate(value) : placeholder;

  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value: pickerValue,
      mode: 'date',
      timeZoneName: 'UTC',
      ...limits,
      onValueChange: (_event, date) => onChange(pickerValueToCalendarDate(date)),
    });
  };

  return (
    <View style={styles.wrap}>
      <Text variant="label">{label}</Text>
      <View style={styles.row}>
        {Platform.OS === 'ios' && value ? (
          <DateTimePicker
            value={pickerValue}
            mode="date"
            display="compact"
            timeZoneName="UTC"
            accessibilityLabel={label}
            {...limits}
            onValueChange={(_event, date) => onChange(pickerValueToCalendarDate(date))}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${display}`}
            {...(testID ? { testID } : {})}
            onPress={Platform.OS === 'ios' ? () => onChange(initial) : openAndroid}
            style={[styles.value, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            <Text color={value ? 'text' : 'textMuted'}>{display}</Text>
          </Pressable>
        )}
        {clearLabel && value ? (
          <Button
            label={clearLabel}
            variant="ghost"
            accessibilityLabel={`${clearLabel}: ${label}`}
            onPress={() => onChange(null)}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  value: {
    minHeight: minTouchTarget,
    minWidth: sizes.dateFieldMinWidth,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
});
