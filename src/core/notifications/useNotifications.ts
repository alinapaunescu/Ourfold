// Wires the central scheduler into the app (mounted once by the app shell): channels at startup, re-plans on
// launch, on foreground, when enablement changes, when a module calls requestReplan() and when the tables of a
// module with notifications change (D7: the other parent's tick syncs in and cancels this phone's reminder); taps
// open the notification's link (through the module guards); sign-out cancels our reminders and removes the push
// token.
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { registerSignOutTask } from '@/core/auth';
import { usePowerSync } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { useModules } from '@/core/modules/context';
import { useResolvedPrefs } from '@/core/prefs';
import { systemClock } from '@/core/time';

import {
  configureForegroundPresentation,
  ensureChannels,
  expoNotificationBackend,
  hasNotificationPermission,
} from './expoBackend';
import { registerPushToken, unregisterPushToken } from './push';
import { onReplanRequested } from './replan';
import { createNotificationScheduler } from './scheduler';

const scheduler = createNotificationScheduler(expoNotificationBackend, systemClock);

/** Synced changes re-plan at most this often (a burst of rows after reconnecting is one re-plan). */
const CHANGE_THROTTLE_MS = 5_000;

export function useNotificationScheduler(): void {
  const { registry, ctx, isLoading } = useModules();
  const { t } = useTranslation();
  const { tasks, reminders, hideDetails } = useResolvedPrefs().notifications;

  const replan = useRef(() => {});
  useEffect(() => {
    replan.current = () => {
      if (isLoading || ctx.familyId === '') return;
      scheduler
        .replan({
          registry,
          ctx,
          discreet: {
            title: t('notifications.discreet.title'),
            body: t('notifications.discreet.body'),
          },
          filter: { tasks, reminders, hideDetails },
        })
        .catch(() => console.warn('notification replan failed'));
    };
    // Re-plans whenever enablement (part of ctx), the registry or the Settings › Notifications switches change.
    replan.current();
  }, [registry, ctx, isLoading, t, tasks, reminders, hideDetails]);

  useEffect(() => {
    configureForegroundPresentation();
    ensureChannels(registry, (key) => t(key)).catch(() =>
      console.warn('notification channels failed'),
    );
  }, [registry, t]);

  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') replan.current();
    });
    const unsubscribe = onReplanRequested(() => replan.current());
    return () => {
      appState.remove();
      unsubscribe();
    };
  }, []);

  const db = usePowerSync();
  const watched = registry
    .filter((manifest) => manifest.notifications !== undefined)
    .flatMap((manifest) => manifest.tables)
    .join(',');
  useEffect(() => {
    if (watched === '') return undefined;
    return db.onChange(
      { onChange: () => replan.current() },
      { tables: watched.split(','), throttleMs: CHANGE_THROTTLE_MS },
    );
  }, [db, watched]);

  // Push: only once the user has granted notifications (asked when they first turn on a reminder).
  useEffect(() => {
    hasNotificationPermission()
      .then((granted) => registerPushToken(granted))
      .catch(() => undefined);
  }, [ctx.userId]);

  useEffect(
    () =>
      registerSignOutTask(async () => {
        await scheduler.cancelAll(registry);
        await unregisterPushToken();
      }),
    [registry],
  );
}

function urlOf(response: Notifications.NotificationResponse): Href | null {
  const url = response.notification.request.content.data?.url;
  return typeof url === 'string' && url.startsWith('/') ? (url as Href) : null;
}

/** Opens a tapped notification's link. Disabled modules land on /module-disabled thanks to the guards. */
export function useNotificationRouting(): void {
  const router = useRouter();
  useEffect(() => {
    const handled = new Set<string>();
    const open = (response: Notifications.NotificationResponse) => {
      const key = `${response.notification.request.identifier}@${response.notification.date}`;
      if (handled.has(key)) return;
      handled.add(key);
      const url = urlOf(response);
      if (url) router.push(url);
    };
    const launch = Notifications.getLastNotificationResponse();
    if (launch) {
      open(launch);
      Notifications.clearLastNotificationResponse();
    }
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [router]);
}
