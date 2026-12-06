// The glyph for each kind of entry (D2's drawn baby glyphs plus Phosphor), for the quick log and today's log.
import type { IconName } from '@/ui';

import type { CareType } from '../logic/dataSchemas';
import { activeSide, type CareEvent } from '../logic/timers';

const byType: Record<CareType, IconName> = {
  breastfeed: 'feed',
  bottle: 'bottle',
  solids: 'solids',
  pump: 'pump',
  sleep: 'sleep',
  diaper: 'diaper',
  medication: 'medication',
  temperature: 'temperature',
  bath: 'bath',
  note: 'note',
};

export function careTypeIcon(type: CareType): IconName {
  return byType[type];
}

/** A feed shows its side, a diaper what it was. */
export function careIcon(event: CareEvent): IconName {
  if (event.type === 'breastfeed') {
    const side = activeSide(event.data);
    return side === 'left' ? 'feedLeft' : side === 'right' ? 'feedRight' : 'feed';
  }
  if (event.type === 'diaper') {
    return event.data.kind === 'wet' ? 'diaperWet' : event.data.kind === 'dirty' ? 'diaperDirty' : 'diaper';
  }
  return byType[event.type];
}
