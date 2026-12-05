// Baby's live line on Home: when the selected baby was last fed, e.g. "Last feed 2 h ago". It ticks with useNow
// (G6), so it doesn't freeze under the React Compiler.
import { useTranslation } from '@/core/i18n';
import { MINUTE_MS, useNow } from '@/core/modules';
import { formatRelative } from '@/core/time';

import { lastFeed } from '../logic/summaries';
import { useBabyData } from './useBabyData';
import { useInfantChildren } from './useInfantChildren';

export function useInfantHomeLine(): string | null {
  const { t } = useTranslation();
  const { selected } = useInfantChildren();
  const { events, isLoading } = useBabyData(selected?.id ?? null);
  const now = useNow(MINUTE_MS);
  if (selected === null || isLoading) return null;
  const feed = lastFeed(events, now);
  if (feed === null) return t('infant.summary.noFeed');
  if (feed.endedAt === null) return t('infant.summary.lastFeedRunning');
  return t('infant.summary.lastFeed', {
    ago: formatRelative(feed.startedAt, now, (key, options) => t(key, options)),
  });
}
