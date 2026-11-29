# Progress log

Newest phase first. Each entry: what was built, deviations, owner's manual checks, open questions.

> **Android-first (owner's decision, 2026-11-23):** there is no paid Apple Developer account yet, so iPhone
> builds and Apple-only work are paused. Until it exists: build and test on Android only (emulator + a second
> Android device); defer Sign in with Apple, the iOS Google client ID and every "iPhone" manual check. Code
> stays cross-platform (R35–R38 still apply), and the iPhone checks run once the account exists.

---

## Phase 3: Auth, local database & sync foundation (2026-11-28)

**Status:** code complete and `verify` green. Waiting for the owner to deploy the Sync Streams, make a new
Android development build, and run the two-device test below.

### Built (tasks 1–10)
1. **Packages** (all on tech_stack §5): `@supabase/supabase-js`, `expo-secure-store`,
   `@react-native-google-signin/google-signin`, `expo-crypto`, `uuid`, `fractional-indexing`, `zustand`,
   `@powersync/react-native`, `@powersync/react`, `@op-engineering/op-sqlite` (^18.2.5), and
   `@react-native-community/datetimepicker` for `src/ui/DateField` (R38). SQLCipher is on (`package.json` →
   `"op-sqlite"`). The SDK 58 patch updates were applied too (`expo` 58.1); `expo-doctor` passes 20/20.
2. **`src/core/auth`:** Supabase client with the session in SecureStore (chunked), Google sign-in → `signInWithIdToken`,
   email one-time code, identity linking (Google or email) on Settings → Account → Sign-in methods, a Zustand
   status store, foreground-only token refresh, sign-out (warns when changes haven't uploaded yet). The env
   schema has `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (required) and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (optional).
3. **Root layout:** providers (i18n, theme, auth, PowerSync) and `Stack.Protected` guards: signed out →
   `(auth)`, signed in but never synced → `syncing`, no family or no consent → `(onboarding)`, else `(app)`.
   An incomplete `.env.local` shows the config error screen (names only, never values).
4. **`src/core/db`:** core client schema plus the device-only `sync_errors` table, the connector (§7), an
   encrypted database opened once, `useSyncStatus()` (synced / syncing / offline / errors), zod-checked
   watched queries.
5. **`powersync/sync-config.yaml`:** Sync Streams (edition 3): `family`, `co_member_profiles`, `user_private`.
   Deployed to the dev instance on 2026-11-29 (Sync Config v3 active, no issues).
6. **`src/core/sync`:** `newId()` (v4), `stableId(kind, ...parts)` (v5, fixed namespace pinned by a test),
   `sortKeyBetween`, `compareBySortKey`, `isProbableDuplicate` (same child + type, ≤ 3 min, different loggers).
7. **Onboarding:** name + colour → health-data consent (recorded in `consents`, policy link from
   `src/core/config/links.ts`) → create a family (name + home zone, defaults to the device zone) or join with a
   code, also via the deep link `ourfold://join/CODE`.
8. **Family tab:** members with colours and roles, invite (code + share sheet, owner/adult only), sync status
   in the header, children, sign-in methods, sign out.
9. **Children:** repo (`src/core/family/repo.ts`) and Add / Edit screens. Edits update only the columns that
   changed, so two parents editing different fields both win.
10. **Developer tools** (dev builds only, Family tab → Developer tools): sync state, pending uploads, rejected
    uploads, `instantToLocal` for 3 zones, `Intl.PluralRules`, and "1 day" vs "2 days".

### Verified
- `npm run verify` green: **320 tests** (124 new), also in all 6 time zones. depcruise: no violations.
- New pure logic is at 92–100 % line coverage: upload rules, error classification, sync indicator, root gate,
  ids, sort keys, duplicates, chunked storage, auth errors, picker dates.
- Table-driven connector tests (§3 acceptance): permanent vs transient for 16 error shapes, ops upload in order,
  a permanent rejection is recorded and the queue moves on, a transient error throws without completing,
  DELETE is never sent.
- A test checks that the synced tables match across the publication (0010), the `powersync_role` grants
  (0012), the Sync Streams and the client list.
- Smoke tests for every new screen (renders, and its primary action calls the mocked repo or auth layer).
- `npx expo export --platform android` bundles. No SQL changed in this phase, so `supabase test db` has nothing
  new. Non-member isolation is covered by the existing pgTAP tests (010, 020).

### Deviations (ADR 004)
- `@powersync/op-sqlite` not installed: PowerSync SDK v2 bundles the OP-SQLite driver. Plan updated.
- **Sign in with Apple deferred** (Android-first): `expo-apple-authentication` not installed; the slot is marked
  in `SignInScreen.tsx`. The Google config plugin is only added once an iOS client ID exists.
- The connector also treats "table or column doesn't exist" errors (42703, 42P01, PGRST204/205) as permanent,
  and keeps uploading the rest of a transaction after a permanent rejection.
- `NotFoundScreen` moved to `src/core/modules/screens/` (the placeholder folder is gone). Phase 4 builds the
  shell there.
- The Family tab is the only tab for now. Phase 4 builds the 5-tab shell.

### Owner's steps and manual checks
1. ✅ (2026-11-29, Claude in Chrome) **Deploy the Sync Streams:** PowerSync dashboard → dev instance →
   **Sync Streams** → contents of `powersync/sync-config.yaml` → **Validate** (passed) → **Deploy**.
2. **Second Google test user:** add the second parent's Gmail under Google Cloud → OAuth consent screen → Test
   users (Claude can do this in Chrome once you send the address). The third account in check 6 needs to be a
   test user too.
3. ✅ (2026-11-29, build ff1efdd1) **New Android development build** (new native modules: SQLCipher, secure store, Google sign-in, date picker):
   `eas build --profile development --platform android`. It uses the same keystore, so the SHA-1 in H3 still
   matches. Install the APK on the emulator (drag it onto the window) and on the second Android phone.
   The emulator needs a system image **with Google Play** for Google sign-in.
4. Run `npx expo start --dev-client`, press `a` for the emulator. On the phone, open Ourfold and scan the QR code.
5. **Two-device test** (device A = emulator, device B = second Android phone):
   1. A: Continue with Google (your account) → name + colour → I agree → Start a family → "Test Family".
   2. A: Family tab → Invite someone → note the code (or Share it).
   3. B: Continue with Google (the second parent's account) → name + colour → I agree → Enter a code → the code.
      Both phones list both members.
   4. A: Add a child "Robin" with a due date. Within 5 s it appears on B.
   5. B: turn on airplane mode. B: rename Robin to "Robin B". A: rename Robin to "Robin A". B's header says Offline.
   6. B: turn airplane mode off. Within a few seconds both phones show the same name (the edit that reached the
      server last wins), and both headers say Synced.
   7. Family tab → Developer tools on both: pending uploads 0, no rejected uploads.
6. **Non-member check:** sign out on B, sign in with a third Google account → it goes to onboarding and sees no
   family, no members and no children.
7. **Developer tools on the device:** the three zones show plausible local times (Bucharest UTC+2, New York
   UTC−5, Sydney UTC+11 in late November), `Intl.PluralRules: yes`, and "1 day ago" / "2 days ago". If plurals
   show `_one`/`_other` or PluralRules is MISSING, tell Claude (a polyfill needs approval).
8. Check the onboarding screens, Family tab and child form in light and dark mode.
9. ⏸ iPhone: paused (Android-first). Sign in with Apple and the iOS Google client come with the Apple account.

### Open questions
- **Email-code sign-in on the hosted project:** the default Supabase template sends a link, not a code, and
  editing it needs custom SMTP (a provider account). Until then email sign-in works only locally. Set up SMTP
  now, or wait until Phase 14?
- **Consent wording** in `en.json` (`onboarding.consent.*`) is a draft for your review, and the privacy policy
  URL is a placeholder (`src/core/config/links.ts`).
- An invite link opened by someone who is already in a family is ignored. Multi-family support isn't in v1.
- Still open from Phase 1: `set_member_role` RPC for ownership transfer (Phase 4 settings?).

---

## Phase 2: `core/time`, the date & time library (2026-11-23)

**Status:** complete, waiting for approval.

### Built
- `src/core/time/`: `types.ts` (branded `CalendarDate`, `Instant`, `LocalDateTime`, `WallTime`, `TimeZoneId`),
  `calendarDate.ts` (epoch days, day/month/year maths with clamping, weekday, wall-clock maths), `zones.ts`
  (instant parsing that also accepts Postgres/PowerSync formats, offsets, instant ↔ local with the plan's DST
  rules, local day ranges), `clock.ts` (`systemClock`, `FixedClock`), `age.ts` (chronological, from due date,
  corrected, preterm, plus `developmentAge` / `milestoneAge` with the "missing due date" fallback),
  `pregnancy.ts` (due date by method, gestational age, trimester, past-due, post-term, due-date limits),
  `recurrence.ts` (floating-time expansion for timed events, date-only expansion for all-day events and chores,
  overrides, next occurrence), `format.ts` (relative time, durations, ages, gestational age; strings under
  `time.*` in en.json), `index.ts` (the only public entry point), `README.md` (cheat sheet).
- New dependency-cruiser rule: outside `src/core/time`, import only `@/core/time`.

### Verified
- `npm run verify` green: **196 tests**, also in all 6 time zones. Coverage of `src/core/time`: 99.7 % lines,
  95.3 % branches (target ≥ 95 %).
- Every required case from §8.3, §8.4 and §8.6, the 2027 DST transitions of New York, Bucharest and Sydney,
  leap day 2028-02-29, year boundaries, plus property tests (epoch days vs `Date.UTC`, round trips,
  `ageFromDueDateDays`, gestational age, local ↔ instant).
- The fallback path for engines without `formatToParts` gives identical results (tested by removing it).
- Planted a deep import of `@/core/time/calendarDate` and an `rrule` import in a module: depcruise and ESLint
  both failed. Removed.

### Deviations
- **date-fns and @date-fns/tz not used** and uninstalled (ADR 003). `@date-fns/tz` returns NaN offsets on
  runtimes without the `longOffset` Intl option, which Hermes may lack. The library uses `Intl` directly.
- **Plan erratum fixed:** §8.3 said a baby born 10 days late has age-from-due < chronological. It's the other
  way round (the due date came first). The test checks the correct maths, and the plan is corrected.
- `Translate` (the `t` parameter) requires an options object, so i18next's `t` can be passed in directly.

### Owner's manual checks
None for this phase: it has no screens. The on-device check of Hermes' time-zone data happens in Phase 3's
debug screen (iPhone and Android).

### Open questions / for Phase 3
- **Check on both phones in the Phase 3 debug screen:** `instantToLocal` for 3 zones, and that i18next plurals
  work ("1 day" vs "2 days"). i18next needs `Intl.PluralRules`, and I can't confirm from here that Hermes in
  RN 0.88 has it. If it's missing, a polyfill needs approval (R3).

---

## Phase 1: Supabase schema foundation & RLS (2026-11-23)

**Status:** complete. Migrations 0001–0011 pushed to `ourfold-dev` (2026-11-23); hosted schema matches the migrations.

### Built
- `npx supabase init` (`project_id = "ourfold"`, Postgres 17). Migrations `0001`–`0010`: helpers, profiles
  (auto-created on sign-up), families + members + membership RPCs, children, module_settings, consents,
  invites + invite RPCs, push_tokens, duty_shifts, and the `powersync` publication (synced tables only).
- RPCs: `create_family`, `create_invite` (6 chars, no `0O1I`, 72 h, owner/adult only), `accept_invite`
  (single use, expiry, already-member check, 10 failed attempts per user per hour), `leave_family`
  (last owner can't leave while others remain; the last member out closes the family), `remove_member`
  (owner only, never the last owner).
- Server-side §7 rules: `created_by` is always the caller, scope columns can't change, edits to soft-deleted
  rows are ignored unless the update undeletes, clients cannot hard-delete anything except their own push tokens.
- `supabase/seed.sql`: Alex (owner) and Sam (adult) in "Demo Family" with Robin, due 6 weeks ago and born
  2 weeks early. Local-only sign-in: `alex@example.com` / `sam@example.com`, password `ourfold-local-demo`.
- `src/core/family/api.ts`: typed, zod-parsed wrappers for the five RPCs with stable error codes. It takes an
  `rpc` function, so Phase 3 passes `(fn, args) => supabase.rpc(fn, args)`.
- CI's database job now runs `npx supabase db start` + `npx supabase test db` with the CLI pinned in package.json.

### Verified
- `npx supabase test db`: **79 assertions pass** in 5 files (schema-wide checks, membership RLS, family and
  user-scope data RLS, RPC behaviour). Includes: member reads ✓, non-member reads/writes ✗, partner can't read
  personal module settings, consents or push tokens, invite expiry, double accept, already-member,
  guessing limit, last-owner rules.
- Planted two loosened policies → 3 tests failed as expected → database reset.
- `npm run verify` green: 22 tests, also in all 6 time zones.

### Deviations (details in docs/decisions/002-database-security-model.md)
- Helpers live in a `private` schema (not callable through the API); `is_family_member` is created in `0003`.
- `accept_invite` returns `{ok, ...}` instead of raising, so failed guesses can be counted (new table
  `invite_attempts`).
- `duty_shifts.tzid` added (needed for repeating shifts, R21); `children.due_date` is nullable but a child
  needs a due date or a birth date.
- Phase 12 no longer creates `duty_shifts` (done here); plan updated.

- `db push --remote`: 0001–0010 applied to `ourfold-dev`; remote migration history matches local.
- `db diff --remote` after the push showed only privilege differences: the hosted project gives new tables no
  default privileges (and the service role no read/write), while the local stack grants everything.
  Migration `0011_align_privileges` makes both identical (clients: only explicit grants; service role: plain
  read/write) and two new tests lock it in.

- `0011` pushed; `db diff --remote` (public + private schemas) now reports no differences.

### Owner's manual checks (Phase 1)
1. ~~Sign the CLI in and link `ourfold-dev`~~ (done 2026-11-23).
2. in the Supabase dashboard → Table Editor, check that the tables exist and each shows
   "RLS enabled". Nothing needs checking on the iPhone or Android for this phase: it has no app screens.

### Open questions
- Ownership transfer: today the only way to hand over is for an owner to stay until a second owner exists, and
  there is no RPC to promote someone. Add `set_member_role` in Phase 3 (Family tab)?
- Should a user be limited in how many families they can create? (No limit today.)

---

## Phase 0: Project bootstrap & guardrails (2026-11-23)

**Status:** complete on Android: the owner's EAS development build shows the Ourfold placeholder screen on the Pixel_10 emulator (2026-11-25). iPhone check paused (Android-first).

### Built
- Expo **SDK 58** app (React Native 0.88, React 19.3, TypeScript 6) scaffolded from the official template, demo
  screens removed. Expo project `@alinanae/ourfold` created (`eas init`), ID in `app.config.ts`.
- `app.config.ts`: name Ourfold, slug `ourfold`, scheme `ourfold`, identifier `com.ourfoldapp.app` for iOS and
  Android, phone-only on iOS, automatic light/dark, `google-services.json` wired only when provided.
- `eas.json`: `development` (dev client, internal, APK), `preview` (internal, APK), `production` (AAB, auto-increment).
- TypeScript strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`, alias `@/*` → `src/*`.
- Guardrails: ESLint (R9 bans, R23 date bans with `src/core/time` exempt), dependency-cruiser (R11/R12 boundaries,
  no cycles, no unresolvable imports), Jest (`jest-expo`), `test:tz` across 6 zones, `npm run verify`.
- Folder skeleton per execution_plan.md §4. Design tokens (light/dark) and primitives in `src/ui`: Text, Button,
  IconButton, Card, Screen (safe areas for Android edge-to-edge), EmptyState.
- i18next with `src/core/i18n/en.json`; `src/core/config/env.ts` (zod) + `.env.example`.
- Placeholder home screen and not-found screen (in `src/core/placeholder/`, removed in Phase 3).
- GitHub Actions CI (`verify` job; database job activates once `supabase/config.toml` exists in Phase 1).
- `.gitignore` covers `.env*` (except the example), `google-services.json`, service-account keys, native folders.

### Verified
- `npm run verify` green: typecheck, lint (0 warnings), depcheck, 5 tests, and the same suite in UTC,
  America/New_York, Europe/Bucharest, Australia/Sydney, Pacific/Kiritimati, Pacific/Pago_Pago.
- Planted `new Date().getDate()` in a module → lint failed (2 R23 errors). Planted a module→module and a
  core→module import → depcruise failed (2 errors). Both removed.
- `npx expo-doctor`: 20/20 checks passed. `npx expo export` bundles for iOS and Android.

### Deviations (see docs/decisions/001-expo-stack.md)
- Routes live in `src/app/` (SDK 58 convention), not root `app/`. Plan updated.
- `cross-env` replaced by `scripts/test-tz.mjs`. Plan updated.
- Template's `.claude/settings.json` (which enables an Expo plugin for Claude Code) was **not** copied: that's the
  owner's choice. Template LICENSE/README/demo assets not copied.
- Env config isn't enforced at startup yet: the placeholder screen just shows whether it's set. Phase 3 adds the
  fail-fast error screen once the backend is actually used.
- `IconButton` takes any icon element; the icon library is chosen in Phase 4 (needs approval, R3).
- npm's install-script policy: `@parcel/watcher`'s fallback build script is denied (its prebuilt Windows binary is used).

### Owner's manual checks (Phase 0 acceptance)
1. ✅ (2026-11-25) **Android:** in PowerShell in the project folder run `eas build --profile development --platform android`
   (answer Yes to generating a keystore). Start the Pixel_10 emulator, drag the downloaded `.apk` onto it,
   then run `npx expo start --dev-client` and press `a`. Expect the "Ourfold" placeholder card.
2. **iPhone** (needs the Apple Developer account approved): `eas device:create` → install the profile on the
   iPhone → `eas build --profile development --platform ios` → install → turn on Developer Mode →
   `npx expo start --dev-client` and open Ourfold on the phone. Expect the same screen.
3. Check both in light and dark mode.

### Open questions
- ~~GitHub repository URL~~: added as `origin` (`alinapaunescu/Ourfold`) in Phase 1. Not pushed yet.
- Does the owner want the template's Expo plugin for Claude Code enabled? (Not needed for the plan.)
