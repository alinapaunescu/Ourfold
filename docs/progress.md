# Progress log

Newest phase first. Each entry: what was built, deviations, owner's manual checks, open questions.

---

## Phase 0: Project bootstrap & guardrails (2026-11-23)

**Status:** code complete, waiting on the owner's device builds (see below).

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
1. **Android:** in PowerShell in the project folder run `eas build --profile development --platform android`
   (answer Yes to generating a keystore). Start the Pixel_10 emulator, drag the downloaded `.apk` onto it,
   then run `npx expo start --dev-client` and press `a`. Expect the "Ourfold" placeholder card.
2. **iPhone** (needs the Apple Developer account approved): `eas device:create` → install the profile on the
   iPhone → `eas build --profile development --platform ios` → install → turn on Developer Mode →
   `npx expo start --dev-client` and open Ourfold on the phone. Expect the same screen.
3. Check both in light and dark mode.

### Open questions
- GitHub repository URL, so it can be added as the git remote (pushing still needs the owner's OK).
- Does the owner want the template's Expo plugin for Claude Code enabled? (Not needed for the plan.)
