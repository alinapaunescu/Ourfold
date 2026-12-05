// Effective enablement (§5), implemented once and used everywhere:
//   scope === 'always-on'
//   OR (family row enabled for family scope / user row enabled for user scope)
//      AND no user-level `hidden` override AND requirement(ctx).ok
// Pure: rows come from module_settings (already filtered to deleted_at IS NULL by the repo). Rows whose
// module_id no module has (the legacy 'household', the per-person 'prefs' row, a module from a newer app) are
// ignored, except where LEGACY_MODULE_IDS says a module reads an old id.
import type {
  ModuleContextBase,
  ModuleId,
  ModuleManifest,
  ModuleRegistry,
  RequirementResult,
} from './types';

export interface ModuleSettingRow {
  module_id: string;
  family_id: string | null;
  user_id: string | null;
  enabled: boolean;
  hidden: boolean;
}

export type ModuleStatus = 'on' | 'off' | 'hidden' | 'blocked';

export interface ModuleState {
  id: ModuleId;
  /** The family (family scope) or the user (user scope) switched it on. Always true for always-on. */
  switchedOn: boolean;
  /** This user hid a family module for themselves (or a personal module). */
  hiddenForMe: boolean;
  requirement: RequirementResult;
  /** What every surface uses. */
  enabled: boolean;
  status: ModuleStatus;
}

const OK: RequirementResult = { ok: true };

/**
 * Household split into Chores and Lists (D4, ADR 010). A family that switched Household on or off before has
 * only a 'household' row; each new module reads it until it gets a row of its own, per scope. No migration.
 */
export const LEGACY_MODULE_IDS: Partial<Record<ModuleId, string>> = {
  chores: 'household',
  lists: 'household',
};

/** The module's rows in one scope, or the legacy module's rows in that scope when it has none of its own. */
function rowsInScope(
  rows: readonly ModuleSettingRow[],
  moduleId: ModuleId,
  inScope: (row: ModuleSettingRow) => boolean,
): ModuleSettingRow[] {
  const own = rows.filter((row) => row.module_id === moduleId && inScope(row));
  const legacy = LEGACY_MODULE_IDS[moduleId];
  if (own.length > 0 || legacy === undefined) return own;
  return rows.filter((row) => row.module_id === legacy && inScope(row));
}

function checkRequirement(manifest: ModuleManifest, ctx: ModuleContextBase): RequirementResult {
  if (!manifest.requirement) return OK;
  try {
    return manifest.requirement(ctx);
  } catch {
    // A buggy requirement must not take the app down; the module just stays off.
    console.warn('module requirement failed', manifest.id);
    return { ok: false, reasonKey: 'modules.requirement.unavailable' };
  }
}

export function computeModuleState(
  manifest: ModuleManifest,
  rows: readonly ModuleSettingRow[],
  ctx: ModuleContextBase,
): ModuleState {
  const familyRows = rowsInScope(
    rows,
    manifest.id,
    (row) => row.family_id !== null && row.family_id === ctx.familyId,
  );
  const userRows = rowsInScope(
    rows,
    manifest.id,
    (row) => row.user_id !== null && row.user_id === ctx.userId,
  );

  const requirement = checkRequirement(manifest, ctx);

  if (manifest.scope === 'always-on') {
    return {
      id: manifest.id,
      switchedOn: true,
      hiddenForMe: false,
      requirement: OK,
      enabled: true,
      status: 'on',
    };
  }

  const switchedOn =
    manifest.scope === 'family'
      ? familyRows.some((row) => row.enabled)
      : userRows.some((row) => row.enabled);
  const hiddenForMe = userRows.some((row) => row.hidden);

  let status: ModuleStatus = 'on';
  if (!switchedOn) status = 'off';
  else if (hiddenForMe) status = 'hidden';
  else if (!requirement.ok) status = 'blocked';

  return {
    id: manifest.id,
    switchedOn,
    hiddenForMe,
    requirement,
    enabled: status === 'on',
    status,
  };
}

/** The state of every registered module, in registry order. */
export function computeModuleStates(
  rows: readonly ModuleSettingRow[],
  ctx: ModuleContextBase,
  registry: ModuleRegistry,
): ModuleState[] {
  return registry.map((manifest) => computeModuleState(manifest, rows, ctx));
}

/** The ids of the effectively enabled modules. */
export function computeEnabledModules(
  rows: readonly ModuleSettingRow[],
  ctx: ModuleContextBase,
  registry: ModuleRegistry,
): ReadonlySet<ModuleId> {
  return new Set(
    computeModuleStates(rows, ctx, registry)
      .filter((state) => state.enabled)
      .map((state) => state.id),
  );
}
