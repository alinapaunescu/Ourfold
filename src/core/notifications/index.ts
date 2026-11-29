// Public API of the notification system. Modules use requestReplan() and ensureNotificationPermission(); the
// shell mounts the hooks.
export { ensureNotificationPermission } from './expoBackend';
export { requestReplan } from './replan';
export { SCHEDULE_LIMIT, planNotifications, type PlannedNotification } from './plan';
export { useNotificationRouting, useNotificationScheduler } from './useNotifications';
