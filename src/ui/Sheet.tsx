// A bottom sheet (D3, `.sheet`) over @gorhom/bottom-sheet: grab handle, an optional title with one text action
// on the right ("Done"), then the content. It sizes itself to its content, closes on a tap outside, a swipe
// down and the Android back button (G9). Needs the BottomSheetModalProvider that AppShell puts around the app.
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { NightTheme, minTouchTarget, radii, spacing, useTheme } from './theme';

export interface SheetProps {
  open: boolean;
  /** Called for every way of closing: back button, swipe, tap outside. */
  onClose: () => void;
  title?: string;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
  testID?: string;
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

export function Sheet({ open, onClose, title, action, children, testID }: SheetProps) {
  const { colors, scheme } = useTheme();
  const sheet = useRef<BottomSheetModal>(null);
  // Only a sheet that is showing may be dismissed: dismissing one that was never presented leaves the library
  // "dismissing", and then the next present() does nothing (the first tap on "+" after launch did nothing).
  const presented = useRef(false);

  useEffect(() => {
    if (open) {
      presented.current = true;
      sheet.current?.present();
    } else if (presented.current) {
      presented.current = false;
      sheet.current?.dismiss();
    }
  }, [open]);

  // Back closes the sheet first (G9).
  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [open, onClose]);

  return (
    <BottomSheetModal
      ref={sheet}
      enableDynamicSizing
      enablePanDownToClose
      onDismiss={() => {
        presented.current = false;
        onClose();
      }}
      backdropComponent={Backdrop}
      backgroundStyle={{ backgroundColor: colors.surface, borderRadius: radii.sheet }}
      handleIndicatorStyle={{ backgroundColor: colors.border }}
    >
      {/* The sheet is drawn in a portal at the app's root: carry the night colours over (no white sheet at night). */}
      <NightTheme on={scheme === 'night'}>
        <BottomSheetView style={styles.content} {...(testID ? { testID } : {})}>
          {title || action ? (
            <View style={styles.header}>
              {title ? (
                <Text variant="heading" style={styles.title}>
                  {title}
                </Text>
              ) : (
                <View style={styles.title} />
              )}
              {action ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  onPress={action.onPress}
                  style={styles.action}
                >
                  <Text variant="label" color="primary">
                    {action.label}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {children}
        </BottomSheetView>
      </NightTheme>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
  action: { minHeight: minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.xs },
});
