// The frame of every first-run screen (D15, `.bkrow` + `.prog` + `.hd` + `.foot2` in ourfold-onboarding.html): Back
// and "2 of 5" on one line, a thin progress bar, the title and its line, the content, and the buttons last.
import { useCanGoBack, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Icon, Screen, Text, minTouchTarget, radii, spacing, useTheme } from '@/ui';

import { onboardingStep, type OnboardingScreen } from '../flow';
import { useOnboardingFacts } from '../gate';

export interface OnboardingFrameProps {
  /** The step this screen is (for "2 of 5"); null for screens outside the numbered steps, such as sign-in. */
  step: OnboardingScreen | null;
  title: string;
  subtitle?: string;
  /** Show Back (default true). Without history it runs `onBackWithoutHistory`, or isn't shown. */
  back?: boolean;
  onBackWithoutHistory?: () => void;
  footer?: ReactNode;
  children?: ReactNode;
  testID?: string;
}

export function OnboardingFrame({
  step,
  title,
  subtitle,
  back = true,
  onBackWithoutHistory,
  footer,
  children,
  testID,
}: OnboardingFrameProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  // The hook, not router.canGoBack(): during render that returns a stale value and re-renders on nothing.
  const canGoBack = useCanGoBack();
  const facts = useOnboardingFacts();
  const position = step === null ? null : onboardingStep(step, facts);
  const showBack = back && (canGoBack || onBackWithoutHistory !== undefined);

  return (
    <Screen {...(testID ? { testID } : {})}>
      <View style={styles.backRow}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => (canGoBack ? router.back() : onBackWithoutHistory?.())}
            hitSlop={spacing.sm}
            style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}
            testID="onboarding-back"
          >
            <Icon name="back" size={18} colorToken="primary" weight="bold" />
            <Text variant="label" color="primary">
              {t('common.back')}
            </Text>
          </Pressable>
        ) : (
          <View />
        )}
        {position ? (
          <Text variant="caption" color="textMuted" testID="onboarding-step">
            {t('onboarding.step', { index: position.index, total: position.total })}
          </Text>
        ) : null}
      </View>
      {position ? (
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: position.total, now: position.index }}
          style={[styles.track, { backgroundColor: colors.border }]}
        >
          <View
            style={[
              styles.fill,
              { backgroundColor: colors.primary, width: `${(position.index / position.total) * 100}%` },
            ]}
          />
        </View>
      ) : null}
      <View style={styles.titles}>
        <Text variant="title">{title}</Text>
        {subtitle ? <Text color="textMuted">{subtitle}</Text> : null}
      </View>
      {children}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: minTouchTarget,
    marginBottom: -spacing.sm,
  },
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, minHeight: minTouchTarget, marginLeft: -spacing.xs },
  track: { height: 4, borderRadius: radii.pill, overflow: 'hidden' },
  fill: { height: 4, borderRadius: radii.pill },
  titles: { gap: spacing.xxs },
  footer: { gap: spacing.sm, marginTop: spacing.sm },
});
