# 005: Module system and navigation shell (Phase 4)

**Date:** 2026-11-29 · **Status:** accepted

**One enablement computation.** `computeModuleStates(rows, ctx, registry)` in `src/core/modules/enablement.ts`
is the only implementation of §5's rule. `ModulesProvider` runs it once and provides the result to the shell,
the surfaces and the guards. Each module gets a status: `on`, `off`, `hidden` (this user hid a family module)
or `blocked` (switched on, but its requirement isn't met). `/module-disabled` and the settings screen explain
the status to the user. Requirements take `ModuleContextBase`, the context without `enabledModules`, because
they are evaluated to *produce* that set. A failed requirement can name a fix (`fixHref`, `fixLabelKey`),
for example "Add a child". Manifests also gained `descriptionKey` for the settings screen.

**module_settings writes.** A new row gets a deterministic id, `stableId('module_settings', scope, scopeId,
moduleId)`, so two parents switching the same module on while offline merge into one row. An existing row is
updated in place, one column at a time (field-level last write wins, §7), and a soft-deleted row is undeleted
rather than duplicated. "Hide for me" on a family module is a user-scope row with `hidden = 1`, which never
syncs to the partner (the `user_private` stream). No sync config change was needed.

**Guards.** `src/app/(app)/_layout.tsx` passes the registry into `AppShell` (core). The shell wraps every
non-always-on module's route group in `Stack.Protected`. The guard uses SDK 58's `redirectTo`, which sends deep
links, notification taps, and screens whose module is switched off while open to
`/module-disabled?module=<id>`. While module_settings are still loading, guards stay open so that a launch deep
link isn't bounced before enablement is known. Every guarded module needs `src/app/(app)/<group>/_layout.tsx`,
and a registry test checks this. `/module-disabled` lives inside `(app)` (same URL), so it can turn the module
on. Always-on modules have no guard.

**Tabs.** All five tabs are always declared. Track and Home are hidden with `href: null` (the plan's pitfall).
Icons are placeholder Unicode glyphs behind `src/ui/Icon` (`IconName`), because no icon library is on the
approved list. Swapping in one later changes only that file.

**Calendar sources** are React hooks, and the set of sources changes when modules are toggled. Each source
therefore runs in its own invisible collector component, which reports items to the provider only when their
content changes. This avoids calling hooks in a changing loop.

**Notifications.** The planner is pure. It drops disabled modules and past times, sorts by fire time, and keeps
the soonest 60. Sensitive modules use discreet text (R33). The scheduler diffs against what is pending,
touching only identifiers with a known `moduleId:` prefix, and merges overlapping re-plans. Re-plans happen
on launch, on foreground, on enablement change and on `requestReplan()`. Android: one channel per module,
named from i18n, with private lock-screen visibility for sensitive modules. Timing is inexact (`bestEffort`),
and no exact-alarm permission is declared. Permission is asked only when a reminder is first turned on.
Push tokens go through two security-definer RPCs, `register_push_token` and `unregister_push_token`
(migration 0013), because a token belongs to a device and must move to whoever signs in next. RLS alone can't
do that. Sign-out runs registered tasks first (`registerSignOutTask`): cancel our local reminders, then remove
the token. On Android without FCM, the token call fails and push is skipped, with a dev-only warning.

**Demo module.** `src/modules/demo` exercises every contribution type and is registered only in `__DEV__`.
It stays until the owner has run the on-device check, because that check needs it. Its removal is one
commit: the folder, `src/app/(app)/demo`, the `demo.*` strings, the `'demo'` ModuleId and the registry entry.
