// The Chores screen: the pinned tab, or /chore from Home (one component, G13). D11 moves it onto ModuleScreen.
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { ModuleRootScreen } from '@/core/modules';
import { useUndo } from '@/ui';

import { ChoresPanel } from '../components/ChoresPanel';

export default function ChoresScreen() {
  const { t } = useTranslation();
  const undo = useUndo(t('chores.undo'));

  return (
    <View style={styles.fill}>
      <ModuleRootScreen title={t('chores.name')} testID="chores-screen">
        <ChoresPanel showUndo={undo.show} />
      </ModuleRootScreen>
      {undo.element}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
