// The central scheduler (Phase 4 task 6). It asks every enabled module for its notifications, keeps the soonest
// 60, cancels ours that are no longer wanted, and (re)schedules the rest. The OS layer is behind
// NotificationBackend, so this file is tested without expo-notifications (R30).
import type { Clock } from '@/core/time';
import type { ModuleContext, ModuleRegistry } from '@/core/modules/types';

import {
  moduleOfIdentifier,
  planNotifications,
  SCHEDULE_LIMIT,
  type DiscreetText,
  type ModuleNotificationBatch,
  type NotificationFilter,
  type PlannedNotification,
} from './plan';

export interface NotificationBackend {
  /** Identifiers of every pending local notification of this app. */
  listScheduled(): Promise<string[]>;
  /** Schedules, replacing any pending notification with the same identifier. */
  schedule(notification: PlannedNotification): Promise<void>;
  cancel(identifier: string): Promise<void>;
  /**
   * How the OS will time what we schedule now (Android: 'exact' once the user allows exact alarms, else
   * 'inexact'). Alarms keep the timing they were scheduled with, so when this changes every notification is
   * scheduled again.
   */
  timingMode?(): Promise<string>;
}

export interface ReplanInput {
  registry: ModuleRegistry;
  ctx: ModuleContext;
  discreet: DiscreetText;
  /** Settings › Notifications (D12); everything shows when left out. */
  filter?: NotificationFilter;
}

export interface ReplanResult {
  scheduled: number;
  cancelled: number;
  unchanged: number;
}

export interface NotificationScheduler {
  /** Re-plans now. Calls made while one is running are merged into one follow-up run. */
  replan(input: ReplanInput): Promise<ReplanResult>;
  /** Cancels every notification of ours (sign-out). */
  cancelAll(registry: ModuleRegistry): Promise<void>;
}

function fingerprint(n: PlannedNotification, timing: string): string {
  return [n.fireAt, n.channelId, n.title, n.body, n.url ?? '', timing].join('\u001f');
}

async function collect(input: ReplanInput): Promise<ModuleNotificationBatch[]> {
  const batches: ModuleNotificationBatch[] = [];
  for (const manifest of input.registry) {
    if (!manifest.notifications || !input.ctx.enabledModules.has(manifest.id)) continue;
    try {
      const requests = await manifest.notifications(input.ctx);
      batches.push({ moduleId: manifest.id, sensitive: manifest.sensitive, requests });
    } catch {
      console.warn('notification provider failed', manifest.id);
    }
  }
  return batches;
}

export function createNotificationScheduler(
  backend: NotificationBackend,
  clock: Clock,
  limit: number = SCHEDULE_LIMIT,
): NotificationScheduler {
  /** What we last scheduled, so unchanged notifications aren't rescheduled on every foreground. */
  const lastScheduled = new Map<string, string>();
  let running: Promise<ReplanResult> | null = null;
  let queued: ReplanInput | null = null;

  async function run(input: ReplanInput): Promise<ReplanResult> {
    const known = new Set<string>(input.registry.map((m) => m.id));
    const planned = planNotifications(
      await collect(input),
      input.ctx.enabledModules,
      clock.now(),
      input.discreet,
      input.ctx.timeZone,
      limit,
      input.filter,
    );
    const timing = backend.timingMode ? await backend.timingMode().catch(() => '') : '';
    const wanted = new Map(planned.map((n) => [n.identifier, n]));
    const pending = (await backend.listScheduled()).filter(
      (id) => moduleOfIdentifier(id, known) !== null,
    );
    const pendingSet = new Set(pending);

    let cancelled = 0;
    for (const identifier of pending) {
      if (wanted.has(identifier)) continue;
      await backend.cancel(identifier);
      lastScheduled.delete(identifier);
      cancelled += 1;
    }

    let scheduled = 0;
    let unchanged = 0;
    for (const notification of planned) {
      const print = fingerprint(notification, timing);
      if (
        pendingSet.has(notification.identifier) &&
        lastScheduled.get(notification.identifier) === print
      ) {
        unchanged += 1;
        continue;
      }
      try {
        await backend.schedule(notification);
        lastScheduled.set(notification.identifier, print);
        scheduled += 1;
      } catch {
        console.warn('scheduling failed', notification.moduleId);
      }
    }
    return { scheduled, cancelled, unchanged };
  }

  async function drain(input: ReplanInput): Promise<ReplanResult> {
    let result = await run(input);
    while (queued) {
      const next = queued;
      queued = null;
      result = await run(next);
    }
    return result;
  }

  return {
    replan(input) {
      if (running) {
        queued = input;
        return running;
      }
      running = drain(input).finally(() => {
        running = null;
      });
      return running;
    },
    async cancelAll(registry) {
      const known = new Set<string>(registry.map((m) => m.id));
      for (const identifier of await backend.listScheduled()) {
        if (moduleOfIdentifier(identifier, known) !== null) await backend.cancel(identifier);
      }
      lastScheduled.clear();
    },
  };
}
