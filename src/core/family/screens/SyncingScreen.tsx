// Shown after sign-in until the first download finishes, because until then we can't tell whether the user
// already belongs to a family.
import { useTranslation } from '@/core/i18n';
import { signOut } from '@/core/auth';
import { useStatus } from '@/core/db';
import { Button, LoadingView, Screen } from '@/ui';

export default function SyncingScreen() {
  const { t } = useTranslation();
  const status = useStatus();
  const offline = !status.connected && !status.connecting;

  return (
    <Screen scroll={false}>
      <LoadingView
        label={t('common.loading')}
        message={t('syncing.title')}
        detail={offline ? t('syncing.offline') : t('syncing.detail')}
      />
      <Button label={t('family.signOut')} variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
