// The Today tab (D5). Between 22:00 and 06:00 it uses the night colours (G5: no white surfaces at night); the feed
// itself decides what shows. The cards' Undo floats over the feed (D9), so ticking or logging in one card never
// moves the cards below it.
import { useTranslation } from '@/core/i18n';
import { NightTheme, Screen, UndoOfferProvider, useUndoOffers } from '@/ui';

import { TodayFeed } from '../components/TodayFeed';
import { useModules } from '../context';
import { useDayPart } from '../useNow';

export default function TodayScreen() {
  const { t } = useTranslation();
  const { ctx } = useModules();
  const night = useDayPart(ctx.timeZone) === 'night';
  const undo = useUndoOffers({ undoLabel: t('common.undo'), undoAvailable: t('common.undoAvailable') });
  const screen = (
    <Screen edges={['top']} overlay={undo.toast} testID={night ? 'today-screen-night' : 'today-screen'}>
      <UndoOfferProvider show={undo.show}>
        <TodayFeed />
      </UndoOfferProvider>
    </Screen>
  );
  return night ? <NightTheme>{screen}</NightTheme> : screen;
}
