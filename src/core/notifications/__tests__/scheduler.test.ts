// Central scheduler (Phase 4 task 8): 75 requests → 60 scheduled, soonest first, disabled modules dropped.
import * as fc from 'fast-check';

import {
  addMinutes,
  FixedClock,
  instant,
  instantToMillis,
  timeZoneId,
  type Instant,
} from '@/core/time';
import type {
  ModuleContext,
  ModuleId,
  ModuleManifest,
  ModuleNotificationRequest,
} from '@/core/modules/types';

import {
  moduleOfIdentifier,
  planNotifications,
  SHOW_ALL,
  SCHEDULE_LIMIT,
  type PlannedNotification,
} from '../plan';
import { pushSkipReason } from '../push';
import { onReplanRequested, requestReplan } from '../replan';
import { createNotificationScheduler, type NotificationBackend } from '../scheduler';

jest.mock('@/core/auth/supabase', () => ({ getSupabase: jest.fn() }));

const NOW = instant('2027-03-14T10:00:00Z');
const clock = new FixedClock(NOW);
const discreet = { title: 'Ourfold', body: 'You have an update in Ourfold.' };
const UTC = timeZoneId('UTC');

function requests(
  prefix: string,
  count: number,
  startMinutes: number,
  step = 1,
): ModuleNotificationRequest[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}${i}`,
    fireAt: addMinutes(NOW, startMinutes + i * step),
    title: `${prefix} title ${i}`,
    body: `${prefix} body ${i}`,
    url: `/${prefix}`,
  }));
}

function manifest(
  id: ModuleId,
  provide: ModuleNotificationRequest[] | Error,
  sensitive = false,
): ModuleManifest {
  return {
    id,
    nameKey: `${id}.name`,
    descriptionKey: `${id}.description`,
    icon: 'pregnancy',
    category: 'life-stage',
    scope: 'family',
    routeGroup: `/${id}`,
    notifications: async () => {
      if (provide instanceof Error) throw provide;
      return provide;
    },
    tables: [],
    sensitive,
  };
}

function ctxWith(enabled: ModuleId[]): ModuleContext {
  return {
    userId: 'u',
    familyId: 'f',
    children: [],
    clock,
    timeZone: timeZoneId('UTC'),
    enabledModules: new Set(enabled),
  };
}

class FakeBackend implements NotificationBackend {
  pending = new Map<string, PlannedNotification>();
  scheduleCalls = 0;
  foreign: string[] = [];
  async listScheduled() {
    return [...this.pending.keys(), ...this.foreign];
  }
  async schedule(n: PlannedNotification) {
    this.scheduleCalls += 1;
    this.pending.set(n.identifier, n);
  }
  async cancel(identifier: string) {
    this.pending.delete(identifier);
    this.foreign = this.foreign.filter((id) => id !== identifier);
  }
}

describe('planNotifications', () => {
  it('keeps the soonest 60 of 75, sorted by fire time', () => {
    const planned = planNotifications(
      [
        { moduleId: 'infant', sensitive: false, requests: requests('i', 40, 5, 2) },
        { moduleId: 'chores', sensitive: false, requests: requests('h', 35, 6, 2) },
      ],
      new Set<ModuleId>(['infant', 'chores']),
      NOW,
      discreet,
      UTC,
    );
    expect(SCHEDULE_LIMIT).toBe(60);
    expect(planned).toHaveLength(60);
    const times = planned.map((n) => instantToMillis(n.fireAt));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    // The 15 dropped are the latest ones.
    const latestKept = Math.max(...times);
    const all = [...requests('i', 40, 5, 2), ...requests('h', 35, 6, 2)].map((r) =>
      instantToMillis(r.fireAt),
    );
    expect(all.filter((t) => t > latestKept)).toHaveLength(15);
  });

  it('drops requests of disabled modules, past requests and invalid times', () => {
    const planned = planNotifications(
      [
        { moduleId: 'infant', sensitive: false, requests: requests('i', 3, 10) },
        { moduleId: 'chores', sensitive: false, requests: requests('h', 3, 10) },
        {
          moduleId: 'pregnancy',
          sensitive: false,
          requests: [
            { id: 'past', fireAt: addMinutes(NOW, -1), title: 't', body: 'b' },
            { id: 'now', fireAt: NOW, title: 't', body: 'b' },
            { id: 'bad', fireAt: 'not-a-time' as Instant, title: 't', body: 'b' },
            { id: 'future', fireAt: addMinutes(NOW, 1), title: 't', body: 'b' },
          ],
        },
      ],
      new Set<ModuleId>(['infant', 'pregnancy']),
      NOW,
      discreet,
      UTC,
    );
    expect(planned.map((n) => n.identifier)).toEqual([
      'pregnancy:future',
      'infant:i0',
      'infant:i1',
      'infant:i2',
    ]);
  });

  it('prefixes identifiers with the module id, uses the module channel and keeps the link', () => {
    const [first] = planNotifications(
      [{ moduleId: 'infant', sensitive: false, requests: requests('i', 1, 1) }],
      new Set<ModuleId>(['infant']),
      NOW,
      discreet,
      UTC,
    );
    expect(first).toEqual({
      identifier: 'infant:i0',
      moduleId: 'infant',
      channelId: 'infant',
      fireAt: addMinutes(NOW, 1),
      title: 'i title 0',
      body: 'i body 0',
      url: '/i',
    });
  });

  it('uses discreet text for sensitive modules (R33)', () => {
    const [first] = planNotifications(
      [{ moduleId: 'cycle', sensitive: true, requests: requests('c', 1, 1) }],
      new Set<ModuleId>(['cycle']),
      NOW,
      discreet,
      UTC,
    );
    expect(first?.title).toBe(discreet.title);
    expect(first?.body).toBe(discreet.body);
  });

  it('ignores duplicate request ids within a module; ties sort by identifier', () => {
    const at = addMinutes(NOW, 5);
    const planned = planNotifications(
      [
        {
          moduleId: 'infant',
          sensitive: false,
          requests: [
            { id: 'b', fireAt: at, title: 'first', body: '' },
            { id: 'b', fireAt: at, title: 'second', body: '' },
            { id: 'a', fireAt: at, title: 'a', body: '' },
          ],
        },
      ],
      new Set<ModuleId>(['infant']),
      NOW,
      discreet,
      UTC,
    );
    expect(planned.map((n) => `${n.identifier}:${n.title}`)).toEqual([
      'infant:a:a',
      'infant:b:first',
    ]);
  });

  it('property: ≤ limit, all in the future, all from enabled modules, sorted', () => {
    const arb = fc.array(
      fc.record({
        moduleId: fc.constantFrom<ModuleId>('infant', 'chores', 'cycle', 'pregnancy'),
        offset: fc.integer({ min: -600, max: 60 * 24 * 30 }),
      }),
      { maxLength: 120 },
    );
    fc.assert(
      fc.property(arb, fc.integer({ min: 0, max: 80 }), (items, limit) => {
        const enabled = new Set<ModuleId>(['infant', 'cycle']);
        const batches = (['infant', 'chores', 'cycle', 'pregnancy'] as const).map((moduleId) => ({
          moduleId,
          sensitive: moduleId === 'cycle',
          requests: items
            .map((item, index) => ({ ...item, index }))
            .filter((item) => item.moduleId === moduleId)
            .map((item) => ({
              id: `r${item.index}`,
              fireAt: addMinutes(NOW, item.offset),
              title: 't',
              body: 'b',
            })),
        }));
        const planned = planNotifications(batches, enabled, NOW, discreet, UTC, limit);
        expect(planned.length).toBeLessThanOrEqual(limit);
        for (const n of planned) {
          expect(enabled.has(n.moduleId)).toBe(true);
          expect(instantToMillis(n.fireAt)).toBeGreaterThan(instantToMillis(NOW));
        }
        for (let i = 1; i < planned.length; i += 1) {
          expect(instantToMillis(planned[i - 1]!.fireAt)).toBeLessThanOrEqual(
            instantToMillis(planned[i]!.fireAt),
          );
        }
      }),
    );
  });
});

describe('planNotifications: Settings › Notifications (D12)', () => {
  const mixed: ModuleNotificationRequest[] = [
    { ...requests('t', 1, 10)[0]!, id: 'task', kind: 'task' },
    { ...requests('r', 1, 11)[0]!, id: 'mine', kind: 'reminder' },
    { ...requests('n', 1, 12)[0]!, id: 'plain' },
  ];
  const plan = (filter: Partial<typeof SHOW_ALL>) =>
    planNotifications(
      [{ moduleId: 'chores', sensitive: false, requests: mixed }],
      new Set<ModuleId>(['chores']),
      NOW,
      discreet,
      UTC,
      SCHEDULE_LIMIT,
      { ...SHOW_ALL, ...filter },
    );

  it('shows everything by default, with the module’s own words', () => {
    const planned = plan({});
    expect(planned.map((n) => n.identifier)).toEqual(['chores:task', 'chores:mine', 'chores:plain']);
    expect(planned[0]?.title).toBe('t title 0');
  });

  it('with Hide details on, every notification reads "You have an update in Ourfold"', () => {
    const planned = plan({ hideDetails: true });
    expect(planned).toHaveLength(3);
    for (const n of planned) {
      expect(n.title).toBe(discreet.title);
      expect(n.body).toBe('You have an update in Ourfold.');
    }
  });

  it('"Tasks for you" off drops tasks someone gave you; "Your reminders" off drops the rest', () => {
    expect(plan({ tasks: false }).map((n) => n.identifier)).toEqual(['chores:mine', 'chores:plain']);
    expect(plan({ reminders: false }).map((n) => n.identifier)).toEqual(['chores:task']);
  });
});

describe('moduleOfIdentifier', () => {
  it('recognises only our module prefixes', () => {
    const known = new Set(['infant', 'pregnancy']);
    expect(moduleOfIdentifier('infant:feed-1', known)).toBe('infant');
    expect(moduleOfIdentifier('other:feed-1', known)).toBeNull();
    expect(moduleOfIdentifier('nocolon', known)).toBeNull();
    expect(moduleOfIdentifier(':x', known)).toBeNull();
  });
});

describe('createNotificationScheduler', () => {
  it('75 requests → 60 scheduled, soonest first; a disabled module’s requests are dropped', async () => {
    const backend = new FakeBackend();
    const scheduler = createNotificationScheduler(backend, clock);
    const registry = [
      manifest('infant', requests('i', 40, 5, 2)),
      manifest('chores', requests('h', 35, 6, 2)),
      manifest('pregnancy', requests('d', 10, 1)),
    ];
    const result = await scheduler.replan({
      registry,
      ctx: ctxWith(['infant', 'chores']),
      discreet,
    });
    expect(result).toEqual({ scheduled: 60, cancelled: 0, unchanged: 0 });
    expect(backend.pending.size).toBe(60);
    expect([...backend.pending.keys()].some((id) => id.startsWith('pregnancy:'))).toBe(false);
    expect(backend.pending.has('infant:i0')).toBe(true);
  });

  it('cancels notifications that are no longer wanted and leaves other apps’ ids alone', async () => {
    const backend = new FakeBackend();
    backend.foreign = ['expo-push-xyz'];
    const scheduler = createNotificationScheduler(backend, clock);
    const registry = [
      manifest('infant', requests('i', 3, 5)),
      manifest('pregnancy', requests('d', 2, 5)),
    ];
    await scheduler.replan({ registry, ctx: ctxWith(['infant', 'pregnancy']), discreet });
    expect(backend.pending.size).toBe(5);

    const result = await scheduler.replan({ registry, ctx: ctxWith(['infant']), discreet });
    expect(result).toEqual({ scheduled: 0, cancelled: 2, unchanged: 3 });
    expect([...backend.pending.keys()].sort()).toEqual(['infant:i0', 'infant:i1', 'infant:i2']);
    expect(backend.foreign).toEqual(['expo-push-xyz']);
  });

  it('does not reschedule unchanged notifications, but does reschedule changed ones', async () => {
    const backend = new FakeBackend();
    const scheduler = createNotificationScheduler(backend, clock);
    let list = requests('i', 2, 5);
    const registry = [{ ...manifest('infant', []), notifications: async () => list }];
    await scheduler.replan({ registry, ctx: ctxWith(['infant']), discreet });
    expect(backend.scheduleCalls).toBe(2);
    await scheduler.replan({ registry, ctx: ctxWith(['infant']), discreet });
    expect(backend.scheduleCalls).toBe(2);
    list = [{ ...list[0]!, fireAt: addMinutes(NOW, 30) }, list[1]!];
    const result = await scheduler.replan({ registry, ctx: ctxWith(['infant']), discreet });
    expect(result).toEqual({ scheduled: 1, cancelled: 0, unchanged: 1 });
  });

  it('schedules everything again when Android starts (or stops) allowing exact alarms (ADR 008)', async () => {
    const backend = new FakeBackend();
    let mode = 'inexact';
    const timed: NotificationBackend = {
      listScheduled: () => backend.listScheduled(),
      schedule: (n) => backend.schedule(n),
      cancel: (id) => backend.cancel(id),
      timingMode: async () => mode,
    };
    const scheduler = createNotificationScheduler(timed, clock);
    const registry = [manifest('infant', requests('i', 3, 5))];
    await scheduler.replan({ registry, ctx: ctxWith(['infant']), discreet });
    expect(await scheduler.replan({ registry, ctx: ctxWith(['infant']), discreet })).toEqual({
      scheduled: 0,
      cancelled: 0,
      unchanged: 3,
    });
    mode = 'exact';
    expect(await scheduler.replan({ registry, ctx: ctxWith(['infant']), discreet })).toEqual({
      scheduled: 3,
      cancelled: 0,
      unchanged: 0,
    });
  });

  it('a failing timing check counts as no timing information', async () => {
    const backend = new FakeBackend();
    const failing: NotificationBackend = {
      listScheduled: () => backend.listScheduled(),
      schedule: (n) => backend.schedule(n),
      cancel: (id) => backend.cancel(id),
      timingMode: () => Promise.reject(new Error('no module')),
    };
    const scheduler = createNotificationScheduler(failing, clock);
    const result = await scheduler.replan({
      registry: [manifest('infant', requests('i', 2, 5))],
      ctx: ctxWith(['infant']),
      discreet,
    });
    expect(result.scheduled).toBe(2);
  });

  it('a failing provider does not stop the others', async () => {
    const backend = new FakeBackend();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const scheduler = createNotificationScheduler(backend, clock);
    const registry = [
      manifest('infant', new Error('boom')),
      manifest('chores', requests('h', 2, 5)),
    ];
    const result = await scheduler.replan({
      registry,
      ctx: ctxWith(['infant', 'chores']),
      discreet,
    });
    expect(result.scheduled).toBe(2);
    expect(warn).toHaveBeenCalledWith('notification provider failed', 'infant');
    warn.mockRestore();
  });

  it('a failing schedule call is logged and skipped', async () => {
    const backend = new FakeBackend();
    backend.schedule = async () => {
      throw new Error('os said no');
    };
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const scheduler = createNotificationScheduler(backend, clock);
    const result = await scheduler.replan({
      registry: [manifest('infant', requests('i', 1, 5))],
      ctx: ctxWith(['infant']),
      discreet,
    });
    expect(result.scheduled).toBe(0);
    warn.mockRestore();
  });

  it('merges replans requested while one is running into one follow-up', async () => {
    const backend = new FakeBackend();
    const scheduler = createNotificationScheduler(backend, clock);
    let calls = 0;
    const registry = [
      {
        ...manifest('infant', []),
        notifications: async () => {
          calls += 1;
          return requests('i', 1, 5);
        },
      },
    ];
    const input = { registry, ctx: ctxWith(['infant']), discreet };
    await Promise.all([scheduler.replan(input), scheduler.replan(input), scheduler.replan(input)]);
    expect(calls).toBe(2);
  });

  it('cancelAll removes only our notifications', async () => {
    const backend = new FakeBackend();
    backend.foreign = ['someone-else'];
    const scheduler = createNotificationScheduler(backend, clock);
    const registry = [manifest('infant', requests('i', 3, 5))];
    await scheduler.replan({ registry, ctx: ctxWith(['infant']), discreet });
    await scheduler.cancelAll(registry);
    expect(backend.pending.size).toBe(0);
    expect(backend.foreign).toEqual(['someone-else']);
    // After cancelAll, the next replan schedules everything again.
    const result = await scheduler.replan({ registry, ctx: ctxWith(['infant']), discreet });
    expect(result.scheduled).toBe(3);
  });
});

describe('pushSkipReason', () => {
  it.each([
    [{ platform: 'web', permissionGranted: true, projectId: 'p' }, 'unsupportedPlatform'],
    [{ platform: 'android', permissionGranted: false, projectId: 'p' }, 'noPermission'],
    [{ platform: 'ios', permissionGranted: true, projectId: null }, 'noProjectId'],
    [{ platform: 'android', permissionGranted: true, projectId: 'p' }, null],
    [{ platform: 'ios', permissionGranted: true, projectId: 'p' }, null],
  ])('%o → %s', (facts, reason) => {
    expect(pushSkipReason(facts)).toBe(reason);
  });
});

describe('requestReplan', () => {
  it('notifies every listener until it unsubscribes', () => {
    const listener = jest.fn();
    const off = onReplanRequested(listener);
    requestReplan();
    off();
    requestReplan();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
