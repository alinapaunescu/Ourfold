// The Home tab (shown only while Household is on): Chores · Lists, with one undo toast for both.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Screen, SegmentedControl } from '@/ui';

import { ChoresPanel } from '../components/ChoresPanel';
import { ListsPanel } from '../components/ListsPanel';
import { useUndo } from '../components/useUndo';

type Segment = 'chores' | 'lists';

export default function HomeScreen() {
  const { t } = useTranslation();
  const [segment, setSegment] = useState<Segment>('chores');
  const undo = useUndo();

  return (
    <View style={styles.fill}>
      <Screen edges={[]} testID="home-screen">
        <SegmentedControl
          segments={[
            { value: 'chores', label: t('household.segments.chores') },
            { value: 'lists', label: t('household.segments.lists') },
          ]}
          value={segment}
          onChange={setSegment}
          testID="home-segments"
        />
        {segment === 'chores' ? <ChoresPanel showUndo={undo.show} /> : <ListsPanel showUndo={undo.show} />}
      </Screen>
      {undo.element}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
