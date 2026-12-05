// Home tab → Lists: the family's lists (drag to reorder, swipe left to delete with undo) and a form for a new one.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useModuleContext } from '@/core/modules';
import {
  Button,
  Card,
  EmptyState,
  ReorderableList,
  SegmentedControl,
  SwipeableRow,
  Text,
  TextField,
  minTouchTarget,
  spacing,
  swipeAccessibility,
  useTheme,
} from '@/ui';

import { LIST_KINDS, useListWrites, useLists, type FamilyList, type ListKind } from '../repo';

export interface ListsPanelProps {
  showUndo: (message: string, undo: () => Promise<void>) => void;
}

function NewListForm() {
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
    setName('');
    setError(null);
    router.push(`/list/${id}` as Href);
  };

  return (
    <Card testID="new-list">
      <Text variant="heading">{t('lists.lists.newList')}</Text>
      <TextField
        label={t('lists.lists.name')}
        value={name}
        onChangeText={setName}
        error={error}
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={() => void create()}
        testID="new-list-name"
      />
      <Text variant="label">{t('lists.lists.kind')}</Text>
      <SegmentedControl
        segments={LIST_KINDS.map((value) => ({ value, label: t(`lists.lists.kinds.${value}`) }))}
        value={kind}
        onChange={setKind}
        testID="new-list-kind"
      />
      <Button label={t('lists.lists.create')} onPress={() => void create()} testID="new-list-create" />
    </Card>
  );
}

function ListRow({ list, onDelete }: { list: FamilyList; onDelete: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const remove = { label: t('lists.lists.swipeDelete'), onAction: onDelete, colorToken: 'danger' as const };
  const count =
    list.open_count === 0 ? t('lists.lists.allDone') : t('lists.lists.openCount', { count: list.open_count });
  return (
    <SwipeableRow endAction={remove} testID={`list-${list.id}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('lists.lists.open', { name: list.name })}
        accessibilityHint={`${t(`lists.lists.kinds.${list.kind}`)} · ${count}`}
        {...swipeAccessibility([remove])}
        onPress={() => router.push(`/list/${list.id}` as Href)}
        testID={`list-open-${list.id}`}
        style={[styles.listRow, { backgroundColor: colors.surface }]}
      >
        <Text variant="label">{list.name}</Text>
        <Text variant="caption" color="textMuted">
          {t(`lists.lists.kinds.${list.kind}`)} · {count}
        </Text>
      </Pressable>
    </SwipeableRow>
  );
}

export function ListsPanel({ showUndo }: ListsPanelProps) {
  const { t } = useTranslation();
  const { familyId } = useModuleContext();
  const { rows, isLoading } = useLists(familyId);
  const writes = useListWrites();

  const remove = async (list: FamilyList) => {
    await writes.deleteList(list.id);
    showUndo(t('lists.lists.deletedToast', { name: list.name }), () => writes.restoreList(list.id));
  };

  return (
    <>
      {!isLoading && rows.length === 0 ? (
        <EmptyState title={t('lists.lists.emptyTitle')} message={t('lists.lists.emptyBody')} />
      ) : (
        <Card>
          <ReorderableList
            items={rows}
            renderItem={(list) => <ListRow list={list} onDelete={() => void remove(list)} />}
            labels={(list) => ({
              handle: t('lists.list.reorder', { text: list.name }),
              moveUp: t('lists.list.moveUp'),
              moveDown: t('lists.list.moveDown'),
            })}
            onMove={(from, to) => void writes.moveList(rows, from, to)}
            testID="lists"
          />
        </Card>
      )}
      <NewListForm />
    </>
  );
}

const styles = StyleSheet.create({
  listRow: { minHeight: minTouchTarget, justifyContent: 'center', paddingVertical: spacing.sm, gap: spacing.xxs },
});
