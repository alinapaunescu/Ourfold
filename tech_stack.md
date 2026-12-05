# Ourfold (Family OS) — Tech Stack

> Status: **Proposed — awaiting approval.** Nothing in this file is final until the project owner approves it.
> Companion files: `execution_plan.md` (build steps for the executing LLM) and `manual_tasks.md` (things the human must do).

---

## 0. The decision in one paragraph

**TypeScript + React Native, using Expo (managed workflow + development builds), Expo Router for navigation, PowerSync (on-device SQLite) for offline-first local data, and Supabase (Postgres + Auth + Row Level Security + Edge Functions) as the backend.** iOS builds are compiled in the cloud with **EAS Build** and shipped with **EAS Submit**, so the whole app can be written, tested, built and released from this Windows PC. A small amount of Swift is added later only for iOS-only extras (home-screen widgets, Live Activities) through an Expo config plugin.

**iPhone first, Android always ready.** The App Store launch comes first, but an **Android development build is built and tested in every phase from Phase 0**. A co-parent with an Android phone can join the same family and share all data, and a Google Play release later is a store-listing task, not a rewrite. See §7.

---

## 1. Why this stack (and why not the others)

### 1.1 The deciding constraint: the build machine is Windows

The project folder lives on a Windows 11 PC, and Claude Code (the agent that will write the code) runs there. Apple's toolchain (Xcode, the iOS Simulator, `xcodebuild`) **only runs on macOS**. That rules the evaluation more than any feature comparison does:

| Option | Can Claude Code compile and test it on this PC? | iOS release path from Windows |
|---|---|---|
| Native Swift / SwiftUI | **No.** Not one line can be compiled or run here. Every change would be "blind" until you copy it to a Mac. | Needs a Mac (or a rented cloud Mac) for every build. |
| Flutter (Dart) | Partly: logic tests and an Android emulator work; iOS does not. | Needs a Mac or a third-party CI (Codemagic). |
| **React Native + Expo (TypeScript)** | **Yes:** type-checking, linting, every unit test, the Supabase database and its security tests all run here. The app runs on your real iPhone through a development build. | **EAS Build compiles the iOS app in Expo's cloud; EAS Submit uploads it to TestFlight / App Store.** No Mac needed. |

If you later get a Mac, nothing changes. The Expo stack still works and you also get the iOS Simulator.

### 1.2 Head-to-head on the other requirements

| Criterion | Swift/SwiftUI | Flutter | **Expo / RN (chosen)** |
|---|---|---|---|
| iOS look & feel | Best | Good (custom renderer, not native widgets) | Very good (real native UIKit views) |
| LLM-assisted coding quality | Good, but SwiftUI/Swift 6 concurrency churn trips up models | Fair: less Dart in training data | **Best: TypeScript has the most training data of these, and strict types catch LLM mistakes at compile time** |
| Modularity | Swift Packages: excellent | Packages: good | Folder modules + lint-enforced boundaries: good |
| Co-parent on **Android** | Impossible | Yes | **Yes, same codebase (a free future win, since partners often use different phones)** |
| HealthKit, widgets, Live Activities | Native | Plugins | HealthKit via a maintained library; widgets/Live Activities need a small Swift target (added late, optional) |
| Ship bug fixes without App Review | No | No | **Yes, JS-only fixes via EAS Update (within Apple's rules)** |
| Testability on Windows | None | Partial | **Full for logic, DB and security rules** |

**Accepted trade-offs:** (1) widgets and Live Activities need Swift written for an iOS extension target. They are optional phases near the end. (2) Expo SDK upgrades happen about twice a year and need a planned upgrade step. (3) Very heavy animation is slightly less smooth than native (not a concern for this app).

### 1.3 Backend evaluation: CloudKit vs Firebase vs Supabase

| Criterion | CloudKit | Firebase (Firestore) | **Supabase + PowerSync (chosen)** |
|---|---|---|---|
| Family sharing model | `CKShare` zones: elegant but Apple-only, and hard to debug | Security rules over documents: family membership checks are clunky and hard to test | **Postgres Row Level Security: "a user can read a row if they're a member of its family" is one SQL function, unit-testable** |
| Data shape fit (calendars, chores, recurring events, aggregates for "Fair Share") | Weak querying | NoSQL: joins and date-range aggregates are painful | **Relational SQL on the server *and* on the device** |
| Offline-first (logging a feed at 3 a.m. with bad signal) | Yes | Yes (built-in cache) | **Yes: PowerSync keeps a full SQLite copy on the device and queues writes** |
| Real-time sync between parents | Push-based, slow-ish | Real-time | **Real-time stream (changes typically arrive in about a second)** |
| Server logic (invites, push notifications, account deletion) | None | Cloud Functions | **Edge Functions + SQL functions** |
| Private vs shared data (cycle data must NOT reach the partner) | Private vs shared DB: OK | Possible, error-prone | **Separate sync "buckets" per user and per family, enforced server-side** |
| Developable / testable from Windows | No | Yes | **Yes (local Supabase in Docker, pgTAP tests)** |
| Vendor lock-in | Total (Apple) | High | **Low: plain Postgres; PowerSync's sync service is open-source and self-hostable** |
| Android partner support | No | Yes | **Yes** |

**Why PowerSync on top of Supabase?** Supabase alone is online-first. Its client fetches over the network and its Realtime feature pushes change notifications, but it does not give you an offline database with a write queue. Parents log feeds in dead zones, in hospitals and on planes. PowerSync streams the right subset of Postgres to an on-device SQLite database, lets the app read and write locally with instant UI, and uploads queued writes through our own code, so Supabase RLS still guards every write.

---

## 2. Language & UI framework

| Item | Choice | Notes |
|---|---|---|
| Language | **TypeScript (strict mode)** | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. No `any`, no `@ts-ignore`. |
| UI framework | **React Native (New Architecture) via Expo SDK (latest stable at project start)** | Use `npx create-expo-app@latest`, and never pin an older SDK. |
| Navigation | **Expo Router** (file-based, built on React Navigation) | Protected routes and route groups gate modules (see §3.4). |
| Styling | **React Native `StyleSheet` + a typed design-token theme in `src/ui/theme`** | Deliberately *no* styling framework: fewer moving parts, and an LLM can't misconfigure it. Light/dark from day one. |
| Native extras (later) | Swift, via `@bacons/apple-targets` config plugin | Widgets / Live Activities only. |
| Runtime | Node.js LTS (dev machine), Hermes JS engine (device) | |

---

## 3. Architecture

### 3.1 Pattern: "Modular monolith + local-first data + feature-sliced folders"

```
┌───────────────────────────── app/ (Expo Router: thin route files only) ─────────────────────────────┐
│  Home (module rows)  │  Calendar  │  Today  │  [one pinned module]  │  Settings (family, modules)    │
└──────────────────────────────────────────────┬───────────────────────────────────────────────────────┘
                                               │ renders screens / widgets exported by modules
┌──────────────────────────────────────────────▼───────────────────────────────────────────────────────┐
│ src/modules/*  — each module = manifest + schema + repo + logic + screens + widgets + tests           │
│   chores · lists · calendar · infant · development · cycle · pregnancy · handoff · fairshare          │
│   ✖ modules may NOT import each other (lint-enforced). They talk through core only.                   │
└──────────────────────────────────────────────┬───────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────▼───────────────────────────────────────────────────────┐
│ src/core/* — time (all date math) · db (PowerSync) · auth · family & children · module registry      │
│              & enablement · event bus · notifications scheduler · life-stage engine · i18n · config   │
└──────────────────────────────────────────────┬───────────────────────────────────────────────────────┘
          on-device SQLite (PowerSync)  ⇄  PowerSync Service  ⇄  Supabase Postgres (RLS)  ⇄  Edge Functions
```

### 3.2 State management (three kinds of state, three tools, no overlap)

| Kind of state | Tool | Example |
|---|---|---|
| **Domain data** (anything synced or persisted) | **PowerSync SQLite + its reactive `useQuery` hooks** | feeds, chores, events, module settings |
| **Ephemeral UI state** | **Zustand** (small stores, one per concern) | which child is selected, open bottom sheet, form wizard step |
| **Server-only / online-only actions** | **`supabase-js` RPC calls** wrapped in `src/core/*/api.ts` | create family, accept invite, delete account |

Rule: **the local SQLite database is the single source of truth for domain data.** Never copy query results into Zustand. Screens subscribe to queries, and writes go through repository functions that write to SQLite. PowerSync uploads them.

### 3.3 The module contract

Every feature module exports a **manifest** (typed object) that the core registry reads. Full spec in `execution_plan.md §5`. In short, a module declares:

- `id`, `name`, `icon`, `category` (`core` | `life-stage` | `household` | `collaboration`), and **scope**: `user` (personal, e.g. cycle), `family` (shared, e.g. chores), or `always-on` (calendar)
- `requirements` (e.g. "needs at least one child profile")
- **contributions** to shared surfaces: Today-screen widgets (each with a priority function), Calendar event sources, Quick-Log actions, a Home row, optionally a pinnable tab (ADR 010), a settings screen
- notification providers, lifecycle hooks (`onEnable`, `onDisable`), and its table names (for export/deletion)

All modules ship inside the app binary and are switched on and off at runtime. This keeps us compliant with App Store guideline 2.5.2 (no downloaded executable code).

### 3.4 Anti-clutter navigation shell

- **Tabs (max 5, ADR 010):** Home · Calendar · Today · [one pinned module] · Settings. The app opens on Today.
  - **Home** lists every module that's on as one row with a live line, so any module is at most two taps away.
  - Each person may **pin one** pinnable module (Baby, Pregnancy, Cycle, Chores, Lists) as their own tab; pinning another swaps it in, with Undo.
- Otherwise modules **contribute** to shared surfaces (Today cards, calendar items, Home rows, the "+" Quick-Log sheet). Turning a module on adds content, not navigation.
- Every module route group has a guard. A deep link or notification into a disabled module goes to `/module-disabled?module=x` ("Baby tracking is off. Turn it on?") instead of crashing.
- Disabling a module **hides** it, cancels its notifications and stops its widgets. It **never deletes data**. Deletion is a separate, explicit, confirmed action.

### 3.5 Data scopes & privacy architecture

| Scope | Who can read | Examples | Sync bucket |
|---|---|---|---|
| `user` | only that user (all their devices) | cycle logs, symptoms, private pregnancy | `user_private` |
| `family` | all members of the family | chores, lists, calendar, children, care events | `family` |
| `local-only` | this device only, never uploaded | cycle data when "Keep on this device" is on | PowerSync local-only tables |

Partners never receive raw cycle data. If the owner opts in, their device writes a **derived summary** row (e.g. "period expected ~Mar 3", "fertile window Mar 14–19") into the family scope.

---

## 4. Data persistence & syncing

| Layer | Technology | Purpose |
|---|---|---|
| On-device DB | **SQLite via PowerSync React Native SDK** with the **OP-SQLite driver (bundled in SDK v2, needs `@op-engineering/op-sqlite`) and SQLCipher encryption enabled**; key stored in the iOS Keychain via `expo-secure-store` | Instant reads/writes, offline, encrypted at rest |
| Sync engine | **PowerSync Cloud** (free tier for dev; self-hostable open-source service as an exit plan) | Streams per-user and per-family buckets; manages the upload queue |
| Backend DB | **Supabase Postgres** with RLS on **every** table | Source of truth, authorization |
| Auth | **Supabase Auth**: **Sign in with Apple** (iPhone only: native, via `expo-apple-authentication` + `signInWithIdToken`), **Sign in with Google** (iPhone *and* Android: native, via `@react-native-google-signin/google-signin` + `signInWithIdToken`) and **email one-time code** (everywhere). Manual identity linking is on, so a user can attach Google/email to an Apple-created account before switching phones. | Apple requires a privacy-preserving login option when you offer third-party logins (guideline 4.8). Apple sign-in covers it. Apple sign-in is not offered on Android (it needs a browser flow and a secret that expires every 6 months). |
| Server logic | **Postgres functions (RPC)** for invites/family creation; **Supabase Edge Functions (Deno/TS)** for push fan-out, account deletion, data export | |
| Files | **Supabase Storage** (private buckets, RLS) | child photos, attachments |
| Push | **Expo Push Service** triggered from Edge Functions. It delivers via **APNs** on iPhone (credentials managed by EAS) and **Firebase Cloud Messaging (FCM v1)** on Android. A Firebase project is used **only as the Android push transport**: no Firebase database, Analytics or other Firebase SDKs. | "Alex started a feed", handoff briefs |
| Local notifications | `expo-notifications` through a **central scheduler** | iOS allows only 64 pending local notifications per app, so the scheduler ranks and schedules the soonest ~60 |
| Migrations | **Supabase CLI** SQL migrations in `supabase/migrations`, RLS tests in `supabase/tests` (pgTAP) | |

### 4.1 Conflict-resolution strategy (summary; full table in `execution_plan.md §7`)

The best conflict strategy is a data model that rarely produces conflicts:

1. **Client-generated UUID primary keys**, so writes are idempotent and offline-safe.
2. **Append-only event rows** for tracking (each feed, diaper and nap is its own row). Two parents logging at once creates two rows, not a conflict. The UI flags likely duplicates ("You and Alex both logged a feed at 3:02. Keep both?").
3. **Field-level last-write-wins** for editable records. PowerSync records only the changed columns, and the upload does a column-level `PATCH`.
4. **Deterministic IDs** where two people may do "the same thing" (completing the same chore occurrence: `id = uuidv5(chore_id + occurrence_date)`), so the second write merges instead of failing.
5. **Server-side merge rules in SQL triggers** for the few semantic cases: an active feed timer stopped by both parents keeps the **earliest** stop time, and delete beats a concurrent edit.
6. **Soft deletes** (`deleted_at`) everywhere so deletes sync reliably and can be undone.
7. **Fractional-index sort keys** for reorderable lists, so concurrent reorders don't fight.
8. **Online-only RPC** for operations that must not run on stale data (joining a family, changing roles, deleting an account).

---

## 5. Required packages / dependencies

> The executing LLM must install packages with `npx expo install <pkg>` (for anything Expo/React Native) so versions match the SDK. **No package outside this list without asking the owner.** Before using any package's API, read its installed type definitions or current docs. Never write code from memory of an older version.

### 5.1 Core runtime

| Package | Purpose |
|---|---|
| `expo`, `react`, `react-native` | Framework (versions set by Expo SDK) |
| `expo-router` | File-based navigation, protected routes, deep links |
| `expo-dev-client` | Development builds (needed because PowerSync/SQLCipher are native modules, so Expo Go won't work) |
| `typescript` | Language |

### 5.2 Data, sync, backend

| Package | Purpose |
|---|---|
| `@supabase/supabase-js` | Auth, RPC, Storage, Edge Function calls |
| `@react-native-google-signin/google-signin` | Native Google sign-in on Android and iPhone (ID token passed to Supabase) |
| `@powersync/react-native` | Sync engine SDK |
| ~~`@powersync/op-sqlite`~~ + `@op-engineering/op-sqlite` | SQLite driver with SQLCipher encryption. PowerSync SDK v2 bundles the adapter, so only `@op-engineering/op-sqlite` is installed (ADR 004). |
| `@powersync/react` | React hooks (`useQuery`, `usePowerSync`) if not re-exported by the RN SDK |
| `expo-secure-store` | Keychain storage for the auth session and DB encryption key |
| `expo-crypto` | `randomUUID()` for v4 IDs |
| `uuid` | **v5 only** (deterministic IDs) |
| `fractional-indexing` | Sort keys for reorderable lists |
| `zod` | Runtime validation of JSON columns, forms and RPC responses |

### 5.3 Dates, calendars, recurrence

| Package | Purpose |
|---|---|
| ~~`date-fns` + `@date-fns/tz`~~ | Not used (Phase 2, ADR 003): `src/core/time` does date maths with integers and time zones with `Intl.DateTimeFormat` directly. Still approved if a later phase needs locale-aware formatting. |
| `rrule` | RFC 5545 recurrence for events and chores |
| `react-native-calendars` | Month view / agenda, cycle calendar with marked days |
| `@howljs/calendar-kit` | Day/week timeline view for the shared calendar |

### 5.4 UI & interaction

| Package | Purpose |
|---|---|
| `react-native-reanimated`, `react-native-gesture-handler`, `react-native-safe-area-context`, `react-native-screens` | Standard RN foundations (Expo templates include most) |
| `@gorhom/bottom-sheet` | Quick-Log sheet, pickers |
| `@shopify/flash-list` | Fast long lists (care-event history, lists) |
| `victory-native` + `@shopify/react-native-skia` | Charts (sleep, feeds, growth, cycle history) |
| `react-hook-form` + `@hookform/resolvers` | Forms with zod validation |
| `@react-native-community/datetimepicker` | Native date/time pickers (they look and behave differently on iOS and Android, so wrap once in `src/ui/DateTimeField`) |
| `zustand` | Ephemeral UI state |
| `expo-image`, `expo-image-picker` | Photos |
| `expo-haptics` | Tap feedback on logging |
| `expo-notifications` | Local + push notifications |
| `expo-apple-authentication` | Sign in with Apple |
| `expo-local-authentication` | Optional Face ID lock ("discreet mode") |
| `expo-linking`, `expo-localization` | Deep links (invites), locale/time zone detection |
| `i18next` + `react-i18next` | All user-facing strings externalized from day one (English first) |
| `phosphor-react-native` + `react-native-svg` | Icons (Phosphor, MIT) and our own drawn glyphs, behind `src/ui/Icon` (approved 2026-12-04, ADR 011; native, needs a new dev build) |

### 5.5 Later / optional (separate approval needed when the phase arrives)

| Package | Purpose |
|---|---|
| `@kingstinct/react-native-healthkit` | Read/write menstrual flow, body temperature to Apple Health |
| `@bacons/apple-targets` | Swift widget + Live Activity targets (e.g. live feed timer on the Lock Screen) |
| `react-native-health-connect` (+ its Expo config plugin) | Android's equivalent of HealthKit (Health Connect) |
| `react-native-android-widget` | Android home-screen widgets ("time since last feed") |
| `@sentry/react-native` | Crash reporting, with **PII and health-data scrubbing** |
| `react-native-purchases` (RevenueCat) | Subscriptions, if/when monetized (must use Apple IAP, guideline 3.1.1) |

### 5.6 Dev & test tooling

| Package / tool | Purpose |
|---|---|
| `jest` + `jest-expo` | Unit tests |
| `@testing-library/react-native` | Component tests |
| `fast-check` | Property-based tests for date math and predictions |
| `scripts/test-tz.mjs` (no package) | Runs the test suite under several `TZ` values (works on Windows, verified in Phase 0) |
| `eslint` + `eslint-config-expo` + `prettier` | Lint/format (with `no-restricted-syntax` banning raw `Date` usage outside `src/core/time`) |
| `dependency-cruiser` | Enforces module boundaries (modules can't import each other) |
| `supabase` (CLI, as a devDependency) | Local stack, migrations, `supabase test db` (pgTAP) |
| `eas-cli` (global) | Cloud builds, device registration, submit, OTA updates |
| GitHub Actions | CI: typecheck → lint → tests (TZ matrix) → DB/RLS tests |
| Maestro (optional) | E2E flows on the Android emulator |

**Explicitly not used:** Redux (too much boilerplate for LLM edits), NativeWind/Tamagui (setup fragility), Firebase SDKs (Firebase is used *only* as the server-side Android push transport behind Expo Push, with no Firebase code in the app beyond the `google-services.json` config file), analytics SDKs, ad SDKs, or any third-party analytics on health screens. Flo's 2021 FTC settlement over sharing health data with analytics vendors is the cautionary tale.

---

## 6. Risk register & mitigations

### 6.1 Real-time sync & co-parent conflicts
| Risk | Mitigation |
|---|---|
| Both parents log the same feed | Append-only rows + duplicate-detection hint (same child, same type, different loggers, within 3 min). Never auto-merge. |
| Both stop the same running timer | One timer row per activity; server trigger keeps `LEAST(ended_at)`. |
| Both complete the same chore occurrence | Deterministic UUIDv5 ID → upsert, no unique-constraint failure. |
| Edit vs delete race | Soft deletes; trigger rejects field updates on deleted rows unless the update is an undelete. |
| Upload queue stuck forever on a rejected write (classic PowerSync pitfall) | Connector classifies Postgres errors: permanent (`22xxx`, `23xxx`, `42501` RLS) → discard + record in a local `sync_errors` table and show a banner; transient (network, 5xx) → retry with backoff. |
| Partner removed from family keeps seeing data | Sync buckets are computed from `family_members` server-side. On removal PowerSync drops that bucket's rows from the device. |
| Clock skew between phones | Ordering uses the event's own `started_at`; the server sets `updated_at`. LWW is "last *upload* wins", which is acceptable for the rare same-field edits. |
| Blended / separated families | Many-to-many `family_members` from day one (a child can belong to one family, a user to several). V1 UI shows one active family with a switcher added later. Export-before-leave offered. |

### 6.2 Date math
| Risk | Mitigation |
|---|---|
| Off-by-one from `new Date('2026-03-01')` parsing as UTC | Date-only values are stored as `'YYYY-MM-DD'` strings (`CalendarDate` type) and computed with epoch-day integers. Raw `Date` is banned by lint outside `src/core/time`. |
| DST shifts durations/occurrences | Instants are stored in UTC with the IANA zone they were logged in. Recurrence expands in "floating" wall-time, then converts per occurrence. A test matrix covers spring-forward/fall-back in both hemispheres. |
| Corrected age for preemies | Explicit functions with documented rules (age-from-due-date for development windows; AAP corrected age for preterm <37w until 24 months for milestones/growth). Fully table-tested. |
| Cycle prediction with irregular or missing data | Median/mean of the last 6 valid cycles with outlier exclusion; show a **range**, not a single day, when variability is high; detect probable missed logs; pause predictions during pregnancy/postpartum. |
| Time-zone travel / parents in different zones | Daily summaries group by the **viewer's** current zone; birth dates and due dates are calendar dates, not instants, so they never shift. |

### 6.3 Modular routing
| Risk | Mitigation |
|---|---|
| Deep link / notification into a disabled module | Route-group guards → `/module-disabled` fallback screen. |
| Tab bar overflow | Max 5 fixed tabs; modules contribute to shared surfaces, never add tabs. |
| Stale notifications after disabling | `onDisable` cancels by module-tagged identifier; the central scheduler re-plans on every enablement change. |
| Modules becoming entangled | `dependency-cruiser` rule fails CI on cross-module imports; cross-module behaviour only via the core event bus and core entities (children, family). |

### 6.4 App Store & legal
| Risk | Mitigation |
|---|---|
| **5.1.1(ix)**: apps in highly regulated fields such as healthcare *should be submitted by a legal entity*, not an individual | Decide early (see `manual_tasks.md`). Enrolling as an organization needs a D-U-N-S number and takes days to weeks. |
| **1.4.1** (medical apps / physical harm) | No diagnosis or treatment claims. Cycle predictions labelled "estimates, not contraception". Clear "talk to your pediatrician" language. Methodology disclosed in-app. |
| **5.1.1 / 5.1.2** privacy | Privacy policy URL, accurate nutrition labels, explicit consent before health modules, no data sale/ads, data minimization. |
| **5.1.1(v)**: in-app account deletion required | Edge Function deletes the auth user and personal rows, removes memberships, and deletes the family if sole member. |
| **5.1.3**: HealthKit data | Only used for the feature; never for ads; requires purpose strings; optional phase. |
| **4.8**: login services | Sign in with Apple offered. |
| **2.5.2 / OTA updates** | All modules compiled in; EAS Update used only for bug fixes, never to change the app's purpose. |
| Reviewer can't test co-parent sync | Provide **two** demo accounts already joined to one seeded family in Review Notes. |
| Privacy manifest (required-reason APIs) | Configure `ios.privacyManifests` in `app.config.ts`; verify third-party SDK manifests. |
| Reproductive-health data sensitivity (legal requests, GDPR "special category" data) | Cycle data is user-private by default, can be device-only, is encrypted on device, has discreet notifications and an optional Face ID lock. EU hosting region for EU users. End-to-end encryption is a planned later phase. |
| **Copyright/IP: "The Wonder Weeks"** names, leap schedule and descriptions are proprietary, and the theory has weak independent scientific support | Build an **original "Development" module**: our own wording, with milestone checklists based on public-domain CDC "Learn the Signs. Act Early." material and WHO motor-milestone windows, plus "fussy-phase" insights derived from the family's *own* logged data. All medical content is reviewed by a qualified professional before launch. |
| App name | **Chosen: Ourfold** (replaced "HomeBase", which clashed with the Homebase scheduling app). A web search (2026-11-08) found no conflicting app or company. Still to do: App Store search, USPTO/EUIPO trademark search, reserve the name in App Store Connect, register the chosen domain **ourfoldapp.com**. App identifier: **`com.ourfoldapp.app`** (iOS and Android). |

### 6.5 Android
| Risk | Mitigation |
|---|---|
| Android build silently breaks because nobody runs it | Android dev build from Phase 0; every phase's acceptance criteria include the Android emulator (or the partner's phone). |
| iOS-only APIs creep into shared code | Rule R35–R37 in `execution_plan.md`: platform-specific code only in `*.ios.tsx` / `*.android.tsx` files or `Platform.select` inside `src/ui` and `src/core`; every iOS-only feature has a documented Android fallback. |
| Partner can't sign in on Android | Google sign-in + email code on Android; identity linking for accounts created with Apple. |
| Reminders arrive late on Android 14+ (exact alarms are restricted) | Routine reminders use inexact scheduling (minutes of drift is fine). Never declare `USE_EXACT_ALARM` (Google Play only allows it for alarm-clock/calendar apps). `SCHEDULE_EXACT_ALARM` is requested only with the owner's approval and an in-app explanation, for medication reminders. |
| Android 13+ blocks notifications until the user allows them | Ask for `POST_NOTIFICATIONS` at a meaningful moment (e.g. turning on a reminder), not at first launch. |
| Notification spam / no per-type control | One Android notification channel per module (users can mute "Cycle" without muting "Baby"). Sensitive channels use private lock-screen visibility. |
| Google Play: new *personal* developer accounts must run a closed test with **12+ testers for 14 consecutive days** before going public | Use an organization account (same D-U-N-S as Apple), or recruit testers well before launch. |
| Google Play health-app policies | Complete the **Health apps declaration** and **Data safety** form honestly. No contraception claims. Same disclaimers as iOS. |
| First Play upload can't be automated | The first app bundle (AAB) is uploaded by hand in Play Console. `eas submit -p android` works after that. |
| Edge-to-edge layout (enforced on recent Android) and the back button | Every screen uses safe-area insets via `Screen`. Hardware/gesture back is handled by Expo Router. Modals and sheets close on back. |

---

## 7. Android readiness: what's shared and what's different

| Area | Shared across iPhone & Android | Android-specific work |
|---|---|---|
| Code | ~95 %: all screens, logic, date math, modules | Small platform files for pickers, haptics and notification channels |
| Data & sync | 100 %: same Supabase project, same PowerSync buckets, same family | None |
| Sign-in | Google + email code on both | No Apple sign-in on Android |
| Push | Expo Push from the same Edge Functions | Firebase project for FCM credentials (one-time setup) |
| Local DB encryption | SQLCipher via OP-SQLite on both | None |
| Health platform | Optional on both | Health Connect instead of HealthKit (stretch) |
| Widgets | Optional on both | Separate Android widget implementation (stretch) |
| Invite links | Typed 6-character codes work everywhere | Android App Links file (`assetlinks.json`) on the website domain |
| Release | EAS Build + EAS Submit | Google Play Console account, Data safety form, health declaration, closed testing |
