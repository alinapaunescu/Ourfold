// The app lock gate (D13, ourfold-settings.html "Opening Ourfold with app lock on"). It wraps the signed-in app.
// While locked it covers everything with "Ourfold is locked" and asks for a face or fingerprint (the phone's PIN
// is the fallback). The app stays mounted underneath (so unlocking returns to the same screen) but hidden from
// screen readers. With "Night look opens without the lock" on, during the night look's hours only the night
// look's routes show; the app goes straight there, and anything else is locked.
import { useRouter, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTranslation } from '@/core/i18n';
import { nightLookPrefsOf, useResolvedPrefs } from '@/core/prefs';
import { shouldShowNightLook, type Clock, type Instant, type TimeZoneId } from '@/core/time';
import { Button, Icon, Text, spacing, useTheme } from '@/ui';

import { authenticate } from './biometrics';
import { gateView, isNightLookRoute, shouldLockOnReturn, type GateView } from './decision';
import { useLockStore } from './store';

const MINUTE_MS = 60_000;

/** Asks for a face or fingerprint; opens the app on success (or when this phone can no longer check at all). */
export function useUnlock(): () => Promise<void> {
  const { t } = useTranslation();
  return async () => {
    const { setAuthenticating, unlock } = useLockStore.getState();
    setAuthenticating(true);
    try {
      const result = await authenticate({ promptMessage: t('lock.prompt'), cancelLabel: t('common.cancel') });
      if (result !== 'cancelled') unlock();
    } finally {
      setAuthenticating(false);
    }
  };
}

function LockedScreen({ view, onOpenNight }: { view: Exclude<GateView, 'open'>; onOpenNight: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const nightOpen = useLockStore((state) => state.settings.nightOpen);
  const unlock = useUnlock();

  // Ask straight away when the lock comes up, but not while only the night look may open: there the person
  // chose to leave it, so a prompt would only be in the way of "Open the night look".
  useEffect(() => {
    if (view === 'locked' && AppState.currentState === 'active') void unlock();
    // Once per lock: the screen is remounted each time the app locks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SafeAreaView
      style={[StyleSheet.absoluteFill, styles.locked, { backgroundColor: colors.background }]}
      accessibilityViewIsModal
      testID="app-locked"
    >
      <Icon name="lock" size={36} colorToken="textMuted" />
      <Text variant="title" accessibilityRole="header">
        {t('lock.title')}
      </Text>
      <Text color="textMuted" style={styles.center}>
        {Platform.OS === 'ios' ? t('lock.useFaceId') : t('lock.useBiometrics')}
      </Text>
      <Text variant="caption" color="textMuted" style={styles.center}>
        {nightOpen ? t('lock.nightOpen') : t('lock.nightLocked')}
      </Text>
      <View style={styles.actions}>
        <Button label={t('lock.unlock')} onPress={() => void unlock()} testID="app-unlock" />
        {view === 'nightOnly' ? (
          <Button label={t('lock.openNight')} variant="secondary" onPress={onOpenNight} testID="app-open-night" />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export interface LockGateProps {
  children: ReactNode;
  clock: Clock;
  timeZone: TimeZoneId;
  /** The enabled modules' night look routes (`nightLookRoutes` in the manifests); the first is where it opens. */
  nightLookRoutes: readonly `/${string}`[];
}

export function LockGate({ children, clock, timeZone, nightLookRoutes }: LockGateProps) {
  const router = useRouter();
  const pathname = usePathname();
  const settings = useLockStore((state) => state.settings);
  const locked = useLockStore((state) => state.locked);
  const nightLook = nightLookPrefsOf(useResolvedPrefs().nightLook);
  const [now, setNow] = useState<Instant>(() => clock.now());
  const backgroundedAt = useRef<Instant | null>(null);
  const sentToNight = useRef(false);

  // Leaving the app starts the "Lock after" count; coming back locks if it ran out. A face or fingerprint
  // check that briefly backgrounds the app doesn't count.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      const store = useLockStore.getState();
      if (state === 'background') {
        if (!store.authenticating) backgroundedAt.current = clock.now();
        return;
      }
      if (state !== 'active') return;
      const at = backgroundedAt.current;
      backgroundedAt.current = null;
      const current = clock.now();
      if (shouldLockOnReturn(store.settings, at, current)) {
        sentToNight.current = false;
        store.lock();
      }
      setNow(current);
    });
    return () => subscription.remove();
  }, [clock]);

  // While locked, the clock moves the gate between "only the night look" and fully locked (06:00, 22:00).
  useEffect(() => {
    if (!locked) return;
    const timer = setInterval(() => setNow(clock.now()), MINUTE_MS);
    return () => clearInterval(timer);
  }, [locked, clock]);

  const night = shouldShowNightLook({ now, tz: timeZone, prefs: nightLook, onDuty: null });
  const view = gateView({ settings, locked, night, hasNightLook: nightLookRoutes.length > 0 });
  const onNightRoute = isNightLookRoute(pathname, nightLookRoutes);
  const covered = view === 'locked' || (view === 'nightOnly' && !onNightRoute);
  const nightHref = nightLookRoutes[0];

  // Locked at night with the night look allowed: open it by itself, once per lock.
  useEffect(() => {
    if (view !== 'nightOnly' || onNightRoute || sentToNight.current || nightHref === undefined) return;
    sentToNight.current = true;
    router.push(nightHref as Href);
  }, [view, onNightRoute, nightHref, router]);

  return (
    <View style={styles.fill}>
      <View
        style={styles.fill}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={covered}
      >
        {children}
      </View>
      {covered ? (
        <LockedScreen
          key={`${view}`}
          view={view}
          onOpenNight={() => {
            if (nightHref !== undefined) router.push(nightHref as Href);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  locked: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  center: { textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.md },
});
