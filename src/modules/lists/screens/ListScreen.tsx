// One shared list (D11, ourfold-home.html "Lists"), on the shared ModuleScreen: its name and what's left ("4 to
// get"), an add field at the top that stays open (type, press return, type the next one), the open items in your
// own order (drag by the handle, or "Move up / down"), and the ticked ones below under "In the basket · 2" (shopping),
// "Done · 2" (to-do) or "Packed · 2" (packing). Shopping and to-do lists have Clear; packing keeps its ticks so you
// can unpack. Swipe right to tick, left to delete (or the screen reader's actions, G8). Undo for 6 seconds.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import {
  Button,
  EmptyState,
  GroupedList,
  Icon,
  IconButton,
  ModuleScreen,
  ReorderableList,
  Screen,
  Text,
  TextField,
  spacing,
  useUndoOffers,
} from '@/ui';

import { ListItemRow } from '../components/ListItemRow';
import { useListMembers } from '../components/members';
import { useListWrites, useList, useListItems, type FamilyList, type ListItem } from '../repo';

function RenameForm({ list, onDone }: { list: FamilyList; onDone: () => void }) {
  const { t } = useTranslation();
  const writes = useListWrites();
  const [name, setName] = useState(list.name);
  const save = async () => {
    if (name.trim().length > 0 && name.trim() !== list.name) await writes.renameList(list.id, name);
    onDone();
  };
  return (
    <View style={styles.addRow}>
      <View style={styles.fill}>
        <TextField
          label={t('lists.lists.name')}
          value={name}
          onChangeText={setName}
          maxLength={60}
          autoFocus
          onSubmitEditing={() => void save()}
          testID="list-name"
        />
      </View>
      <Button label={t('common.save')} variant="ghost" onPress={() => void save()} testID="list-name-save" />
    </View>
  );
}

export default function ListScreen() {
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { list, isLoading } = useList(id);
  const { open, checked } = useListItems(id);
  const writes = useListWrites();
  const { byId } = useListMembers();
  const undo = useUndoOffers({ undoLabel: t('lists.undo'), undoAvailable: t('common.undoAvailable') });
  const [text, setText] = useState('');
  const [renaming, setRenaming] = useState(false);

  if (!list) {
    return (
      <Screen edges={[]} testID="list-screen">
        {isLoading ? null : <EmptyState title={t('lists.list.notFound')} message="" />}
      </Screen>
    );
  }
  const kind = list.kind;

  // Clear the field before the write: letters typed right after Enter start the next item instead of joining the
  // last one, and a double Enter can't add it twice. The text comes back only if the write fails.
  const add = async () => {
    const value = text;
    if (value.trim().length === 0) return;
    setText('');
    try {
      await writes.addListItem(list.id, value);
    } catch (error) {
      setText((current) => (current === '' ? value : current));
      throw error;
    }
  };
  const toggle = async (item: ListItem) => {
    const wasChecked = item.checked_at !== null;
    await writes.setItemChecked(item.id, !wasChecked);
    undo.show(
      wasChecked
        ? t('lists.list.uncheckedToast', { text: item.text })
        : t(`lists.list.tickedToast.${kind}`, { text: item.text }),
      () => writes.setItemChecked(item.id, wasChecked),
    );
  };
  const remove = async (item: ListItem) => {
    await writes.deleteListItem(item.id);
    undo.show(t('lists.list.deletedToast', { text: item.text }), () => writes.restoreListItem(item.id));
  };
  const clear = async () => {
    const ids = await writes.clearChecked(checked);
    undo.show(t('lists.list.cleared', { count: ids.length }), () => writes.restoreListItems(ids));
  };
  const row = (item: ListItem) => (
    <ListItemRow
      item={item}
      kind={kind}
      addedBy={item.created_by ? (byId.get(item.created_by) ?? null) : null}
      onToggle={() => void toggle(item)}
      onDelete={() => void remove(item)}
    />
  );

  return (
    <ModuleScreen
      title={list.name}
      subtitle={t(`lists.left.${kind}`, { count: open.length })}
      isTabRoot={false}
      right={
        renaming ? null : (
          <Button
            label={t('lists.list.rename')}
            variant="ghost"
            onPress={() => setRenaming(true)}
            testID="list-rename"
          />
        )
      }
      overlay={undo.toast}
      edges={['bottom']}
      testID="list-screen"
    >
      {renaming ? <RenameForm list={list} onDone={() => setRenaming(false)} /> : null}
      <View style={styles.addRow}>
        <View style={styles.fill}>
          <TextField
            label={t('lists.list.addItem')}
            placeholder={t(`lists.list.addPlaceholder.${kind}`)}
            value={text}
            onChangeText={setText}
            maxLength={200}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={() => void add()}
            testID="item-text"
          />
        </View>
        <IconButton
          icon={<Icon name="plus" colorToken="primary" />}
          accessibilityLabel={t('lists.list.addTo', { name: list.name })}
          onPress={() => void add()}
          testID="item-add"
        />
      </View>
      {open.length === 0 && checked.length === 0 ? (
        <Text color="textMuted">{t('lists.list.empty')}</Text>
      ) : null}
      {open.length > 0 ? (
        <GroupedList testID="items">
          <ReorderableList
            items={open}
            renderItem={row}
            labels={(item) => ({
              handle: t('lists.list.reorder', { text: item.text }),
              moveUp: t('lists.list.moveUp'),
              moveDown: t('lists.list.moveDown'),
            })}
            onMove={(from, to) => void writes.moveListItem(open, from, to)}
            testID="items-order"
          />
        </GroupedList>
      ) : checked.length > 0 ? (
        <Text color="textMuted">{t('lists.list.allDone')}</Text>
      ) : null}
      {checked.length > 0 ? (
        <GroupedList
          label={t(`lists.list.tickedHeader.${kind}`, { count: checked.length })}
          {...(kind === 'packing'
            ? {}
            : {
                action: {
                  label: t('common.clear'),
                  accessibilityLabel: t('lists.list.clearLabel', { count: checked.length }),
                  onPress: () => void clear(),
                },
              })}
          testID="items-checked"
        >
          {checked.map((item) => (
            <View key={item.id}>{row(item)}</View>
          ))}
        </GroupedList>
      ) : null}
    </ModuleScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
});
