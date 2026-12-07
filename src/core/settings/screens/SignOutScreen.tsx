// Sign out with logs still on this phone (D12): "3 logs haven't reached the family yet." Waiting signs out by
// itself once the upload queue is empty (PowerSync's getUploadQueueStats, read by usePendingUploads); "Sign out
// anyway" loses them, because signing out clears the local database.
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';

import { signOut } from '@/core/auth';
import { usePendingUploads } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { Button, Card, ModuleScreen, Text, spacing } from '@/ui';

export default function SignOutScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const pending = usePendingUploads();
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (waiting && pending === 0) void signOut();
  }, [waiting, pending]);

  return (
    <ModuleScreen title={t('settings.signOut.title')} isTabRoot={false} edges={['bottom']} testID="sign-out-screen">
      <Card>
        <Text variant="heading" accessibilityLiveRegion="polite" testID="sign-out-pending">
          {pending === 0 ? t('settings.signOut.done') : t('settings.signOut.pending', { count: pending })}
        </Text>
        <Text color="textMuted">{waiting ? t('settings.signOut.waiting') : t('settings.signOut.pendingHint')}</Text>
      </Card>
      <View style={styles.actions}>
        <Button
          label={t('settings.signOut.wait')}
          onPress={() => setWaiting(true)}
          disabled={waiting}
          testID="sign-out-wait"
        />
        <Button
          label={t('settings.signOut.anyway')}
          variant="secondary"
          onPress={() => void signOut()}
          testID="sign-out-anyway"
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => router.back()} testID="sign-out-cancel" />
      </View>
    </ModuleScreen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
});
