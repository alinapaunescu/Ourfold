// Running timers (Phase 7 task 5), on both phones: elapsed time from started_at, Stop from either phone, the side
// of a breastfeed with a switch button, and the "merge" prompt when two of the same kind run for one baby (§7).
import { StyleSheet, View } from 'react-native';

import type { Instant } from '@/core/time';
import { Banner, Button, Text, spacing } from '@/ui';

import { activeSide, elapsedMs, formatElapsed, mergeGroups, type CareEvent } from '../logic/timers';
import { useCareActions, type Feedback } from './useCareActions';
import { useCareText } from './useCareText';
import { useInfantChildren } from './useInfantChildren';

export interface RunningTimersProps {
  timers: readonly CareEvent[];
  now: Instant;
  feedback: Feedback;
}

export function RunningTimers({ timers, now, feedback }: RunningTimersProps) {
  const text = useCareText();
  const { t } = text;
  const actions = useCareActions(feedback);
  const { nameOf } = useInfantChildren();
  const groups = mergeGroups(timers);

  return (
    <View style={styles.wrap}>
      {groups.map((group) => (
        <View
          key={`${group.childId}|${group.type}`}
          style={styles.merge}
          testID={`merge-${group.keep.id}`}
        >
          <Banner
            message={t('infant.timers.mergeBody', {
              what: text.what(group.type),
              name: nameOf(group.childId),
            })}
          />
          <Button
            label={t('infant.timers.merge')}
            variant="secondary"
            onPress={() => void actions.merge(group)}
            testID={`merge-button-${group.keep.id}`}
          />
        </View>
      ))}
      {timers.map((timer) => {
        const elapsed = formatElapsed(elapsedMs(timer.startedAt, now));
        const what = text.what(timer.type);
        const name = nameOf(timer.childId);
        const side = timer.type === 'breastfeed' ? activeSide(timer.data) : null;
        const other = side === 'right' ? 'left' : 'right';
        return (
          <View key={timer.id} style={styles.timer} testID={`timer-${timer.id}`}>
            <View style={styles.text}>
              <Text variant="label">{t('infant.timers.line', { what, name })}</Text>
              <Text
                variant="heading"
                accessibilityLabel={t('infant.timers.elapsedLabel', { time: elapsed })}
                testID={`timer-elapsed-${timer.id}`}
              >
                {elapsed}
              </Text>
              {side ? (
                <Text variant="caption" color="textMuted">
                  {t('infant.timers.onSide', { side: text.side(side) })}
                </Text>
              ) : null}
            </View>
            <View style={styles.buttons}>
              {timer.type === 'breastfeed' ? (
                <Button
                  label={t('infant.timers.switchTo', { side: text.side(other) })}
                  accessibilityLabel={t('infant.timers.switchLabel', { side: text.side(other) })}
                  variant="secondary"
                  onPress={() => void actions.switchSide(timer, other)}
                  testID={`timer-switch-${timer.id}`}
                />
              ) : null}
              <Button
                label={t('infant.timers.stop')}
                accessibilityLabel={t('infant.timers.stopLabel', { what, name })}
                onPress={() => void actions.stop(timer)}
                testID={`timer-stop-${timer.id}`}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  merge: { gap: spacing.sm },
  timer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  text: { flexGrow: 1, flexShrink: 1, gap: spacing.xxs },
  buttons: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});
