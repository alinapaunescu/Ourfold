// The quick log (Phase 7 task 4): every common entry in at most two taps from Today or Track.
//   Feed left / Feed right → a breastfeed timer starts (1 tap). Sleep → a sleep timer starts; Woke up stops it.
//   Diaper → Wet / Dirty / Wet + dirty (2 taps). Bottle, medication and temperature open a short form.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Instant } from '@/core/time';
import { Button, spacing } from '@/ui';

import { DIAPER_KINDS, type Side } from '../logic/dataSchemas';
import { suggestedNextSide } from '../logic/summaries';
import type { CareEvent } from '../logic/timers';
import { BigButton } from './BigButton';
import { useCareActions, type Feedback } from './useCareActions';
import { useCareText } from './useCareText';
import { useInfantChildren } from './useInfantChildren';

export interface QuickButtonsProps {
  /** Recent entries of the selected baby (for the suggested side). */
  events: readonly CareEvent[];
  /** The family's running timers (a running sleep turns "Sleep" into "Woke up"). */
  running: readonly CareEvent[];
  now: Instant;
  feedback: Feedback;
  /** Also show bottle / medication / temperature / something else. */
  showMore?: boolean;
}

export function QuickButtons({
  events,
  running,
  now,
  feedback,
  showMore = true,
}: QuickButtonsProps) {
  const router = useRouter();
  const text = useCareText();
  const { t } = text;
  const actions = useCareActions(feedback);
  const { targets } = useInfantChildren();
  const [diaperOpen, setDiaperOpen] = useState(false);

  const next = suggestedNextSide(events, now);
  const targetIds = new Set(targets.map((child) => child.id));
  const runningSleeps = running.filter(
    (e) => e.type === 'sleep' && e.endedAt === null && targetIds.has(e.childId),
  );

  const feed = (side: Side) => (
    <BigButton
      label={t(side === 'left' ? 'infant.quick.feedLeft' : 'infant.quick.feedRight')}
      caption={next === side ? t('infant.quick.suggested') : null}
      emphasis={next === side}
      accessibilityLabel={t('infant.quick.feedLabel', { side: text.side(side) })}
      onPress={() => void actions.startFeed(side)}
      testID={`quick-feed-${side}`}
    />
  );

  const open = (href: string) => router.push(href as Href);

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {feed('left')}
        {feed('right')}
        {runningSleeps.length > 0 ? (
          <BigButton
            label={t('infant.quick.wake')}
            accessibilityLabel={t('infant.quick.wakeLabel')}
            emphasis
            onPress={() => {
              for (const sleep of runningSleeps) void actions.stop(sleep);
            }}
            testID="quick-wake"
          />
        ) : (
          <BigButton
            label={t('infant.quick.sleep')}
            accessibilityLabel={t('infant.quick.sleepLabel')}
            onPress={() => void actions.startSleep()}
            testID="quick-sleep"
          />
        )}
        <BigButton
          label={t('infant.quick.diaper')}
          accessibilityLabel={t('infant.quick.diaperLabel')}
          emphasis={diaperOpen}
          onPress={() => setDiaperOpen((value) => !value)}
          testID="quick-diaper"
        />
      </View>
      {diaperOpen ? (
        <View style={styles.grid}>
          {DIAPER_KINDS.map((kind) => (
            <BigButton
              key={kind}
              label={text.diaperKind(kind)}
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
        <View style={styles.grid}>
          <Button
            label={t('infant.quick.bottle')}
            variant="secondary"
            onPress={() => open('/infant/entry/new?type=bottle')}
            testID="quick-bottle"
          />
          <Button
            label={t('infant.quick.medication')}
            variant="secondary"
            onPress={() => open('/infant/entry/new?type=medication')}
            testID="quick-medication"
          />
          <Button
            label={t('infant.quick.temperature')}
            variant="secondary"
            onPress={() => open('/infant/entry/new?type=temperature')}
            testID="quick-temperature"
          />
          <Button
            label={t('infant.quick.more')}
            variant="ghost"
            onPress={() => open('/infant/entry/new')}
            testID="quick-more"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
