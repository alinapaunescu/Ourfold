// /infant: the infant overview as a screen (Quick-Log "+" and the Today card's "Open" lead here). The Track tab
// shows the same panel.
import { Screen } from '@/ui';

import { InfantPanel } from '../components/InfantPanel';

export default function InfantScreen() {
  return (
    <Screen edges={['bottom']} testID="infant-screen">
      <InfantPanel />
    </Screen>
  );
}
