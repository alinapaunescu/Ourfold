import { Screen } from '@/ui';

import { TrackHub } from '../components/TrackHub';

export default function TrackScreen() {
  return (
    <Screen edges={[]} testID="track-screen">
      <TrackHub />
    </Screen>
  );
}
