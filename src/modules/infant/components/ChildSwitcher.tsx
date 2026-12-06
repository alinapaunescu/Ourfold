// Child switcher (Phase 7 task 8, D8): only when more than one baby is tracked, a big name switch at the top.
// "Log for both" (twins) makes diapers, bottles and sleep log once per baby; feeds stay per baby, and two can run.
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { SegmentedControl, ToggleRow, spacing } from '@/ui';

import { useChildStore } from './childStore';
import { useInfantChildren } from './useInfantChildren';

export function ChildSwitcher({ showLogForAll = true }: { showLogForAll?: boolean }) {
  const { t } = useTranslation();
  const { children, selected, logForAll } = useInfantChildren();
  const select = useChildStore((state) => state.select);
  const setLogForAll = useChildStore((state) => state.setLogForAll);
  if (children.length < 2 || selected === null) return null;
  return (
    <View style={styles.wrap}>
      <SegmentedControl
        segments={children.map((child) => ({ value: child.id, label: child.name }))}
        value={selected.id}
        onChange={select}
        testID="infant-child"
      />
      {showLogForAll ? (
        <ToggleRow
          label={t('infant.children.forAll', { count: children.length })}
          description={t('infant.children.forAllHint')}
          value={logForAll}
          onValueChange={setLogForAll}
          testID="infant-log-for-all"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.sm } });
