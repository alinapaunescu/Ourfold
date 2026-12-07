// How care entries read on screen: their name, a one-line detail and their time, in the viewer's zone.
// Values are shown as entered; nothing is interpreted (R4).
import { useCallback, useMemo } from 'react';

import { useTranslation } from '@/core/i18n';
import { useUnits } from '@/core/prefs';
import {
  formatDuration,
  formatWallTime,
  instantToLocal,
  type Instant,
  type TimeZoneId,
} from '@/core/time';

import type { CareType, DiaperKind, FeedSide } from '../logic/dataSchemas';
import { durationOf } from '../logic/summaries';
import { sideSeconds, type CareEvent } from '../logic/timers';

export function useCareText() {
  const { t } = useTranslation();
  const units = useUnits();

  const what = useCallback((type: CareType) => t(`infant.types.${type}`), [t]);
  const side = useCallback((value: FeedSide) => t(`infant.sides.${value}`), [t]);
  const diaperKind = useCallback((kind: DiaperKind) => t(`infant.diaperKinds.${kind}`), [t]);
  const time = useCallback(
    (value: Instant, tz: TimeZoneId) => formatWallTime(instantToLocal(value, tz).time),
    [],
  );
  const duration = useCallback(
    (minutes: number) => formatDuration(minutes, (key, options) => t(key, options)),
    [t],
  );

  const details = useCallback(
    (event: CareEvent, now: Instant): string => {
      const running = event.endedAt === null;
      switch (event.type) {
        case 'breastfeed': {
          if (running) return t('infant.details.running');
          const { left, right } = sideSeconds(event.data, event.startedAt, event.endedAt ?? now);
          if (left > 0 && right > 0) {
            return t('infant.details.sides', {
              left: duration(Math.round(left / 60)),
              right: duration(Math.round(right / 60)),
            });
          }
          return `${side(event.data.side)} · ${duration(durationOf(event, now))}`;
        }
        case 'sleep':
        case 'pump': {
          if (running) return t('infant.details.running');
          const length = duration(durationOf(event, now));
          if (event.type === 'pump' && event.data.ml !== undefined) {
            return `${units.volume(event.data.ml)} · ${length}`;
          }
          return length;
        }
        case 'bottle':
          return t('infant.details.bottle', {
            amount: units.volume(event.data.ml),
            content: t(`infant.bottleContents.${event.data.content}`),
          });
        case 'diaper':
          return diaperKind(event.data.kind);
        case 'medication':
          return t('infant.details.medication', {
            name: event.data.name,
            dose: event.data.dose,
            unit: event.data.unit,
          });
        case 'temperature':
          return t('infant.details.temperature', { value: event.data.celsius });
        case 'solids':
          return event.data.food ?? '';
        case 'note':
          return event.data.note;
        case 'bath':
          return event.data.note ?? '';
      }
    },
    [t, duration, side, diaperKind, units],
  );

  return useMemo(
    () => ({ t, what, side, diaperKind, time, duration, details }),
    [t, what, side, diaperKind, time, duration, details],
  );
}
