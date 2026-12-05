// The floating add button (D3): a circle at the bottom right of its screen, above the tab bar. It moves up while
// an undo toast shows. Terracotta for the "+" quick log; olive for adding on a module screen, so a screen
// keeps at most one terracotta thing (G3, `ourfold-home.html`).
import { Pressable, StyleSheet } from 'react-native';

import { Icon, type IconName } from './Icon';
import { radii, raised, sizes, spacing, useTheme } from './theme';
import { useUndoToastLift } from './undoToastStore';

export interface FabProps {
  /** Required: the button has no visible text ("Add a chore"). */
  accessibilityLabel: string;
  onPress: () => void;
  icon?: IconName;
  tone?: 'accent' | 'primary';
  testID?: string;
}

export function Fab({ accessibilityLabel, onPress, icon = 'plus', tone = 'accent', testID = 'fab' }: FabProps) {
  const { colors } = useTheme();
  const lift = useUndoToastLift((state) => state.lift);
  const bottom = lift > 0 ? lift + spacing.sm : spacing.lg;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        raised,
        { bottom, backgroundColor: tone === 'accent' ? colors.accent : colors.primary, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Icon name={icon} colorToken="primaryText" weight="bold" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    position: 'absolute',
    right: spacing.lg,
    width: sizes.fab,
    height: sizes.fab,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
