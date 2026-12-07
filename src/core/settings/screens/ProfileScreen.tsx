// Settings › You (D12, ourfold-settings.html "profile"): your name, your colour (six swatches; the partner's is
// locked with their name under it) and how you sign in. Name and colour save on this phone at once and sync.
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { listSignInMethods, useAccountEmail, type SignInMethod } from '@/core/auth';
import { useTranslation } from '@/core/i18n';
import { useFamilyWrites } from '@/core/family/repo';
import { useColorNames } from '@/core/family/screens/useColorNames';
import {
  ColorSwatches,
  GroupedList,
  ListRow,
  ModuleScreen,
  Text,
  TextField,
  memberColors,
  spacing,
} from '@/ui';

import { takenColors } from '../colors';
import { useSettingsFamily } from '../useSettingsFamily';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const email = useAccountEmail();
  const { userId, me, members } = useSettingsFamily();
  const writes = useFamilyWrites(userId);
  const colorNames = useColorNames();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [methods, setMethods] = useState<SignInMethod[] | null>(null);

  useEffect(() => {
    let active = true;
    void listSignInMethods().then((found) => {
      if (active) setMethods(found);
    });
    return () => {
      active = false;
    };
  }, []);

  const shownName = name ?? me?.display_name ?? '';
  const color = me?.color ?? memberColors[0];
  const taken = takenColors(members, userId);

  const saveName = async () => {
    if (name === null || name.trim() === (me?.display_name ?? '')) return;
    if (name.trim().length === 0) {
      setError(t('settings.you.nameRequired'));
      return;
    }
    await writes.updateMyName(name);
    setName(null);
  };

  const how =
    methods === null
      ? t('common.loading')
      : methods.map((method) => t(`account.method.${method}`)).join(' · ');

  return (
    <ModuleScreen title={t('settings.you.title')} isTabRoot={false} edges={['bottom']} testID="profile-screen">
      <TextField
        label={t('settings.you.nameLabel')}
        value={shownName}
        onChangeText={(value) => {
          setName(value);
          if (error) setError(null);
        }}
        onBlur={() => void saveName()}
        onSubmitEditing={() => void saveName()}
        returnKeyType="done"
        maxLength={50}
        autoComplete="name"
        error={error}
        testID="profile-name"
      />
      <View style={styles.block}>
        <Text variant="label">{t('settings.you.colorLabel')}</Text>
        <ColorSwatches
          label={t('settings.you.colorLabel')}
          value={color}
          onChange={(picked) => void writes.updateMyColor(me?.id ?? null, picked)}
          colorNames={colorNames}
          taken={taken}
          takenLabel={(colorName, owner) => t('settings.you.takenLabel', { color: colorName, name: owner })}
        />
        <Text variant="caption" color="textMuted">
          {t('settings.you.colorHint')}
        </Text>
      </View>
      <GroupedList label={t('settings.you.signingIn')}>
        {email ? <ListRow title={t('settings.you.email')} subtitle={email} testID="profile-email" /> : null}
        <ListRow
          title={t('settings.you.methods')}
          subtitle={how}
          onPress={() => router.push('/settings/account' as Href)}
          testID="profile-methods"
        />
      </GroupedList>
    </ModuleScreen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
});
