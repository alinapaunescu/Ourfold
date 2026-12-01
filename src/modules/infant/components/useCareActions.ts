// The quick actions behind every "log" button (Today card, Track panel, History): write, give haptic feedback and
// offer Undo (product principle: two taps, haptics, undo instead of confirm).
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

export function useCareActions(feedback: Feedback) {
  const writes = useInfantWrites();
  const { clock } = useModuleContext();
  const { targets, nameOf } = useInfantChildren();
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
    async (value: TypedCareData, what: string) => {
      const ids = targets.map((child) => child.id);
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
    async (value: TypedCareData, at: Instant) => {
      const ids = targets.map((child) => child.id);
      if (ids.length === 0) return;
      const what = text.what(value.type);
      const { started } = await writes.startTimer(ids, value, at);
      hapticSuccess();
      if (started.length === 0) {
        feedback(t('infant.toast.alreadyRunning', { what }));
        return;
      }
      feedback(forWhom(what, ids, 'started'), async () => {
        for (const id of started) await writes.deleteEntry(id);
      });
    },
    [targets, writes, feedback, forWhom, text, t],
  );

  return {
    startFeed: (side: Side) => {
      const now = clock.now();
      return startTimer({ type: 'breastfeed', data: startBreastfeedData(side, now) }, now);
    },
    startSleep: () => startTimer({ type: 'sleep', data: {} }, clock.now()),
    logDiaper: (kind: DiaperKind) =>
      logMoment(
        { type: 'diaper', data: { kind } },
        `${text.what('diaper')} · ${text.diaperKind(kind)}`,
      ),
    stop: async (event: CareEvent) => {
      await writes.stopTimer(event);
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
