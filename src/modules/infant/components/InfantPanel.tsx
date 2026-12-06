// The Baby tab by day (D8, ourfold-baby.html "The rest of Baby, by day"), top to bottom: the twins' name switch,
// anything running (terracotta, the screen's one accent), the summary figures, the quick log, today's log, the
// Notes section (D10: last weight, pinned notes, "Add a note") and the links to History, Charts, Growth and
// Medicine.
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { MINUTE_MS, SECOND_MS, useModuleContext, useNow } from '@/core/modules';
import { Card, Icon, Text, minTouchTarget, radii, spacing, useTheme, type IconName } from '@/ui';

import { BabySummary } from './BabySummary';
import { ChildSwitcher } from './ChildSwitcher';
import { NotesSection } from './NotesSection';
import { QuickButtons } from './QuickButtons';
import { RunningTimers } from './RunningTimers';
import { StoppedByOther } from './StoppedByOther';
import { TodayLog } from './TodayLog';
import { useBabyData } from './useBabyData';
import { useInfantChildren } from './useInfantChildren';
import { useUndoBar } from './UndoBar';

const LINKS: readonly { key: string; icon: IconName; href: string }[] = [
  { key: 'history', icon: 'history', href: '/infant/history' },
  { key: 'charts', icon: 'chart', href: '/infant/charts' },
  { key: 'growth', icon: 'growth', href: '/infant/growth' },
  { key: 'medicine', icon: 'medication', href: '/infant/medicine' },
];

/** From this text size the four links sit two per row, so their names don't break mid-word. */
const TWO_PER_ROW_FONT_SCALE = 1.3;

function Links() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const twoPerRow = useWindowDimensions().fontScale >= TWO_PER_ROW_FONT_SCALE;
  return (
    <View style={styles.links} accessibilityRole="menu">
      {LINKS.map((link) => (
        <Pressable
          key={link.key}
          accessibilityRole="link"
          accessibilityLabel={t(`infant.links.${link.key}`)}
          onPress={() => router.push(link.href as Href)}
          style={({ pressed }) => [
            styles.link,
            twoPerRow && styles.linkHalf,
            { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.6 : 1 },
          ]}
          testID={`infant-${link.key}`}
        >
          <Icon name={link.icon} colorToken="primary" />
          <Text variant="caption" color="primary" style={styles.linkLabel}>
            {t(`infant.links.${link.key}`)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function InfantPanel() {
  const { timeZone } = useModuleContext();
  const { selected } = useInfantChildren();
  const { events, running } = useBabyData(selected?.id ?? null);
  const now = useNow(running.length > 0 ? SECOND_MS : MINUTE_MS);
  const undo = useUndoBar();

  if (selected === null) return null;

  return (
    <View style={styles.wrap} testID="infant-panel">
      <ChildSwitcher />
      {running.length > 0 ? (
        <Card variant="live" testID="infant-running">
          <RunningTimers timers={running} now={now} feedback={undo.show} />
        </Card>
      ) : null}
      <StoppedByOther events={events} now={now} />
      <BabySummary events={events} now={now} timeZone={timeZone} />
      <QuickButtons events={events} running={running} now={now} feedback={undo.show} />
      {undo.element}
      <TodayLog events={events} now={now} />
      <NotesSection childId={selected.id} />
      <Links />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  link: {
    flex: 1,
    minHeight: minTouchTarget * 1.5,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    padding: spacing.xs,
  },
  linkHalf: { flexBasis: '40%' },
  linkLabel: { textAlign: 'center' },
});
