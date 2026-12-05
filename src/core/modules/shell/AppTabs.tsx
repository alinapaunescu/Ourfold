// The tab bar (D4, ADR 010): Home · Calendar · Today · [one pinned module] · Settings, at most five tabs. Every tab
// is always declared, in this fixed order; the module tabs are hidden with `href: null` unless this person pinned
// that module and it's on (leaving a screen out breaks the navigation state). The app opens on Today (the anchor).
// Screens draw their own header (ScreenHeader), so the tab navigator shows none. If the open pinned tab's module is
// switched off, the layout moves to Home with one quiet line (useLeaveTurnedOffTab). While Today is open at night
// (22:00–06:00) the tab bar takes the night colours too, so nothing white is left on screen (D5, G5).
import { Tabs, usePathname } from 'expo-router';

import { useTranslation } from '@/core/i18n';
import { Icon, NightTheme, palette, useTheme, type IconName } from '@/ui';

import { useModules } from '../context';
import { tabName, usePinning } from '../pinning';
import { useDayPart } from '../useNow';
import { useLeaveTurnedOffTab } from './pinnedTab';

/** Expo Router reads this from the (tabs) layout: Today is the tab under any deep link (router settings). */
export const unstable_settings = { anchor: 'today' };

/** The pinnable module tabs, in the order they are declared (one shows at most). */
export const PINNABLE_TABS = ['baby', 'chores', 'lists'] as const;

// The selected tab's icon is filled, the others outlined (D2). The colours match the tint colours below; the
// tokens are used because the tab bar types its colour as ColorValue and the icons take a plain string.
function tabIcon(name: IconName) {
  function TabIcon({ focused }: { focused: boolean }) {
    return (
      <Icon
        name={name}
        colorToken={focused ? 'primary' : 'textMuted'}
        weight={focused ? 'fill' : 'regular'}
      />
    );
  }
  return TabIcon;
}

export default function AppTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { registry, ctx } = useModules();
  const { tab } = usePinning();
  const pathname = usePathname();
  const night = useDayPart(ctx.timeZone) === 'night' && pathname === '/today';
  const bar = night ? palette.night : colors;
  useLeaveTurnedOffTab();

  const fixed = (name: string, title: string, icon: IconName) => (
    <Tabs.Screen
      key={name}
      name={name}
      options={{ title, tabBarAccessibilityLabel: title, tabBarIcon: tabIcon(icon) }}
    />
  );

  const pinnable = (name: (typeof PINNABLE_TABS)[number]) => {
    const manifest = registry.find((m) => tabName(m) === name);
    const title = manifest ? t(manifest.nameKey) : name;
    const shown = tab !== null && manifest !== undefined && tab.id === manifest.id;
    return (
      <Tabs.Screen
        key={name}
        name={name}
        options={{
          title,
          tabBarAccessibilityLabel: title,
          tabBarIcon: tabIcon(manifest?.icon ?? 'home'),
          ...(shown ? {} : { href: null }),
        }}
      />
    );
  };

  return (
    <NightTheme on={night}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: bar.primary,
          tabBarInactiveTintColor: bar.textMuted,
          ...(night
            ? { tabBarStyle: { backgroundColor: bar.background, borderTopColor: bar.border } }
            : {}),
        }}
      >
        {fixed('home', t('tabs.home'), 'home')}
        {fixed('calendar', t('tabs.calendar'), 'calendar')}
        {fixed('today', t('tabs.today'), 'today')}
        {PINNABLE_TABS.map(pinnable)}
        {fixed('settings', t('tabs.settings'), 'settings')}
      </Tabs>
    </NightTheme>
  );
}
