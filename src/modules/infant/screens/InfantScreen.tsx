// The Baby screen (D8): the pinned tab, or /infant from Home (one component, G13), on the shared ModuleScreen
// pattern. The header is the baby's name (both names for twins) with the age, corrected too when born early, and
// the date. From Home the app's header keeps the back button.
//
// D9: the "Night" button opens the night look at any hour, and in the night window (22:00–06:00 by default, set in
// Settings › Night look since D12, or off) the screen opens it by itself, once per night. Undo floats over the content, so logging never moves the screen.
import { useIsFocused, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useTranslation } from '@/core/i18n';
import { MINUTE_MS, useIsTabRoot, useModuleContext, useNow, useToday } from '@/core/modules';
import { nightLookPrefsOf, useResolvedPrefs } from '@/core/prefs';
import { formatChildAge, formatDayHeading } from '@/core/time';
import { Button, ModuleScreen, UndoOfferProvider, useUndoOffers } from '@/ui';

import { shouldAutoOpenNightLook } from '../logic/night';
import { useChildStore } from '../components/childStore';
import { InfantPanel } from '../components/InfantPanel';
import { useTakeNoteUndo } from '../components/noteUndo';
import { useInfantChildren } from '../components/useInfantChildren';

const NIGHT_HREF = '/infant/night' as Href;

export default function InfantScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const focused = useIsFocused();
  const isTabRoot = useIsTabRoot();
  const today = useToday();
  const now = useNow(MINUTE_MS);
  const { timeZone } = useModuleContext();
  const { children, selected } = useInfantChildren();
  const nightShownAt = useChildStore((state) => state.nightShownAt);
  const undo = useUndoOffers({ undoLabel: t('infant.undo'), undoAvailable: t('common.undoAvailable') });
  // "Note saved" / "Note deleted" from the note editor (D10), with Undo, when the parent comes back here.
  useTakeNoteUndo(focused, undo.show);

  const nightLook = nightLookPrefsOf(useResolvedPrefs().nightLook);
  // Night shifts (Phase 12) will pass whether this parent is on duty; until then the night window decides.
  const autoNight =
    selected !== null && shouldAutoOpenNightLook(now, timeZone, nightLook, null, nightShownAt);
  useEffect(() => {
    if (focused && autoNight) router.push(NIGHT_HREF);
  }, [focused, autoNight, router]);

  const [first, second] = children;
  const title =
    children.length === 2 && first && second
      ? t('infant.children.and', { first: first.name, second: second.name })
      : (selected?.name ?? t('infant.name'));
  const age = selected ? formatChildAge(selected, today, (key, options) => t(key, options)) : '';
  const date = formatDayHeading(today);

  return (
    <ModuleScreen
      title={title}
      subtitle={age ? t('infant.header.line', { age, date }) : date}
      isTabRoot={isTabRoot}
      right={
        selected ? (
          <Button
            label={t('infant.night.open')}
            variant="secondary"
            accessibilityLabel={t('infant.night.openLabel')}
            onPress={() => router.push(NIGHT_HREF)}
            testID="infant-night"
          />
        ) : null
      }
      overlay={undo.toast}
      edges={isTabRoot ? ['top'] : ['bottom']}
      testID="infant-screen"
    >
      <UndoOfferProvider show={undo.show}>
        <InfantPanel />
      </UndoOfferProvider>
    </ModuleScreen>
  );
}
