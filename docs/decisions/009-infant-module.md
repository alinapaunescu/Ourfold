# 009: Infant tracking module (Phase 7)

**Date:** 2026-12-01 · **Status:** proposed (waiting for the owner's Phase 7 approval)

**Tables and server rules (migration 0016).** `care_events` and `growth_measurements`, family scope, RLS, the usual
audit triggers (`created_by` is the caller, `family_id` immutable, delete wins) and no client hard delete. The
baby must be a child of the same family (composite FK on `children (family_id, id)`). `care_events.logged_by` is
stamped from `auth.uid()` like `created_by` (Fair Share will count it). A care event is a moment
(`ended_at = started_at`) unless its type is a timer type (`breastfeed`, `sleep`, `pump`), which may have
`ended_at` null while it runs (check constraint); the end is never before the start. `data` is a JSON object; its
per-type shape is a zod schema on the device (`logic/dataSchemas.ts`, R14). Growth is stored in grams and
millimetres with wide ranges that only catch a misplaced decimal point (not reference values, R4).

**Earliest stop wins (§7), and edits.** Stopping is a PATCH of `ended_at` (+ the per-side seconds in `data`). A
trigger keeps the earlier `ended_at` when a later one arrives for a timer that's already stopped, and keeps the
data written with it, so both parents stopping offline end with the first stop whatever the upload order. A plain
`least()` would also block legitimate edits ("I stopped it too early") and Undo, so: **(1)** clearing `ended_at`
(Undo of a stop) is allowed; **(2)** an edit from History also sets a new column, **`edited_at`** (not in §6.4), and an
update that changes `edited_at` is a deliberate edit, so its end time is kept as sent.

**Timers.** Elapsed time is always `now − started_at` (never counted in state), with a 1 s tick only while the
screen is focused and the app is active (`useNow`). A breastfeed timer stores its side changes as a list of
`switches` (`{ side, at }`), so per-side seconds are computed by whichever phone stops it. Starting a timer first
checks the local database for one of the same type already running for that baby (§7). If both parents started one
offline, both sync and the running card offers **merge** (keep the earliest start, soft-delete the others).

**Summaries (`logic/summaries.ts`, pure).** Last feed (breastfeed or bottle, by start), time since it, last side and
the suggested next side, totals per **local day of the viewer** (feeds, breastfeed minutes, bottle ml, sleep
minutes, wet/dirty diapers), the wake window, and each medication's last dose plus the minimum interval the
**parent entered**. Day ranges come from core/time's `localDayRange`, so a sleep across midnight is split between
the days and a DST night counts its real length (23/25 h days). Nothing interprets values (no dose suggestions, no
fever wording).

**Two taps.** The baby card on Today and the Track panel have the quick buttons: Feed left / Feed right (1 tap,
timer), Sleep / Woke up (1 tap), Diaper → Wet / Dirty / Wet + dirty (2 taps), each with a haptic and an inline Undo
under the buttons (a floating toast inside a scrolling card would scroll away). Bottle, medication and temperature
open a short form. The Quick-Log "+" sheet lists "Feed, sleep, diaper" (opens `/infant`), Bottle, Medication and
Temperature, so from "+" a diaper is three taps; the two-tap path is Today/Track (Today is the home).

**Surfaces.** Today: "Running now" (priority 100 while any timer of the family runs, so it's first on both phones)
and the baby card (60). Track: the infant panel (switcher, running timers, quick log, summary, links). Screens:
History (FlashList grouped by local day; tap to edit, swipe to delete with Undo; duplicate hint via core/sync's
3-minute rule with "Keep both" / "Remove X's", keep-both remembered for the session only), Charts (victory-native
bars for feeds/day and sleep/day over 14 days; numbers in the accessibility label), Growth (list + weight line,
"percentile curves come later"), and one entry editor for all ten types (an end time before the start time means
the next day). `infant.careEventLogged` is emitted for every new entry.

**Children.** Babies are children with a birth date (the manifest requirement; the fallback links to the child to
add it). With more than one, a switcher (Zustand, per device) picks the baby, and "Log for both" (twins) makes the
quick buttons and the editor write one row per baby.

**Libraries and build.** `victory-native` 42.0.1 (pinned: 43 moved to Skia's renamed `react-native-skia` package,
while Expo SDK 58 ships `@shopify/react-native-skia` 2.14), `@shopify/react-native-skia` and `expo-haptics` are
native: a **new Android dev build** is needed. `@shopify/flash-list` 2.3 is JavaScript only. Charts and haptics are
wrapped once in `src/ui` (`charts.tsx`, `haptics.ts`). In Jest, victory-native and Skia are replaced by host
stand-ins; FlashList's own `jestSetup.js` is loaded. Jest now only treats `*.test.ts(x)` as suites, so
`__tests__/fixtures.ts` can hold shared fixtures.
