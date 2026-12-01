# 008: On-time reminders on Android (SCHEDULE_EXACT_ALARM)

**Date:** 2026-12-01 · **Status:** accepted (owner's approval 2026-12-01, R37; built in Phase 7)

**Why.** In the Phase 6 device check, Android delivered reminders as inexact alarms: a reminder 2.5 h away had a
1 h window. A calendar reminder or a feed reminder an hour late is useless. The owner approved asking for exact
alarms.

**What.** The app declares `android.permission.SCHEDULE_EXACT_ALARM` (`app.config.ts` → `android.permissions`) and
blocks `USE_EXACT_ALARM` (`android.blockedPermissions`), which stays banned (R37: Google Play allows it only for
apps whose core feature is an alarm clock). No new library: expo-notifications 58.1 already does the work. Its
default `'bestEffort'` delivery schedules with `setExactAndAllowWhileIdle()` when `canScheduleExactAlarms()` is
true and falls back to the inexact `setAndAllowWhileIdle()` when it isn't (`ExpoSchedulingDelegate.setupAlarm`).
We don't use `'alarmClock'` delivery (it shows an alarm icon in the status bar until the reminder fires).

**Granting.** Android 14+ denies the permission to new installs by default, and only the user can allow it, in
system settings ("Alarms & reminders"). The Family tab has a **Reminders on time** card (Android only,
`core/notifications/ReminderTimingCard`): it says whether reminders are on time and opens the setting with
`requestExactAlarmPermissionsAsync()`. Nothing nags: the card is the only place it's asked.

**Re-planning.** An alarm keeps the timing it was scheduled with, so allowing exact alarms must reschedule what is
already pending. The scheduler's backend reports a timing mode (`exact` / `inexact`, `default` on iPhone) and the
scheduler includes it in each notification's fingerprint: when the mode changes (the card triggers a re-plan; so
does every foreground), every notification is scheduled again. When the user revokes the permission, Android
cancels the app's exact alarms and restarts the app; the launch re-plan schedules them again, inexactly.

**iPhone.** Local notifications are already exact; the card is hidden and the mode is `default`.
