// The infant overview: the Track tab's panel and the /infant screen. Child switcher, running timers, the quick
// log, the summary and links to History, Charts and Growth.
import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useModuleContext } from '@/core/modules';
import { Button, Card, Text, spacing } from '@/ui';

import { ChildSwitcher } from './ChildSwitcher';
import { QuickButtons } from './QuickButtons';
import { RunningTimers } from './RunningTimers';
import { SummaryLines } from './SummaryLines';
import { useBabyData } from './useBabyData';
import { useInfantChildren } from './useInfantChildren';
import { MINUTE_MS, SECOND_MS, useNow } from './useNow';
import { useUndoBar } from './UndoBar';

export function InfantPanel() {
  const { t } = useTranslation();
  const router = useRouter();
  const { timeZone } = useModuleContext();
  const { selected } = useInfantChildren();
  const { events, running } = useBabyData(selected?.id ?? null);
  const now = useNow(running.length > 0 ? SECOND_MS : MINUTE_MS);
  const undo = useUndoBar();

  if (selected === null) return null;
  const open = (href: string) => router.push(href as Href);

  return (
    <View style={styles.wrap} testID="infant-panel">
      <ChildSwitcher />
      {running.length > 0 ? (
        <Card testID="infant-running">
          <Text variant="heading">{t('infant.timers.title')}</Text>
          <RunningTimers timers={running} now={now} feedback={undo.show} />
        </Card>
      ) : null}
      <Card>
        <Text variant="heading">{selected.name}</Text>
        <QuickButtons events={events} running={running} now={now} feedback={undo.show} />
        {undo.element}
        <SummaryLines events={events} now={now} timeZone={timeZone} />
      </Card>
      <View style={styles.links}>
        <Button
          label={t('infant.links.history')}
          variant="secondary"
          onPress={() => open('/infant/history')}
          testID="infant-history"
        />
        <Button
          label={t('infant.links.charts')}
          variant="secondary"
          onPress={() => open('/infant/charts')}
          testID="infant-charts"
        />
        <Button
          label={t('infant.links.growth')}
          variant="secondary"
          onPress={() => open('/infant/growth')}
          testID="infant-growth"
        />
        <Button
          label={t('infant.links.logPast')}
          variant="ghost"
          onPress={() => open('/infant/entry/new')}
          testID="infant-log-past"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
