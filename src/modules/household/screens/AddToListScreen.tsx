// Quick-Log "Add to list": pick a list, type, Add. The field stays open for the next item.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { useModuleContext } from '@/core/modules';
import { Button, ChoiceChips, EmptyState, Screen, Text, TextField } from '@/ui';

import { useHouseholdWrites, useLists } from '../repo';

export default function AddToListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { familyId } = useModuleContext();
  const { rows, isLoading } = useLists(familyId);
  const writes = useHouseholdWrites();
  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [added, setAdded] = useState<string | null>(null);

  if (!isLoading && rows.length === 0) {
    return (
      <Screen edges={[]} testID="add-to-list">
        <EmptyState title={t('household.addToList.title')} message={t('household.addToList.noLists')} />
        <Button
          label={t('household.addToList.makeList')}
          onPress={() => router.replace('/home' as Href)}
          testID="add-to-list-make"
        />
      </Screen>
    );
  }

  const fallback = rows.find((list) => list.kind === 'shopping') ?? rows[0];
  const list = rows.find((l) => l.id === picked) ?? fallback;

  // Clear the field before the write (see ListScreen): typing straight on starts the next item.
  const add = async () => {
    const value = text;
    if (!list || value.trim().length === 0) return;
    setText('');
    try {
      await writes.addListItem(list.id, value);
    } catch (error) {
      setText((current) => (current === '' ? value : current));
      throw error;
    }
    setAdded(t('household.addToList.added', { name: list.name }));
  };

  return (
    <Screen edges={['bottom']} testID="add-to-list">
      <Text variant="title">{t('household.addToList.title')}</Text>
      <ChoiceChips
        label={t('household.addToList.pick')}
        choices={rows.map((l) => ({ value: l.id, label: l.name }))}
        selected={list ? [list.id] : []}
        onToggle={setPicked}
        testID="add-to-list-lists"
      />
      <TextField
        label={t('household.list.addItem')}
        placeholder={t('household.list.addPlaceholder')}
        value={text}
        onChangeText={(value) => {
          setText(value);
          setAdded(null);
        }}
        maxLength={200}
        autoFocus
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={() => void add()}
        testID="add-to-list-text"
      />
      <Button label={t('household.list.add')} onPress={() => void add()} testID="add-to-list-add" />
      {added ? (
        <Text color="primary" accessibilityLiveRegion="polite">
          {added}
        </Text>
      ) : null}
    </Screen>
  );
}
