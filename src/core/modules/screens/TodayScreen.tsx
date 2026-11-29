import { Screen } from '@/ui';

import { TodayFeed } from '../components/TodayFeed';

export default function TodayScreen() {
  return (
    <Screen edges={[]} testID="today-screen">
      <TodayFeed />
    </Screen>
  );
}
