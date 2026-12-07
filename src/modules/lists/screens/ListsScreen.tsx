// The Lists screen (D11, ourfold-home.html "Lists"): the pinned tab, or /list from Home (one component, G13), on the
// shared ModuleScreen. "Shared with Alex", then the family's lists grouped by kind (Shopping · To-do · Packing),
// each with what's left ("4 to get", "2 of 6 packed"). Drag a list by its handle (or "Move up / down"), swipe left
// (or the screen reader's "Delete") to delete with Undo, and "New list" at the end: name it, pick the kind.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useIsTabRoot, useModuleContext } from '@/core/modules';
import {
  Button,
  Card,
  EmptyState,
  GroupedList,
  ListRow,
  ModuleScreen,
  ReorderableList,
  SegmentedControl,
  SwipeableRow,
  TextField,
  spacing,
  swipeAccessibility,
  useTheme,
  useUndoOffers,
} from '@/ui';

import { LIST_ICONS, useListCountLine, useSharedLine } from '../components/listText';
import {
  LIST_KIND_ORDER,
  LIST_KINDS,
  useListWrites,
  useLists,
  type FamilyList,
  type ListKind,
} from '../repo';

function NewListForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const writes = useListWrites();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ListKind>('shopping');
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    if (name.trim().length === 0) {
      setError(t('lists.lists.nameRequired'));
      return;
    }
    const id = await writes.createList(name, kind);
    onClose();
    router.push(`/list/${id}` as Href);
  };

  return (
    <Card testID="new-list">
      <TextField
        label={t('lists.lists.name')}
        value={name}
        onChangeText={(value) => {
          setName(value);
          if (error) setError(null);
        }}
        error={error}
        maxLength={60}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void create()}
        testID="new-list-name"
      />
      <SegmentedControl
        segments={LIST_KINDS.map((value) => ({ value, label: t(`lists.lists.kinds.${value}`) }))}
        value={kind}
        onChange={setKind}
        testID="new-list-kind"
      />
      <View style={styles.actions}>
        <Button label={t('common.cancel')} variant="ghost" onPress={onClose} testID="new-list-cancel" />
        <View style={styles.fill}>
          <Button label={t('lists.lists.create')} onPress={() => void create()} testID="new-list-create" />
        </View>
      </View>
    </Card>
  );
}

function ListLine({ list, onDelete }: { list: FamilyList; onDelete: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const countLine = useListCountLine();
  const remove = { label: t('lists.lists.swipeDelete'), onAction: onDelete, colorToken: 'danger' as const };
  return (
    <SwipeableRow endAction={remove} testID={`list-${list.id}`}>
      <View style={{ backgroundColor: colors.surface }}>
        <ListRow
          title={list.name}
          subtitle={countLine(list)}
          icon={LIST_ICONS[list.kind]}
          accessibilityLabel={t('lists.lists.open', { name: list.name })}
          accessibilityHint={`${t(`lists.lists.kinds.${list.kind}`)}, ${countLine(list)}`}
          {...swipeAccessibility([remove])}
          onPress={() => router.push(`/list/${list.id}` as Href)}
          testID={`list-open-${list.id}`}
        />
      </View>
    </SwipeableRow>
  );
}

export default function ListsScreen() {
  const { t } = useTranslation();
  const isTabRoot = useIsTabRoot();
  const { familyId } = useModuleContext();
  const { rows, isLoading } = useLists(familyId);
  const writes = useListWrites();
  const shared = useSharedLine();
  const [adding, setAdding] = useState(false);
  const undo = useUndoOffers({ undoLabel: t('lists.undo'), undoAvailable: t('common.undoAvailable') });

  const remove = async (list: FamilyList) => {
    await writes.deleteList(list.id);
    undo.show(t('lists.lists.deletedToast', { name: list.name }), () => writes.restoreList(list.id));
  };

  const groups = LIST_KIND_ORDER.map((kind) => ({ kind, lists: rows.filter((list) => list.kind === kind) })).filter(
    (group) => group.lists.length > 0,
  );

  return (
    <ModuleScreen
      title={t('lists.name')}
      {...(shared ? { subtitle: shared } : {})}
      isTabRoot={isTabRoot}
      overlay={undo.toast}
      edges={isTabRoot ? ['top'] : ['bottom']}
      testID="lists-screen"
    >
      {!isLoading && rows.length === 0 && !adding ? (
        <EmptyState
          icon="lists"
          title={t('lists.lists.emptyTitle')}
          message={t('lists.lists.emptyBody')}
          testID="lists-empty"
        />
      ) : null}
      {groups.map(({ kind, lists }) => (
        <GroupedList key={kind} label={t(`lists.lists.groups.${kind}`)} testID={`lists-${kind}`}>
          <ReorderableList
            items={lists}
            renderItem={(list) => <ListLine list={list} onDelete={() => void remove(list)} />}
            labels={(list) => ({
              handle: t('lists.list.reorder', { text: list.name }),
              moveUp: t('lists.list.moveUp'),
              moveDown: t('lists.list.moveDown'),
            })}
            onMove={(from, to) => void writes.moveList(lists, from, to)}
            testID={`lists-order-${kind}`}
          />
        </GroupedList>
      ))}
      {adding ? (
        <NewListForm onClose={() => setAdding(false)} />
      ) : (
        <Button
          label={t('lists.lists.newList')}
          variant="secondary"
          onPress={() => setAdding(true)}
          testID="new-list-open"
        />
      )}
    </ModuleScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
