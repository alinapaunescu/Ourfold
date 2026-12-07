// Settings › Privacy and security (D12, ourfold-settings.html "privacy"): the promise card. App lock arrives in
// D13; what Ourfold stores, permissions, download and delete come with Phase 14, so their rows stay hidden (G10).
import { useTranslation } from '@/core/i18n';
import { Card, Icon, ModuleScreen, Text } from '@/ui';

export default function PrivacyScreen() {
  const { t } = useTranslation();
  return (
    <ModuleScreen title={t('settings.privacy.title')} isTabRoot={false} edges={['bottom']} testID="privacy-settings">
      <Card variant="quiet">
        <Icon name="shield" colorToken="primary" />
        <Text>{t('settings.privacy.promise')}</Text>
      </Card>
      <Text variant="caption" color="textMuted">
        {t('settings.privacy.lockLater')}
      </Text>
    </ModuleScreen>
  );
}
