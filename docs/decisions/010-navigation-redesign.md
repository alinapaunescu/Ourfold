# 010: Navigation redesign: four fixed tabs and one pinned module (D0)

**Date:** 2026-12-05 · **Status:** accepted (design approved by the owner 2026-12-04, gate G-a; built in D4)
**Replaces:** the Track tab, the Family tab and "modules never add tabs" from plan §1 and §5 and ADR 005.
**Design:** `docs/design/ourfold-navigation.html`, `docs/design/ourfold-home.html`

**Tabs.** The tab bar holds at most five tabs: four fixed ones, `Home · Calendar · Today · Settings`, plus **one
pinned module per person**, which sits between Today and Settings. The app opens on **Today**. Pinnable modules are
the ones people open many times a day: Baby (`infant`), Pregnancy, Cycle, Chores and Lists. Development, Night shifts
(`handoff`) and Fair Share live on Home only. Turning a module **on** stays a family decision (Cycle stays personal,
user scope); **pinning** is each person's own, so Alex can pin Baby while Sam pins Lists. Pinning a second module
swaps out the first and shows "Lists replaced Baby · Undo" (6 s), never a dialog. Five tabs keep within Material 3's
3–5 limit and leave every English label whole; a six-tab option was rejected. Every `Tabs.Screen` is always declared
in a fixed order (`home`, `calendar`, `today`, `baby`, `chores`, `lists`, `settings`, later the pregnancy and cycle
tabs) and the pinned ones are hidden with `href: null` unless this person pinned them **and** the module is on.
Leaving a screen out conditionally breaks navigation state (Phase 4 pitfall). A module's root screen is the same
component whether it opens as the pinned tab (no back button) or from Home (back to Home).

**What goes where.** The **Track hub** is replaced by a `homeRow` manifest contribution: **Home** lists every module
that's on, pinned or not, as one row with a live line ("1 overdue · 3 today"), never a badge, so every module is at
most two taps away. A pinnable module also declares `tab` (its `(tabs)` route). The **Family tab** becomes the
**Settings** tab (family, members and invites move under Settings › Family; the sync status moves to the Settings
header). **Household splits** into two modules, `chores` and `lists`, because a shopping list is opened in the shop,
not with the chores; `household` stays only as a legacy id that enablement reads when a family has no `chores` or
`lists` row yet, so no data migration is needed. The "+" Quick-Log moves from the global header into Today's header.
If the partner switches off the module whose tab you're on, you land on Home with one quiet line.

**Per-person preferences.** The pin and the Home order are stored in a user-scope `module_settings` row with
`module_id = 'prefs'` (deterministic id, like every other `module_settings` row, ADR 005), config
`{ pinned?: ModuleId | null, homeOrder?: ModuleId[] }`, parsed with zod, read and written by a new core folder
`src/core/prefs/`. It syncs through the existing `user_private` stream, so the partner never sees it and no
migration or sync-config change is needed. Later D-phases add keys (theme, units, week start, night look,
notifications). `prefs` is not a module: enablement, Home, Settings › Modules and export lists must skip it.
The default pin is `infant` if it's on, otherwise none.

**Implementation notes (D4, 2026-12-05).**
- **Route names.** The pinned tabs are `(tabs)/baby`, `(tabs)/chores` and `(tabs)/lists`. Their stack copies
  (opened from Home, with a back button) are `/infant`, `/chore` and `/list`, because `chores/index` would be the
  same URL as the `chores` tab.
- **Opening Today.** The app opens on Today through the tab layout's `unstable_settings = { anchor: 'today' }`.
  `initialRouteName` is deprecated in Expo Router 58.
- **Leaving a switched-off tab.** The move to Home lives in the tab layout (`useLeaveTurnedOffTab`), not in the
  tab. Once a module is off its tab is hidden, and the navigator falls back to its anchor (Today) before the tab
  can react. This was found on device.
- **The partner's name.** "Sam turned off Lists" names the partner only when the family has exactly one other
  adult, because `module_settings` doesn't record who changed a row. Otherwise the line reads "Lists was turned
  off."
