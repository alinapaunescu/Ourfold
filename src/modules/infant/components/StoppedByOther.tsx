// "Sleep · Sam stopped it at 03:21" (D9, "Both parents tap Stop"): when this phone stopped a timer but the server
// kept the partner's earlier stop, a quiet line says so for 30 minutes. Never a warning: both stops were right.
import { useMembers } from '@/core/family/repo';
import { memberDisplayName } from '@/core/family/formerMember';
import { useModuleContext } from '@/core/modules';
import type { Instant } from '@/core/time';
import { Text } from '@/ui';

import { stoppedByOther, type CareEvent } from '../logic/timers';
import { useMyStops } from './myStops';
import { useCareText } from './useCareText';

export function StoppedByOther({ events, now }: { events: readonly CareEvent[]; now: Instant }) {
  const text = useCareText();
  const { t } = text;
  const { userId, familyId, timeZone } = useModuleContext();
  const myStops = useMyStops((state) => state.ids);
  const { rows: members } = useMembers(familyId);
  return stoppedByOther(events, myStops, userId, now).map((event) => (
    <Text key={event.id} color="textMuted" testID={`stopped-by-other-${event.id}`}>
      {t('infant.night.stoppedByOther', {
        what: text.what(event.type),
        name: memberDisplayName(members, event.stoppedBy, {
          former: t('family.formerMember'),
          unnamed: t('infant.night.someone'),
        }),
        time: text.time(event.endedAt, timeZone),
      })}
    </Text>
  ));
}
