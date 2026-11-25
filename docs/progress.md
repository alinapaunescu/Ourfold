# Progress log

Newest phase first. Each entry: what was built, deviations, owner's manual checks, open questions.

> **Android-first (owner's decision, 2026-11-23):** there is no paid Apple Developer account yet, so iPhone
> builds and Apple-only work are paused. Until it exists: build and test on Android only (emulator + a second
> Android device); defer Sign in with Apple, the iOS Google client ID and every "iPhone" manual check. Code
> stays cross-platform (R35–R38 still apply), and the iPhone checks run once the account exists.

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
