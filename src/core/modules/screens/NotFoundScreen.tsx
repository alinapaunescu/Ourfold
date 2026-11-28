import { useRouter } from 'expo-router';

import { useTranslation } from '@/core/i18n';
import { EmptyState, Screen } from '@/ui';

export default function NotFoundScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen scroll={false}>
      <EmptyState
        title={t('notFound.title')}
        message={t('notFound.message')}
        action={{ label: t('notFound.goHome'), onPress: () => router.replace('/') }}
      />
    </Screen>
  );
}
