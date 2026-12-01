# 006: Household module (Phase 5)

**Date:** 2026-11-29 · **Status:** proposed (waiting for the owner's Phase 5 approval)

**Tables and server rules (migration 0014).** `chores`, `chore_completions`, `lists` and `list_items`, all
family scope, with RLS, the usual audit triggers (`created_by` is the caller, scope columns are immutable, delete
wins) and no client hard deletes. A completion's chore and an item's list must be in the same family: composite
foreign keys `(family_id, chore_id)` → `chores (family_id, id)` and the same for lists, so a row can't point
across families even though FK checks bypass RLS. `chore_completions` has one row per chore and date for ever
(`unique (chore_id, occurrence_date)`): uncomplete soft-deletes it, complete again undeletes it. Who completed or
checked something is stamped by the server from `auth.uid()`, like `created_by`, so Fair Share can trust it. When
both parents complete the same occurrence (or check the same item) offline, the second upload merges into the
first and keeps the first one's who and when. An assignee must be a member when they are set or changed; a chore
still assigned to someone who left can be edited.

**Chore schedule.** Every chore stores `dtstart_local` (`YYYY-MM-DDT00:00`) and `tzid`. Repeating chores add an
RRULE (no DTSTART); one-offs have an optional `due_date`; a one-off without one is an "any time" chore whose
completion is keyed by its start date, so two parents completing it still write the same row. Occurrences are
calendar dates (§8.6) from `expandDates`. Overdue is calm: a one-off is overdue from the day after its due date
until done; a repeating chore only when its latest occurrence in the last 7 days wasn't done and it isn't due
again today. The editor writes `FREQ=DAILY`, `FREQ=WEEKLY;BYDAY=…` and `FREQ=MONTHLY`; any other rule is shown as
"repeats" and kept unchanged.

**Synced table lists.** Core must not import modules, so `core/db/tables.ts` lists module table *names*
(`SYNCED_MODULE_TABLES`) next to the core ones; `SYNCED_TABLES` feeds the uploader and the drift test (publication,
`powersync_role` grants, Sync Streams). The registry test checks that the modules' `schema.ts` tables and their
manifests' `tables` match that list, and that each has the R18 columns. The new tables have no jsonb columns.

**Reordering.** Fractional `sort_key`s; a move rewrites only the moved row. If its new neighbours share a key
(both parents appended at the same moment), there is no key between them, so that tied run is re-keyed
(`logic/order.ts`). Drag uses gesture-handler's v3 `usePanGesture` on a handle with JS-thread callbacks
(`src/ui/ReorderableList`); screen readers get "Move up / Move down" actions instead. No new dependency.

**Swipe and undo.** `src/ui/SwipeableRow` wraps gesture-handler's `ReanimatedSwipeable`: the action runs as soon as a
release crosses the threshold (`onSwipeableWillOpen`, not the late `onSwipeableOpen`), and the screen shows `src/ui/UndoToast` (5 s) instead of a confirm. The same actions are
accessibility actions on the row's main touchable. In Jest, `ReanimatedSwipeable` is replaced by a host element
that keeps the swipe callback (Reanimated's worklets can't start there); gesture handler's own `jestSetup.js` is
loaded.

**Today priority from module data.** The "Due today" card must rank by overdue count, which `priority(ctx)` can't
see (Phase 4 open question). `TodayWidget` now takes either `priority(ctx)` or a hook `usePriority(ctx)`.
`TodayFeed` runs each hook in an invisible collector (as `CalendarSourcesProvider` does for sources) and ranks
with the reported values; an unreported hook widget stays hidden.

**Home tab.** The core placeholder is gone; `src/app/(app)/(tabs)/home.tsx` re-exports the module's Home screen.
The tab is still shown only while Household is on (core `showHomeTab`). Module screens live in the guarded
`/household` group (chore editor, list, "Add to list").
