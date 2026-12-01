// Child switcher (Phase 7 task 8): only when more than one baby is tracked. "Log for both" (twins) makes the quick
// buttons log once per baby.
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { ChoiceChips, ToggleRow, spacing } from '@/ui';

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
      <ChoiceChips
        label={t('infant.children.label')}
        choices={children.map((child) => ({ value: child.id, label: child.name }))}
        selected={[selected.id]}
        onToggle={select}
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
