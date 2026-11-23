# 002: Database security model (Phase 1)

**Date:** 2026-11-23 · **Status:** accepted

Every table has row level security, and client roles get only the privileges they need: `anon` gets nothing,
`authenticated` gets select/insert/update on synced tables (no delete, so soft delete is the only option) and
only column-level update on rows that RPCs manage (`families`: name and time zone; `family_members`: own colour).
Internal helpers (`is_family_member`, `family_role`, `family_has_member`, `shares_family_with`, the audit
triggers) live in a `private` schema that the Data API does not expose, following Supabase's guidance for
SECURITY DEFINER functions. Two shared triggers enforce §7 on the server: `audit_insert` makes `created_by` the
signed-in user, and `audit_update` keeps `id`/`created_at`/`created_by` and the scope columns fixed, stamps
`updated_at`, and ignores edits to soft-deleted rows ("delete wins") unless the same update undeletes the row.

**Changes from the plan:**
- `is_family_member` is created in `0003` (it needs `family_members` to exist) and lives in `private`, not `public`.
- `accept_invite` returns `{ok, family_id}` or `{ok: false, error}` instead of raising, so that failed attempts
  are recorded in a new `invite_attempts` table and each user is limited to 10 failed attempts per hour.
  Without that, a 6-character code could be guessed by scripting the RPC. `src/core/family/api.ts` still exposes
  `acceptInvite(code) → familyId` and throws a typed error.
- `duty_shifts` gets a `tzid` column (required when the shift repeats), because R21 needs the zone to expand a
  local-time recurrence. Phase 12 only adds `handoff_briefs`.
- `children.due_date` is nullable (older children may have no known due date), with a check that at least one of
  `birth_date` / `due_date` is set.
- The PowerSync publication is migration `0010_powersync_publication`.
