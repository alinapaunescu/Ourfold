// The life-stage preset list, used in onboarding and in Settings → Life stage & modules.
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Text, minTouchTarget, radii, spacing, useTheme } from '@/ui';

import { PRESET_IDS, type PresetId } from '../presets';

export interface PresetPickerProps {
  selected: PresetId | null;
  onSelect: (preset: PresetId) => void;
}

export function PresetPicker({ selected, onSelect }: PresetPickerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.list}>
      {PRESET_IDS.map((preset) => {
        const isSelected = preset === selected;
        return (
          <Pressable
            key={preset}
            accessibilityRole="radio"
            accessibilityLabel={t(`modules.preset.${preset}.name`)}
            accessibilityHint={t(`modules.preset.${preset}.description`)}
            accessibilityState={{ checked: isSelected }}
            onPress={() => onSelect(preset)}
            testID={`preset-${preset}`}
            style={({ pressed }) => [
              styles.option,
              {
                backgroundColor: colors.surface,
                borderColor: isSelected ? colors.primary : colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text variant="label">{t(`modules.preset.${preset}.name`)}</Text>
            <Text variant="caption" color="textMuted">
              {t(`modules.preset.${preset}.description`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  option: {
    minHeight: minTouchTarget,
    borderRadius: radii.md,
    borderWidth: 2,
    padding: spacing.md,
    gap: spacing.xxs,
  },
});
