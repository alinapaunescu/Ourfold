# Ourfold: instructions for coding agents

Ourfold is a modular "Family OS" app (cycle → pregnancy → baby → household) for iPhone first, Android always
ready. Two co-parents share one family with offline-first, real-time sync.

## Read first, every session
1. `execution_plan.md` sections 0–9 (rules, folder layout, data model, date spec), then only the phase you were asked to do.
2. `docs/progress.md` (what's done, open questions).
3. `tech_stack.md` when choosing or using a library; `manual_tasks.md` for what the human owner sets up.
4. For redesign work, `docs/redesign_plan.md` sections A–F, then the named D-phase.
5. `AGENTS.md` (Expo's guidance: SDK 58 APIs differ from your training data, so check the versioned docs).

## Non-negotiable rules (full list in execution_plan.md §3)
- **R1** One phase per session. Stop when its acceptance criteria pass and wait for approval.
- **R2/R3** Read real APIs before using them. No dependency outside tech_stack.md §5 without approval. Install with `npx expo install`.
- **R4** Never invent medical facts: placeholders marked `TODO(content-review)`.
- **R5** No secrets in code, git or chat. Only `EXPO_PUBLIC_*` values in `.env.local`.
- **R6** Never run interactive logins or credential prompts (`eas login`, `supabase login`, Apple/Google prompts). Ask the owner.
- **R11** `src/modules/A` never imports `src/modules/B`; `src/core` never imports `src/modules`. Only `src/modules/registry.ts` imports every module.
- **R12** Route files in `src/app/` are one-line re-exports plus guards.
- **R23** All date logic lives in `src/core/time`. `new Date`, `Date.now`, Date getters and date libraries are lint errors elsewhere.
- **R35–R38** Everything must work on iPhone **and** Android.

## Commands
- `npm run verify` = typecheck → lint → depcheck → test → test:tz (6 time zones). Must pass before every commit.
- `npx expo start --dev-client` runs the app (dev builds only; Expo Go won't work once native modules land).
- Shell is Windows PowerShell 5.1: chain with `;`, not `&&`.
