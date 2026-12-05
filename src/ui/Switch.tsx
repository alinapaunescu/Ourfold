// The platform switch in the app's colours (D3, `.sw`): olive track when on, a light knob (a dark one at night).
// The native control keeps each platform's look, gestures and screen-reader behaviour.
import { Switch as RNSwitch } from 'react-native';

import { useTheme } from './theme';

export interface SwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Required: a switch has no visible text of its own. */
  accessibilityLabel: string;
  disabled?: boolean;
  testID?: string;
}

export function Switch({ value, onValueChange, accessibilityLabel, disabled = false, testID }: SwitchProps) {
  const { colors } = useTheme();
  return (
    <RNSwitch
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      trackColor={{ true: colors.primary, false: colors.border }}
      thumbColor={colors.switchThumb}
      ios_backgroundColor={colors.border}
      {...(testID ? { testID } : {})}
    />
  );
}
