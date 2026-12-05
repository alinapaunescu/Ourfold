// The adaptive 5-tab shell (§5, tech_stack §3.4): Today · Calendar · Track · Home · Family. Every tab is always
// declared; Track and Home are hidden with `href: null` (never by leaving the screen out, which breaks the
// navigation state). Track takes the module's name and icon when exactly one module has a Track panel.
import { Tabs } from 'expo-router';

import { SyncStatusBadge } from '@/core/db/SyncStatusBadge';
import { useTranslation } from '@/core/i18n';
import { Icon, useTheme, type IconName } from '@/ui';

import { useTrackHubPlan } from '../components/TrackHub';
import { useEnabledModules } from '../context';
import { showHomeTab } from '../surfaces';
import { QuickLogButton } from './QuickLogSheet';

// The selected tab's icon is filled, the others outlined (D2). The colours match the tint colours below; the
// tokens are used because the tab bar types its colour as ColorValue and the icons take a plain string.
function tabIcon(name: IconName) {
  function TabIcon({ focused }: { focused: boolean }) {
    return (
      <Icon name={name} colorToken={focused ? 'primary' : 'textMuted'} weight={focused ? 'fill' : 'regular'} />
    );
  }
  return TabIcon;
}

export default function AppTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const enabled = useEnabledModules();
  const track = useTrackHubPlan();

  const trackTitle = track.kind === 'single' ? t(track.manifest.nameKey) : t('tabs.track');
  const trackIcon: IconName = track.kind === 'single' ? track.manifest.icon : 'track';
  const hidden = { href: null };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerRight: () => <QuickLogButton />,
      }}
    >
      <Tabs.Screen
        name="today"
        options={{
          title: t('tabs.today'),
          tabBarAccessibilityLabel: t('tabs.today'),
          tabBarIcon: tabIcon('today'),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: t('tabs.calendar'),
          tabBarAccessibilityLabel: t('tabs.calendar'),
          tabBarIcon: tabIcon('calendar'),
        }}
      />
      <Tabs.Screen
        name="track"
        options={{
          title: trackTitle,
          tabBarAccessibilityLabel: trackTitle,
          tabBarIcon: tabIcon(trackIcon),
          ...(track.kind === 'none' ? hidden : {}),
        }}
      />
      <Tabs.Screen
        name="home"
        options={{
          title: t('tabs.home'),
          tabBarAccessibilityLabel: t('tabs.home'),
          tabBarIcon: tabIcon('home'),
          ...(showHomeTab(enabled) ? {} : hidden),
        }}
      />
      <Tabs.Screen
        name="family"
        options={{
          title: t('tabs.family'),
          tabBarAccessibilityLabel: t('tabs.family'),
          tabBarIcon: tabIcon('family'),
          headerRight: () => <SyncStatusBadge />,
        }}
      />
    </Tabs>
  );
}
