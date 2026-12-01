// Time-of-day field on the native pickers (R38): Android opens the system clock dialog, iOS shows the compact
// picker inline. Like DateField, the picker runs in UTC so a wall-clock time never shifts with the device zone.
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { formatWallTime, pickerValueToWallTime, wallTimeToPickerValue, type WallTime } from '@/core/time';

import { Text } from './Text';
import { minTouchTarget, radii, sizes, spacing, useTheme } from './theme';

export interface TimeFieldProps {
  label: string;
  value: WallTime;
  onChange: (value: WallTime) => void;
  testID?: string;
}

export function TimeField({ label, value, onChange, testID }: TimeFieldProps) {
  const { colors } = useTheme();
  const pickerValue = wallTimeToPickerValue(value);
  const display = formatWallTime(value);

  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value: pickerValue,
      mode: 'time',
      timeZoneName: 'UTC',
      onValueChange: (_event, date) => onChange(pickerValueToWallTime(date)),
    });
  };

  return (
    <View style={styles.wrap}>
      <Text variant="label">{label}</Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={pickerValue}
          mode="time"
          display="compact"
          timeZoneName="UTC"
          accessibilityLabel={label}
          onValueChange={(_event, date) => onChange(pickerValueToWallTime(date))}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${display}`}
          {...(testID ? { testID } : {})}
          onPress={openAndroid}
          style={[styles.value, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Text>{display}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  value: {
    minHeight: minTouchTarget,
    minWidth: sizes.timeFieldMinWidth,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
});
