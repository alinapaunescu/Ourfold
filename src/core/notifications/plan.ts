// Which local notifications get scheduled (Phase 4 task 6). iOS keeps at most 64 pending notifications per app,
// so the soonest 60 win, leaving room for the system. Pure: the scheduler feeds it and applies the result.
// Nights stay quiet (D7): a reminder that isn't urgent and would fire between 22:00 and 07:00 on this phone's clock
// waits until 07:00.
import {
  addDays,
  combineLocal,
  compareInstants,
  instantToLocal,
  instantToMillis,
  localToInstant,
  parseInstant,
  wallTime,
  wallTimeToMinutes,
  type Instant,
  type TimeZoneId,
} from '@/core/time';
import type { ModuleId, ModuleNotificationRequest } from '@/core/modules/types';

export const SCHEDULE_LIMIT = 60;

export interface ModuleNotificationBatch {
  moduleId: ModuleId;
  sensitive: boolean;
  requests: readonly ModuleNotificationRequest[];
}

export interface PlannedNotification {
  /** `moduleId:requestId`, so a module's notifications can be found and cancelled. */
  identifier: string;
  moduleId: ModuleId;
  /** Android channel: one per module. */
  channelId: string;
  fireAt: Instant;
  title: string;
  body: string;
  url?: `/${string}`;
}

/** Text used instead of the module's own for sensitive modules (R33). */
export interface DiscreetText {
  title: string;
  body: string;
}

/** Quiet nights: from 22:00 (inclusive) to 07:00 (exclusive), local time. */
export const QUIET_FROM = wallTime('22:00');
export const QUIET_UNTIL = wallTime('07:00');

/**
 * Where a non-urgent reminder fires: unchanged by day; in the night, at 07:00 that morning (after midnight) or the
 * next morning (from 22:00). Wall-clock 07:00 in `tz`, so DST changes don't move it.
 */
export function quietNightShift(fireAt: Instant, tz: TimeZoneId): Instant {
  const local = instantToLocal(fireAt, tz);
  const minutes = wallTimeToMinutes(local.time);
  if (minutes >= wallTimeToMinutes(QUIET_FROM)) {
    return localToInstant(combineLocal(addDays(local.date, 1), QUIET_UNTIL), tz);
  }
  if (minutes < wallTimeToMinutes(QUIET_UNTIL)) {
    return localToInstant(combineLocal(local.date, QUIET_UNTIL), tz);
  }
  return fireAt;
}

export function notificationIdentifier(moduleId: ModuleId, requestId: string): string {
  return `${moduleId}:${requestId}`;
}

/** The module an identifier belongs to, if it is one of ours. */
export function moduleOfIdentifier(identifier: string, known: ReadonlySet<string>): string | null {
  const index = identifier.indexOf(':');
  if (index <= 0) return null;
  const prefix = identifier.slice(0, index);
  return known.has(prefix) ? prefix : null;
}

export function planNotifications(
  batches: readonly ModuleNotificationBatch[],
  enabled: ReadonlySet<ModuleId>,
  now: Instant,
  discreet: DiscreetText,
  /** This phone's zone, for quiet nights. */
  tz: TimeZoneId,
  limit: number = SCHEDULE_LIMIT,
): PlannedNotification[] {
  const nowMs = instantToMillis(now);
  const planned: PlannedNotification[] = [];
  const seen = new Set<string>();
  for (const batch of batches) {
    if (!enabled.has(batch.moduleId)) continue;
    for (const request of batch.requests) {
      const asked = parseInstant(request.fireAt);
      if (asked === null) continue;
      const fireAt = request.urgent === true ? asked : quietNightShift(asked, tz);
      if (instantToMillis(fireAt) <= nowMs) continue;
      const identifier = notificationIdentifier(batch.moduleId, request.id);
      if (seen.has(identifier)) continue;
      seen.add(identifier);
      planned.push({
        identifier,
        moduleId: batch.moduleId,
        channelId: batch.moduleId,
        fireAt,
        title: batch.sensitive ? discreet.title : request.title,
        body: batch.sensitive ? discreet.body : request.body,
        ...(request.url ? { url: request.url } : {}),
      });
    }
  }
  planned.sort(
    (a, b) =>
      compareInstants(a.fireAt, b.fireAt) ||
      (a.identifier < b.identifier ? -1 : a.identifier > b.identifier ? 1 : 0),
  );
  return planned.slice(0, Math.max(0, limit));
}
