# Ourfold redesign: execution plan (D-phases)

> **Audience:** the coding LLM that turns the approved mock-ups in `docs/design/` into the real app.
> **How to use it:** read sections A–F of this file every session, then **only** the D-phase the owner names.
> This file sits on top of `execution_plan.md`. Every Global Rule there (R1–R38) still applies. Where this
> file and `execution_plan.md` disagree, this file wins only after phase **D0** has updated the master plan.
> If something here is impossible, unclear, or contradicts a library's real API: **stop and ask the owner.**

**Phase start prompt (the owner pastes this):**
```
Read CLAUDE.md, execution_plan.md sections 0–9, docs/redesign_plan.md sections A–F,
and docs/progress.md. Execute D-phase <Dn> only. Follow the Global Rules and the
redesign rules G1–G16. Stop when the acceptance criteria pass and report back.
Ask before adding any dependency or deviating from the plan.
```

---

## A. What we are building (read this every time, so you never lose the picture)

Ourfold is a calm "Family OS" for two co-parents. It follows a family through cycle tracking, pregnancy, a new
baby and family life with kids, plus the shared calendar, chores and lists. Two adults share one family, in
real time, offline first, on iPhone **and** Android.

The redesign changes how the app **looks and is organised**. It mostly keeps the data and logic built in
Phases 0–7. The final product, in one picture:

- **Tab bar, 5 tabs at most:** `Home · Calendar · Today · [one pinned module] · Settings`. The app opens on
  **Today**. Each person pins one module of their own, for example Baby. Pinning another one swaps it in, with
  Undo. The old **Track** tab and **Family** tab disappear.
- **Home** lists every module that's switched on as one row with a "live line", such as "1 overdue · 3 today".
  It never shows badges. Module screens all share one pattern: back, title and line, chips, grouped list, and a
  "+" in thumb reach.
- **Today** is one feed ranked for *this* person in 5 tiers: live, needs you, coming up, good to know, gentle.
  It shows 6 cards, then "Show N more", and it changes with the time of day.
- **Baby** is an overview by day. At night it becomes a dim **night look** with one thing at a time and big
  buttons: two taps to log, Undo instead of "Are you sure?".
- **Calendar** has Day (with a week strip), Month and List views. It holds events, tasks and baby tasks, each
  for a person, several people, the whole family or "Anyone". Tasks can be given to the partner with
  reminders.
- **Settings** has six groups: You · Family · Your day · Privacy and security · Appearance and units ·
  Help and about. Sign out comes last.
- **Onboarding** covers starting a family or joining one with a 6-character code or a link. It is designed,
  but **not yet approved**.
- **Look:** olive is the way forward, terracotta marks what's live, cream is the ground. Red is only for real
  errors. Icons are Phosphor plus our own drawn glyphs. The app icon is "Two circles".

**The two tests every screen must pass:**
1. **The 3 a.m. rule:** one hand, half asleep, baby on the other arm. Big targets, two taps, no white light,
   no sound, no dialogs.
2. **Sunday evening:** calm planning of the week ahead.

---

## B. Where the designs live and how to read them

| Design (approved?) | File | Summary in `docs/progress.md` |
|---|---|---|
| Brief (context only) | `docs/design/ourfold-design-brief.html` | n/a |
| Icons ✅ 4 Dec 2026 | `docs/design/ourfold-icons.html` | "Icon library", "App icon" |
| Colour ✅ | `docs/design/ourfold-colour.html` | "Palette" |
| Navigation ✅ (5 tabs, 1 pinned) | `docs/design/ourfold-navigation.html` | "Navigation redesign" |
| Calendar ✅ | `docs/design/ourfold-calendar.html` | "Calendar redesign" |
| Today ✅ | `docs/design/ourfold-today.html` | "Today redesign" |
| Baby and 3 a.m. log, with Notes ✅ | `docs/design/ourfold-baby.html` | "Baby and 3 a.m. log redesign" |
| Home and module screens ✅ | `docs/design/ourfold-home.html` | "Home and module screens redesign" |
| Settings, privacy and family ✅ | `docs/design/ourfold-settings.html` | "Settings, privacy and family redesign" |
| Onboarding and joining ✅ approved 7 Dec 2026 (free trial: still gated on G-i) | `docs/design/ourfold-onboarding.html` | "Onboarding, joining and free trial" |
| Pregnancy, cycle, loss ❌ **not designed yet** | none | none |

**How to read a design file** (they are big single-file HTML prototypes):
1. The visible page sections (rules, "States and edge cases", "What the build would need") are the **spec**.
   Read them in full. The quickest way is to strip tags. For example, in Git Bash:
   `python -c "import re,html,sys;s=open(sys.argv[1],encoding='utf-8').read();s=re.sub(r'<(script|style|svg).*?</\1>','',s,flags=re.S);print(html.unescape(re.sub(r'<[^>]+>','\n',s)))" docs/design/ourfold-home.html`
   (set `PYTHONIOENCODING=utf-8` first on Windows).
2. The phone screens are built by JavaScript at the bottom of each file. Look for an object named `SCR`, or for
   functions that return template strings. Exact wording, the order of rows and button labels are inside them.
   Copy **wording and order**, never the CSS.
3. Prototype phones are **300 CSS px wide**; a real phone is about 390 pt. Never copy pixel sizes. Use the
   nearest token from `src/ui/theme/tokens.ts` (spacing, radii, typography).
4. Sample names (Alex, Sam, Robin, Kit) and sample numbers are placeholders. The app shows real data.
5. If a screen in the prototype and the text sections disagree, the **text sections win**. Note the
   difference in `progress.md`.

**Glossary (design word → code):**

| Design says | Code |
|---|---|
| Baby | module `infant` (`src/modules/infant`) |
| Chores, Lists | today one module `household`; split into `chores` and `lists` in D4 |
| Night shifts | module `handoff` (Phase 12) |
| Fair Share | module `fairshare` (Phase 13) |
| Development | module `development` (Phase 8) |
| Night look | the dim Baby screen for night use (D9) |
| Quick log | the logging buttons (Today "+" sheet, Baby tab grid, night tiles) |
| Pinned module | the person's one module tab (D4) |
| Home row | a module's row on Home with its live line (D4) |
| Tier | Today ranking group 1–5 (D5) |
| Former member | label for logs by someone who left or deleted their account (D12) |

---

## C. Decision gates: check before starting a phase

A phase whose gate is not ✅ must **not** start. Ask the owner instead.

| # | Decision | Status | Blocks |
|---|---|---|---|
| G-a | Navigation: 5 tabs, 1 pinned module, Home rows replace Track, Settings replaces Family | ✅ approved 4 Dec 2026 | D4 |
| G-b | Phosphor icons + `react-native-svg` | ✅ approved 4 Dec 2026 (added to tech_stack §5.4 in D0) | D2 |
| G-c | Palette, member colour slate replaces clay | ✅ approved | D1 |
| G-d | Typeface: Figtree (OFL), bundled as `.ttf` through `expo-font` (already installed, so no new npm package) or keep the system font | ✅ **Figtree**, chosen 5 Dec 2026 (ADR 011). The owner downloads the TTFs from Google Fonts into `assets/fonts/` before D1 | D1 |
| G-e | Medicine takes 3 taps (exception to "two taps") | ✅ approved | D9 |
| G-f | Fair Share weights editable in the app (plan change) | ✅ approved with the Settings design; written into plan Phase 13 in D0 | Phase 13 |
| G-g | App lock with `expo-local-authentication` (already in tech_stack §5.4) | ✅ | D13 |
| G-h | Onboarding and joining design | ✅ approved 7 Dec 2026 (“Approve as designed”; trial and payment parts stay with M1–M3) | D15 |
| G-i | Paid app: plan §1.3 change + `react-native-purchases` approval + after-trial rule ("read and download" or "baby logs stay free") | ⏳ **pending** | M1–M3 |
| G-j | Firebase for Android push (manual_tasks H6) | ✅ 2026-12-08: Firebase project, Android app, `google-services.json` as EAS file variable, FCM V1 key in EAS and H6b secrets done; a real push reached a second Android phone | D16 |
| G-k | Apple Developer account (iPhone builds, Apple sign-in, App Store purchases) | ⏸ paused (Android-first) | iPhone checks, M-phases on iOS |
| G-l | A tool to turn the icon SVGs into PNGs (owner exports them, or approves a one-off `npx` rasterizer) | ⏳ ask in D14 | D14 |
| G-m | Pregnancy, cycle and loss designs (design step 8) | ❌ not designed | Phases 9, 10 UI; "Something difficult has happened" link target |

---

## D. Order of work and why

```
D0 docs & decisions ─┬─ D1 tokens ── D2 icons ── D3 UI kit ── D4 navigation shell ── D5 Today
                     │                                                    │
                     │                          ┌─────────────────────────┴───────────┐
                     │                    D6 Calendar look ── D7 Calendar data   D8 Baby by day ── D9 night look ── D10 notes
                     │                                                    │
                     │                                            D11 Chores & Lists ── D12 Settings ── D13 App lock
                     └─ D14 app icon (any time after D1, needs G-l)
   gated:  D15 onboarding (G-h) · D16 push between parents (G-j) · M1–M3 paid app (G-i)
   then:   master plan Phases 8–14, each with its addendum in section F
```

- **The foundation comes first (D1–D3).** Every later screen uses tokens, icons and kit components. Restyling
  screens before the kit exists would mean doing them twice.
- **Navigation (D4) comes before the screens** because it moves files (Track and Family go, Home rows and the
  pinned tab arrive).
- **Look before data:** D6 restyles Calendar with today's data; D7 adds the new columns. A failed migration
  then doesn't block the visual work.
- One D-phase is one session (R1). Each must leave the app working and `npm run verify` green.

---

## E. Redesign rules (G1–G16). These add to R1–R38

- **G1 Source of truth.** Behaviour and wording come from the approved design (section B). Visual values
  come from tokens. Never invent a screen the designs don't show; if one is missing, ask.
- **G2 Restyle, don't rewrite.** Keep existing repos, logic and tests. Change a screen's components and
  styles; touch logic only where the phase says so. If a test breaks because the design changed the
  behaviour, update the test **and** say so in `progress.md`.
- **G3 Colour has jobs.** `primary` (olive): buttons, selected tab, today, checks, links. `accent`
  (terracotta): only the "+" quick log, running timers and overdue items, **at most one terracotta thing per
  screen**. `danger` (true red): real errors, always with words, plus the one final "Delete my account"
  button. Member colour always comes with an initial or a name.
- **G4 No confirmations for reversible things.** Undo for **6 seconds** (D3 changes `UNDO_TOAST_MS` to
  6000). Confirmation screens only for: delete account, leave family, remove a child, end a pregnancy.
- **G5 Night.** In the night look and between 22:00 and 06:00 on the on-duty phone: no white surfaces, no
  sounds, no charts, no plan or payment messages, one light haptic per log, buttons in the lower two thirds.
- **G6 Time.** Every "now" comes from the injected clock. Live-updating text (timers, "2 h 10 ago") must use
  `useNow` (`src/core/modules/useNow.ts`). Under the React Compiler, a value computed from the clock without a
  ticking hook freezes (see commits 955a021, 20a4b96, 4878af8). Date maths only in `src/core/time` (R23).
- **G7 Strings.** Every string goes in `src/core/i18n/en.json` (R15). Sentence case, plain words, no
  exclamation marks except "Baby is here!". Allow 30 % longer text (German): nothing may be cut off.
- **G8 Accessibility.** Each touchable has a role and label. Targets are at least 44 pt, and much bigger at
  night. Screens work at the largest text size: rows grow, values move under labels, night buttons go to one
  column. Each swipe or drag has an action alternative ("Move up", "Delete"). After a log, announce "Feed
  started, left. Undo available."
- **G9 Android parity.** Back closes a sheet first, then the night look, and never stops a running timer.
  Use the edge-to-edge `Screen`, elevation tokens, and `DateField`/`TimeField` for pickers. Test every phase
  on the Android dev build (two emulators). iPhone checks wait for the Apple account (G-k) but the code
  stays cross-platform.
- **G10 Don't fake the future.** A row for a feature that doesn't exist yet is **hidden**, not shown greyed
  out and not wired to a placeholder. Examples: "Download your data" until Phase 14, Night shifts until
  Phase 12.
- **G11 Medical content.** Never suggest doses, intervals, normal ranges or percentiles. Placeholders are
  marked `TODO(content-review)` (R4). Show the disclaimer "Estimates for information only. Not medical
  advice. Not a method of contraception." wherever the designs show it.
- **G12 Platform files.** Platform-specific code only in `src/ui/**` or `src/core/**` (R36). Modules stay
  neutral.
- **G13 One copy of a screen.** A module's root screen may be reached as the pinned tab or from Home. It's
  the same component: as a tab root it has no back button, from Home it does.
- **G14 Sync-safe writes.** Every new synced column: client id, soft delete, `updated_at`; booleans as
  `integer`, JSON as `text` on the client (R18–R20); RLS and pgTAP in the same migration (R22); added to
  `powersync/sync-config.yaml`; the owner (or Claude in the owner's Chrome, with their OK) deploys the
  Sync Streams and pushes the migration (`npx supabase db push --remote`, run only with the owner's OK).
- **G15 Native changes need a new dev build.** Adding a native package (`react-native-svg`,
  `expo-local-authentication`, fonts through a config plugin) means a new EAS development build. The owner
  runs `eas build --profile development --platform android` (R6: never log in yourself). Say so at the start
  of the phase, and finish all JS-only work first.
- **G16 Progress.** Each D-phase ends with a `docs/progress.md` entry ("## D<n>: <name> (date)" with Built,
  Verified, Deviations, Owner's steps (Android; iPhone paused), Open questions), a commit, then **STOP**.

---

## F. How later master-plan phases change (addenda)

When the owner asks for Phase 8–14 from `execution_plan.md`, also apply the matching addendum. D0 copies a
one-line pointer into each phase.

- **Phase 8 Development:** the module screen pattern (D3 `ModuleScreen`), a Home row ("Window starts in 3
  days"), Today tier 5 cards with "Not now" / "Don't ask again", not pinnable (Home only). Content is
  placeholder (G11).
- **Phase 9 Cycle and Phase 10 Pregnancy:** **blocked on G-m** for UI. The logic tasks (predictions, due-date
  methods, migrations, pgTAP) may go ahead without UI. Both are pinnable. Their notifications are discreet by
  default (R33).
- **Phase 11 Life-Stage Autopilot:** suggestions are Today **tier 5** cards with Accept / Not now / Don't ask
  again.
- **Phase 12 Night shifts (handoff):** build exactly the Night shifts screen in `ourfold-home.html`
  (tonight's bar, Swap tonight, split or alternate nights, handover time) and the handover brief in
  `ourfold-baby.html`. Then switch the night look's trigger from the 22:00–06:00 window to "your shift"
  (D9 leaves a hook for this) and add the Settings › Night look option "My shifts". Reuse D16's
  `notify-family` function if it exists.
- **Phase 13 Fair Share:** as in `ourfold-home.html`: on only when **both** adults opt in (one user-scope
  `module_settings` row each), one balance bar, four rows, one gentle line a week, Recovery Mode once within
  6 weeks of a birth. Weights: `content/weights.json` defaults, overridden by a **family-scope**
  `module_settings` config `{ weights: { nights, care, chores, plan: 'less'|'normal'|'more' } }` edited in
  Settings › Your day › Fair Share (multipliers 0.5 / 1 / 1.5). Credit for tasks: the doer gets the task, the
  creator gets "planning" (Calendar design). Skipped chores get no credit (D11).
- **Phase 14 Privacy:** fill in the Settings rows that D12 left hidden: What Ourfold stores, Your
  permissions (withdraw = modules off, nothing deleted), Download your data, Delete my account (tick "I
  understand" first; the only red button). If the M-phases have shipped, add the line "Your plan is billed by
  the App Store / Google Play. Deleting your account doesn't cancel it", with a button to the store.

---
---

# THE D-PHASES

Each phase lists **Goal · Gate · Read first · Tasks · Acceptance · Pitfalls · Owner's steps**.

---

## D0: Decisions and plan updates (documents only, no code)

**Goal:** the master plan, the stack list and the ADRs match the approved designs, so later phases never
argue with `execution_plan.md`.
**Gate:** none.
**Read first:** `docs/progress.md` (the design notes at the top), the "What the build would need" tables in
every approved design, `execution_plan.md` §1, §1.3, §4, §5 and Phases 4–14, and `tech_stack.md` §5.

**Tasks**
1. Ask the owner G-d (Figtree or the system font). Record the answer in `progress.md`.
2. Write `docs/decisions/010-navigation-redesign.md` (one or two paragraphs): fixed tabs Home · Calendar ·
   Today · Settings plus one pinned module per person (pinnable: Baby, Pregnancy, Cycle, Chores, Lists;
   Home-only: Development, Night shifts, Fair Share). The app opens on Today. Track hub → `homeRow`; Family
   tab → Settings tab; `household` splits into `chores` + `lists`. Pin and Home order are stored per person in
   `module_settings` (user scope, module id `prefs`). Hide tabs with `href: null`, never by leaving them out.
3. Write `docs/decisions/011-design-system.md`: tokens (section D1), Phosphor + drawn glyphs, three icon
   weights, the night palette, the typeface decision, Undo 6 s, the colour jobs (G3).
4. Edit `execution_plan.md`:
   - §1 pillar 1: replace "They never add tabs" with "A person may pin one module as a tab (ADR 010)".
   - §5: in the `ModuleManifest` block, replace `trackHub` with `homeRow` and `tab`. Add the Today `tier`
     model (D5). Rewrite the "Surface composition rules" for Today (tiers), Home (rows) and Tabs (pinned);
     delete the Track rules.
   - §4 folder tree: `(tabs)/` becomes `home · calendar · today · baby · chores · lists · settings` (the
     pinned tabs are hidden unless pinned); add `src/core/prefs/`.
   - Phase 13 task 1: weights also editable in the app (G-f).
   - Add the one-line addendum pointer from section F to Phases 8–14.
   - Leave §1.3 (no subscriptions) **unchanged** until G-i is approved.
5. Edit `tech_stack.md` §5.4: add `phosphor-react-native` and `react-native-svg` (approved 4 Dec 2026).
6. Add a pointer in `CLAUDE.md` "Read first": "For redesign work, `docs/redesign_plan.md` sections A–F,
   then the named D-phase" (skip if it's already there).
7. `progress.md` entry for D0.

**Acceptance:** the documents agree with each other (grep for "Track" in `execution_plan.md`: only in
historical notes); the owner has answered G-d. No code changed, so `verify` is unaffected (run it anyway).
**Pitfalls:** don't rewrite whole sections. Make the smallest edits that remove contradictions.

---

## D1: Design tokens and theme

**Goal:** the whole app uses the olive and terracotta palette, the new member colours and (if G-d said yes)
Figtree, in light, dark and the new night set.
**Gate:** G-c ✅, G-d answered.
**Read first:** `src/ui/theme/tokens.ts`, `src/ui/theme/index.ts`, `src/ui/Text.tsx`, the token table in
`docs/design/ourfold-colour.html` (the `T=[...]` array near the end), `supabase/migrations/0002_profiles.sql`
and `0003_families_members.sql` (the `color` columns).

**Token values (copy exactly; "—" means the night set uses the dark value):**

| Token | Light | Dark | Night |
|---|---|---|---|
| background | `#F7F3EA` | `#16180F` | `#0E0C08` |
| surface | `#FFFFFF` | `#202419` | `#1B1611` |
| surfaceMuted | `#EFEADD` | `#2A2F21` | — |
| border | `#E3DCCB` | `#3A3F2E` | `#2A211A` |
| text | `#22241A` | `#EFECDF` | `#E9A27F` |
| textMuted | `#67665A` | `#ABA892` | `#8C7A6B` |
| primary | `#5F6D2F` | `#B3C27A` | — |
| primaryText | `#FFFFFF` | `#1A1E0E` | — |
| accent | `#B5562F` | `#E8916B` | `#E9A27F` |
| accentSoft (new) | `#F6E3D8` | `#3A2418` | `#2B1C14` |
| danger | `#B3261E` | `#F2B8B5` | — |
| focus | `#2F5BD3` | `#8EA9F5` | — |

Also add `primarySoft` (light `#E8ECD6`, dark `#2F3522`, night `#2B1C14`) for selected chips, the selected
tab pill and quiet cards. The prototypes use it as `--p-olsoft`; it was missing from the colour page table.

Member colours, in this order: teal `#3E8E7E`, blue `#5B7FC9`, violet `#9B6BC2`, ochre `#C2A23A`, rose
`#C26B8E`, slate `#607D8B`. Clay `#C9845B` is retired.

**Tasks**
1. `tokens.ts`: replace `palette.light` and `palette.dark` with the table, add `palette.night`, and add
   `accentSoft` and `primarySoft` to every set. Change `ColorScheme` to `'light' | 'dark' | 'night'`. Replace
   `memberColors`. Radii: add `card: 16`, `button: 14`, `sheet: 22`, `tile: 22` (keep the old names).
2. `theme/index.ts`:
   - `useTheme()` returns `{ scheme, colors }` for the **effective** scheme: a night override (task 3), else the
     person's preference (`'system' | 'light' | 'dark'`, from a small zustand store in `src/ui/theme/
     preferenceStore.ts`, default `'system'`; D12 connects it to Settings), else the system scheme.
   - Export `NightTheme`, a provider that forces `night` for its subtree (used by D9).
3. A pure helper `contrastRatio(hexA, hexB)` in `src/ui/theme/contrast.ts`, with a test asserting:
   - text on background, and text on surface, at least 4.5 in light, dark and night;
   - textMuted on background at least 4.5 in light and dark, and at least 3 at night;
   - primaryText on primary at least 4.5.

   If a pair fails, **stop and tell the owner**. Don't change the approved colours yourself.
4. Figtree (only if G-d = yes): the owner puts `Figtree-Regular/Medium/SemiBold/Bold.ttf` in
   `assets/fonts/`. Load them with the `expo-font` config plugin in `app.config.ts` (check the SDK 58 docs for
   the plugin's `fonts` option, R2). Map weights to families in `typography`, because Android ignores
   `fontWeight` for custom fonts (pitfall). Keep the type scale sizes.
5. Migration `00NN_member_colour_slate.sql` (next free number): `update public.profiles set color = '#607D8B'
   where upper(color) = '#C9845B'`, and the same for `public.family_members`. Add a pgTAP test that seeds clay
   and checks it becomes slate. Also map clay → slate in the client's colour display (`useColorNames.ts` and
   any colour lookup), so an unsynced old row never shows clay.
6. Search the code for raw hex colours outside `tokens.ts` (`grep -rn "#[0-9A-Fa-f]\{6\}" src --include=*.tsx`)
   and replace them with tokens (R16).
7. `UndoToast.tsx`: `UNDO_TOAST_MS = 6000` (G4). Update its tests.

**Acceptance:** `verify` green; the contrast test passes; pgTAP green; on two Android emulators, light and dark
both look olive and cream; a member who had clay now shows slate on both phones.
**Pitfalls:**
- Don't rename existing token keys. Every screen uses them.
- `useColorScheme()` can return `null` (treat it as light).
- Custom fonts on Android need one family per weight.
- A font config plugin needs a new dev build (G15).

**Owner's steps:** download Figtree (if chosen); push the migration; rebuild the dev build if fonts were
added.

---

## D2: Icons

**Goal:** every icon in the app is a Phosphor glyph or one of our drawn glyphs, in three weights.
**Gate:** G-b ✅.
**Read first:** `src/ui/Icon.tsx` (keep its `IconName` API), `docs/design/ourfold-icons.html` (the `G=[...]`
table for names, and the `I={...}` object of SVG paths for the drawn glyphs), and
`node_modules/phosphor-react-native` after install (check every name, R2).

**Tasks**
1. `npx expo install phosphor-react-native react-native-svg`. Ask the owner for a new dev build (G15). If
   Jest fails to parse the package, add it to `transformIgnorePatterns` in `jest.config.js`.
2. Rewrite `src/ui/Icon.tsx`:
   - Props become `{ name, size?, color?, colorToken?, weight?: 'regular' | 'bold' | 'fill' }`.
   - Stroke 1.5 is regular, 2.25 is bold; fill is for a selected tab and anything running.
   - Keep it decorative: `accessible={false}` (G8).
3. The `IconName` list (keep the old names working, add the rest):

   | IconName | Source |
   |---|---|
   | today | Phosphor `SunHorizon` |
   | calendar | Phosphor `CalendarBlank` |
   | home | Phosphor `House` |
   | settings | Phosphor `SlidersHorizontal` |
   | plus | Phosphor `Plus` |
   | baby | Phosphor `Baby` |
   | development | Phosphor `Plant` |
   | household | Phosphor `ListChecks` |
   | handoff | Phosphor `ArrowsLeftRight` |
   | medication | Phosphor `Pill` |
   | temperature | Phosphor `Thermometer` |
   | solids | Phosphor `BowlFood` |
   | bath | Phosphor `Bathtub` |
   | note | Phosphor `Note` |
   | growth | Phosphor `Ruler` |
   | timer | Phosphor `Timer` |
   | period | Phosphor `Drop` |
   | kicks | Phosphor `Footprints` |
   | contractions | Phosphor `Waveform` |
   | appointment | Phosphor `CalendarCheck` |
   | arrived | Phosphor `Sparkle` |
   | lock | Phosphor `Lock` |
   | invite | Phosphor `UserPlus` |
   | sync | Phosphor `ArrowsClockwise` |
   | offline | Phosphor `CloudSlash` |
   | undo | Phosphor `ArrowCounterClockwise` |
   | bell | Phosphor `Bell` |
   | back | Phosphor `CaretLeft` |
   | more | Phosphor `DotsThree` (iOS) / `DotsThreeVertical` (Android) |
   | share | Phosphor `Export` (iOS) / `ShareNetwork` (Android) |
   | chev | Phosphor `CaretRight` |
   | check | Phosphor `Check` |
   | chores, lists | Phosphor `ListChecks`, `ListBullets` |
   | track, family, cycle, pregnancy, fairshare, feed, feedLeft, feedRight, bottle, sleep, diaper, diaperWet, diaperDirty, pump, onDuty, shared, both | **drawn**: copy the path data from the `I` object in `ourfold-icons.html` into `src/ui/icons/drawn.ts` as `{ d: string }`, rendered with `react-native-svg` `Path` on the 24 grid with round caps and joins |

   Platform-specific names are chosen inside `Icon.tsx` with `Platform.select` (G12).
4. Tab bar icons: `weight="fill"` when focused, `regular` otherwise (`AppTabs.tsx`).
5. Tests: render every `IconName` in all three weights without crashing; snapshot-free.

**Acceptance:** `verify` green; on the Android dev build, every screen shows real icons and none is blank;
the tab bar switches between outline and fill.
**Pitfalls:**
- Check Phosphor's export names in `node_modules`. If a name is missing, pick the closest one and note it.
- Import icons by name, not the whole set, if the package offers per-icon imports (check the README) to keep
  the bundle small.
- Inner details in filled drawn glyphs need `fillRule="evenodd"`.

**Owner's steps:** new dev build (Android).

---

## D3: UI kit

**Goal:** the shared components every redesigned screen is built from, matching the prototypes.
**Gate:** D1, D2.
**Read first:** everything in `src/ui/`; in any approved design file, the CSS classes `.box`, `.it`, `.grp`,
`.card`, `.quiet`, `.btn`, `.btn.q`, `.chip`, `.mini`, `.sw`, `.fab`, `.opt`, `.tl`, `.sheet`/`.ov`,
`.undo`. They show what each component looks like.

**Tasks** (each component: tokens only, a11y labels, largest-text safe, a smoke test):
1. Restyle the existing primitives: `Button` (primary filled olive; `secondary` = olive outline; `ghost`;
   `danger`; radius `button`; min height 48), `Card` (surface, `card` radius, hairline border; variant
   `quiet` = `primarySoft` with no border; variant `live` = `accentSoft`), `ToggleRow`/`Switch` (olive when
   on), `SegmentedControl` (pill track in `primarySoft`, selected segment on `surface`), `ChoiceChips`
   (one row that **scrolls sideways and never wraps**), `TextField`, `Banner`, `EmptyState`, `UndoToast`
   (dark pill with an Undo icon, "Feed logged · Undo").
2. New components in `src/ui/`:
   - `GroupedList`: a group label (small caps, muted) plus a rounded box.
   - `ListRow`: lead icon in a 30 pt tinted square, title, optional subline, chevron or trailing control;
     variants `link` (olive text) and `danger`.
   - `ScreenHeader`: large title plus one muted line; optional back button ("‹ Home").
   - `Fab`: terracotta circle, bottom right above the tab bar, moves up while an UndoToast shows.
   - `OptionCard`: a radio card.
   - `Timeline`: dot, date, text.
   - `Sheet`: a wrapper over `@gorhom/bottom-sheet` that closes on Android back.
   - `QuietCard`.
   - `Avatar`: an initial on the member colour.
3. `ModuleScreen` scaffold (the shared module-screen pattern from `ourfold-home.html`): back to Home unless
   it is the pinned tab (prop `isTabRoot`), title and one line, an optional chip row, a scrolling grouped
   list, and an optional `Fab`. Every module screen in D8–D11 uses it.
4. Export everything from `src/ui/index.ts`.

**Acceptance:** `verify` green; a temporary dev-only gallery screen (`/debug` already exists: add a "UI kit"
section there, **not** a new route) shows every component in light and dark on Android.
**Pitfalls:**
- `@gorhom/bottom-sheet` needs `BottomSheetModalProvider` (check how `QuickLogSheet` does it).
- Avoid fixed heights on text (R17).

---

## D4: Navigation shell

**Goal:** tabs `Home · Calendar · Today · [pinned] · Settings`, Home rows, pinning with swap and Undo, the
household split, and no Track or Family tab.
**Gate:** G-a ✅, D0 done, D3.
**Read first:** `src/core/modules/shell/AppTabs.tsx`, `src/core/modules/types.ts`, `enablement.ts`,
`surfaces.ts`, `presets.ts`, `components/TrackHub.tsx`, `screens/TrackScreen.tsx`,
`screens/ModulesSettingsScreen.tsx`, `src/modules/registry.ts`, every `manifest.ts`, `src/app/(app)/**`,
`docs/design/ourfold-navigation.html` and `ourfold-home.html` (Home part). ADR 005.

**Tasks**
1. **Types** (`types.ts`):
   - Remove `trackHub`.
   - Add `homeRow?: { order: number; useLine: (ctx) => string | null }`; it uses the manifest's `icon` and
     `nameKey`.
   - Add `tab?: { pinnable: true; route: '/(tabs)/baby' | '/(tabs)/chores' | '/(tabs)/lists' }`.
   - Add `'chores' | 'lists'` to `ModuleId`. Keep `'household'` **only** as a legacy id read by enablement.
2. **Split household** into `src/modules/chores` (chores, chore_completions, the "Due today" widget, the
   calendar source, chore editor) and `src/modules/lists` (lists, list_items, "Add to list", list screens).
   Move files with `git mv`; neither may import the other (R11). If both need shared helpers (`members.ts`,
   `useUndo.tsx`), move them to `src/core/family` or `src/ui`. Update `registry.ts` and `moduleTables`.
3. **Legacy enablement:** in `computeEnabledModules`, if there is no row for `chores` (or `lists`), use the
   `household` row's value. Rows with unknown module ids (`household`, `prefs`) must be ignored safely. Write
   table-driven tests for both. **No migration is needed.**
4. **Preferences store** `src/core/prefs/` (new core folder, ADR 010):
   - A user-scope `module_settings` row with `module_id = 'prefs'`, deterministic id the same way other rows
     get theirs.
   - Config schema (zod, R14): `{ pinned?: ModuleId | null, homeOrder?: ModuleId[] }`. D12 adds more keys.
   - Hooks `usePrefs()` and `setPrefs(patch)`.
   - Default pin: `infant` if it's enabled, otherwise none.
5. **Tabs** (`AppTabs.tsx`), declared in this exact order: `home`, `calendar`, `today`, `baby`, `chores`,
   `lists`, `settings`.
   - Pinned tabs are hidden with `href: null` unless pinned **and** enabled.
   - `initialRouteName="today"` (check the Expo Router SDK 58 docs for Tabs' initial route, R2).
   - `headerShown: false`: screens draw their own `ScreenHeader`.
   - Route files `(tabs)/baby.tsx`, `chores.tsx`, `lists.tsx` re-export the module root screens with a
     guard (R12).
   - Rename `(tabs)/family.tsx` to `(tabs)/settings.tsx`; for now it shows the existing Family screen content
     under the title "Settings" (D12 redesigns it).
   - Delete `(tabs)/track.tsx`, `TrackHub.tsx`, `TrackScreen.tsx` and their tests.
   - Move the sync status badge to the Settings header.
6. **Home tab** (`src/core/modules/screens/HomeScreen.tsx`, replacing household's Home):
   - One `ListRow` per enabled module with a `homeRow`, in the person's `homeOrder` (default: life-stage
     module first, then chores, lists, then the rest).
   - The pinned one is marked "In your tab bar"; tapping it navigates to the tab, otherwise it pushes the
     module stack route.
   - "Edit" allows reordering, with "Move up/Move down" accessibility actions.
   - "Add or remove modules" opens Settings › Modules.
   - Home is never empty.
   - Add `homeRow` to infant ("Last feed 2 h 10 ago", via `useNow`), chores ("1 overdue · 3 today") and
     lists ("Shopping · 4 items").
7. **Settings › Modules** (restyle `ModulesSettingsScreen`):
   - Per module: "On" (family or user scope, as today) and "In the tab bar" (pinnable modules only).
   - Pinning when one is already pinned swaps it and shows "Lists replaced Baby · Undo" (6 s).
   - "Night shifts" and "Fair Share" are hidden here until their phases exist (G10).
8. **Partner switched off the tab you're on:** redirect to Home with one quiet line ("Sam turned off
   Lists").
9. **Quick log "+":** remove it from the global header; Today gets its own (D5).
10. **Presets** (`presets.ts`): replace `household` with `chores` + `lists` in every preset.
11. Tests: tab visibility (pinned/enabled × 0/1 pinned), swap and Undo, the legacy household fallback, Home
    ordering, the redirect on disable. Delete the Track tests.

**Acceptance:**
- `verify` green.
- On two emulators: the bar reads Home · Calendar · Today · Baby · Settings for a person who pinned Baby.
- Alex pins Chores while Sam keeps Baby (pinning is per person).
- Turning Chores off on one phone removes it from the other's Home and tab within ~5 s.
- The app opens on Today.
- A notification link to `/infant` still opens Baby.
- A link to a switched-off module still shows the module-disabled screen.

**Pitfalls:**
- **Never** leave a `Tabs.Screen` out conditionally: hide with `href: null` (Phase 4 pitfall).
- Tab order is declaration order.
- `router.navigate` to a tab vs `router.push` to the stack route: test both paths.
- Moving files breaks import paths and dependency-cruiser rules: run `npm run depcheck` early.
- The `prefs` row must not count as a module in any list.

---

## D5: Today

**Goal:** Today ranked in five tiers for the person looking, with time-of-day behaviour, the quiet state and
the "+" quick log in its header.
**Gate:** D4.
**Read first:** `TodayFeed.tsx`, `TodayScreen.tsx`, `surfaces.ts`, the three modules' Today widgets,
`docs/design/ourfold-today.html` (text sections plus the screen builder), `src/core/time/clock.ts`.

**Tasks**
1. **Time bands** in `src/core/time/dayPart.ts` (pure, R23, R26):
   `dayPart(instant, tz) → 'morning' (06–11) | 'day' (11–18) | 'evening' (18–22) | 'night' (22–06)`, plus
   `isSundayEvening` (Sunday 17:00–21:00). Table tests in the 6 test zones, including DST nights.
2. **Ranking model** (`types.ts`): a widget's `priority`/`usePriority` returns
   `{ tier: 1|2|3|4|5, soonest?: Instant } | null` instead of a number. Sort by tier ascending, then soonest
   ascending, then registry order. Keep "6, then Show N more". Tier meanings, from the design:
   - 1: live (running timer, a handover due now);
   - 2: needs you (your overdue or due-soon tasks, a task handed back, tonight's shift in the evening);
   - 3: coming up (the next event within a few hours, the baby summary);
   - 4: good to know (the partner's activity, tasks for anyone, later events);
   - 5: gentle (suggestions; each with "Not now" / "Don't ask again").

   Migrate the existing widgets: running timers → 1; due today → 2 if yours and overdue or due within 2 h,
   else 4 for Anyone; next up → 3 within 3 h, else 4; baby summary → 3.
3. **Header:** "Today", the date line, a one-line plan in the morning ("3 things today, 2 for you"), and the
   terracotta "+" that opens the existing Quick-Log sheet (moved out of the global header in D4).
4. **Quiet state:** when no card is in tiers 1–2, show one `QuietCard` ("Nothing needs you right now") and the
   next item.
5. **Night:** between 22:00 and 06:00, if Baby is on, show the night quick log entry. Until Phase 12, on both
   phones; after it, only on the on-duty phone. Otherwise show a calm dark Today.
6. **Cards follow the card rules:** title + one "why now" line, at most one action (Stop, Done, Log); tasks
   tick on the card with Undo; your tasks rank above your partner's.
7. **States:** first sync ("Getting your family's things…"), offline line ("Saved on this phone. It will
   sync when you're back online."), a partner turning off a module (cards fade, one line).
8. Tests: the ranking table (tiers × soonest × ties), dayPart, the quiet state, "Show N more".

**Acceptance:** `verify` green; on emulators, a running feed is first on both phones; Sam's own overdue chore
outranks an Anyone chore; at 23:00 (set the emulator clock) Today shows the night entry.
**Pitfalls:**
- `usePriority` is a hook: never call it conditionally.
- The Sunday Fair Share card waits for Phase 13 (G10).

---

## D6: Calendar look (no data changes)

**Goal:** the calendar looks and navigates like the design, using today's data.
**Gate:** D3, D4.
**Read first:** `src/modules/calendar/**`, `docs/design/ourfold-calendar.html` (views, item shapes,
notification wording), ADR 007.

**Tasks**
1. Views on phones: **Day** (week strip on top, then the day timeline via `@howljs/calendar-kit`),
   **Month** (one dot per member colour, with initials in the legend) and **List**. Remove the 7-column Week
   view on phones; keep its code behind a "tablet" check only if that's trivial, otherwise delete it and note
   it.
2. Item shapes (the design's "three kinds"): event = filled bar in the member colour; task = checkbox row;
   baby item = rounded chip with the baby glyph. Every item carries an initial or name (G3). "Whole family"
   uses the two-circles mark.
3. Filter chips in one scrolling row: Whose (each member, Anyone) and Show (Events, Chores, later sources).
4. The event editor restyled with the kit. Keep "This event / All events" for repeating events.
5. Today's date in olive; nothing terracotta except an overdue task.

**Acceptance:** `verify` green; on emulators, the existing recurrence and time-zone checks from Phase 6 still
pass (event made in Europe/Bucharest shows correctly in America/New_York).
**Pitfalls:** calendar-kit's theme props: read its type definitions (R2). Don't touch recurrence logic.

---

## D7: Calendar data: tasks, reminders, "Whole family", baby tasks

**Goal:** the data the Calendar design needs, with reminders scheduled on the doer's own phone.
**Gate:** D6.
**Read first:** migrations `0014_household.sql`, `0015_calendar.sql`, `src/core/notifications/**`, the
chores repo, the calendar repo, the "Who it's for", "Notification wording" and "What this changes" sections
of `ourfold-calendar.html`.

**Tasks**
1. Migration `00NN_calendar_tasks.sql`, with RLS (unchanged policies cover the new columns) and pgTAP:
   - `chores`:
     - `assigned_by uuid` (who gave it);
     - `reminders jsonb not null default '[]'`, at most 2, each `{ kind: 'morning'|'1h'|'at'|'time', time?: 'HH:mm' }`
       (check constraint on the array length);
     - `notify_when_done boolean not null default false`;
     - `notify_if_not_done_by text` (`'HH:mm'`, nullable);
     - `child_id uuid` (baby tasks).
   - `calendar_events`:
     - `whole_family boolean not null default false`;
     - `reminders jsonb not null default '[]'` (same shape).

     Copy `reminder_minutes` into `reminders` in the migration, and keep the old column readable for one
     release.
   - Client `schema.ts` files: booleans as `integer`, JSON as `text` (R20). Zod schemas for `reminders` (R14).
   - Add the columns to `powersync/sync-config.yaml` if the streams list columns explicitly.
2. **Reminders on the doer's phone:**
   - Each device's `notifications(ctx)` returns reminders only for items whose doer is **this** user (or
     both, for Anyone).
   - The first tick of an Anyone task cancels the other phone's reminder on the next replan (sync-driven).
3. **Quiet nights** in `core/notifications/plan.ts`: non-urgent reminders that would fire between 22:00 and
   07:00 move to 07:00. Baby tasks set to Anyone go only to the on-duty parent; until Phase 12, both.
   Unit-test it across DST.
4. **Editor:**
   - "For" picker: people, "Whole family", "Anyone" (tasks only; children can be attached but never do a
     task).
   - Up to two reminders.
   - The creator's switches "Tell me when it's done" and "If it's not done by …, tell me".
   - On save, set `assigned_by` when the doer isn't you.
5. **"Sam asked you…", "Alex finished…", "…isn't done yet"** need a message to the *other* phone. That means
   push (D16). Until D16 exists, show these only in-app: a tier-2 Today card for the doer and a tier-4 line
   for the creator. **Do not** fake them with local notifications.
6. **Baby tasks:** a repeating chore with `child_id` shows as a baby item. The Day view shows a one-line
   daily summary of logs ("6 feeds · 5 nappies").
7. Tests: reminder expansion and the quiet-night shift (table and property tests), the Anyone close-out,
   zod parsing of bad JSON (logged and skipped).

**Acceptance:** `verify` green; pgTAP green; on emulators, a task Sam gives Alex with "1 hour before" fires
on Alex's phone only; a 23:30 reminder fires at 07:00.
**Pitfalls:**
- Reminder instants come from `core/time` (wall-clock time + `tzid`).
- The 64-notification limit: the scheduler already caps at 60; keep it.
- Existing rows have `'[]'` defaults, so nothing breaks.

**Owner's steps:** push the migration; deploy the Sync Streams if they changed.

---

## D8: Baby by day

**Goal:** the Baby tab's day overview: summary, quick log grid, today's log, Notes entry and links to
History, Charts, Growth and Medicine. Plus the small logic changes.
**Gate:** D3, D4 (D10 adds Notes; leave a hidden slot until then, G10).
**Read first:** `src/modules/infant/**` (especially `useCareActions.ts`, `RunningTimers.tsx`,
`QuickButtons.tsx`, `logic/summaries.ts`), `ourfold-baby.html` (sections "The rest of Baby, by day", "States
and edge cases", "What the build would need"), `src/core/time/age.ts`.

**Tasks**
1. `InfantScreen` on `ModuleScreen` (tab root when pinned):
   - a summary card: name, age, "Last feed 2 h 10 ago · next side right", today's totals;
   - running timers (terracotta, the only accent on screen);
   - quick log grid;
   - today's log list;
   - a row of links: History · Charts · Growth · Medicine.
2. **A feed or sleep start ends the other running timer** in `useCareActions`, in one write batch. **One Undo
   restores both.** Unit-test it.
3. **Bottle remembers the last amount and content:** read the last bottle row; − and + step 10 ml (or 0.5 fl
   oz if the person's unit is oz, after D12). No schema change.
4. **"Still going?" line** after 2 h of feeding or 14 h of sleep: a quiet line with a time picker to stop at a
   chosen time. These limits are app constants, not advice (G11).
5. **Born early:** if `due_date − birth_date > 21` days, the age reads "10 weeks · 6 weeks corrected" (use
   `core/time/age.ts`).
6. **Medicine before the interval:** a calm line "Your interval allows the next dose from 04:10". Logging is
   still allowed, with no red.
7. **Twins:** a big name switch at the top. "Log for both" for diapers, bottles and sleep; feeds are per
   baby, and two can run at once.
8. Restyle History, Charts, Growth and the entry editors with the kit (no logic change).

**Acceptance:** `verify` green; on emulators, start a sleep and then a feed: the sleep stops, one Undo brings
both back; Bottle → Save logs last time's amount in 2 taps.
**Pitfalls:**
- Timers derive from `started_at` with `useNow` (G6).
- Both phones stopping a timer: the earliest stop still wins (server rule); show "Sam stopped it at 03:21".

---

## D9: The night look

**Goal:** the dim, one-thing-at-a-time Baby screen for 3 a.m.
**Gate:** D8, D1 (night palette), G-e ✅.
**Read first:** `ourfold-baby.html` (the 3 a.m. rules, "When the night look turns on", "Taps to log"),
`src/ui/haptics.ts`.

**Tasks**
1. `NightLookScreen` in the infant module, wrapped in `NightTheme`. Contents, top to bottom:
   - the baby's name;
   - "Last feed 2 h 04 ago · 00:50 · left";
   - a running strip with big Switch side and Stop;
   - four big tiles: Feed left/right (the next side marked), Sleep (or "Woke up"), Diaper, More.

   Tiles are at least 88 pt and sit in the lower two thirds. Icons are bold weight. No charts, no history.
2. **Taps:**
   - feed: 1 tap;
   - diaper: 2 (then Wet, Dirty or Both);
   - bottle: 2 (Bottle → Save);
   - medicine: **3** (More → the medicine → "Log a dose"; approved exception);
   - temperature, pump, note, bath: More, then a short form.
3. **Undo** sits in the footer row at night (not as a floating toast over buttons), 6 s. One light haptic per
   log (`expo-haptics`; Android `CONFIRM`). Never a sound.
4. **When it turns on:**
   - by hand with a "Night" button on the Baby tab;
   - automatically 22:00–06:00 (default, changeable in Settings after D12).

   Put the "should the night look show now?" decision in one pure function
   `shouldShowNightLook({ now, tz, prefs, onDuty })` so Phase 12 can add the shift rule.
5. **Android back** closes a sheet first, then the night look. It never stops a timer. Leaving never stops a
   timer.
6. **Accessibility:** labels like "Start feed, left side, next side"; after a log, announce "Feed started,
   left. Undo available."; at the largest text, tiles go to one column.
7. Tests: `shouldShowNightLook` across zones and DST; tap counts in component tests (one press starts a
   feed).

**Acceptance:** `verify` green; on an emulator at 03:00, Baby opens in the night look; nothing on screen is
white; Android back leaves the timer running.
**Pitfalls:**
- Never change screen brightness.
- The status bar must be light-on-dark here (`expo-status-bar`).

---

## D10: Baby notes

**Goal:** parents keep notes about the baby (weight, health, feeding, sleep, other), shared, searchable and
pinnable.
**Gate:** D8.
**Read first:** `ourfold-baby.html` (Notes sheet, Notes screen, the `child_notes` row in the build table),
migration `0016_infant.sql` (style to copy), the growth repo.

**Tasks**
1. Migration `00NN_child_notes.sql`, with RLS and pgTAP (member read/write, non-member ✗):
   - `child_notes`: `id`, `family_id`, `child_id`, `kind` (`weight|health|feeding|sleep|other`), `text`
     (≤ 2000), `pinned` boolean default false, `measurement_id uuid` (nullable link to
     `growth_measurements`), `edited_by uuid`, `created_at`, `updated_at`, `deleted_at`, `created_by`;
   - a soft-delete trigger like the others;
   - the publication line, and the Sync Streams line in the `family` stream.
2. Client `schema.ts` and `repo.ts`:
   - `useChildNotes(childId, { query, kind, pinnedOnly })`; search runs in SQL with `LIKE` on text and kind
     (R13);
   - mutations: add, edit (sets `edited_by`), pin and unpin, soft delete with Undo.
3. **Weight notes:** "Add a note" with kind *weight* has kg/cm steppers (0.1 kg steps, starting at the last
   value). Saving writes **one** `growth_measurements` row and a note linked to it by `measurement_id`, in one
   transaction. Growth and Notes then show the same record.
4. **UI:**
   - a Notes section on the Baby tab (last weight, pinned notes, "Add a note");
   - a Notes screen with a search field, filter chips (Pinned, Weight and size, Health, Feeding, Sleep,
     Other) and pin buttons;
   - "edited by Sam";
   - empty state "Notes you add about Robin stay here.";
   - saving an empty note is blocked with a calm error.
5. Tests: search, filters, the weight path (one measurement plus one note), Undo.

**Acceptance:** `verify` and pgTAP green; a note added on one emulator appears on the other in ~5 s; a
weight note shows in Growth too.

**Owner's steps:** push the migration; deploy the Sync Streams.

---

## D11: Chores and Lists screens

**Goal:** the Chores and Lists module screens from `ourfold-home.html`, plus "Skip this time".
**Gate:** D4 (split done), D7 (task fields).
**Read first:** `ourfold-home.html` (Chores, Lists, states table), `src/modules/chores/**`,
`src/modules/lists/**`, `logic/completion.ts` (stable completion ids).

**Tasks**
1. **Chores** on `ModuleScreen`:
   - title line "3 for you today";
   - chips: Whose (members, Anyone);
   - groups: Overdue · Today · This week · Done;
   - a tick on the left, who on the right;
   - effort shown as 1–3 dots;
   - Undo 6 s;
   - a "+" FAB opening the same task sheet as Calendar.
2. **Skip this time:**
   - Migration `00NN_chore_skip.sql`: `chore_completions.skipped boolean not null default false`, with
     pgTAP.
   - A skip writes the **same stable completion id** with `skipped = true`, so ticking and skipping the
     same occurrence can't both exist.
   - A missed repeating chore stays as **one** overdue row, not a pile of copies.
   - Fair Share (Phase 13) must ignore skipped rows: add a code comment and a note in `progress.md`.
3. **Both tick the same chore:** the first wins (existing rule); the other phone shows "Alex did this at
   14:02".
4. **Lists** on `ModuleScreen`: list of lists grouped by kind (shopping, to-do, packing); inside a list, an
   add field at the top, unchecked items in your order, checked items folded under "Done"; swipe to check or
   delete with action alternatives (G8); drag reorder with "Move up/down".
5. Home rows for both (D4 added the hooks; finish the wording).
6. Tests: skip vs tick on the same occurrence, the single overdue row for missed repeats, grouping.

**Acceptance:** `verify` and pgTAP green; on two emulators, a tick on one appears on the other; a skip
leaves no completion credit.

**Owner's steps:** push the migration; deploy the Sync Streams if columns are listed.

---

## D12: Settings

**Goal:** Settings as designed: six groups, live effects, and person-level preferences.
**Gate:** D4, D3.
**Read first:** `ourfold-settings.html` (the `SCR` object has every screen in order),
`src/core/family/screens/*`, `src/core/auth/screens/AccountScreen.tsx`, `src/core/family/api.ts` (RPCs
`leave_family`, `create_invite`), `src/core/prefs/` (from D4).

**Tasks**
1. **Root:**
   - a "You" card (avatar, name, "Name and colour · email");
   - Family group: Family, Modules;
   - Your day group: Notifications, Night look; Fair Share is hidden until Phase 13;
   - Privacy and security;
   - App group: Appearance and units, Help and about;
   - Sign out on its own, last.
2. **You:** a name field; 6 colour swatches, the partner's colour disabled with their name under it; "How":
   the sign-in method(s) (reuse `AccountScreen` linking).
3. **Family:**
   - the family name and home time zone;
   - adults; while the partner hasn't joined, a dashed "Waiting for your partner" row → an invite screen
     (code, "Valid for 72 hours · works once", Share, New code);
   - children → the child page (name, birth date, due date, the corrected-age note, optional sex "only for
     growth charts");
   - "Leave this family" → a screen explaining what happens → the `leave_family` RPC.

   Hide the "Something difficult has happened" link until design step 8 exists (G-m, G10).
4. **Preferences** (extend the `prefs` zod schema):
   - `theme` (system/light/dark) → D1's preference store;
   - `weightUnit` kg|lb and `volumeUnit` ml|oz: **display only; stored values stay metric**. Pure
     converters go in `src/core/prefs/units.ts`, with tests;
   - `weekStart` mon|sun → calendar views;
   - `nightLook` { mode: 'window'|'off', from, to } → `shouldShowNightLook`; 'shifts' comes in Phase 12;
   - `notifications` { tasks, reminders, handoverBrief, partnerLogs (default off), hideDetails }.

   `hideDetails` makes every local notification's text "You have an update in Ourfold" (cycle and
   pregnancy are always discreet, R33).
5. **"A former member":** wherever a `created_by`, `logged_by` or `completed_by` user has no readable
   profile, show "a former member" (one helper in `core/family`).
6. **Help and about:** the disclaimer in full, privacy policy and terms (placeholder URLs from config),
   version.
7. **Sign out with unsent logs:** "3 logs haven't reached the family yet." with "Wait and sign out" or "Sign
   out anyway". Read the PowerSync upload queue count (check the SDK API, R2).
8. Leave Privacy rows for Phase 14 hidden (G10). Privacy shows the "No ads, no tracking, no analytics" card
   and the App lock row (D13).
9. Tests: the units converters (round trip, display rounding), `hideDetails` text, the former-member
   helper, the colour lock.

**Acceptance:** `verify` green; on emulators, changing Sam's colour recolours Sam's items on Alex's phone;
switching to lb changes weights everywhere on Sam's phone only; with "Hide details" on, reminders read "You
have an update in Ourfold".
**Pitfalls:**
- Offline: name, colour, units and notifications save locally. Invite, leave and delete need a connection;
  their buttons say "Needs a connection".

---

## D13: App lock

**Goal:** optional face or fingerprint lock, with the night look allowed through during your shift or
window.
**Gate:** G-g ✅, D12.
**Read first:** the `expo-local-authentication` docs for SDK 58 (R2), `ourfold-settings.html` (privacy
screen, locked preview).

**Tasks**
1. `npx expo install expo-local-authentication` (in tech_stack §5.4). Add the Face ID purpose string in
   `app.config.ts` (iOS). New dev build (G15).
2. **Device-only settings** in SecureStore (not synced): `lock` on/off, `lockAfter` (at once / 1 min /
   5 min), `nightOpen` (default **on**).
3. **The lock gate** at the app root:
   - on app start and on foreground after `lockAfter`, show a locked screen ("Ourfold is locked", "Use Face
     ID to open" / "Use your fingerprint or face");
   - if `nightOpen` is on and `shouldShowNightLook` is true, the night look opens without the lock and
     **everything else stays locked**;
   - if the device has no biometrics enrolled, the switch is disabled with a line saying why.
4. Labels: iPhone "Lock with Face ID"; Android "Lock with fingerprint or face".
5. Tests: the gate's decision function (locked × nightOpen × night × time since background).

**Acceptance:** `verify` green; on an emulator with a fingerprint enrolled, the lock asks on start; at 03:00
with `nightOpen`, the night look opens and Settings stays locked.

**Owner's steps:** new dev build.

---

## D14: App icon, splash and notification icon

**Goal:** the "Two circles" icon everywhere.
**Gate:** G-l answered, D1.
**Read first:** `app.config.ts`; the SDK 58 docs for `icon`, `ios.icon` (light, dark and tinted variants),
`android.adaptiveIcon` (foreground, background, monochrome) and the `expo-splash-screen` plugin; the app icon
section of `ourfold-icons.html`.

**Tasks**
1. SVG sources in `assets/icon-src/`. Light: olive `#6f7d3c` and terracotta `#c9673f` circles overlapping on
   cream `#f4efe4`, overlap `#3d4224`. Dark: on `#262a19` with a cream overlap. Monochrome: the outline.
   Android notification icon: a white silhouette on transparent.
2. PNGs at the sizes the docs require, made by the owner or the approved one-off tool (G-l).
3. Wire everything in `app.config.ts`; splash background cream (light) / `#16180F` (dark).

**Acceptance:** after a new build, the launcher icon, the themed (monochrome) icon on Android 13+, the splash
and the notification icon are correct.

**Owner's steps:** export the PNGs (if not tooled); new dev build.

---

## D15: Onboarding and joining (no payments)

**Gate:** **G-h must be ✅.** If the owner changed the design when approving, follow the change.
**Goal:** the first run from `ourfold-onboarding.html`, without the trial and payment parts (M-phases).
**Read first:** the onboarding design (paths, edge cases), the `src/app/(auth)` and `(onboarding)` routes,
`src/core/auth/screens/*`, `src/core/family/screens/*`, `LifeStageScreen.tsx`, `presets.ts`.

**Tasks**
1. **Order, starting a family:** welcome → sign in (Apple only on iPhone and only once G-k allows it; Google;
   email code) → About you (name, colour) → Your data (consent, disclaimer) → "Where is your family right
   now?" → Your family (name, time zone from the phone) → [trial: M3] → Invite your partner (or later) →
   Today. Add a progress bar ("2 of 6").
2. **Life stage asks only what that stage needs:**
   - Expecting: a due date.
   - Baby is here: name and birth date, "Born early? Add the due date", "Twins? Add a second baby".
   - Trying: a privacy note.
   - Family with kids: "add children later".

   Creating the family also creates these children rows and turns on the preset's modules.
3. **Joining:** welcome → "I have an invite code" (or the `join/[code]` link, code prefilled) → sign in →
   enter the code (6 characters; uppercase as typed; "Codes never use O, 0, I or 1" as soon as one is typed)
   → "Join Sam's family?" (who's in it, what's shared, before anything happens) → About you (the partner's
   colour disabled) → Your data → Today.
4. **Errors:**
   - wrong and expired codes give the same words: "That code didn't work. Check it with your partner, or ask
     them for a new one.";
   - tapping "Start a family" while you were invited asks "Joining someone? Use the code they shared
     instead.";
   - offline: "Needs a connection", and what was typed is kept.
5. **Notifications are not asked for here.** Ask the first time a reminder or handover needs them (already
   the rule since Phase 4).
6. Tests: the flow order guard (`Stack.Protected`), code input normalisation, stage → fields → children
   rows.

**Acceptance:** `verify` green; on two emulators, Sam creates a family with a baby, shares the link, Alex
joins from it and lands on Today within one sync.

---

## D16: Push between parents

**Gate:** G-j ✅ (Firebase for Android push). For iPhone, also G-k.
**Goal:** the partner messages the Calendar design needs ("Sam asked you…", "Alex finished…", "…isn't done
yet", "handed back") and the base that Phase 12's handover brief reuses.
**Read first:** `src/core/notifications/push.ts`, migration `0008_push_tokens.sql`, Phase 12 task 4 in
`execution_plan.md`, Supabase Edge Function docs (database webhooks).

**Tasks**
1. Edge Function `notify-family` (Deno): called by a database webhook on chores insert/update. It works out
   the message, from the Calendar design's wording table, and sends an Expo push to the right person's tokens.
   It respects that person's `hideDetails` and quiet nights.
2. A notification for "not done by" is a scheduled check. Use a Supabase cron (`pg_cron`) only if it's
   available on the plan; otherwise ask the owner.
3. Remove D7's in-app-only stand-ins where push now covers them (keep the Today cards).
4. Tests: `supabase functions serve` with a mocked Expo endpoint (as Phase 12 planned).

**Pitfalls:**
- The service role key exists **only** inside the function (R5).
- The webhook secret is set by the owner.

---

## M1–M3: Paid app with a 14-day free trial (all gated on G-i)

Do not start until the owner has:
1. approved the onboarding design (G-h);
2. chosen the after-trial rule;
3. approved changing `execution_plan.md` §1.3;
4. approved `react-native-purchases`.

The design and its edge cases are in `docs/design/ourfold-onboarding.html` ("How paying works", "States and
edge cases", "What the build would need").

**M1: Store setup (owner, with Claude's checklist):**
- Google Play:
  - Play Console account (manual_tasks I1);
  - payments profile;
  - the app created, with a build uploaded to internal testing (Play Billing doesn't work before that);
  - yearly and monthly subscriptions, each with a 2-week free-trial offer;
  - license testers.
- Apple (once G-k exists): Paid Apps agreement, tax, bank; one subscription group, two products, each with a
  2-week free-trial introductory offer.
- RevenueCat:
  - a project with both apps;
  - an entitlement `family`, and an offering with both packages;
  - the Google service-account credentials;
  - a webhook URL with an authorization secret (the owner sets it as a Supabase function secret, R5).

  Claude writes the checklist into `manual_tasks.md`.

**M2: The family's plan on the server:**
- Migration `00NN_family_plans.sql`:
  - `family_plans` (`family_id` unique, `payer_user_id`, `store`, `product`,
    `status` trial|active|grace|expired, `trial_ends_at`, `expires_at`, `updated_at`);
  - RLS: members **read only**; no client writes; pgTAP;
  - synced read-only in the `family` stream.
- Edge Function `revenuecat-webhook`:
  - check the authorization header;
  - map the RevenueCat app user id (**the Supabase user id**) to that user's current family;
  - upsert the row.

  **Cross-platform family access is not built into the stores or RevenueCat**; this row is how Alex on
  Android is covered by Sam's App Store purchase.
- `src/core/plan/` (new core folder, ADR):
  - `usePlan()`;
  - a pure `planGate({ plan, now, tz, afterTrialRule })` → `{ canAdd, canAddBabyLogs, showLapseCard }`.

  **Night rule:** if the plan lapsed after 22:00, `canAdd` stays true until 08:00 local, and nothing about the
  plan is shown in the night look. Table tests across zones and DST.

**M3: Trial and plan screens:**
- `npx expo install react-native-purchases`. Configure it with the user id after sign-in. New dev build.
- **The trial screen sits in onboarding after "Your family":**
  - "14 days free, then {store price} a year" as **one** headline, the price as prominent as "free" (App
    Review rejects paywalls that make the trial louder);
  - plan cards with the store's localised prices (never hard-coded);
  - a timeline (today / reminder day 12 / plan starts);
  - legal lines; Restore purchases; Terms; Privacy.
- If the person isn't eligible for a trial, say "starting today". Check the SDK's eligibility API per
  platform (R2).
- The joiner sees "You're covered" and never a paywall. Nobody is offered a plan while the family has one.
- Day 12 at 10:00: a local notification and a Today card **for the payer only**.
- Lapsed: the Today card, "Paused" on quick actions per `planGate`, and "See plans" (either adult may
  subscribe).
- Settings › Family › "Your plan" (status, ends or renews, billed to, "Manage in the App Store/Google Play"
  for the payer only, Restore purchases).
- The Delete account line (Phase 14 addendum).

**Acceptance:**
- Android: a license tester completes a trial purchase.
- The partner's Android phone unlocks via `family_plans` with no purchase.
- Cancelling in Play and expiring shows the lapse card the next morning, not at night.

---

## G. Hurdles we already know about (read before the phase that names them)

| Hurdle | Where | What to do |
|---|---|---|
| Tabs break if a `Tabs.Screen` is rendered conditionally | D4 | Declare every tab; hide with `href: null`. |
| React Compiler freezes clock-derived values | D5, D8, D9 | `useNow` for anything that ticks; test that the text changes after advancing the fake clock. |
| Household → Chores + Lists without losing anyone's settings | D4 | Legacy fallback in `computeEnabledModules`; no data migration. |
| Old clay member colour in the database and in unsynced rows | D1 | Server migration plus a client display map. |
| Native packages need a new dev build, and only the owner can run EAS | D2, D13, D14, M3 | Do the JS work first; ask early; meanwhile test in Jest. |
| Phosphor names differ between versions | D2 | Check the names in `node_modules` before writing the map. |
| Jest can't parse ESM packages | D2, M3 | Add them to `transformIgnorePatterns`. |
| Custom fonts and `fontWeight` on Android | D1 | One font family per weight. |
| Messages to the *other* phone need push; Android push needs Firebase (H6); iPhone needs the Apple account | D7, D16 | In-app cards until D16; never fake with local notifications. |
| Reminders at night | D7 | Quiet window 22:00–07:00 in the planner, tested across DST. |
| A missed repeating chore piling up | D11 | One overdue row; skip uses the stable completion id. |
| Weight note and growth measurement drifting apart | D10 | One transaction, linked by `measurement_id`. |
| Units | D12 | Convert for display only; store metric. |
| App lock vs the 3 a.m. rule | D13 | `nightOpen` lets only the night look through. |
| Sync Streams must be redeployed for new tables or columns | D7, D10, D11, M2 | The owner deploys; check line by line against `powersync/sync-config.yaml`. |
| Play Billing needs an uploaded build and license testers | M1 | Owner tasks before M3 can be tested. |
| Cross-platform family plan | M2 | Server table fed by the RevenueCat webhook, keyed by the Supabase user id. |
| Plan lapse at 3 a.m. | M2 | `planGate` night rule; the card waits until 08:00. |
| Designs that don't exist yet (pregnancy, cycle, loss) | Phases 9, 10, D12 | Hide links (G10); build logic only. |

---

## H. Checklist at the end of every D-phase (copy into the progress entry)

- [ ] Gate was ✅ before starting
- [ ] Only this phase's tasks; nothing from a later phase
- [ ] `npm run verify` green; `npx supabase test db` green if SQL changed
- [ ] No raw colours or sizes outside tokens; every string in `en.json`
- [ ] Light, dark (and night where used) checked on the Android emulator
- [ ] Largest text size checked on the main screen of the phase
- [ ] TalkBack labels on new touchables
- [ ] Android back behaviour checked (sheets, night look)
- [ ] Owner's steps written (migrations, Sync Streams, dev build), iPhone steps marked "paused"
- [ ] Deviations and open questions written in `progress.md`
- [ ] Committed (conventional message, `verify` green). **STOP and wait for approval.**
