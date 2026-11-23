# 003: `core/time` without date-fns

**Date:** 2026-11-23 · **Status:** accepted

The plan named `date-fns` + `@date-fns/tz` for date maths and time zones. In Phase 2 neither turned out to be
needed, and one was a risk. Calendar-date maths is integer epoch-day arithmetic (R24), which date-fns would
only wrap in `Date` objects. For zones, `@date-fns/tz`'s `tzOffset` reads offsets through the Intl
`timeZoneName: "longOffset"` option. Where that option is missing (its own comment names React Native's Hermes),
it silently returns `NaN` for IANA names such as `Europe/Bucharest`. `src/core/time/zones.ts` instead reads the
wall-clock fields with `Intl.DateTimeFormat#formatToParts` (falling back to parsing `format()`, which is
tested), derives the offset, and implements the plan's DST rules itself: gaps move forward to the first valid
minute, and overlaps take the earlier instant. Only `rrule` remains, confined to `recurrence.ts`. Both
packages were uninstalled, and the ESLint ban on importing them outside `src/core/time` stays in place.

The library's public API is `src/core/time/index.ts`. A dependency-cruiser rule
(`time-only-through-index`) stops other code from importing its internal files.
