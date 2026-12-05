# Ourfold (Family OS) — Master Execution Plan

> **Audience:** the coding LLM (Claude Code or another model) that builds this app, phase by phase.
> **Read this whole section 0–9 before every phase.** Then read only the phase you were asked to execute.
> Companion files: `tech_stack.md` (what and why), `manual_tasks.md` (what the human sets up).
> Redesign (approved December 2026): `docs/redesign_plan.md` (D-phases, ADRs 010 and 011).

---

## 0. How to use this file

1. You execute **exactly one phase per session**, the one the owner names. Never start the next phase on your own.
2. At the start of a session: read `CLAUDE.md`, this file's sections 0–9, the target phase, and `docs/progress.md`.
3. Work through the phase's **Tasks** in order. Tick them off in `docs/progress.md` as you go.
4. A phase is done only when **every Acceptance Criterion passes** and `npm run verify` is green.
5. Then **STOP**: write the phase summary in `docs/progress.md` (what was built, what was skipped, open questions) and wait for the owner's approval.
6. If something in this plan is impossible, ambiguous, or contradicts the installed library's real API: **stop and ask**. Do not improvise architecture.

**Phase start prompt (the owner will paste this):**
```
Read CLAUDE.md, execution_plan.md sections 0–9, and docs/progress.md.
Execute Phase <N> only. Follow the Global Rules. Stop when the acceptance
criteria pass and report back. Ask before adding any dependency or
deviating from the plan.
```

---

## 1. Context injection: what we are building

**Product:** **Ourfold**, a *Family Operating System* for iOS (Android-ready). One calm app that follows a family through life stages: **menstrual cycle → trying to conceive → pregnancy → newborn & infant → toddler**, alongside the things every household needs: **a shared calendar, chores and lists**.

**The two architectural pillars (never compromise these):**

1. **Modularity.** Each feature is a *module* the family switches on or off for their current life stage. Example: a mother turns **Pregnancy** off and **Infant** on, keeps **Household** and **Cycle**. The UI must adapt with no clutter. Modules plug into a few shared surfaces (Today, Calendar, Home, Quick-Log). A person may pin one module as a tab (ADR 010).
2. **Co-parent sync.** Two (or more) adults share one *family*. Calendar, chores, lists, children and baby-tracking data sync in near real time and work fully **offline**. Personal health data (cycle) stays **private** to its owner unless they explicitly share a summary.

**Users:** two co-parents (any genders), optionally a caregiver (grandparent, nanny) later. Users are adults. The children are subjects of data, not users.

**Product principles:**
- **Two taps to log anything** (night-time, one-handed, half asleep; one approved exception: medicine takes 3, redesign gate G-e). Big targets, haptics, undo instead of confirm dialogs.
- **Today is the home.** One prioritized feed of what matters now, composed from active modules.
- **Calm, never alarming.** Neutral language, no red warnings for normal variation, no medical claims.
- **Private by default.** Health data is minimized, encrypted on device, never used for ads, never sent to analytics.
- **Fair and shared.** The app should reduce the mental load and make it visible, not add to it.

### 1.1 Competitor lessons we unify

| Source app | What they do best | What we take | What we avoid |
|---|---|---|---|
| The Wonder Weeks (infant "leaps") | Reassurance: "this fussy phase is normal and temporary", age computed from **due date** | Development windows computed from due date, framed as reassurance, with play ideas | Their proprietary leap names, schedule and text (IP). Overstated science. |
| Huckleberry (baby tracking) | One-tap timers, nap-time prediction ("sweet spot"), caregiver sharing, Live Activity timer | Fast Quick-Log, running timers visible to both parents, simple wake-window suggestions | Paywalling basic logging; dense charts nobody reads at 3 a.m. |
| Flo (female health) | Polished cycle predictions, symptom logging, pregnancy mode, partner mode, anonymous mode | Predictions with honest ranges, symptom log, partner sees only a shared *summary* | Sharing health data with third-party analytics (Flo's 2021 FTC case). Engagement-bait content. |
| FamilyWall (family organizer) | Shared calendar with member colours, shared lists, one family space | Member-coloured shared calendar, lists, chores | Clutter: chat, location, meal planner and everything else on one screen |

**How we unify without overwhelming:** modules contribute *cards* to one Today feed (ranked by urgency, capped at 6 with "show more"), *items* to one Calendar, and *actions* to one "+" Quick-Log sheet. Life-stage presets ("Trying to conceive", "Expecting", "New baby", "Family with kids") switch on sensible module sets in one tap during onboarding.

### 1.2 Novel features (our differentiators)

1. **Shift Handoff & On-Duty Mode (module `handoff`).** Parents mark who is "on duty" (e.g. nights split 22:00–02:00 / 02:00–06:00). Night-time alerts and reminders go **only to the on-duty parent**, and the other phone stays silent. At shift change, one tap creates a **Handoff Brief**: last feed (time, side/amount), last diaper, current nap and wake window, meds given and when the next dose is allowed, and a free-text note. The incoming parent gets it as a push notification.
2. **Life-Stage Autopilot (core `lifestage` engine).** Data flows across stages instead of starting over. Logged cycles give a suggested due date when a pregnancy is confirmed. The due date becomes the child's due date, so corrected age is automatic. Recording the birth creates the child profile, *proposes* turning Pregnancy off and Infant + Development on, pauses cycle predictions, and later asks gently about the first postpartum period to resume them using only post-birth cycles. Pregnancy loss has its own respectful path that immediately stops every pregnancy and baby notification.
3. **Fair Share (module `fairshare`).** An opt-in, non-judgmental weekly view of visible *and* invisible work across both parents: chores completed, care events logged, night shifts covered, appointments created. Each task type has a small effort weight. It suggests rebalancing ("Sam has covered 5 of the last 7 nights") and offers **Recovery Mode**: for the first 6 weeks postpartum it proposes reassigning the birthing parent's chores.

### 1.3 Non-goals for v1
In-app chat, location sharing, meal planning, AI chat assistant, web app, subscriptions/paywall, caregiver role UI, HealthKit, widgets (the last two are stretch phases).

---

## 2. Tech stack summary (details in `tech_stack.md`)

TypeScript (strict) · React Native via **Expo** (dev builds, not Expo Go) · **Expo Router** · **PowerSync** on-device SQLite (OP-SQLite + SQLCipher) · **Supabase** (Postgres + RLS, Auth, Edge Functions, Storage) · Zustand for UI state · zod · `src/core/time` (own epoch-day maths + `Intl`, ADR 003) · rrule · react-native-calendars + @howljs/calendar-kit · victory-native · Jest + fast-check · dependency-cruiser · EAS Build/Submit/Update.

**Dev environment facts:** the machine is **Windows 11**, shell is **PowerShell** (Git Bash is also available). There is **no Xcode and no iOS Simulator**. The app is tested on the owner's physical iPhone through an EAS **development build**, **and on Android in every phase**: the Android Studio emulator on this PC (or the co-parent's real Android phone) runs an Android development build and acts as the "second parent" device. The App Store launch comes first, but Android must never be broken (rules R35–R37).

---

## 3. Global Rules (non-negotiable)

### 3.1 Process
- **R1.** One phase per session. Stop at the end and report. Never "get ahead".
- **R2.** Read before you write: open every file you will modify and the relevant type definitions in `node_modules` before using a library API. If you cannot confirm an API exists, **ask**, and don't guess.
- **R3.** **No new dependencies** beyond `tech_stack.md §5` without the owner's written approval. Install with `npx expo install <pkg>` for anything React Native/Expo, and `npm i -D` for dev tools.
- **R4.** Never invent medical or developmental facts. All health content goes in `content/` files with `// TODO(content-review)` placeholders unless the owner supplies the text.
- **R5.** Never put secrets in code or git. Only `EXPO_PUBLIC_*` values (Supabase URL, publishable/anon key, PowerSync URL) may reach the app, via `.env.local` (gitignored). The Supabase **service role / secret key never touches the app or the repo**.
- **R6.** Never run interactive login commands (`eas login`, `supabase login`, Apple credential prompts). Ask the owner to run them.
- **R7.** Keep `docs/progress.md` updated: tasks done, deviations, open questions. Record architectural decisions in `docs/decisions/NNN-title.md` (one paragraph each).
- **R8.** Small commits with conventional messages (`feat(infant): add feed timer`). Commit at least once per completed task group. Never commit failing `verify`. Never force-push. Never rewrite history.

### 3.2 Code
- **R9.** TypeScript `strict` + `noUncheckedIndexedAccess`. No `any`, no `as unknown as`, no `@ts-ignore`/`@ts-expect-error`, no non-null `!` except in tests.
- **R10.** Folder structure in §4 is fixed. Don't create new top-level folders.
- **R11.** **Module boundaries:** `src/modules/A/**` must never import `src/modules/B/**`. Modules may import `src/core/**` and `src/ui/**`. `src/core/**` must never import `src/modules/**`. **The only exception is `src/modules/registry.ts`.** `src/app/**` route files may import module screens, and nothing may import them. `dependency-cruiser` enforces all of this in `verify`.
- **R12.** Route files in `src/app/` are **thin**: at most a guard plus `export { default } from '@/modules/x/screens/Y'`. No logic, no queries.
- **R13.** **SQL lives only in `repo.ts` files** (per module, and in core). Screens and components call repo hooks/functions, never `db.execute` directly.
- **R14.** Every JSON column is parsed with a zod schema at the repo boundary. Invalid rows are logged and skipped, never crash the screen.
- **R15.** All user-visible strings go through i18next (`t('infant.feed.start')`). Keys live in `src/core/i18n/en.json`. No hard-coded UI text.
- **R16.** Components: function components only, named exports for components and default export for screens (required by Expo Router). Styles via `StyleSheet.create` using tokens from `src/ui/theme`. No inline colours or magic numbers.
- **R17.** Accessibility: every touchable has `accessibilityRole` + `accessibilityLabel`. Minimum touch target 44×44 pt. Support Dynamic Type (no fixed heights on text containers). Respect dark mode.

### 3.3 Data (see §6 for the schema, §7 for the conflict policy)
- **R18.** Every synced table has: `id` (UUID text, generated on the client), `created_at`, `updated_at`, `deleted_at` (nullable), `created_by` (user id), and **either** `family_id` (family scope) **or** `user_id` (user scope). Never both.
- **R19.** **Never hard-delete** synced rows from the client. Set `deleted_at`. All queries filter `deleted_at IS NULL`.
- **R20.** Booleans are stored as `INTEGER` 0/1 and JSON as `TEXT` (PowerSync column types are `text`, `integer`, `real` only).
- **R21.** Instants (moments in time) are ISO-8601 UTC strings ending in `Z`. Calendar dates are `'YYYY-MM-DD'`. Wall-clock times are `'HH:mm'`. Every user-created instant also stores the IANA zone it was logged in (`logged_tz`).
- **R22.** Every table gets RLS in the **same migration** that creates it, plus pgTAP tests proving: a member can read/write, a non-member cannot, and (for user scope) the partner cannot.

### 3.4 Dates & time (the #1 bug source in this app)
- **R23.** **All date logic lives in `src/core/time/`.** Everywhere else, `new Date(`, `Date.now(`, `.getDate(`, `.getMonth(`, `.getDay(`, `.getHours(`, `.setDate(` and direct `date-fns` imports are **banned by ESLint** (`no-restricted-syntax` / `no-restricted-imports`). Use the helpers.
- **R24.** Never call `new Date('YYYY-MM-DD')`, even inside core. It parses as UTC midnight and shifts a day west of Greenwich. Calendar-date math uses integer **epoch days** (`Date.UTC(y, m-1, d) / 86_400_000`).
- **R25.** "Now" and "today" are always injected (`clock.now()`, `clock.today(tz)`) so tests can freeze time. No module reads the system clock directly.
- **R26.** Every pure date function has table-driven tests **and** at least one `fast-check` property test. The whole suite also runs under `TZ=America/New_York`, `TZ=Europe/Bucharest`, `TZ=Australia/Sydney`, `TZ=Pacific/Kiritimati`, `TZ=Pacific/Pago_Pago` and `TZ=UTC` (`npm run test:tz`). Required edge dates: **leap day 2028-02-29**, year boundaries, and the DST transitions of each zone in 2027.

### 3.5 Testing & verification
- **R27.** `npm run verify` = `tsc --noEmit` → `eslint .` → `depcruise` → `jest` → `test:tz`. It must pass before every commit.
- **R28.** DB changes: `npx supabase test db` must pass (needs Docker running). If Docker isn't available, say so in `progress.md`. Never skip silently.
- **R29.** Pure logic (date math, predictions, ranking, recurrence, conflict helpers) needs ≥ 90 % line coverage. UI needs smoke tests for each screen (renders, primary action works with mocked repo).
- **R30.** Don't mock what you own in logic tests. Only mock at the boundaries (PowerSync DB, Supabase client, notifications, clock).

### 3.6 Privacy & security
- **R31.** No analytics, tracking or ad SDK. Logs never contain health data, names or notes (log ids and error codes only).
- **R32.** Cycle-module data never enters a `family`-scoped table except the explicit, opt-in `cycle_shared_summaries` row.
- **R33.** Notification text for sensitive modules (cycle, pregnancy) defaults to **discreet** wording ("You have an update in Ourfold").

### 3.7 Windows / shell
- **R34.** Commands must work in PowerShell 5.1: chain with `;` and `if ($?) { }`, never `&&`. npm scripts may use `&&` (npm runs them in cmd.exe). For per-run env vars use a small Node script (see `scripts/test-tz.mjs`), not shell syntax. Use forward slashes in import paths. Keep paths short (Windows path-length limits).

### 3.8 Android parity
- **R35.** Every phase must work on **both** the iPhone and the Android dev build. Write the owner's manual test steps for both platforms in `progress.md`. A phase with an Android-only bug is not done.
- **R36.** Platform-specific code is allowed **only** in `*.ios.tsx` / `*.android.tsx` files or `Platform.select` / `Platform.OS` checks inside `src/ui/**` and `src/core/**`. Modules stay platform-neutral and use the wrappers.
- **R37.** Never use an iOS-only API (HealthKit, Live Activities, Apple sign-in, iOS-only picker modes) without an Android fallback or an explicit "hidden on Android" branch, recorded in an ADR. Never declare `USE_EXACT_ALARM`. Ask before requesting `SCHEDULE_EXACT_ALARM`.
- **R38.** UI must handle Android differences: edge-to-edge (always use `Screen` with safe-area insets), the hardware/gesture back button (sheets and modals close on back), `elevation` instead of iOS shadows (inside theme tokens), and the native pickers via `src/ui/DateTimeField`.

---

## 4. Folder structure (create in Phase 0, never deviate)

```
HomeBase/                        # project folder (app name is Ourfold; folder name doesn't matter)
├─ CLAUDE.md                     # pointer file: read tech_stack.md, execution_plan.md, docs/progress.md
├─ tech_stack.md · execution_plan.md · manual_tasks.md
├─ docs/
│  ├─ progress.md                # running log, updated every session
│  └─ decisions/                 # ADRs: 001-expo.md, 002-powersync.md, ...
├─ AGENTS.md                     # Expo's own guidance for coding agents (from the SDK template)
├─ src/
│  ├─ app/                       # Expo Router routes, THIN ONLY (R12). SDK 58 convention: routes live in src/app
│  │  ├─ _layout.tsx             # providers + root Stack with auth guard
│  │  ├─ (auth)/                 # sign-in, verify-code
│  │  ├─ (onboarding)/           # create/join family, life-stage preset, consents
│  │  ├─ (app)/
│  │  │  ├─ _layout.tsx          # module guards (Stack.Protected per module group)
│  │  │  ├─ (tabs)/_layout.tsx   # Tabs in this order: home, calendar, today, baby, chores, lists, settings (ADR 010)
│  │  │  ├─ (tabs)/home.tsx · calendar.tsx · today.tsx · baby.tsx · chores.tsx · lists.tsx · settings.tsx
│  │  │  │                       #   baby/chores/lists = pinned tabs, hidden (href: null) unless pinned and on
│  │  │  ├─ chores/ · lists/ · calendar/ · infant/ · development/ · cycle/ · pregnancy/ · handoff/ · fairshare/
│  │  │  │                       #   chores/ + lists/ replace household/ in D4
│  │  │  └─ settings/            # account, modules, members, privacy, export, delete
│  │  ├─ (app)/module-disabled.tsx   # inside (app) since Phase 4 (same URL), so it can turn the module on
│  │  └─ +not-found.tsx
│  ├─ core/
│  │  ├─ time/                   # CalendarDate, Instant, clock, age, pregnancy, cycle-date helpers, recurrence
│  │  ├─ config/                 # env parsing (zod)
│  │  ├─ auth/                   # session, sign-in flows
│  │  ├─ db/                     # PowerSync schema assembly, connector, provider, sync-error handling
│  │  ├─ sync/                   # ids (v4/v5), sort keys, duplicate detection
│  │  ├─ family/                 # families, members, children, invites (repo + api + screens)
│  │  ├─ modules/                # manifest types, enablement repo, hooks, surface composition
│  │  ├─ events/                 # typed in-app event bus (cross-module communication)
│  │  ├─ lifestage/              # Life-Stage Autopilot engine
│  │  ├─ prefs/                  # per-person preferences: pinned tab, Home order (ADR 010)
│  │  ├─ notifications/          # central scheduler (64-limit), push token registration
│  │  └─ i18n/
│  ├─ modules/
│  │  ├─ registry.ts             # the ONLY file importing every module manifest
│  │  └─ <moduleId>/
│  │     ├─ manifest.ts          # ModuleManifest (see §5)
│  │     ├─ schema.ts            # PowerSync table definitions for this module
│  │     ├─ repo.ts              # all SQL + zod parsing + hooks
│  │     ├─ logic/               # pure functions (fully unit-tested)
│  │     ├─ screens/ · components/ · widgets/
│  │     ├─ content/             # static content (JSON), placeholders until reviewed
│  │     └─ __tests__/
│  └─ ui/                        # theme tokens, primitives (Button, Card, Text, Sheet, EmptyState...)
├─ supabase/
│  ├─ migrations/                # timestamped SQL; one concern per migration
│  ├─ functions/                 # Edge Functions (Deno TS)
│  ├─ tests/                     # pgTAP RLS tests
│  └─ seed.sql                   # demo family for dev and App Review
├─ powersync/
│  └─ sync-config.yaml           # sync rules / streams (deployed via PowerSync dashboard or CLI)
├─ assets/
├─ app.config.ts · eas.json · .env.example · .dependency-cruiser.cjs
└─ .github/workflows/ci.yml
```

---

## 5. Module contract (specification)

> Specification only. Implement it in Phase 4 at `src/core/modules/types.ts`. Phase 4 as built (ADR 005): manifests also have
> `descriptionKey`; `requirement` takes the context without `enabledModules` and may return `fixHref`/`fixLabelKey`;
> notification providers return `ModuleNotificationRequest[]` (`{ id, fireAt, title, body, url? }`).
> Phase 5 (ADR 006): a Today widget ranks itself with either `priority(ctx)` or a React hook `usePriority(ctx)`
> (for priorities that depend on the module's own data, e.g. overdue chores).
> Phase 6 (ADR 007): `CalendarItem` also has `memberIds` (member filters, member-colour dots) and `endDate`
> (multi-day all-day items); `calendar_events` has a series-level `reminder_minutes`.
> Redesign (ADR 010): `trackHub` is replaced by `homeRow` and `tab` (built in D4); Today ranks by `tier` (built in
> D5). Until those D-phases land, the code still has `trackHub` and numeric priorities.

```ts
type ModuleId = 'calendar' | 'chores' | 'lists' | 'infant' | 'development'
              | 'cycle' | 'pregnancy' | 'handoff' | 'fairshare';
// 'household' (Phases 5–7) splits into 'chores' + 'lists' in D4; it stays only as a legacy id read by enablement.

type ModuleScope = 'always-on' | 'family' | 'user';
//  always-on: cannot be disabled (calendar)
//  family:    enabled for the whole family; each member may still hide it for themselves
//  user:      personal to one user (cycle)

interface ModuleContext {             // passed to every function below
  userId: string; familyId: string;
  children: ChildSummary[];           // from core/family
  enabledModules: ReadonlySet<ModuleId>;
  clock: Clock; timeZone: string;
}

interface ModuleManifest {
  id: ModuleId;
  nameKey: string;                    // i18n key
  icon: IconName;
  category: 'core' | 'life-stage' | 'household' | 'collaboration';
  scope: ModuleScope;
  routeGroup: `/${string}`;           // e.g. '/infant', must match src/app/(app)/<group>
  requirement?: (ctx: ModuleContext) => { ok: true } | { ok: false; reasonKey: string };
  homeRow?: { order: number; useLine: (ctx: ModuleContext) => string | null };  // row on Home (uses nameKey + icon)
  tab?: { pinnable: true; route: `/(tabs)/${string}` };         // may be pinned as the person's one module tab
  todayWidgets?: Array<{
    id: string;
    Component: React.ComponentType;
    priority: (ctx: ModuleContext) => TodayRank | null;        // null = hide (or the hook form usePriority)
  }>;
  calendarSources?: Array<{
    id: string;
    useItems: (range: { from: CalendarDate; to: CalendarDate }) => CalendarItem[];
  }>;
  quickActions?: Array<{ id: string; labelKey: string; icon: IconName; href: string }>;
  settingsScreen?: `/${string}`;
  notifications?: (ctx: ModuleContext) => Promise<NotificationRequest[]>;  // fed to central scheduler
  onEnable?: (ctx: ModuleContext) => Promise<void>;
  onDisable?: (ctx: ModuleContext) => Promise<void>;   // must NOT delete data
  tables: string[];                    // for export & account deletion
  sensitive: boolean;                  // true → discreet notifications, excluded from Fair Share
}

// Today tiers (D5): 1 live · 2 needs you · 3 coming up · 4 good to know · 5 gentle (suggestions)
interface TodayRank { tier: 1 | 2 | 3 | 4 | 5; soonest?: Instant }
```

**Effective enablement** = `scope === 'always-on'` OR (family row `enabled = 1` for family-scope / user row `enabled = 1` for user-scope) AND no user-level `hidden = 1` override AND `requirement(ctx).ok`. Implement it once (`useEnabledModules()`), test it exhaustively, and use it everywhere.

**Surface composition rules:**
- **Tabs (ADR 010):** `Home · Calendar · Today · [one pinned module] · Settings`; the app opens on Today. Every tab is always declared; a module tab is hidden with `href: null` unless this person pinned it (`src/core/prefs`) **and** the module is enabled. Pinning another module swaps it in, with Undo.
- **Today:** collect all widgets from enabled modules, drop `null`, sort by `tier` ascending, then `soonest` ascending, then module order in the registry; show the first 6 and "Show N more". Ranked for the person looking.
- **Home:** one row per enabled module with a `homeRow`, in the person's own order; the pinned one is marked. Home is never empty.
- **Quick-Log "+":** union of `quickActions` from enabled modules, shown in a bottom sheet from Today's header. Hidden if empty.
- **Calendar:** merges `calendarSources` from all enabled modules, each item colour-coded by module or member.

**Cross-module communication:** only through `src/core/events` (typed events such as `pregnancy.birthRecorded`, `pregnancy.ended`, `cycle.periodLogged`, `household.choreCompleted`, `infant.careEventLogged`) and core entities (`children`, `families`). The Life-Stage engine and Fair Share subscribe to events. They never import other modules.

---

## 6. Data model reference

> Postgres types shown. PowerSync client types follow R20. All tables also have `created_at timestamptz default now()`, `updated_at timestamptz` (server trigger), `deleted_at timestamptz null`, `created_by uuid`. RLS on all.

### 6.1 Core
| Table | Key columns | Scope |
|---|---|---|
| `profiles` | `id` (= auth.users.id), `display_name`, `color`, `avatar_path` | self + family members read |
| `families` | `id`, `name`, `home_timezone` | family |
| `family_members` | `id`, `family_id`, `user_id`, `role` (`owner`/`adult`/`caregiver`), `color`, `joined_at` | family |
| `family_invites` | `id`, `family_id`, `code` (6 chars), `expires_at`, `accepted_by`, `accepted_at` | **not synced**; RPC only |
| `children` | `id`, `family_id`, `name`, `birth_date` (date, null before birth), `due_date` (date), `birth_tz`, `sex` (optional), `photo_path` | family |
| `module_settings` | `id`, `module_id`, `family_id` *or* `user_id`, `enabled` (bool), `hidden` (bool, user override), `config` (jsonb) | family / user |
| `consents` | `id`, `user_id`, `kind` (`health_data`, `cycle_sync`, ...), `granted_at`, `revoked_at`, `policy_version` | user |
| `push_tokens` | `user_id`, `token`, `platform` | **not synced** |
| `duty_shifts` | `id`, `family_id`, `user_id` (who is on duty), `starts_at`, `ends_at`, `recurrence` (rrule, optional), `tzid` (required when recurring) | family |

### 6.2 Household
| `chores` | `id`, `family_id`, `title`, `notes`, `assignee_user_id`, `effort` (1–3), `rrule` (null = one-off), `dtstart_local` (`YYYY-MM-DDTHH:mm`), `tzid`, `due_date`, `sort_key` |
| `chore_completions` | `id` (= **uuidv5(chore_id + occurrence_date)**), `family_id`, `chore_id`, `occurrence_date`, `completed_by`, `completed_at` |
| `lists` | `id`, `family_id`, `name`, `kind` (`todo`/`shopping`/`packing`), `sort_key` |
| `list_items` | `id`, `family_id`, `list_id`, `text`, `checked_at`, `checked_by`, `assignee_user_id`, `sort_key` |

### 6.3 Calendar
| `calendar_events` | `id`, `family_id`, `title`, `notes`, `location`, `all_day` (bool), `start_date`/`end_date` (date, all-day only), `dtstart_local`/`dtend_local` + `tzid` (timed), `rrule`, `attendee_user_ids` (jsonb array), `child_id` (null), `color` |
| `calendar_event_overrides` | `id`, `family_id`, `event_id`, `original_occurrence` (local datetime or date), `cancelled` (bool), override fields |

### 6.4 Infant & development
| `care_events` | `id`, `family_id`, `child_id`, `type` (`breastfeed`/`bottle`/`solids`/`pump`/`sleep`/`diaper`/`medication`/`temperature`/`bath`/`note`), `started_at`, `ended_at` (null = running timer), `logged_tz`, `data` (jsonb, zod-validated per type), `logged_by` |
| `growth_measurements` | `id`, `family_id`, `child_id`, `measured_on` (date), `weight_g`, `length_mm`, `head_mm` |
| `milestone_checks` | `id` (= uuidv5(child_id + milestone_key)), `family_id`, `child_id`, `milestone_key`, `observed_on` |

### 6.5 Cycle (user scope, never family scope)
| `cycle_days` | `id` (= uuidv5(user_id + date)), `user_id`, `date`, `flow` (`none`/`spotting`/`light`/`medium`/`heavy`), `symptoms` (jsonb array), `notes` |
| `cycle_settings` | via `module_settings.config`: `luteal_length` (default 14), `local_only` (bool), `share_level` (`none`/`summary`), `contraception` (bool) |
| `cycle_shared_summaries` | `id` (= uuidv5(user_id + family_id)), **`family_id`**, `user_id`, `next_period_from`, `next_period_to`, `fertile_from`, `fertile_to`, `computed_at`. **Only table where cycle-derived data is family-readable, written only if `share_level = 'summary'`** |

### 6.6 Pregnancy
| `pregnancies` | `id`, `family_id`, `carrier_user_id`, `visibility` (`family`/`private`), `due_date`, `due_date_method` (`lmp`/`conception`/`ivf_day3`/`ivf_day5`/`ultrasound`/`manual`), `method_input_date`, `cycle_length_used`, `status` (`active`/`born`/`ended`), `ended_on`, `child_id` |
| `pregnancy_appointments` | Not a table: appointments are `calendar_events` with `source_module = 'pregnancy'` (add `source_module` column to calendar_events). |

### 6.7 RLS helpers (Phase 1)
```sql
-- SECURITY DEFINER avoids recursive RLS on family_members (classic Supabase pitfall)
-- Built in Phase 1 as private.is_family_member (the `private` schema is not exposed by the Data API)
create function public.is_family_member(fid uuid) returns boolean
  language sql security definer stable set search_path = public as $$
  select exists (select 1 from family_members
                 where family_id = fid and user_id = auth.uid() and deleted_at is null) $$;
```
Family-scoped policy: `using (is_family_member(family_id)) with check (is_family_member(family_id))`.
User-scoped policy: `using (user_id = auth.uid()) with check (user_id = auth.uid())`.
Private pregnancy rows: readable if `visibility = 'family' and is_family_member(family_id)` **or** `carrier_user_id = auth.uid()`.

### 6.8 Sync buckets (Phase 3; syntax must be checked against current PowerSync docs, which offer "Sync Rules" or the newer "Sync Streams")
- `user_private` (parameter: `request.user_id()`): `cycle_days`, `consents`, user-scope `module_settings`, `pregnancies WHERE visibility='private' AND carrier_user_id = user`.
- `family` (parameter: every `family_id` where the user is a non-deleted member): all family-scope tables, `pregnancies WHERE visibility='family'`, `cycle_shared_summaries`, `profiles` of co-members.
- **Every new synced table** needs, in its migration: `alter publication powersync add table public.<t>;` **and** `grant select on public.<t> to powersync_role;` (role from migration 0012; a pgTAP test checks both lists match).
- **Local-only tables** (never uploaded): `local_cycle_days` (used when `local_only = true`), `sync_errors`, `ui_prefs`.

---

## 7. Sync & conflict policy (implement exactly)

| Data | Write pattern | When two parents collide | Where enforced |
|---|---|---|---|
| `care_events` | Insert-only rows; edits are rare field PATCHes | Both rows kept. Duplicate hint if same child + type within 3 min by different loggers | client `core/sync/duplicates.ts` |
| Running timer (`ended_at IS NULL`) | Stop = PATCH `ended_at` | Earliest stop wins | server trigger `ended_at = least(old.ended_at, new.ended_at)` |
| Max 1 running timer per child + type | Start checks local DB first | If both start offline, both sync; UI shows both and offers "merge" (keep earliest start, delete other) | client |
| `chores`, `lists`, `calendar_events`, `children` | Field-level PATCH (PowerSync sends changed columns) | Last upload wins **per field** | PowerSync + connector |
| `chore_completions`, `milestone_checks`, `cycle_days`, `cycle_shared_summaries` | Deterministic UUIDv5 id, upsert | Merge, no error | client id + `upsert` in connector |
| Reordering | `sort_key` via `fractional-indexing` | Both moves apply; ties sort by `id` | client |
| Delete vs edit | Soft delete | Delete wins; edits to deleted rows ignored unless undelete | server trigger |
| Family membership, invites, roles, account deletion | **Online-only RPC** | Server serializes | Postgres functions / Edge Functions |
| `module_settings` | Field PATCH | Last upload wins | — |

**Connector rules (`src/core/db/connector.ts`):**
- `uploadData` processes the CRUD transaction in order: `PUT` → `upsert`, `PATCH` → `update(changed cols).eq('id')`, `DELETE` → never emitted by us (soft deletes).
- Error classification: Postgres codes starting `22`, `23`, or equal to `42501` = **permanent**. Write the op to the local `sync_errors` table, `complete()` the transaction so the queue moves on, and show a non-blocking banner. Anything else (network, 5xx, 401 after refresh) = **transient**: throw so PowerSync retries.
- `fetchCredentials` returns the current Supabase session JWT and refreshes when expired.
- A sync status indicator (synced / syncing / offline / errors) lives in the Settings tab header (the Family tab header until D4, ADR 010).

---

## 8. Date & time specification (implement in Phase 2, used everywhere)

### 8.1 Types (`src/core/time/types.ts`)
- `CalendarDate`: branded string `YYYY-MM-DD`. Constructor validates.
- `Instant`: branded ISO UTC string with `Z`.
- `LocalDateTime`: `YYYY-MM-DDTHH:mm` (wall time, no zone).
- `TimeZoneId`: IANA string, validated with `Intl.DateTimeFormat`.
- `Clock`: `{ now(): Instant; today(tz): CalendarDate }`, with a real implementation and `FixedClock` for tests.

### 8.2 Core helpers
`toEpochDay`, `fromEpochDay`, `addDays`, `diffDays(a, b)` (= b − a in whole days), `addMonthsClamped` (Jan 31 + 1 month = Feb 28/29), `compareDates`, `instantToLocal(instant, tz)`, `localToInstant(ldt, tz)` (non-existent spring-forward times shift **forward** to the first valid minute; ambiguous fall-back times pick the **earlier** offset), `durationMinutes(a, b)` (instants, DST-safe), `formatRelative` (via i18n).

### 8.3 Child age (`src/core/time/age.ts`)
| Function | Formula | Used by |
|---|---|---|
| `chronologicalAgeDays(birth, on)` | `diffDays(birth, on)` | display "3 months old" |
| `gestationalAgeAtBirthDays(birth, due)` | `280 − diffDays(birth, due)` | preterm detection |
| `isPreterm` | GA at birth `< 259` days (37w0d) | |
| `ageFromDueDateDays(due, on)` | `diffDays(due, on)`, which can be negative | **Development windows** (always due-date based) |
| `correctedAgeDays(birth, due, on)` | if preterm **and** chronological age `< 730` days → `diffDays(due, on)`; else chronological | **Milestones & growth** (AAP convention) |

Rules: negative age-from-due-date → show "X weeks until due date" and no development windows yet. Unknown due date → fall back to birth date and show a hint to add the due date. Twins share dates but are separate `children` rows.

**Required test cases (minimum):** term baby (born on due date); born 10 days late (age-from-due > chronological, because the due date came first); preterm 32w (correction applies, then stops at chronological day 730); preterm 36w6d (corrected) vs 37w0d (not corrected); birth on 2028-02-29; due date across a year boundary; property test `ageFromDueDateDays(due, addDays(due, n)) === n`.

### 8.4 Pregnancy (`src/core/time/pregnancy.ts`)
| From | Due date |
|---|---|
| LMP | `LMP + 280 + (cycleLength − 28)` (cycleLength default 28, allowed 20–45) |
| Conception date | `conception + 266` |
| IVF day-5 transfer | `transfer + 261` |
| IVF day-3 transfer | `transfer + 263` |
| Ultrasound / manual | as entered |

`gestationalAgeDays(due, on) = 280 − diffDays(on, due)` → display `"{w}w {d}d"` with `w = floor(ga/7)`, `d = ga % 7`.
Trimesters: T1 `ga ≤ 97` (13w6d), T2 `98–195` (14w0d–27w6d), T3 `≥ 196`. `ga > 280` → "{n} days past due date". `ga ≥ 294` (42w) → "post-term", with calm wording and a nudge to talk to the care provider. Reject due dates more than 300 days ahead or more than 30 days in the past for an active pregnancy.

### 8.5 Cycle predictions (`src/modules/cycle/logic/predict.ts`, pure, uses core/time)
1. **Periods** = runs of consecutive days with flow ∈ {light, medium, heavy}. A gap of 1 day without flow inside a run is allowed. Spotting never starts a period.
2. **Period start** = first day of each run. A new run within 10 days of the previous start counts as the same period.
3. **Cycle length** = `diffDays(start_i, start_{i+1})`. Valid if 15–90 days. For **averaging**, use only cycles 21–45 days.
4. **Predicted length** = mean of the last ≤ 6 averaging-valid cycles, rounded. If none, 28 (and confidence = `low`).
5. **Variability** = max − min of those cycles. If > 7 days → `irregular = true`.
6. **Next period window**: `from = lastStart + predicted − spread`, `to = lastStart + predicted + spread`, with `spread = irregular ? ceil(variability / 2) : 1`.
7. **Ovulation estimate** = `nextStart − lutealLength` (default 14). **Fertile window** = ovulation − 5 … ovulation + 1. Always labelled "estimate, not for contraception". Hidden if `contraception = true`.
8. **Probable missed log**: if the current cycle is longer than `2 × predicted` days with no flow, prompt "Did you miss logging a period?" Never say "late" more than once.
9. **Pause conditions:** active pregnancy where `carrier_user_id = user` → no predictions. After a birth → no predictions until the first postpartum period is logged; then use **only post-birth cycles**.
10. Predict 3 cycles ahead for calendar display. Later cycles are shown with lighter styling.

**Required tests:** regular 28-day history; irregular (24/35/29/41); single period logged; no data; spotting-only; one-day gap inside a period; a 90+ day gap (treated as a missed log, excluded); luteal 12; pregnancy pause; postpartum restart; across a leap day; property test (predictions are always after the last start).

### 8.6 Recurrence (`src/core/time/recurrence.ts`)
- Store `dtstart_local` + `tzid` + `rrule` (no `DTSTART` inside the rrule string).
- Expand with `rrule` in **floating mode**: build the RRule with a "fake-UTC" `Date` from the local wall time, call `between(rangeStartFakeUtc, rangeEndFakeUtc, true)`, then convert each result to a real instant with `localToInstant(…, tzid)`.
- Apply `calendar_event_overrides` (cancel / modify) by `original_occurrence`.
- All-day events and chores use `CalendarDate` occurrences only.
- **Required tests:** weekly 09:00 event across spring-forward and fall-back in `America/New_York` and `Australia/Sydney` stays at 09:00 local; an event at 02:30 on the spring-forward day shifts to 03:00; monthly on the 31st (rrule skips short months, which is expected and documented); a cancelled single occurrence; `UNTIL` and `COUNT`.

---

## 9. Definition of Done (every phase)

- [ ] All phase tasks done or explicitly deferred in `progress.md` with a reason
- [ ] `npm run verify` green; `npx supabase test db` green when the phase touched SQL
- [ ] No banned patterns (R9, R11, R23), no new deps without approval
- [ ] New strings in `en.json`; new screens have accessibility labels and work in dark mode
- [ ] Owner's manual checks written for **iPhone and Android** (R35); nothing iOS-only without a fallback (R37)
- [ ] `docs/progress.md` updated with summary, manual test steps for the owner, and open questions
- [ ] Committed. Then **STOP and wait for approval.**

---

## PHASES

Each phase lists **Goal · Prerequisites · Tasks · Acceptance criteria · Pitfalls**. On-device checks are written as steps for the owner (you cannot run the iPhone yourself).

---

### Phase 0: Project bootstrap & guardrails
**Goal:** an empty but correctly configured Expo app with every guardrail running.
**Prerequisites:** every "Before Phase 0" row in `manual_tasks.md` → *Order of operations* is done (accounts, Docker, EAS CLI, Android Studio + emulator, `eas login`).

**Tasks**
1. `git init` (if not already), add a `.gitignore` covering Node/Expo, `.env*` except `.env.example`, `ios/`, `android/` (we use Continuous Native Generation, so native folders are never committed).
2. Scaffold in the existing folder: `npx create-expo-app@latest . --template default` (TypeScript). If the template ships demo screens, delete them.
3. Convert to `app.config.ts`. Set `name: "Ourfold"`, `slug: "ourfold"`, `scheme: "ourfold"`, `ios.bundleIdentifier` and `android.package` both set to **`com.ourfoldapp.app`** (decided by the owner; it can never change after release), `ios.supportsTablet: false`, `userInterfaceStyle: 'automatic'`, `newArchEnabled` per SDK default, Android edge-to-edge per the SDK default, `android.googleServicesFile: './google-services.json'` **only once the owner has added that file** (manual_tasks Part H; until then leave it out).
4. `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, path alias `@/*` → `src/*`.
5. Install dev tooling: `eslint`, `eslint-config-expo`, `prettier`, `jest`, `jest-expo`, `@testing-library/react-native`, `fast-check`, `dependency-cruiser`, `supabase` (CLI).
6. ESLint rules: R23 bans (`no-restricted-syntax` for `NewExpression[callee.name='Date']`, member calls `getDate|getMonth|getDay|getHours|setDate`, `no-restricted-imports` for `date-fns*` outside `src/core/time/**`), `@typescript-eslint/no-explicit-any: error`, `@typescript-eslint/ban-ts-comment: error`.
7. `.dependency-cruiser.cjs` implementing R11 (no `modules/A → modules/B`, no `core → modules`, exception `src/modules/registry.ts`).
8. npm scripts: `typecheck`, `lint`, `depcheck` (depcruise), `test`, `test:tz` (runs jest once per zone in R26 via `scripts/test-tz.mjs`, which also checks the zone really applied), `verify` (all of the above in order).
9. Create the full folder skeleton (§4) with `.gitkeep`s, plus `src/ui/theme` (colour tokens light/dark, spacing, radii, typography scale) and primitives: `Text`, `Button`, `Card`, `Screen`, `EmptyState`, `IconButton`.
10. i18next setup in `src/core/i18n` with `en.json`.
11. `src/core/config/env.ts`: zod-parse `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_POWERSYNC_URL`. Fail fast with a readable error screen. Create `.env.example`.
12. `eas.json` with `development` (dev client, internal distribution; Android `buildType: "apk"` so it installs directly on the emulator/phone), `preview` (internal, APK on Android), `production` (AAB on Android) profiles. Install `expo-dev-client`. Add `google-services.json` to `.gitignore` and use it in cloud builds via an EAS file environment variable (follow current Expo docs).
13. `.github/workflows/ci.yml`: Node LTS, `npm ci`, `npm run verify`. A second job runs `supabase start` + `supabase test db`.
14. Write `CLAUDE.md` (≤ 40 lines: project one-liner, "read tech_stack.md, execution_plan.md §0–9, docs/progress.md first", key rules R1–R6, R11, R23, verify command), `docs/progress.md`, `docs/decisions/001-expo-stack.md`.

**Acceptance criteria**
- `npm run verify` passes, including a trivial sample test.
- A test file that does `new Date()` in `src/modules/x` makes lint fail (prove it, then delete it).
- A fake cross-module import makes depcruise fail (prove it, then delete it).
- Owner runs `eas build --profile development --platform ios`, installs on iPhone, and the app opens to a placeholder screen with `npx expo start --dev-client`.
- Owner runs `eas build --profile development --platform android`, installs the APK on the Android emulator (drag the file onto the emulator window), and the same placeholder screen opens (press `a` in the `expo start` terminal).

**Pitfalls:** `create-expo-app` refuses non-empty folders, so temporarily move the three `.md` files out, scaffold, then move them back. Don't commit `ios/`/`android/`.

---

### Phase 1: Supabase schema foundation & RLS
**Goal:** the core tables (§6.1) with bullet-proof, tested security.
**Prerequisites:** Docker Desktop running; owner has run `npx supabase login` and linked the dev project (manual_tasks Part C).

**Tasks**
1. `npx supabase init` (if not done). Migrations, one per concern: `0001_extensions_and_helpers` (uuid, `set_updated_at` trigger fn, `soft_delete_guard` trigger fn, `is_family_member`), `0002_profiles` (+ trigger creating a profile on `auth.users` insert), `0003_families_members`, `0004_children`, `0005_module_settings`, `0006_consents`, `0007_invites_rpc`, `0008_push_tokens`, `0009_duty_shifts`.
2. RPCs (security definer, validate `auth.uid()`): `create_family(name, home_timezone) → family_id` (creates family + owner membership), `create_invite(family_id) → code` (6-char, uppercase, no ambiguous chars `0O1I`, 72 h expiry, owner/adult only), `accept_invite(code) → family_id` (single use, rejects expired, rejects if already a member), `leave_family(family_id)`, `remove_member(family_id, user_id)` (owner only, can't remove last owner).
3. RLS policies per §6.7 on every table. `family_invites` and `push_tokens`: no direct client select except own push tokens.
4. Publication for PowerSync: `create publication powersync for table …` listing synced tables (keep this list in its own migration so future phases append to it).
5. pgTAP tests in `supabase/tests/`: for each table: member reads ✓, non-member reads ✗, non-member writes ✗, user-scope partner reads ✗; RPC tests: invite expiry, double accept, remove last owner ✗.
6. `seed.sql`: two demo users (Alex, Sam) in family "Demo Family" with one child due 6 weeks ago (born 2 weeks early). Use the pattern from Supabase docs for seeding auth users locally.
7. Write `src/core/family/api.ts`: typed wrappers for the RPCs (zod-parsed results).
8. Push migrations to the dev project: `npx supabase db push` (ask the owner first, since this touches a remote project).

**Acceptance:** `npx supabase test db` green with ≥ 25 assertions; `db push` succeeded; `verify` green.
**Pitfalls:** recursive RLS on `family_members` (use the security-definer helper); forgetting `set search_path` on security-definer functions; forgetting `with check` on insert/update policies.

---

### Phase 2: `core/time`, the date & time library
**Goal:** every date function in §8.1–8.4 and §8.6, exhaustively tested. (Cycle prediction §8.5 comes in Phase 9 but uses these.)
**Prerequisites:** Phase 0. (Independent of Phase 1 and can run in either order.)

**Tasks**
1. Install `rrule`. (date-fns and @date-fns/tz were evaluated and not needed, see ADR 003.)
2. Implement `types.ts`, `clock.ts` (+ `FixedClock`), `calendarDate.ts`, `zones.ts` (instant↔local), `age.ts`, `pregnancy.ts`, `recurrence.ts`, `format.ts` (i18n-aware relative and duration formatting), `index.ts` (public API; nothing else is imported from outside).
3. Tests: every required case in §8.3, §8.4, §8.6 plus property tests; run under all `test:tz` zones.
4. Write `src/core/time/README.md`: one-page cheat sheet of which helper to use when (future phases rely on it).

**Acceptance:** `verify` green incl. `test:tz`; coverage of `src/core/time` ≥ 95 %; the README exists.
**Pitfalls:** `rrule` returns JS `Date`s, so keep its usage entirely inside `recurrence.ts`. Hermes `Intl` time-zone support must be checked on device in Phase 3 (add a hidden debug screen that prints `instantToLocal` for 3 zones).

---

### Phase 3: Auth, local database & sync foundation
**Goal:** sign in, create/join a family, and see data sync between two devices offline-first.
**Prerequisites:** Phases 0–2. PowerSync instance connected to Supabase (manual_tasks Part D). `.env.local` filled in by the owner.

**Tasks**
1. Install `@supabase/supabase-js`, `expo-secure-store`, `expo-apple-authentication` (deferred while Android-first), `@react-native-google-signin/google-signin`, `expo-crypto`, `uuid`, `fractional-indexing`, `zod`, `zustand`, `@powersync/react-native`, `@op-engineering/op-sqlite`, `@powersync/react`. (PowerSync SDK v2 bundles the OP-SQLite driver, so `@powersync/op-sqlite` is not needed; ADR 004.) Enable SQLCipher per the op-sqlite docs. The DB key is generated once (`expo-crypto`) and stored in SecureStore.
2. `src/core/auth`: Supabase client with SecureStore session storage (chunk values if larger than SecureStore's limit, or use the pattern from Supabase's Expo docs). Flows: **Sign in with Apple** (iPhone only: native `signInWithIdToken`, nonce handled per Supabase docs; the button is not rendered on Android), **Sign in with Google** (both platforms: `@react-native-google-signin/google-signin` with the Web client ID from config, ID token → `signInWithIdToken`, following Supabase's React Native Google guide) and **email one-time code** (both). Settings → Account → "Sign-in methods" lets a user **link** Google or email to their account (Supabase manual identity linking), so an Apple-only user can later move to Android. Session store via Zustand (status only, not data). Add `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` to the env schema.
3. Root `_layout.tsx`: providers (i18n, theme, auth, PowerSync), `Stack.Protected` guards: signed-out → `(auth)`, signed-in without family → `(onboarding)`, else `(app)`.
4. `src/core/db`: assemble the PowerSync schema from core tables (module schemas get added in later phases through `registry.ts`), connector per §7, `sync_errors` local table, `useSyncStatus()` hook.
5. `powersync/sync-config.yaml` with the `user_private` and `family` buckets (§6.8) for core tables. **Check the current PowerSync docs for syntax first.** Ask the owner to deploy it in the PowerSync dashboard (or via CLI if they've set it up).
6. `src/core/sync`: `newId()` (v4), `stableId(namespace, ...parts)` (v5 with a fixed project namespace UUID), `sortKeyBetween(a, b)`, `isProbableDuplicate(a, b)`.
7. Onboarding screens: create family (name + home time zone, defaulting to the device zone) **or** join with code / deep link `ourfold://join/CODE`; set display name and colour; **consent screen** (record in `consents`): plain-language explanation of health data handling, with links to the privacy policy (placeholder URL from config).
8. Family tab (minimal; historical: it becomes the Settings tab in D4, ADR 010): members list, invite button (shows code + share sheet), sync status indicator, sign out.
9. `children` repo + "Add child" screen (name, due date, optional birth date) since many modules need it.
10. Hidden debug screen (dev builds only): sync status, pending upload count, `sync_errors`, time-zone sanity output.

**Acceptance**
- Unit tests: connector error classification (permanent vs transient table-driven), id helpers, duplicate detection.
- **Owner's two-device test (write the exact steps in `progress.md`), with device A = iPhone and device B = Android:** B signs in with Google, A with Apple or email. Device A creates family → invites → device B joins → A adds a child → appears on B in < 5 s → put B in airplane mode, edit the child's name on both → reconnect → both show the same final value and nothing is stuck in the queue.
- A non-member account cannot see the family (verified via pgTAP *and* by signing in with a third email).

**Pitfalls:** Expo Go will not work (native modules), so always use the dev build. PowerSync tables need a text `id`. Make sure the connector never throws on permanent errors or the queue blocks forever. Sign in with Apple only works on a real device with the capability enabled (EAS handles the entitlement when `ios.usesAppleSignIn: true`). Google sign-in on Android fails with `DEVELOPER_ERROR` when the Android OAuth client's SHA-1 fingerprint doesn't match the build's signing key, so ask the owner to check manual_tasks H3 (each signing key, e.g. EAS dev and Play App Signing, needs its own fingerprint registered). The emulator needs a system image **with Google Play** for Google sign-in.

---

### Phase 4: Module system & navigation shell
**Goal:** the module registry, enablement, the 5-tab adaptive shell, and the shared surfaces, proven with a dummy module.
**Prerequisites:** Phase 3.
> Historical note: built as written (ADR 005). The redesign replaces its Track tab, `TrackHub` and Family tab with
> Home rows, one pinned module tab and a Settings tab (ADR 010, D4).

**Tasks**
1. `src/core/modules/types.ts` (§5), `enablement.ts` (`computeEnabledModules(rows, ctx, registry)`, pure), `repo.ts` (read/write `module_settings`), hooks `useEnabledModules()`, `useModuleEnabled(id)`, `useModuleContext()`.
2. `src/modules/registry.ts`: ordered array of manifests. Add `calendar` (always-on, stub manifest) and a temporary `demo` module that exercises every contribution type. **Delete `demo` at the end of the phase.**
3. Surfaces: `TodayFeed` (ranking + cap 6 + show more), `TrackHub` (0/1/many logic), dynamic `Tabs` in `src/app/(app)/(tabs)/_layout.tsx` (hide via `href: null`), `QuickLogSheet` (`@gorhom/bottom-sheet`), `CalendarSourcesProvider` (merging, used in Phase 6).
4. Guards: `src/app/(app)/_layout.tsx` wraps each module's route group in `Stack.Protected guard={isEnabled(id)}`. Add `/module-disabled` (explains, offers "Turn on", respects requirement messages such as "Add a child first").
5. `core/events`: typed event bus (simple pub/sub, events defined as a TypeScript union in `core/events/types.ts`).
6. `core/notifications`: `scheduler.ts` collects `notifications(ctx)` from enabled modules, sorts by fire date, schedules the soonest 60 via `expo-notifications`, identifiers prefixed `moduleId:`; re-plans on app foreground, on enablement change, and when a module asks (`requestReplan()`). Push token registration → `push_tokens` table via RPC. Notification taps route through the module guards.
   **Android specifics:** create one notification channel per module at startup (`setNotificationChannelAsync`, names from i18n; cycle/pregnancy channels with private lock-screen visibility). Ask for the `POST_NOTIFICATIONS` permission (Android 13+) when the user first turns on a reminder, not at launch. Schedule with inexact timing by default (R37). Android push needs the owner's Firebase/FCM setup (manual_tasks Part H). Until it's done, local notifications still work and push is skipped on Android with a dev-only warning.
7. Settings → **"Life stage & modules"** screen: presets (Trying to conceive · Expecting · New baby · Family with kids · Custom), per-module toggles with one-line descriptions, per-user "hide for me" for family modules. Same preset picker is added to onboarding.
8. Tests: `computeEnabledModules` (scopes × overrides × requirements, table-driven), Today ranking, Track hub 0/1/many, scheduler (75 requests → 60 scheduled, soonest first, disabled module's requests dropped).

**Acceptance:** `verify` green; on device, toggling the demo module on/off adds/removes its Today card, Quick-Log action and Track panel instantly, with no restart; a deep link to a disabled module shows the fallback screen; the partner's device reflects family-scope toggles.
**Pitfalls:** Don't conditionally render whole `Tabs.Screen` elements (it breaks navigation state). Hide with `href: null` instead. Keep `onDisable` free of deletions.

---

### Phase 5: Household module (chores & lists)
**Goal:** the first real shared module, proving collaborative editing.
**Prerequisites:** Phase 4.

**Tasks**
1. Migrations + RLS + pgTAP for `chores`, `chore_completions`, `lists`, `list_items` (+ publication, + sync config update, + soft-delete trigger).
2. `schema.ts`, `repo.ts` (hooks: `useChoresForDate`, `useLists`, `useListItems`; mutations: create/edit/assign/complete/uncomplete/reorder/soft-delete).
3. `logic/occurrences.ts`: expand chore rrules for a date range using `core/time/recurrence`. `logic/completion.ts`: completion id = `stableId('chore', choreId, occurrenceDate)`.
4. Screens: Home tab (segmented: Chores · Lists), chore editor (title, assignee from family members, effort 1–3, repeat: none/daily/weekly on days/monthly, start date), lists with drag-reorder (`sort_key`), swipe to check/delete with **undo toast**.
5. Contributions: Today widget "Due today" (priority by overdue count), Quick-Log "Add to list", calendar source "chores due".
6. Emit `household.choreCompleted` events (used by Fair Share later).

**Acceptance:** unit tests for occurrence expansion (weekly across DST, monthly), completion idempotency; pgTAP green; **two-device test:** both parents check the same item offline then reconnect → one completed item, no error banner; concurrent reorders → both devices converge to the same order.

---

### Phase 6: Shared calendar module
**Goal:** a member-coloured shared calendar that also shows items contributed by other modules.
**Prerequisites:** Phase 5 (pattern established).

**Tasks**
1. Migrations + RLS + pgTAP for `calendar_events` (incl. `source_module`), `calendar_event_overrides`.
2. Install `react-native-calendars`, `@howljs/calendar-kit`. Views: Month (dots per member colour), Week/Day timeline, Agenda list. Filter chips per member and per module source.
3. Event editor: title, all-day toggle, start/end (in the user's current zone, stored as `dtstart_local` + `tzid`), repeat, attendees (members), optional child link, notes, reminder (via scheduler).
4. Editing recurring events: "This event" (override row) vs "All events" (edit series). "This and following" is deferred (document in progress.md).
5. Merge all `calendarSources` from enabled modules (chores now; cycle, pregnancy, development later).
6. Today widget "Next up" (next 3 events today/tomorrow).

**Acceptance:** recurrence tests from §8.6 pass through the module's adapter; editing one occurrence doesn't alter others; an event created on device A in `Europe/Bucharest` shows the correct local time on device B set to `America/New_York`.

---

### Phase 7: Infant tracking module
**Goal:** Huckleberry-grade fast logging, shared live between parents.
**Prerequisites:** Phase 4 (+ children from Phase 3).

**Tasks**
1. Migrations + RLS + pgTAP for `care_events`, `growth_measurements`. Server trigger: `ended_at = least(...)` once set (§7).
2. `logic/dataSchemas.ts`: zod schema per `type` (breastfeed: `side` L/R/both, per-side seconds; bottle: `ml`, `content` breastmilk/formula; diaper: wet/dirty/both; medication: `name`, `dose`, `unit`, `minIntervalHours`; temperature: `celsius`; sleep: `location` optional).
3. `logic/summaries.ts` (pure): last feed, time since last feed, last side, totals per day (grouped by the **viewer's** zone), sleep total, wake window, next medication allowed time.
4. Quick-Log actions: Feed (start timer / log past), Sleep (start/stop), Diaper (one tap + type), Bottle, Medication, Temperature. Each logs in ≤ 2 taps with haptic + undo toast.
5. Running timers card on Today (priority highest while running), visible on both devices; stop from either; "merge" prompt if two timers of the same type are running (§7).
6. History screen (FlashList, grouped by day), edit/delete (soft) entries, duplicate hint banner.
7. Charts screen (victory-native): feeds/day, sleep/day for the last 14 days. Keep it simple.
8. Child switcher (Zustand UI state) when there is more than one child. Twins: "log for both" toggle on Quick-Log.
9. Growth entries (weight/length/head) list + simple chart, **no percentiles yet** (WHO tables are a later content task).
10. Emit `infant.careEventLogged`.
11. Manifest `requirement`: at least one child with a `birth_date` (otherwise the fallback says "Add your baby's birth date to start tracking").

**Acceptance:** summary logic fully unit-tested (including a sleep that spans midnight and a DST night); two-device test: A starts a feed, B sees the running timer within ~5 s and stops it; both stop offline → earliest stop wins after sync.
**Pitfalls:** timers must derive elapsed time from `started_at` (never count seconds in state, since the app gets suspended); render with a 1 s interval only while visible.

---

### Phase 8: Development module (original "leaps"/milestones)
**Goal:** reassuring, age-appropriate development content computed from the due date, with **original** content.
**Prerequisites:** Phase 7 (children), Phase 2 (age functions).
> **Redesign addendum:** also apply `docs/redesign_plan.md` §F "Phase 8 Development" (module screen, Home row, tier 5 cards, Home only).

**Tasks**
1. Content model (`content/windows.json`, `content/milestones.json`): window `{ key, startWeek, endWeek, titleKey, bodyKey, playIdeasKeys[] }` (age-from-due-date weeks); milestone `{ key, ageMonths, domain }` (corrected age). **Fill with clearly marked placeholders** (`TODO(content-review)`). Do **not** reproduce The Wonder Weeks' names, schedule or text, and don't paraphrase them. The owner supplies reviewed content (manual_tasks Part F).
2. `logic/currentWindow.ts`: given child + clock → current/next window, days until start, progress. `logic/milestones.ts`: which checklist applies (by corrected age), checked items via `milestone_checks` (deterministic ids).
3. `logic/fussyInsights.ts` (pure, our own feature): compare the last 7 days of logged sleep/feeds to the child's 14-day baseline and surface "Sleep has been more broken than usual this week. Phases like this are common and usually pass," with no medical claims.
4. Screens: development timeline for the child, window detail, milestone checklist with "talk to your pediatrician if…" placeholders.
5. Contributions: Today card (window starting within 7 days / active), calendar source (window spans as all-day bands), local notification 3 days before a window (discreet not required).
6. Requirement: at least one child with a due date or birth date.

**Acceptance:** tests for window selection at boundaries (start day, end day, negative age), preterm correction for milestones, the insight thresholds; module shows the fallback "Add a child first" when no child exists.

---

### Phase 9: Cycle module (private by design)
**Goal:** honest cycle predictions that never leak to the partner.
**Prerequisites:** Phases 2–4.
> **Redesign addendum:** also apply `docs/redesign_plan.md` §F "Phase 9 Cycle and Phase 10 Pregnancy" (UI blocked on gate G-m; logic may go ahead; pinnable).

**Tasks**
1. Migrations + RLS + pgTAP for `cycle_days` (user scope), `cycle_shared_summaries` (family read, owner write). **pgTAP must prove the partner cannot read `cycle_days`.**
2. Local-only mirror table `local_cycle_days`; `repo.ts` routes reads/writes to the synced or local-only table based on `local_only`. Switching modes migrates rows (synced → local: copy locally then soft-delete remotely after confirmation; local → synced: copy up). Explain clearly in the UI what each mode means.
3. `logic/predict.ts` implementing §8.5 exactly, plus all required tests.
4. Screens: calendar month with flow/predicted/fertile markings (react-native-calendars), day log sheet (flow, symptoms multi-select from a fixed list, note), insights (cycle lengths chart, average, variability, "irregular" note), settings (luteal length, contraception mode hides fertility, local-only, share level, discreet notifications on by default, optional Face ID lock via `expo-local-authentication`).
5. Sharing: if `share_level = 'summary'`, write/refresh the user's `cycle_shared_summaries` row after every change; when switched off, soft-delete it. Partner's view: a small Today card "Period expected around …" only.
6. Contributions: Today card (period expected within 3 days / fertile window today, unless contraception mode), calendar source (own predictions only on own device, summary for partner), notifications (discreet text).
7. Subscribe to `pregnancy.*` events for pause/resume (§8.5.9) through `core/lifestage` (built in Phase 11). For now, read the pause state from a core-level `lifestage` status table/flag that Phase 11 will populate (define the interface now).

**Acceptance:** all §8.5 tests pass; pgTAP partner-isolation test passes; on device the partner sees only the summary card when sharing is on and nothing when off; local-only mode: airplane-mode-independent and no rows appear in Supabase (owner checks the table in the dashboard).

---

### Phase 10: Pregnancy module
**Goal:** week-by-week pregnancy tracking with a respectful handling of both birth and loss.
**Prerequisites:** Phases 2–4, 6 (appointments use calendar), 3 (children).
> **Redesign addendum:** also apply `docs/redesign_plan.md` §F "Phase 9 Cycle and Phase 10 Pregnancy" (UI blocked on gate G-m; logic may go ahead; pinnable).

**Tasks**
1. Migrations + RLS + pgTAP for `pregnancies` (family/private visibility rules in §6.7).
2. Setup wizard: choose method (LMP / conception / IVF day 3 / IVF day 5 / ultrasound / I know my due date) → due date preview → visibility (family / just me) → creates the pregnancy **and** a `children` row with `due_date` and no birth date (name optional "Baby").
3. Home screen: `"24w 3d"`, trimester, days to go, progress ring, week content card (placeholder content files, `TODO(content-review)`), appointments list (calendar events with `source_module='pregnancy'`), simple kick counter and contraction timer (care-event-like local rows in a `pregnancy_logs` table, if approved; otherwise defer).
4. **Birth flow:** "Baby is here!" → birth date/time (in the current zone), name, sex optional → updates the child's `birth_date`, sets pregnancy `status='born'`, emits `pregnancy.birthRecorded`.
5. **Loss flow:** reachable from settings ("End this pregnancy"), gentle wording, no confirmation pressure → `status='ended'`, `ended_on`; soft-deletes the unborn child row only after explicit choice; emits `pregnancy.ended`; **immediately cancels every pregnancy, development and infant notification for that child**; offers support-resource links (owner supplies).
6. Contributions: Today card (week of pregnancy), calendar sources (appointments + due date), Home row and pinnable tab (ADR 010).

**Acceptance:** due-date methods tested via core; the birth flow produces a child with correct `ageFromDueDate`; the loss flow leaves zero scheduled notifications related to that pregnancy (unit-test the scheduler path).

---

### Phase 11: Life-Stage Autopilot (core engine)
**Goal:** novel feature #2, with modules flowing into each other.
**Prerequisites:** Phases 7–10.
> **Redesign addendum:** also apply `docs/redesign_plan.md` §F "Phase 11 Life-Stage Autopilot" (suggestions are Today tier 5 cards).

**Tasks**
1. `src/core/lifestage/engine.ts` (pure): input = current module settings + events + children + pregnancies; output = **suggestions** (never silent changes), e.g. `{ kind: 'enableModules', modules: ['infant','development'], disable: ['pregnancy'], reasonKey }`, `{ kind: 'pauseCyclePredictions' }`, `{ kind: 'askFirstPostpartumPeriod', after: CalendarDate }` (6 weeks after birth by default).
2. Persist pause/resume state in `module_settings.config` of the cycle module for the carrier (consumed via the interface defined in Phase 9).
3. Suggestion cards on Today with Accept / Not now / Don't ask again.
4. Triggers: `pregnancy.birthRecorded`, `pregnancy.ended`, pregnancy created while the cycle module is on for the carrier (suggest using the last logged period as LMP), first period logged after birth (resume predictions with post-birth cycles only).
5. Tests: event sequences → expected suggestions (table-driven), idempotency (the same event twice → one suggestion).

**Acceptance:** engine tests green; on device, recording a birth shows the suggestion card on both parents' Today screens; accepting switches modules for the family; the carrier's cycle predictions disappear until a postpartum period is logged.

---

### Phase 12: Shift Handoff & On-Duty Mode
**Goal:** novel feature #1.
**Prerequisites:** Phases 7 and 4 (push tokens).
> **Redesign addendum:** also apply `docs/redesign_plan.md` §F "Phase 12 Night shifts" (the designed screens, the night look's shift trigger, D16's `notify-family`).

**Tasks**
1. Migrations + RLS + pgTAP for `handoff_briefs` (`duty_shifts` already exists from Phase 1, migration 0009) (`handoff_briefs`: `id`, `family_id`, `from_user`, `to_user`, `created_at`, `payload` jsonb, `note`).
2. Duty schedule screen: tonight's split (presets: "I take first half", alternate nights) stored as shifts; current on-duty indicator in the Today header.
3. `logic/brief.ts` (pure): build the brief from care events since the shift start (uses infant summaries through the **core event/query interface**, not by importing the infant module. Expose the needed read functions via a core-level `CareSummaryProvider` that the infant module registers. Document this pattern in an ADR).
4. Edge Function `notify-family` (Deno): triggered by a database webhook on `handoff_briefs` insert → sends an Expo push to `to_user`. Also used for opt-in "partner logged X" notifications. Respects on-duty: during a shift, non-urgent reminders target only the on-duty user (local scheduler checks `duty_shifts`).
5. Handoff screen: preview brief, add note, send; recipient view.

**Acceptance:** brief logic unit-tested (empty shift, running timer included, med next-dose); Edge Function tested locally with `supabase functions serve` and a mocked Expo endpoint; on device, the partner receives the push.

---

### Phase 13: Fair Share
**Goal:** novel feature #3, opt-in, kind, private to the family.
**Prerequisites:** Phases 5, 7, 12.
> **Redesign addendum:** also apply `docs/redesign_plan.md` §F "Phase 13 Fair Share" (both adults opt in, editable weights, skipped chores get no credit).

**Tasks**
1. `logic/ledger.ts` (pure): weekly totals per member from events (`household.choreCompleted` × effort, care events × weight table, duty-shift hours, calendar events created). Default weights in `content/weights.json` (owner can tune), overridden per family in the app under Settings › Your day › Fair Share (family-scope `module_settings` config, multipliers 0.5 / 1 / 1.5; gate G-f). Excludes `sensitive` modules.
2. Persist nothing new if possible: compute from existing tables via a core query interface (same provider pattern as Phase 12). If performance needs it, propose a cache table (ask first).
3. Weekly card on Today (Sunday evening): balance bar + one gentle suggestion. Recovery Mode: within 6 weeks after `pregnancy.birthRecorded`, suggest reassigning the carrier's open chores (one tap applies reassignments, with undo).
4. Settings: opt-in per family (both adults see a consent explanation; off by default).

**Acceptance:** ledger tests (ties, a single parent, an empty week, a week crossing DST); Recovery Mode suggestion appears only within the 6-week window.

---

### Phase 14: Privacy, compliance & App Store readiness
**Goal:** everything Apple review and the law require.
**Prerequisites:** all feature phases you intend to ship.
> **Redesign addendum:** also apply `docs/redesign_plan.md` §F "Phase 14 Privacy" (fill in the Settings rows D12 left hidden).

**Tasks**
1. **Account deletion** (Settings → Delete account): Edge Function `delete-account` (service role used **only inside the function**): deletes user-scope rows, storage objects, push tokens, memberships; if sole member of a family, deletes the family's rows; otherwise keeps shared family records but sets `created_by`/`logged_by` to null (anonymize). Finally deletes the auth user. Two-step confirmation in UI.
2. **Data export**: Edge Function or client-side JSON export of the user's personal data + family data they can access, shared via the share sheet.
3. **Privacy settings hub:** consents (view/revoke), cycle mode (synced/local-only), share level, discreet notifications, Face ID lock, "what we store" explainer.
4. **Medical disclaimers:** onboarding + About screen + cycle/pregnancy/development screens ("Estimates for information only. Not medical advice. Not a method of contraception.").
5. `app.config.ts`: `ios.privacyManifests` (required-reason APIs per Expo docs), `infoPlist` purpose strings (camera, photo library, Face ID, notifications if needed), `ITSAppUsesNonExemptEncryption: false` (standard HTTPS + SQLCipher local storage. **Ask the owner to confirm with Apple's export-compliance guidance**).
6. Generate `docs/app_store/privacy_labels.md`: a table of every data type collected → purpose → linked to user? → tracking? (none). The owner enters it into App Store Connect.
7. `docs/app_store/review_notes.md`: demo accounts (owner creates them in prod), how to test co-parent sync with two accounts, where the disclaimers are.
8. Production environment: separate Supabase prod project + PowerSync prod instance, `eas.json` production env vars, EAS Update channel setup.
9. Accessibility pass (VoiceOver labels, Dynamic Type at largest size on key screens) and a dark-mode pass.
10. `eas build --profile production` + `eas submit` (owner runs, since they need credentials) → TestFlight.
11. **Android readiness check (even if the Play release is later):** production Android build (AAB) builds cleanly; draft `docs/play_store/data_safety.md` (maps every data type to Google's Data safety categories) and `docs/play_store/health_declaration.md`; host `/.well-known/assetlinks.json` and `apple-app-site-association` on the owner's domain so invite links open the app on both platforms (owner uploads the files); Android accessibility pass with TalkBack on key screens.

**Acceptance:** deletion fully tested with pgTAP + function test (no orphaned personal rows); privacy label doc matches the actual schema; a TestFlight build installs and passes the owner's smoke checklist.

---

### Stretch phases (only after v1 ships, each needs fresh approval)
- **S1 HealthKit + Health Connect:** `@kingstinct/react-native-healthkit` (iPhone) and `react-native-health-connect` (Android) behind one `src/core/health` interface, menstrual flow + basal temperature read/write, explicit per-type permission, never stored outside our private scope.
- **S2 Widgets & Live Activities:** `@bacons/apple-targets`, App Group shared container, Lock Screen live feed/sleep timer, "time since last feed" widget (Swift/SwiftUI inside the target only). Android widget with `react-native-android-widget` (an ongoing notification can stand in for the Live Activity timer).
- **S3 WHO growth percentiles:** import WHO LMS tables (owner downloads, see manual_tasks Part F), compute percentiles with corrected age.
- **S4 End-to-end encryption for cycle sync** (libsodium, per-user key in Keychain, recovery-key UX).
- **S5 Caregiver role** (limited permissions: care events + calendar only).
- **S6 Google Play release:** the app is already Android-ready (R35). What remains is store work: Play Console listing, Data safety form, Health apps declaration, closed testing (12 testers × 14 days for new personal accounts), first AAB uploaded by hand, then `eas submit -p android`.
- **S7 Multiple families UI** (blended families switcher).
