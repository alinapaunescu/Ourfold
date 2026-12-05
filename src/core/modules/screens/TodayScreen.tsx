// The Today tab (D5). Between 22:00 and 06:00 it uses the night colours (G5: no white surfaces at night); the feed
// itself decides what shows.
import { NightTheme, Screen } from '@/ui';

import { TodayFeed } from '../components/TodayFeed';
import { useModules } from '../context';
import { useDayPart } from '../useNow';

export default function TodayScreen() {
  const { ctx } = useModules();
  const night = useDayPart(ctx.timeZone) === 'night';
  const screen = (
    <Screen edges={['top']} testID={night ? 'today-screen-night' : 'today-screen'}>
      <TodayFeed />
    </Screen>
  );
  return night ? <NightTheme>{screen}</NightTheme> : screen;
}
