// Settings › Family › Leave this family (D12, ourfold-settings.html "leave"): what happens, in plain words, then
// leave_family on the server (online only). Your logs stay for the family as "a former member", your open chores
// become "for anyone", your private data stays with your account. The last owner hands over to the other adult
// on the server; when the app sees you have no family any more, the root guard opens onboarding.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { familyErrorKey } from '@/core/family/errors';
import { getFamilyApi } from '@/core/family/repo';
import { Banner, Button, Card, ModuleScreen, Text, spacing } from '@/ui';

import { useIsOnline, useSettingsFamily } from '../useSettingsFamily';

export default function LeaveScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const online = useIsOnline();
  const { family, others } = useSettingsFamily();
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const next = others[0]?.display_name;

  const leave = async () => {
    if (!family) return;
    setBusy(true);
    setErrorKey(null);
    try {
      await getFamilyApi().leaveFamily(family.id);
    } catch (error) {
      setErrorKey(familyErrorKey(error));
      setBusy(false);
    }
  };

  return (
    <ModuleScreen title={t('settings.leave.title')} isTabRoot={false} edges={['bottom']} testID="leave-screen">
      <Card>
        <Text>{t('settings.leave.body')}</Text>
        {family?.role === 'owner' && next ? <Text>{t('settings.leave.owner', { name: next })}</Text> : null}
        <Text color="textMuted">{t('settings.leave.again')}</Text>
      </Card>
      <View style={styles.actions}>
        <Button
          label={online ? t('settings.leave.confirm') : t('settings.needsConnection')}
          variant="danger"
          onPress={() => void leave()}
          disabled={!online || busy}
          testID="leave-confirm"
        />
        <Button label={t('settings.leave.stay')} variant="secondary" onPress={() => router.back()} testID="leave-stay" />
      </View>
      {errorKey ? <Banner tone="error" message={t(errorKey)} /> : null}
    </ModuleScreen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
});
