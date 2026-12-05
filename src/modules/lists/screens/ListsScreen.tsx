// The Lists screen: the pinned tab, or /list from Home (one component, G13). D11 moves it onto ModuleScreen.
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { ModuleRootScreen } from '@/core/modules';
import { useUndo } from '@/ui';

import { ListsPanel } from '../components/ListsPanel';

export default function ListsScreen() {
  const { t } = useTranslation();
  const undo = useUndo(t('lists.undo'));

  return (
    <View style={styles.fill}>
      <ModuleRootScreen title={t('lists.name')} testID="lists-screen">
        <ListsPanel showUndo={undo.show} />
      </ModuleRootScreen>
      {undo.element}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
