// Public API of the notification system. Modules use requestReplan() and ensureNotificationPermission(); the
// shell mounts the hooks.
export { ensureNotificationPermission } from './expoBackend';
export { ReminderTimingCard } from './ReminderTimingCard';
export { requestReplan } from './replan';
export {
  SCHEDULE_LIMIT,
  SHOW_ALL,
  planNotifications,
  quietNightShift,
  type NotificationFilter,
  type PlannedNotification,
} from './plan';
export {
  MAX_REMINDERS,
  MORNING_TIME,
  REMINDER_KINDS,
  needsItemTime,
  normalizeReminders,
  parseReminders,
  reminderFireAt,
  remindersSchema,
  sameReminders,
  serializeReminders,
  type Reminder,
  type ReminderKind,
  type RemindedItem,
} from './reminders';
export { useNotificationRouting, useNotificationScheduler } from './useNotifications';
