// The Today tab. The "+" quick log left the global header in D4 and sits in Today's own header; D5 redesigns
// the feed and its "+".
import { useTranslation } from '@/core/i18n';
import { Screen, ScreenHeader } from '@/ui';

import { TodayFeed } from '../components/TodayFeed';
import { QuickLogButton } from '../shell/QuickLogSheet';

export default function TodayScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={['top']} testID="today-screen">
      <ScreenHeader title={t('tabs.today')} right={<QuickLogButton />} testID="today-header" />
      <TodayFeed />
    </Screen>
  );
}
