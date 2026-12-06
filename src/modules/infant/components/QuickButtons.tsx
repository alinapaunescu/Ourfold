// The quick log (Phase 7 task 4, D8 grid from ourfold-baby.html): every common entry in at most two taps.
//   Left / Right → a breastfeed timer starts (1 tap; a running sleep ends in the same tap). The next side is marked.
//   Sleep → a sleep timer starts (a running feed ends); Woke up stops it. Diaper → Wet / Dirty / Wet + dirty (2 taps).
//   Bottle → Save, with last time's amount (2 taps). More → medicines and the entries that need typing.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useModuleContext } from '@/core/modules';
import { instantToMillis, type Instant } from '@/core/time';
import { spacing } from '@/ui';

import { DIAPER_KINDS, type Side } from '../logic/dataSchemas';
import { suggestedNextSide } from '../logic/summaries';
import type { CareEvent } from '../logic/timers';
import { BigButton } from './BigButton';
import { BottleSheet, type LastBottle } from './BottleSheet';
import { MoreSheet } from './MoreSheet';
import { useCareActions, type Feedback } from './useCareActions';
import { useCareText } from './useCareText';
import { useInfantChildren } from './useInfantChildren';

export interface QuickButtonsProps {
  /** Recent entries of the selected baby (the next side, last bottle, medicines). */
  events: readonly CareEvent[];
  /** The family's running timers (a running sleep turns "Sleep" into "Woke up"; a start ends the other one). */
  running: readonly CareEvent[];
  now: Instant;
  feedback: Feedback;
  /** Also show Bottle and More (the Baby tab). */
  showMore?: boolean;
}

/** The last bottle in `events` (newest first or not), for the two-tap Bottle. */
export function lastBottle(events: readonly CareEvent[]): LastBottle | null {
  let best: (CareEvent & { type: 'bottle' }) | null = null;
  for (const event of events) {
    if (event.type !== 'bottle') continue;
    if (best === null || instantToMillis(event.startedAt) > instantToMillis(best.startedAt)) best = event;
  }
  return best ? { ml: best.data.ml, content: best.data.content } : null;
}

export function QuickButtons({ events, running, now, feedback, showMore = true }: QuickButtonsProps) {
  const router = useRouter();
  const text = useCareText();
  const { t } = text;
  const { timeZone } = useModuleContext();
  const actions = useCareActions(feedback, running);
  const { targets, logForAll } = useInfantChildren();
  const [diaperOpen, setDiaperOpen] = useState(false);
  const [sheet, setSheet] = useState<'bottle' | 'more' | null>(null);

  const next = suggestedNextSide(events, now);
  const bottle = lastBottle(events);
  const targetIds = new Set(targets.map((child) => child.id));
  const runningSleeps = running.filter(
    (e) => e.type === 'sleep' && e.endedAt === null && targetIds.has(e.childId),
  );
  const close = () => setSheet(null);

  const feed = (side: Side) => (
    <BigButton
      label={text.side(side)}
      icon={side === 'left' ? 'feedLeft' : 'feedRight'}
      caption={next === side ? t('infant.quick.suggested') : null}
      emphasis={next === side}
      narrow={showMore}
      accessibilityLabel={t(next === side ? 'infant.quick.feedNextLabel' : 'infant.quick.feedLabel', {
        side: text.side(side),
      })}
      onPress={() => void actions.startFeed(side)}
      testID={`quick-feed-${side}`}
    />
  );

  const sleepButton =
    runningSleeps.length > 0 ? (
      <BigButton
        label={t('infant.quick.wake')}
        icon="sleep"
        accessibilityLabel={t('infant.quick.wakeLabel')}
        emphasis
        narrow={showMore}
        onPress={() => {
          for (const sleep of runningSleeps) void actions.stop(sleep);
        }}
        testID="quick-wake"
      />
    ) : (
      <BigButton
        label={t('infant.quick.sleep')}
        icon="sleep"
        accessibilityLabel={t('infant.quick.sleepLabel')}
        narrow={showMore}
        onPress={() => void actions.startSleep()}
        testID="quick-sleep"
      />
    );

  const diaperButton = (
    <BigButton
      label={t('infant.quick.diaper')}
      icon="diaper"
      accessibilityLabel={t('infant.quick.diaperLabel')}
      emphasis={diaperOpen}
      narrow={showMore}
      onPress={() => setDiaperOpen((value) => !value)}
      testID="quick-diaper"
    />
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {feed('left')}
        {feed('right')}
        {showMore ? (
          <BigButton
            label={t('infant.quick.bottle')}
            icon="bottle"
            accessibilityLabel={t(bottle ? 'infant.quick.bottleLabel' : 'infant.quick.bottleFirstLabel', {
              ml: bottle?.ml ?? 0,
            })}
            narrow
            onPress={() =>
              bottle ? setSheet('bottle') : router.push('/infant/entry/new?type=bottle' as Href)
            }
            testID="quick-bottle"
          />
        ) : null}
        {sleepButton}
        {diaperButton}
        {showMore ? (
          <BigButton
            label={t('infant.quick.more')}
            icon="more"
            accessibilityLabel={t('infant.quick.moreLabel')}
            narrow
            onPress={() => setSheet('more')}
            testID="quick-more"
          />
        ) : null}
      </View>
      {diaperOpen ? (
        <View style={styles.grid}>
          {DIAPER_KINDS.map((kind) => (
            <BigButton
              key={kind}
              label={text.diaperKind(kind)}
              icon={kind === 'wet' ? 'diaperWet' : kind === 'dirty' ? 'diaperDirty' : 'diaper'}
              narrow
              accessibilityLabel={t('infant.quick.diaperKindLabel', {
                kind: text.diaperKind(kind),
              })}
              onPress={() => {
                setDiaperOpen(false);
                void actions.logDiaper(kind);
              }}
              testID={`quick-diaper-${kind}`}
            />
          ))}
        </View>
      ) : null}
      {showMore ? (
        <>
          <BottleSheet
            open={sheet === 'bottle'}
            onClose={close}
            last={bottle}
            title={logForAll ? t('infant.bottle.titleAll') : t('infant.quick.bottle')}
            onSave={(ml, content) => {
              close();
              void actions.logBottle(ml, content);
            }}
          />
          <MoreSheet open={sheet === 'more'} onClose={close} events={events} now={now} timeZone={timeZone} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
