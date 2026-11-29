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

import { LIST_KINDS, useHouseholdWrites, useLists, type FamilyList, type ListKind } from '../repo';

export interface ListsPanelProps {
  showUndo: (message: string, undo: () => Promise<void>) => void;
}

function NewListForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const writes = useHouseholdWrites();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ListKind>('shopping');
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    if (name.trim().length === 0) {
      setError(t('household.lists.nameRequired'));
      return;
    }
    const id = await writes.createList(name, kind);
    setName('');
    setError(null);
    router.push(`/household/list/${id}` as Href);
  };

  return (
    <Card testID="new-list">
      <Text variant="heading">{t('household.lists.newList')}</Text>
      <TextField
        label={t('household.lists.name')}
        value={name}
        onChangeText={setName}
        error={error}
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={() => void create()}
        testID="new-list-name"
      />
      <Text variant="label">{t('household.lists.kind')}</Text>
      <SegmentedControl
        segments={LIST_KINDS.map((value) => ({ value, label: t(`household.lists.kinds.${value}`) }))}
        value={kind}
        onChange={setKind}
        testID="new-list-kind"
      />
      <Button label={t('household.lists.create')} onPress={() => void create()} testID="new-list-create" />
    </Card>
  );
}

function ListRow({ list, onDelete }: { list: FamilyList; onDelete: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const remove = { label: t('household.lists.swipeDelete'), onAction: onDelete, colorToken: 'danger' as const };
  const count =
    list.open_count === 0 ? t('household.lists.allDone') : t('household.lists.openCount', { count: list.open_count });
  return (
    <SwipeableRow endAction={remove} testID={`list-${list.id}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('household.lists.open', { name: list.name })}
        accessibilityHint={`${t(`household.lists.kinds.${list.kind}`)} · ${count}`}
        {...swipeAccessibility([remove])}
        onPress={() => router.push(`/household/list/${list.id}` as Href)}
        testID={`list-open-${list.id}`}
        style={[styles.listRow, { backgroundColor: colors.surface }]}
      >
        <Text variant="label">{list.name}</Text>
        <Text variant="caption" color="textMuted">
          {t(`household.lists.kinds.${list.kind}`)} · {count}
        </Text>
      </Pressable>
    </SwipeableRow>
  );
}

export function ListsPanel({ showUndo }: ListsPanelProps) {
  const { t } = useTranslation();
  const { familyId } = useModuleContext();
  const { rows, isLoading } = useLists(familyId);
  const writes = useHouseholdWrites();

  const remove = async (list: FamilyList) => {
    await writes.deleteList(list.id);
    showUndo(t('household.lists.deletedToast', { name: list.name }), () => writes.restoreList(list.id));
  };

  return (
    <>
      {!isLoading && rows.length === 0 ? (
        <EmptyState title={t('household.lists.emptyTitle')} message={t('household.lists.emptyBody')} />
      ) : (
        <Card>
          <ReorderableList
            items={rows}
            renderItem={(list) => <ListRow list={list} onDelete={() => void remove(list)} />}
            labels={(list) => ({
              handle: t('household.list.reorder', { text: list.name }),
              moveUp: t('household.list.moveUp'),
              moveDown: t('household.list.moveDown'),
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
