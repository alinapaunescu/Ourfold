// Computes enablement once for the whole app (§5: "implement it once, use it everywhere") and provides it to the
// shell, the surfaces and the guards. Lives inside (app), so a family always exists.
import { useEffect, useMemo, useRef, type ReactNode } from 'react';

import { useUserId } from '@/core/auth';
import { events } from '@/core/events';
import { useActiveFamily, useChildren } from '@/core/family/repo';
import { deviceTimeZone, parseCalendarDate, systemClock } from '@/core/time';

import { ModulesContext, type ModulesValue } from './context';
import { computeModuleStates } from './enablement';
import { presetChanges } from './presets';
import { usePresetStore } from './presetStore';
import { useModuleSettingRows, useModuleWrites } from './repo';
import type {
  ChildSummary,
  ModuleContext,
  ModuleContextBase,
  ModuleId,
  ModuleRegistry,
} from './types';

export interface ModulesProviderProps {
  registry: ModuleRegistry;
  children: ReactNode;
}

/** Calls onEnable / onDisable and emits module events when the enabled set changes (not on first load). */
function useLifecycle(
  registry: ModuleRegistry,
  enabled: ReadonlySet<ModuleId>,
  ctx: ModuleContext,
  ready: boolean,
) {
  const previous = useRef<ReadonlySet<ModuleId> | null>(null);
  useEffect(() => {
    if (!ready) return;
    const before = previous.current;
    previous.current = enabled;
    if (before === null) return;
    for (const manifest of registry) {
      const was = before.has(manifest.id);
      const is = enabled.has(manifest.id);
      if (was === is) continue;
      events.emit({ type: is ? 'module.enabled' : 'module.disabled', moduleId: manifest.id });
      const hook = is ? manifest.onEnable : manifest.onDisable;
      hook?.(ctx).catch(() => console.warn('module lifecycle hook failed', manifest.id));
    }
  }, [registry, enabled, ctx, ready]);
}

export function ModulesProvider({ registry, children }: ModulesProviderProps) {
  const userId = useUserId();
  const { family } = useActiveFamily(userId);
  const familyId = family?.id ?? '';
  const { rows: childRows } = useChildren(familyId);
  const { rows, isLoading } = useModuleSettingRows(userId, familyId);
  const writes = useModuleWrites(userId, familyId);

  const childKey = childRows
    .map((c) => `${c.id}|${c.name}|${c.birth_date ?? ''}|${c.due_date ?? ''}`)
    .join(';');
  const childSummaries = useMemo<ChildSummary[]>(
    () =>
      childRows.map((child) => ({
        id: child.id,
        name: child.name,
        birthDate: child.birth_date ? parseCalendarDate(child.birth_date) : null,
        dueDate: child.due_date ? parseCalendarDate(child.due_date) : null,
      })),
    // Rows are re-parsed on every query tick; the key keeps identities stable when nothing changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [childKey],
  );

  const base = useMemo<ModuleContextBase>(
    () => ({
      userId,
      familyId,
      children: childSummaries,
      clock: systemClock,
      timeZone: deviceTimeZone(),
    }),
    [userId, familyId, childSummaries],
  );

  const rowKey = rows
    .map((r) => `${r.module_id}|${r.family_id ?? ''}|${r.user_id ?? ''}|${r.enabled}|${r.hidden}`)
    .join(';');
  const states = useMemo(
    () => computeModuleStates(rows, base, registry),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rowKey, base, registry],
  );

  const enabledKey = states
    .filter((s) => s.enabled)
    .map((s) => s.id)
    .join(',');
  const enabled = useMemo<ReadonlySet<ModuleId>>(
    () => new Set(states.filter((s) => s.enabled).map((s) => s.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabledKey],
  );

  const ctx = useMemo<ModuleContext>(() => ({ ...base, enabledModules: enabled }), [base, enabled]);
  const ready = !isLoading && familyId !== '';
  useLifecycle(registry, enabled, ctx, ready);

  // Apply the preset picked during onboarding once the new family is here.
  const pendingPreset = usePresetStore((state) => state.pendingPreset);
  const setPendingPreset = usePresetStore((state) => state.setPendingPreset);
  useEffect(() => {
    if (!ready || pendingPreset === null) return;
    setPendingPreset(null);
    writes
      .applyChanges(presetChanges(pendingPreset, registry))
      .catch(() => console.warn('preset not applied'));
  }, [ready, pendingPreset, setPendingPreset, writes, registry]);

  const value = useMemo<ModulesValue>(
    () => ({
      registry,
      states,
      enabled,
      enabledManifests: registry.filter((manifest) => enabled.has(manifest.id)),
      ctx,
      isLoading,
      writes,
    }),
    [registry, states, enabled, ctx, isLoading, writes],
  );

  return <ModulesContext.Provider value={value}>{children}</ModulesContext.Provider>;
}
