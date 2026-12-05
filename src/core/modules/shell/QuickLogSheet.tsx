// The "+" Quick-Log sheet (§5): the union of quick actions from enabled modules. Two taps to log anything:
// "+" opens the sheet, an action opens the module's logging screen. Closes on the Android back button (R38).
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Icon, Text, minTouchTarget, radii, spacing, useTheme } from '@/ui';

import { useEnabledManifests } from '../context';
import { collectQuickActions } from '../surfaces';
import { useQuickLogStore } from './quickLogStore';

export function useQuickActions() {
  const enabled = useEnabledManifests();
  return useMemo(() => collectQuickActions(enabled), [enabled]);
}

/**
 * Today's header "+" (D5): a terracotta circle, the one terracotta control on Today (G3). Hidden when no enabled
 * module offers a quick action.
 */
export function QuickLogButton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const actions = useQuickActions();
  const setOpen = useQuickLogStore((state) => state.setOpen);
  if (actions.length === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('quickLog.open')}
      onPress={() => setOpen(true)}
      hitSlop={spacing.xs}
      style={({ pressed }) => [styles.plus, { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 }]}
      testID="quick-log-open"
    >
      <Icon name="plus" colorToken="primaryText" weight="bold" />
    </Pressable>
  );
}

function Backdrop(props: BottomSheetBackdropProps) {
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      pressBehavior="close"
    />
  );
}

export function QuickLogSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const actions = useQuickActions();
  const open = useQuickLogStore((state) => state.open);
  const setOpen = useQuickLogStore((state) => state.setOpen);
  const sheet = useRef<BottomSheetModal>(null);
  // Dismiss only a sheet that is showing: dismissing one never presented (on mount) made the first present()
  // after launch do nothing (D3, see src/ui/Sheet.tsx).
  const presented = useRef(false);

  const visible = open && actions.length > 0;
  useEffect(() => {
    if (visible) {
      presented.current = true;
      sheet.current?.present();
    } else if (presented.current) {
      presented.current = false;
      sheet.current?.dismiss();
    }
  }, [visible]);

  // A module switched off while the sheet was open may leave it empty: close it.
  useEffect(() => {
    if (open && actions.length === 0) setOpen(false);
  }, [open, actions.length, setOpen]);

  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => subscription.remove();
  }, [visible, setOpen]);

  const choose = useCallback(
    (href: `/${string}`) => {
      setOpen(false);
      router.push(href as Href);
    },
    [router, setOpen],
  );

  return (
    <BottomSheetModal
      ref={sheet}
      enableDynamicSizing
      enablePanDownToClose
      onDismiss={() => {
        presented.current = false;
        setOpen(false);
      }}
      backdropComponent={Backdrop}
      backgroundStyle={{ backgroundColor: colors.surface }}
      handleIndicatorStyle={{ backgroundColor: colors.border }}
    >
      <BottomSheetView style={styles.content}>
        <Text variant="heading">{t('quickLog.title')}</Text>
        <View style={styles.grid}>
          {actions.map((action) => (
            <Pressable
              key={action.key}
              accessibilityRole="button"
              accessibilityLabel={t(action.labelKey)}
              onPress={() => choose(action.href)}
              testID={`quick-action-${action.key}`}
              style={({ pressed }) => [
                styles.action,
                { backgroundColor: colors.surfaceMuted, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Icon name={action.icon} colorToken="primary" />
              <Text variant="label" style={styles.actionLabel}>
                {t(action.labelKey)}
              </Text>
            </Pressable>
          ))}
        </View>
      </BottomSheetView>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  plus: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  action: {
    minWidth: minTouchTarget * 2,
    minHeight: minTouchTarget * 2,
    borderRadius: radii.md,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    flexGrow: 1,
  },
  actionLabel: { textAlign: 'center' },
});
