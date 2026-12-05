# 011: Design system: olive and terracotta, Phosphor icons, Figtree (D0)

**Date:** 2026-12-05 · **Status:** accepted (palette G-c, icons G-b approved 2026-12-04; typeface G-d answered
2026-12-05). Built in D1 (tokens, font), D2 (icons) and D3 (UI kit).
**Design:** `docs/design/ourfold-colour.html`, `docs/design/ourfold-icons.html`; values in `docs/redesign_plan.md` D1.

**Tokens.** `src/ui/theme/tokens.ts` stays the only place visual values live (R16), and its existing key names are
kept so no screen has to be renamed. D1 swaps `palette.light` and `palette.dark` for the olive and terracotta values,
adds two keys to every set, `accentSoft` (live cards) and `primarySoft` (selected chips, the selected tab pill, quiet
cards), and adds a third scheme, **`night`**, for the dim 3 a.m. Baby screen: near-black warm surfaces, terracotta-tinted
text and no white anywhere. `ColorScheme` becomes `'light' | 'dark' | 'night'`; `night` is never chosen by the system,
only forced for a subtree by `NightTheme`. A person may override the system light/dark choice (preference stored in
`prefs`, ADR 010). Radii gain `card` 16, `button` 14, `sheet` 22 and `tile` 22. A contrast test guards text pairs
(4.5:1 for text, 3:1 for muted text at night); if an approved colour fails, the owner decides, not the code. Member
colours keep teal, blue, violet, ochre and rose, and **slate** `#607D8B` replaces **clay** `#C9845B`, which was almost
the accent: a migration rewrites stored clay and the client shows any unsynced clay as slate.

**Colour has jobs (rule G3).** **Olive** (`primary`) is the way forward: primary buttons, the selected tab, today's
date, checks and links. **Terracotta** (`accent`) means "live, look here": only the "+" quick log, running timers and
overdue items, at most one terracotta thing per screen. **Cream** is the ground, white cards on top; in dark mode it
becomes deep olive-black. **Red** (`danger`) is only for real errors, always with words, and for the one final
"Delete my account" button; terracotta never marks a mistake. Member colour always comes with an initial or a name,
never as the only cue.

**Icons.** **Phosphor** (MIT) is the base family through `phosphor-react-native`, rendered with `react-native-svg`
(both added to tech_stack §5.4; native, so a new dev build). The glyphs Phosphor lacks (feed sides, bottle, diaper,
pump, cycle, pregnancy, fair share, family, on duty and similar) are **drawn** on the same 24 grid with round caps
and joins and stored as path data in `src/ui/icons/drawn.ts`. Code only ever names an `IconName` through
`src/ui/Icon.tsx`, which keeps its API. **Three weights** do all the work: `regular` (stroke 1.5) by day, `bold`
(2.25) in the night look, `fill` for the selected tab and anything running; inner details cut out of fills. Icons
take the text colour, are decorative to screen readers (the touchable carries the label), and tabs and quick-log
tiles always show their word. The app icon is "Two circles" (D14).

**Typeface.** The owner chose **Figtree** (SIL Open Font License) on 2026-12-05. It ships as four bundled `.ttf`
files (Regular, Medium, SemiBold, Bold) in `assets/fonts/`, loaded at build time by the `expo-font` config plugin,
already installed, so no new npm package. Android ignores `fontWeight` for custom fonts, so `typography` maps each
weight to its own font family; the type scale sizes stay. The owner downloads the files before D1, and D1 needs a
new dev build. The OFL lets us bundle the font in the app; the licence text goes alongside the files.

**Undo, not confirm (rule G4).** Reversible actions show an Undo toast for **6 seconds** (`UNDO_TOAST_MS = 6000`,
up from 5000), in the night look as a footer row instead of a floating toast. Confirmation screens are kept
only for deleting the account, leaving the family, removing a child and ending a pregnancy.
