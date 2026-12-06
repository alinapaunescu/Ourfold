// A night-look tile (D9, ourfold-baby.html `.ntiles`): at least 88 pt high (the design's 106 px), a bold glyph,
// a short word, and an optional "Next" badge. Two per row; one per row at large text sizes (G8). The small ones
// (Bottle, More) are 58 pt high, still well over the 44 pt minimum.
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Icon, Text, radii, spacing, useTheme, type IconName } from '@/ui';

export const NIGHT_TILE_MIN = 104;
const SMALL_TILE_MIN = 58;
/** From this text size the tiles sit one per row, so the words never break. */
export const ONE_COLUMN_FONT_SCALE = 1.3;

export interface NightTileProps {
  label: string;
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  badge?: string | null;
  small?: boolean;
  testID?: string;
}

export function NightTile({ label, icon, accessibilityLabel, onPress, badge, small = false, testID }: NightTileProps) {
  const { colors } = useTheme();
  const oneColumn = useWindowDimensions().fontScale >= ONE_COLUMN_FONT_SCALE;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        small ? styles.small : styles.big,
        oneColumn ? styles.full : styles.half,
        {
          backgroundColor: small ? 'transparent' : colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      {badge ? (
        <View style={[styles.badge, { backgroundColor: colors.primary }]}>
          <Text variant="overline" color="primaryText">
            {badge}
          </Text>
        </View>
      ) : null}
      <Icon name={icon} size={small ? 24 : 40} weight="bold" />
      <Text variant={small ? 'label' : 'heading'} style={styles.center}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  big: {
    minHeight: NIGHT_TILE_MIN,
    borderRadius: radii.tile,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
  },
  small: {
    minHeight: SMALL_TILE_MIN,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.xs,
  },
  half: { flexGrow: 1, flexBasis: '40%' },
  full: { flexBasis: '100%' },
  badge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.sm,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xs,
  },
  center: { textAlign: 'center' },
});
