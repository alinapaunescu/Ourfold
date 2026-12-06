// The quick actions behind every "log" button (Today card, Baby tab, History): write, give haptic feedback and
// offer Undo (product principle: two taps, haptics, undo instead of confirm).
//
// D8: starting a feed ends that baby's running sleep, and starting a sleep ends a running feed, in one write; one
// Undo brings both back. Feeds are per baby (twins can feed at once); diapers, bottles and sleep go to every baby
// with "Log for both" on.
import { useCallback } from 'react';

import { useModuleContext } from '@/core/modules';
import type { Instant } from '@/core/time';
import { hapticSuccess, hapticTap } from '@/ui';

import type { DiaperKind, Side, TypedCareData } from '../logic/dataSchemas';
import { startBreastfeedData, type CareEvent, type MergeGroup } from '../logic/timers';
import { useInfantWrites } from '../repo';
import { useCareText } from './useCareText';
import { useInfantChildren } from './useInfantChildren';

export type Feedback = (message: string, undo?: (() => Promise<void> | void) | null) => void;

export type BottleContent = 'breastmilk' | 'formula';

/**
 * @param running the family's running timers (to end the other one on a start). Without them nothing else stops.
 */
export function useCareActions(feedback: Feedback, running: readonly CareEvent[] = []) {
  const writes = useInfantWrites();
  const { clock } = useModuleContext();
  const { targets, selected, nameOf } = useInfantChildren();
  const text = useCareText();
  const { t } = text;

  const forWhom = useCallback(
    (what: string, childIds: readonly string[], key: 'logged' | 'started') => {
      if (childIds.length < 2) return t(`infant.toast.${key}`, { what });
      const [first, second] = childIds.map(nameOf);
      return t('infant.toast.loggedFor', {
        what,
        names: t('infant.children.and', { first, second }),
      });
    },
    [t, nameOf],
  );

  const logMoment = useCallback(
    async (value: TypedCareData, what: string, childIds?: readonly string[]) => {
      const ids = childIds ?? targets.map((child) => child.id);
      if (ids.length === 0) return;
      const created = await writes.logMoment(ids, value);
      hapticSuccess();
      feedback(forWhom(what, ids, 'logged'), async () => {
        for (const id of created) await writes.deleteEntry(id);
      });
    },
    [targets, writes, feedback, forWhom],
  );

  const startTimer = useCallback(
    async (value: TypedCareData, at: Instant, ids: readonly string[], ends: CareEvent['type']) => {
      if (ids.length === 0) return;
      const what = text.what(value.type);
      const end = running.filter(
        (event) => event.type === ends && event.endedAt === null && ids.includes(event.childId),
      );
      const { started, stopped } = await writes.startTimer(ids, value, at, end);
      hapticSuccess();
      if (started.length === 0) {
        feedback(t('infant.toast.alreadyRunning', { what }));
        return;
      }
      const message = forWhom(what, ids, 'started');
      feedback(
        stopped.length > 0
          ? t('infant.toast.andStopped', { started: message, stopped: t(`infant.toast.stoppedToo.${ends}`) })
          : message,
        () => writes.undoStart(started, stopped),
      );
    },
    [running, writes, feedback, forWhom, text, t],
  );

  return {
    /** A feed for the baby shown (feeds are per baby, even with "Log for both"); ends its running sleep. */
    startFeed: (side: Side) => {
      const now = clock.now();
      return startTimer(
        { type: 'breastfeed', data: startBreastfeedData(side, now) },
        now,
        selected ? [selected.id] : [],
        'sleep',
      );
    },
    /** A sleep for every target baby; ends their running feeds. */
    startSleep: () =>
      startTimer(
        { type: 'sleep', data: {} },
        clock.now(),
        targets.map((child) => child.id),
        'breastfeed',
      ),
    logDiaper: (kind: DiaperKind) =>
      logMoment({ type: 'diaper', data: { kind } }, `${text.what('diaper')} · ${text.diaperKind(kind)}`),
    logBottle: (ml: number, content: BottleContent) =>
      logMoment(
        { type: 'bottle', data: { ml, content } },
        t('infant.toast.bottle', { ml }),
      ),
    stop: async (event: CareEvent, at?: Instant) => {
      await writes.stopTimer(event, at);
      hapticSuccess();
      feedback(t('infant.toast.stopped', { what: text.what(event.type) }), () =>
        writes.resumeTimer(event),
      );
    },
    switchSide: async (event: CareEvent, side: Side) => {
      await writes.switchSide(event, side);
      hapticTap();
    },
    merge: async (group: MergeGroup) => {
      await writes.mergeTimers(group);
      hapticSuccess();
      feedback(t('infant.toast.merged'), async () => {
        for (const event of group.remove) await writes.restoreEntry(event.id);
      });
    },
  };
}
