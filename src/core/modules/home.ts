// Home rows and the pinned tab (D4, ADR 010). Pure, so the rules can be tested exhaustively.
import type { ModuleId, ModuleManifest } from './types';

/** The household modules come right after the life-stage modules in the default Home order. */
const HOUSEHOLD_ORDER: readonly ModuleId[] = ['chores', 'lists'];

function defaultRank(manifest: ModuleManifest): number {
  if (manifest.category === 'life-stage') return 0;
  const household = HOUSEHOLD_ORDER.indexOf(manifest.id);
  if (household >= 0) return 1 + household;
  return 1 + HOUSEHOLD_ORDER.length;
}

/**
 * The modules Home lists, in order: every enabled module with a `homeRow`. The person's saved order comes first
 * (ids that aren't on, or aren't modules, are skipped); modules it doesn't mention follow in the default order:
 * life-stage modules, then Chores and Lists, then the rest (by `homeRow.order`, then registry order).
 */
export function planHomeRows(
  enabled: readonly ModuleManifest[],
  homeOrder: readonly string[] | undefined,
): ModuleManifest[] {
  const withRow = enabled
    .map((manifest, index) => ({ manifest, index }))
    .filter(({ manifest }) => manifest.homeRow !== undefined);
  const byDefault = [...withRow]
    .sort(
      (a, b) =>
        defaultRank(a.manifest) - defaultRank(b.manifest) ||
        (a.manifest.homeRow?.order ?? 0) - (b.manifest.homeRow?.order ?? 0) ||
        a.index - b.index,
    )
    .map(({ manifest }) => manifest);
  const saved = (homeOrder ?? []).flatMap((id) => byDefault.find((manifest) => manifest.id === id) ?? []);
  const unique = [...new Set(saved)];
  return [...unique, ...byDefault.filter((manifest) => !unique.includes(manifest))];
}

/** The order after moving the row at `from` to `to` (indexes in the order as shown). */
export function moveHomeRow(order: readonly ModuleId[], from: number, to: number): ModuleId[] {
  const moving = order[from];
  if (moving === undefined || from === to || to < 0 || to >= order.length) return [...order];
  const rest = order.filter((_, index) => index !== from);
  return [...rest.slice(0, to), moving, ...rest.slice(to)];
}

/**
 * Which module this person has pinned. `undefined` in their prefs means they never chose: then Baby is pinned
 * while it's on (the default pin). `null` means they unpinned on purpose. Only pinnable module ids count.
 */
export function pinnedModule(
  saved: string | null | undefined,
  registry: readonly ModuleManifest[],
  enabled: ReadonlySet<ModuleId>,
): ModuleId | null {
  if (saved === undefined) return enabled.has('infant') ? 'infant' : null;
  if (saved === null) return null;
  const manifest = registry.find((m) => m.id === saved);
  return manifest?.tab ? manifest.id : null;
}

/** The pinned tab that shows: the pinned module, if it is pinnable and on. */
export function visiblePinnedTab(
  pinned: ModuleId | null,
  registry: readonly ModuleManifest[],
  enabled: ReadonlySet<ModuleId>,
): ModuleManifest | null {
  if (pinned === null || !enabled.has(pinned)) return null;
  const manifest = registry.find((m) => m.id === pinned);
  return manifest?.tab ? manifest : null;
}

export interface PinChange {
  pinned: ModuleId | null;
  /** The module that left the tab bar, if pinning swapped one out. */
  replaced: ModuleId | null;
}

/** Turning "In the tab bar" on or off for one module. There is one slot, so pinning swaps out the current pin. */
export function planPin(current: ModuleId | null, moduleId: ModuleId, on: boolean): PinChange {
  if (!on) return { pinned: current === moduleId ? null : current, replaced: null };
  if (current === moduleId) return { pinned: current, replaced: null };
  return { pinned: moduleId, replaced: current };
}
