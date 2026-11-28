// Phase 3 has only the Family tab; Phase 4 builds the adaptive 5-tab shell here.
import { Tabs } from 'expo-router';

import { SyncStatusBadge } from '@/core/db/SyncStatusBadge';
import { useTranslation } from '@/core/i18n';

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs>
      <Tabs.Screen
        name="family"
        options={{
          title: t('tabs.family'),
          tabBarAccessibilityLabel: t('tabs.family'),
          headerRight: () => <SyncStatusBadge />,
        }}
      />
    </Tabs>
  );
}
