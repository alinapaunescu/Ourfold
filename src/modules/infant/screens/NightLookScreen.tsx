// The night look (D9, ourfold-baby.html "The 3 a.m. rules"): one thing at a time, in the dim night colours, with
// no app header or tab bar. Top to bottom: the twins' switch, the baby's name with "Last feed 2 h 04 ago · 00:50 ·
// left" and the next side, anything running (big Switch and Stop, or Woke up), then, in the lower part of the
// screen, four big tiles (Left, Right, Sleep or Woke up, Diaper) and Bottle and More. The footer holds Undo for 6 s
// or "Day look", in the same place, so nothing moves. No charts, no history (G5).
//
// Taps: a feed 1, a diaper 2, a bottle 2, a medicine 3 (approved exception), temperature, pumping, a note or a bath:
// More, then a short form. One light haptic per log, never a sound. Leaving (Day look or Android back) never
// stops a timer; back closes a sheet first.
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MINUTE_MS, SECOND_MS, useAppHeader, useModuleContext, useNow, type AppHeaderOptions } from '@/core/modules';
import type { Instant } from '@/core/time';
import { Icon, NightTheme, Text, minTouchTarget, radii, spacing, useTheme, useUndoOffers } from '@/ui';

import { lastFeed, minutesSinceLastFeed, suggestedNextSide } from '../logic/summaries';
import { sinceParts } from '../logic/night';
import {
  activeSide,
  elapsedMs,
  formatElapsed,
  isStillGoing,
  type CareEvent,
} from '../logic/timers';
import { BottleSheet } from '../components/BottleSheet';
import { ChildSwitcher } from '../components/ChildSwitcher';
import { useChildStore } from '../components/childStore';
import { DiaperSheet } from '../components/DiaperSheet';
import { MoreSheet } from '../components/MoreSheet';
import { NightTile } from '../components/NightTile';
import { lastBottle } from '../components/QuickButtons';
import { StillGoing } from '../components/RunningTimers';
import { StoppedByOther } from '../components/StoppedByOther';
import { useBabyData } from '../components/useBabyData';
import { useCareActions } from '../components/useCareActions';
import { useCareText } from '../components/useCareText';
import { useInfantChildren } from '../components/useInfantChildren';

const NO_HEADER: AppHeaderOptions = { headerShown: false };
const BIG_ACTION = 56;

type Actions = ReturnType<typeof useCareActions>;

export default function NightLookScreen() {
  useAppHeader(NO_HEADER);
  const { clock } = useModuleContext();
  const markShown = useChildStore((state) => state.markNightShown);
  useEffect(() => {
    markShown(clock.now());
  }, [clock, markShown]);
  return (
    <NightTheme>
      <NightLook />
    </NightTheme>
  );
}

function BigAction({
  label,
  onPress,
  filled = false,
  accessibilityLabel,
  testID,
}: {
  label: string;
  onPress: () => void;
  filled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.action,
        {
          backgroundColor: filled ? colors.primary : colors.surface,
          borderColor: filled ? colors.primary : colors.border,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <Text variant="label" color={filled ? 'primaryText' : 'text'} style={styles.center}>
        {label}
      </Text>
    </Pressable>
  );
}

function Running({
  timer,
  now,
  name,
  actions,
}: {
  timer: CareEvent;
  now: Instant;
  name: string | null;
  actions: Actions;
}) {
  const text = useCareText();
  const { t } = text;
  const { colors } = useTheme();
  const side = timer.type === 'breastfeed' ? (activeSide(timer.data) ?? timer.data.side) : null;
  const other = side === 'left' ? 'right' : 'left';
  const what =
    timer.type === 'sleep'
      ? t('infant.night.asleep')
      : side === 'left' || side === 'right'
        ? t('infant.night.feeding', { side: t(`infant.figures.sides.${side}`) })
        : text.what(timer.type);
  return (
    <View
      style={[styles.strip, { backgroundColor: colors.surface, borderColor: colors.border }]}
      testID={`night-running-${timer.id}`}
    >
      <View style={styles.stripTop}>
        <Icon
          name={timer.type === 'sleep' ? 'sleep' : side === 'right' ? 'feedRight' : 'feedLeft'}
          size={28}
          weight="bold"
        />
        <View style={styles.flex}>
          <Text
            variant="title"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.tabular}
            testID={`night-elapsed-${timer.id}`}
          >
            {formatElapsed(elapsedMs(timer.startedAt, now))}
          </Text>
          <Text color="textMuted">{name ? t('infant.night.whoWhat', { name, what }) : what}</Text>
        </View>
      </View>
      <View style={styles.row}>
        {timer.type === 'breastfeed' ? (
          <BigAction
            label={t('infant.night.switchTo', { side: text.side(other) })}
            onPress={() => void actions.switchSide(timer, other)}
            testID={`night-switch-${timer.id}`}
          />
        ) : null}
        <BigAction
          label={timer.type === 'sleep' ? t('infant.quick.wake') : t('infant.timers.stop')}
          accessibilityLabel={
            timer.type === 'sleep'
              ? t('infant.quick.wakeLabel')
              : t('infant.timers.stopLabel', { what: text.what(timer.type), name: name ?? '' })
          }
          filled
          onPress={() => void actions.stop(timer)}
          testID={`night-stop-${timer.id}`}
        />
      </View>
      {isStillGoing(timer, now) ? (
        <StillGoing timer={timer} now={now} onStop={(at) => void actions.stop(timer, at)} />
      ) : null}
    </View>
  );
}

function NightLook() {
  const text = useCareText();
  const { t } = text;
  const router = useRouter();
  const { colors } = useTheme();
  const { timeZone } = useModuleContext();
  const { children, selected, targets, logForAll, nameOf } = useInfantChildren();
  const { events, running } = useBabyData(selected?.id ?? null);
  const now = useNow(running.length > 0 ? SECOND_MS : MINUTE_MS);
  const undo = useUndoOffers({ undoLabel: t('infant.undo'), undoAvailable: t('common.undoAvailable') });
  const actions = useCareActions(undo.show, running);
  const [sheet, setSheet] = useState<'diaper' | 'bottle' | 'more' | null>(null);
  const close = () => setSheet(null);

  if (selected === null) return null;

  const twins = children.length > 1;
  const kidIds = new Set(children.map((child) => child.id));
  const targetIds = new Set(targets.map((child) => child.id));
  const live = running.filter((event) => event.endedAt === null && kidIds.has(event.childId));
  const sleeping = live.filter((event) => event.type === 'sleep' && targetIds.has(event.childId));
  const next = suggestedNextSide(events, now);
  const bottle = lastBottle(events);

  const feed = lastFeed(events, now);
  const since = minutesSinceLastFeed(events, now);
  let feedLine: string;
  if (feed === null || since === null) feedLine = t('infant.night.noFeed');
  else if (feed.endedAt === null) feedLine = t('infant.night.feedingNow');
  else {
    const side = feed.type === 'breastfeed' ? (activeSide(feed.data) ?? feed.data.side) : null;
    const parts = sinceParts(since);
    feedLine = t('infant.night.lastFeed', {
      ago: 'hours' in parts ? t('infant.night.agoHours', parts) : t('infant.night.agoMinutes', { count: parts.minutes }),
      time: text.time(feed.startedAt, timeZone),
      how: side === null ? t('infant.figures.bottle') : t(`infant.figures.sides.${side}`),
    });
  }

  const feedTile = (side: 'left' | 'right') => (
    <NightTile
      label={text.side(side)}
      icon={side === 'left' ? 'feedLeft' : 'feedRight'}
      badge={next === side ? t('infant.night.next') : null}
      accessibilityLabel={t(next === side ? 'infant.night.feedNextLabel' : 'infant.night.feedLabel', {
        side: text.side(side),
      })}
      onPress={() => void actions.startFeed(side)}
      testID={`night-feed-${side}`}
    />
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]} testID="night-look">
      <ScrollView contentContainerStyle={styles.content}>
        <ChildSwitcher />
        <View style={styles.header}>
          <Text variant="title" accessibilityRole="header">
            {selected.name}
          </Text>
          <Text color="textMuted" testID="night-feed-line">
            {feedLine}
          </Text>
          {next ? (
            <Text color="textMuted">
              {t('infant.night.nextSide')}{' '}
              <Text variant="label">{text.side(next)}</Text>
            </Text>
          ) : null}
        </View>
        <StoppedByOther events={events} now={now} />
        {live.map((timer) => (
          <Running
            key={timer.id}
            timer={timer}
            now={now}
            name={twins ? nameOf(timer.childId) : null}
            actions={actions}
          />
        ))}
        <View style={styles.flex} />
        <View style={styles.grid}>
          {feedTile('left')}
          {feedTile('right')}
          {sleeping.length > 0 ? (
            <NightTile
              label={t('infant.quick.wake')}
              icon="sleep"
              accessibilityLabel={t('infant.quick.wakeLabel')}
              onPress={() => {
                for (const sleep of sleeping) void actions.stop(sleep);
              }}
              testID="night-wake"
            />
          ) : (
            <NightTile
              label={t('infant.quick.sleep')}
              icon="sleep"
              accessibilityLabel={t('infant.quick.sleepLabel')}
              onPress={() => void actions.startSleep()}
              testID="night-sleep"
            />
          )}
          <NightTile
            label={t('infant.quick.diaper')}
            icon="diaper"
            accessibilityLabel={t('infant.quick.diaperLabel')}
            onPress={() => setSheet('diaper')}
            testID="night-diaper"
          />
        </View>
        <View style={styles.grid}>
          <NightTile
            small
            label={t('infant.quick.bottle')}
            icon="bottle"
            accessibilityLabel={t(bottle ? 'infant.quick.bottleLabel' : 'infant.quick.bottleFirstLabel', {
              ml: bottle?.ml ?? 0,
            })}
            onPress={() =>
              bottle ? setSheet('bottle') : router.push('/infant/entry/new?type=bottle&night=1' as Href)
            }
            testID="night-bottle"
          />
          <NightTile
            small
            label={t('infant.quick.more')}
            icon="more"
            accessibilityLabel={t('infant.quick.moreLabel')}
            onPress={() => setSheet('more')}
            testID="night-more"
          />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        {undo.offer ? (
          <View style={[styles.undo, { backgroundColor: colors.inverseSurface }]} testID="night-undo-bar">
            <Text style={[styles.flex, { color: colors.inverseText }]}>{undo.offer.message}</Text>
            {undo.offer.undo ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('infant.undo')}
                onPress={undo.runUndo}
                style={styles.undoButton}
                testID="night-undo"
              >
                <Text variant="label" style={{ color: colors.inversePrimary }}>
                  {t('infant.undo')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('infant.night.dayLookLabel')}
            onPress={() => router.back()}
            style={styles.dayLook}
            testID="night-day-look"
          >
            <Icon name="today" size={18} colorToken="textMuted" weight="bold" />
            <Text color="textMuted">{t('infant.night.dayLook')}</Text>
          </Pressable>
        )}
      </View>
      <DiaperSheet
        open={sheet === 'diaper'}
        onClose={close}
        title={t('infant.quick.diaper')}
        onPick={(kind) => {
          close();
          void actions.logDiaper(kind);
        }}
      />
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
      <MoreSheet
        open={sheet === 'more'}
        onClose={close}
        events={events}
        now={now}
        timeZone={timeZone}
        night
        onLogDose={(data) => void actions.logDose(data)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.xxs },
  strip: { borderRadius: radii.lg, borderWidth: 1, padding: spacing.md, gap: spacing.sm },
  stripTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tabular: { fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: {
    flexGrow: 1,
    flexBasis: '40%',
    minHeight: BIG_ACTION,
    borderRadius: radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
  },
  center: { textAlign: 'center' },
  footer: { minHeight: BIG_ACTION + spacing.sm, justifyContent: 'center', paddingHorizontal: spacing.lg },
  undo: {
    minHeight: minTouchTarget + spacing.xs,
    borderRadius: radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  undoButton: { minHeight: minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.md },
  dayLook: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
});
