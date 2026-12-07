// Settings › Help and about (D12, ourfold-settings.html "about"): the disclaimer in full, the privacy policy and
// terms (placeholder links until Phase 14, manual_tasks.md) and the app version.
import Constants from 'expo-constants';
import { Linking } from 'react-native';

import { PRIVACY_POLICY_URL, TERMS_URL } from '@/core/config/links';
import { useTranslation } from '@/core/i18n';
import { Card, GroupedList, ListRow, ModuleScreen, Text } from '@/ui';

export default function AboutScreen() {
  const { t } = useTranslation();
  const version = Constants.expoConfig?.version ?? '';
  return (
    <ModuleScreen title={t('settings.about.title')} isTabRoot={false} edges={['bottom']} testID="about-settings">
      <Card>
        <Text variant="heading">{t('settings.about.disclaimerTitle')}</Text>
        <Text>{t('settings.about.disclaimer')}</Text>
      </Card>
      <GroupedList>
        <ListRow
          title={t('settings.about.privacy')}
          icon="doc"
          onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
          testID="about-privacy"
        />
        <ListRow
          title={t('settings.about.terms')}
          icon="doc"
          onPress={() => void Linking.openURL(TERMS_URL)}
          testID="about-terms"
        />
      </GroupedList>
      <Text variant="caption" color="textMuted" testID="about-version">
        {t('settings.about.version', { version })}
      </Text>
    </ModuleScreen>
  );
}
