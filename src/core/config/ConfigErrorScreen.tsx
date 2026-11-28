// Fail-fast screen when .env.local is incomplete (Phase 0 task 11). Lists variable names, never values.
import { useTranslation } from '@/core/i18n';
import { Card, Screen, Text } from '@/ui';

export function ConfigErrorScreen({ missing }: { missing: readonly string[] }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text variant="title">{t('configError.title')}</Text>
      <Text color="textMuted">{t('configError.body')}</Text>
      <Card>
        {missing.map((name) => (
          <Text key={name} variant="label" selectable>
            {name}
          </Text>
        ))}
      </Card>
    </Screen>
  );
}
