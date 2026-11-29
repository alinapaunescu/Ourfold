// The Home tab: shown only while Household is on. The Household module (Phase 5) replaces this placeholder
// with its chores and lists.
import { useTranslation } from '@/core/i18n';
import { EmptyState, Screen } from '@/ui';

export default function HomeScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={[]} testID="home-screen">
      <EmptyState title={t('home.emptyTitle')} message={t('home.emptyBody')} />
    </Screen>
  );
}
