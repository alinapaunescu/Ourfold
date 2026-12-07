// An olive text link in the first run (D15, `.it.link` in ourfold-onboarding.html): "Born early? Add the due date",
// "Change". Full width, so Android never clips the last word of a shrink-wrapped label.
import { Pressable, StyleSheet } from 'react-native';

import { Text, minTouchTarget } from '@/ui';

export function TextLink({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      {...(testID ? { testID } : {})}
      style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text variant="label" color="primary">
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: minTouchTarget, justifyContent: 'center', alignSelf: 'stretch' },
});
