// Phase 0 placeholder. Replaced by the auth/onboarding flow in Phase 3.
import { loadEnv } from '@/core/config/env';
import { useTranslation } from '@/core/i18n';
import { Card, Screen, Text } from '@/ui';

export default function PlaceholderScreen() {
  const { t } = useTranslation();
  const config = loadEnv();

  return (
    <Screen>
      <Text variant="title">{t('placeholder.title')}</Text>
      <Card>
        <Text>{t('placeholder.body')}</Text>
        <Text variant="caption" color="textMuted">
          {t('placeholder.configStatus', {
            status: config.ok ? t('placeholder.configOk') : t('placeholder.configMissing'),
          })}
        </Text>
      </Card>
    </Screen>
  );
}
