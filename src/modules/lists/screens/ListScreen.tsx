// One shared list: add items, check them (swipe right or tap), delete (swipe left), drag to reorder; undo for
// every change. Checked items move to a "Done" section below.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Button, Card, EmptyState, ReorderableList, Screen, Text, TextField, spacing, useUndo } from '@/ui';

import { ListItemRow } from '../components/ListItemRow';
import { useListWrites, useList, useListItems, type FamilyList, type ListItem } from '../repo';

function Title({ list }: { list: FamilyList }) {
  const { t } = useTranslation();
  const writes = useListWrites();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(list.name);

  if (!editing) {
    return (
      <View style={styles.titleRow}>
        <Text variant="title" style={styles.fill}>
          {list.name}
        </Text>
        <Button
          label={t('lists.list.rename')}
          variant="ghost"
          onPress={() => {
            setName(list.name);
            setEditing(true);
          }}
          testID="list-rename"
        />
      </View>
    );
  }
  const save = async () => {
    if (name.trim().length > 0 && name.trim() !== list.name) await writes.renameList(list.id, name);
    setEditing(false);
  };
  return (
    <View style={styles.titleRow}>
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
  const undo = useUndo(t('lists.undo'));
  const [text, setText] = useState('');

  if (!list) {
    return (
      <Screen edges={[]} testID="list-screen">
        {isLoading ? null : <EmptyState title={t('lists.list.notFound')} message="" />}
      </Screen>
    );
  }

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
      t(wasChecked ? 'lists.list.uncheckedToast' : 'lists.list.checkedToast', { text: item.text }),
      () => writes.setItemChecked(item.id, wasChecked),
    );
  };
  const remove = async (item: ListItem) => {
    await writes.deleteListItem(item.id);
    undo.show(t('lists.list.deletedToast', { text: item.text }), () => writes.restoreListItem(item.id));
  };
  const row = (item: ListItem) => (
    <ListItemRow item={item} onToggle={() => void toggle(item)} onDelete={() => void remove(item)} />
  );

  return (
    <View style={styles.fill}>
      <Screen edges={['bottom']} testID="list-screen">
        <Title list={list} />
        <View style={styles.addRow}>
          <View style={styles.fill}>
            <TextField
              label={t('lists.list.addItem')}
              placeholder={t('lists.list.addPlaceholder')}
              value={text}
              onChangeText={setText}
              maxLength={200}
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={() => void add()}
              testID="item-text"
            />
          </View>
          <Button label={t('lists.list.add')} onPress={() => void add()} testID="item-add" />
        </View>
        {open.length === 0 && checked.length === 0 ? (
          <Text color="textMuted">{t('lists.list.empty')}</Text>
        ) : null}
        {open.length > 0 ? (
          <Card>
            <ReorderableList
              items={open}
              renderItem={row}
              labels={(item) => ({
                handle: t('lists.list.reorder', { text: item.text }),
                moveUp: t('lists.list.moveUp'),
                moveDown: t('lists.list.moveDown'),
              })}
              onMove={(from, to) => void writes.moveListItem(open, from, to)}
              testID="items"
            />
          </Card>
        ) : null}
        {checked.length > 0 ? (
          <Card testID="items-checked">
            <Text variant="label" color="textMuted">
              {t('lists.list.checkedHeader', { count: checked.length })}
            </Text>
            {checked.map((item) => (
              <View key={item.id}>{row(item)}</View>
            ))}
          </Card>
        ) : null}
      </Screen>
      {undo.element}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
});
