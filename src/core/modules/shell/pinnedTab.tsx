// The pinned module tab: the guard for src/app/(app)/(tabs)/<name>.tsx (R12: a re-export plus this guard), and the
// move to Home when the module is switched off while its tab is open, usually by the partner ("Sam turned off
// Lists"). The move lives in the tab layout, not in the tab: once the module is off its tab is hidden, and the
// navigator leaves a hidden tab for its anchor (Today) before the tab itself could react (found on device).
import { usePathname, useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, type ComponentType } from 'react';

import { useActiveFamily, useMembers } from '@/core/family/repo';
import { useTranslation } from '@/core/i18n';

import { useModules } from '../context';
import { tabName, useHomeNotice, usePinning } from '../pinning';
import type { ModuleId, ModuleManifest } from '../types';

const TabRootContext = createContext(false);

/** True inside a pinned tab: the module's root screen is a tab root there, with no back button. */
export function useIsTabRoot(): boolean {
  return useContext(TabRootContext);
}

/** The quiet line Home shows: the partner's name when there is exactly one other adult, else a plain one. */
export function useTurnedOffLine(): (moduleId: ModuleId) => string {
  const { t } = useTranslation();
  const { registry, ctx } = useModules();
  const { family } = useActiveFamily(ctx.userId);
  const { rows } = useMembers(family?.id ?? ctx.familyId);
  const others = rows.filter((m) => m.user_id !== ctx.userId && m.role !== 'caregiver');
  const partner = others.length === 1 ? (others[0]?.display_name ?? null) : null;
  return useCallback(
    (moduleId: ModuleId) => {
      const manifest = registry.find((m) => m.id === moduleId);
      const name = manifest ? t(manifest.nameKey) : moduleId;
      return partner
        ? t('home.notice.partnerTurnedOff', { partner, name })
        : t('home.notice.turnedOff', { name });
    },
    [registry, partner, t],
  );
}

/**
 * Called by the tab layout. When the pinned tab that was open goes away because its module was switched off (not
 * because this person pinned something else), moves to Home with one quiet line.
 */
export function useLeaveTurnedOffTab(): void {
  const router = useRouter();
  const pathname = usePathname();
  const { enabled, isLoading } = useModules();
  const { tab } = usePinning();
  const setNotice = useHomeNotice((state) => state.setNotice);
  const lineFor = useTurnedOffLine();
  const previous = useRef<{ tab: ModuleManifest | null; pathname: string } | null>(null);

  useEffect(() => {
    const was = previous.current;
    previous.current = { tab, pathname };
    if (isLoading || !was?.tab || was.tab.id === tab?.id || enabled.has(was.tab.id)) return;
    if (was.pathname !== `/${tabName(was.tab) ?? ''}`) return;
    setNotice(lineFor(was.tab.id));
    router.navigate('/home');
  }, [tab, pathname, enabled, isLoading, lineFor, router, setNotice]);
}

/** The tab screen: the module's root screen as a tab root (no back button, G13), nothing while the module is off. */
export function pinnedTab(moduleId: ModuleId, Screen: ComponentType): ComponentType {
  function PinnedTab() {
    const { enabled, isLoading } = useModules();
    const on = isLoading || enabled.has(moduleId);
    return <TabRootContext.Provider value>{on ? <Screen /> : null}</TabRootContext.Provider>;
  }
  PinnedTab.displayName = `PinnedTab(${moduleId})`;
  return PinnedTab;
}
