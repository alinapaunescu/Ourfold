# 001: Expo (React Native) + Supabase + PowerSync

**Date:** 2026-11-23 · **Status:** accepted

The development machine is Windows, where Xcode cannot run, and the co-parent may use Android. We chose
TypeScript + React Native via Expo (SDK 58), with EAS cloud builds for iOS and Android, Supabase (Postgres + RLS)
as the backend and PowerSync for offline-first on-device SQLite. Full reasoning: `tech_stack.md` §1.

**Phase 0 adjustments to the original plan:**
- Expo SDK 58's template puts routes in `src/app/` instead of a root `app/` folder. We follow the SDK convention
  (one place for all source) and updated `execution_plan.md` §4, R11 and R12.
- `cross-env` was dropped: `scripts/test-tz.mjs` runs Jest once per time zone by setting `TZ` for a child
  process. A harness test confirms Node on Windows really applies the zone.
- Template extras not needed for a mobile-only app were removed (`@expo/ui`, `expo-glass-effect`,
  `expo-symbols`, `expo-device`, `expo-web-browser`, `react-native-web`, web config). `react-dom` stays because
  Expo Router depends on it.
