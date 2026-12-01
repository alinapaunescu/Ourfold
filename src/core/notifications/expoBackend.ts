// The only file that schedules through expo-notifications. Android timing (ADR 008): the app declares
// SCHEDULE_EXACT_ALARM (never USE_EXACT_ALARM, R37). expo-notifications' default 'bestEffort' delivery then uses
// setExactAndAllowWhileIdle() when the user has allowed exact alarms, and falls back to an inexact
// setAndAllowWhileIdle() when they haven't (Android 14+ denies it by default). The user turns it on from the
// "Reminders on time" card, which opens the system setting.
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Platform } from 'react-native';

import { instantToMillis } from '@/core/time';
import type { ModuleManifest } from '@/core/modules/types';

import type { NotificationBackend } from './scheduler';

export const expoNotificationBackend: NotificationBackend = {
  async listScheduled() {
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    return pending.map((request) => request.identifier);
  },
  async schedule(notification) {
    await Notifications.scheduleNotificationAsync({
      identifier: notification.identifier,
      content: {
        title: notification.title,
        body: notification.body,
        data: notification.url ? { url: notification.url } : {},
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: instantToMillis(notification.fireAt),
        channelId: notification.channelId,
      },
    });
  },
  async cancel(identifier) {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  },
  async timingMode() {
    const status = await getExactAlarmStatus();
    return status === 'notApplicable' ? 'default' : status === 'granted' ? 'exact' : 'inexact';
  },
};

/** 'notApplicable' off Android (iPhone times local notifications exactly). */
export type ExactAlarmStatus = 'granted' | 'denied' | 'notApplicable';

export async function getExactAlarmStatus(): Promise<ExactAlarmStatus> {
  if (Platform.OS !== 'android') return 'notApplicable';
  return (await Notifications.getExactAlarmPermissionsAsync()).granted ? 'granted' : 'denied';
}

/**
 * Opens Android's "Alarms & reminders" setting for this app and resolves when the user comes back. If they turn
 * it *off* there, Android restarts the app instead (the scheduler then plans everything again on launch).
 */
export async function openExactAlarmSettings(): Promise<ExactAlarmStatus> {
  if (Platform.OS !== 'android') return 'notApplicable';
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted ? 'granted' : 'denied';
}

/** Show notifications that arrive while the app is open as a banner, quietly. */
export function configureForegroundPresentation(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Android: one channel per module, named in the user's language, created at startup so users can tune each one
 * in system settings. Sensitive modules (cycle, pregnancy) hide their content on the lock screen.
 */
export async function ensureChannels(
  manifests: readonly Pick<ModuleManifest, 'id' | 'nameKey' | 'sensitive'>[],
  translate: (key: string) => string,
): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const manifest of manifests) {
    await Notifications.setNotificationChannelAsync(manifest.id, {
      name: translate(manifest.nameKey),
      importance: AndroidImportance.DEFAULT,
      lockscreenVisibility: manifest.sensitive
        ? AndroidNotificationVisibility.PRIVATE
        : AndroidNotificationVisibility.PUBLIC,
    });
  }
}

/** The permission prompt (Android 13+ POST_NOTIFICATIONS, iOS alert). Call when a reminder is first turned on. */
export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function hasNotificationPermission(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}
