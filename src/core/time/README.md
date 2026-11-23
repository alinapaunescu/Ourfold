# `@/core/time`: which helper to use when

All date logic lives here (R23). Outside this folder, import from `@/core/time` only. `new Date`,
`Date.now`, Date getters and date libraries are lint errors everywhere else.

## Pick the right type

| You are storing…                                                   | Type                           | Example                                     | Make one with                                             |
| ------------------------------------------------------------------ | ------------------------------ | ------------------------------------------- | --------------------------------------------------------- |
| A day with no time (birthday, due date, all-day event, chore date) | `CalendarDate`                 | `'2028-02-29'`                              | `calendarDate(s)` / `parseCalendarDate(s)`                |
| A moment (feed started, timer stopped, `created_at`)               | `Instant`                      | `'2027-03-14T07:00:00.000Z'`                | `instant(s)` (also normalises Postgres/PowerSync strings) |
| A wall-clock time in a known zone (event start, shift start)       | `LocalDateTime` + `TimeZoneId` | `'2027-03-14T09:00'` + `'America/New_York'` | `localDateTime(s)`, `timeZoneId(s)`                       |
| A time of day                                                      | `WallTime`                     | `'22:00'`                                   | `wallTime(s)`                                             |

Every user-created instant also stores the zone it was logged in (`logged_tz`, R21).

## Now and today

Never read the system clock. Take a `Clock` (production: `systemClock`, tests: `new FixedClock('…Z')`):

- `clock.now()` → `Instant`
- `clock.today(tz)` → `CalendarDate` in that zone (the family's `home_timezone` or `deviceTimeZone()`)

## Common jobs

| Job                                       | Use                                                                                                               |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Add/subtract days, days between two dates | `addDays`, `diffDays(a, b)` (= b − a)                                                                             |
| "Same day next month / next year"         | `addMonthsClamped`, `addYearsClamped` (Jan 31 + 1 month = Feb 28/29)                                              |
| Compare                                   | `compareDates`, `compareInstants` (CalendarDates also compare correctly as strings)                               |
| What the wall clock shows at an instant   | `instantToLocal(i, tz)` → `{ localDateTime, date, time, offsetMinutes }`; `localDateOf(i, tz)`                    |
| When a local time happens                 | `localToInstant(ldt, tz)`. Gap (spring forward) → first valid minute after; overlap (fall back) → earlier instant |
| Query one local day                       | `localDayRange(date, tz)` → `[start, end)` (23 or 25 h on DST days)                                               |
| Elapsed time (timers, sleep length)       | `durationMinutes(a, b)` on instants (DST-safe)                                                                    |
| Wall-clock maths (22:00 + 4 h = 02:00)    | `addMinutesLocal`, `diffMinutesLocal` (ignores DST on purpose)                                                    |

## Children (§8.3)

| Question                                       | Use                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------ |
| "How old is she?"                              | `chronologicalAgeDays(birth, on)`, text via `formatAge(birth, on, t)`                      |
| Development windows (always from the due date) | `developmentAge(child, on)` → `beforeDue` / `age` (with `dueDateMissing` hint) / `unknown` |
| Milestones and growth (corrected age, AAP)     | `milestoneAge(child, on)` or `correctedAgeDays(birth, due, on)`                            |
| Was the baby preterm?                          | `isPreterm(birth, due)`, `gestationalAgeAtBirthDays(birth, due)`                           |

## Pregnancy (§8.4)

- Due date: `dueDateFor(method, inputDate, cycleLength?)`, where the method is `lmp`, `conception`,
  `ivf_day3`, `ivf_day5`, `ultrasound` or `manual`.
- Progress: `pregnancyProgress(due, today)` → weeks, days, trimester, `daysPastDue`, `postTerm`.
  Text: `formatGestationalAge`, `formatDaysPastDue`.
- Validate a due date before saving: `checkDueDate(due, today)`.

## Recurrence (§8.6)

- Timed events: `expandTimed({ dtstartLocal, tzid, rrule, durationMinutes }, { from, to }, overrides)`.
  Returns the occurrences that overlap `[from, to)`. Overrides are keyed by the original local date-time.
- All-day events and chores: `expandDates({ startDate, rrule }, { from, to }, overrides)` (both ends
  inclusive); `nextDateOccurrence(series, onOrAfter)` for "next due".
- Store RRULEs **without** DTSTART or TZID (`isValidRrule` checks). UNTIL is local wall time.
  Monthly-on-the-31st skips short months (RFC 5545).

## Text

`formatRelative`, `formatDuration`, `formatAge`, `formatUntilDue`, `formatGestationalAge` and
`formatDaysPastDue` take `t` from `useTranslation()`. Strings live under `time.*` in `src/core/i18n/en.json`.

## Device check (Phase 3)

Time-zone maths uses `Intl.DateTimeFormat` with `formatToParts`, falling back to parsing `format()`
(both paths are tested). The hidden debug screen in Phase 3 must print `instantToLocal` for three zones on a
real iPhone and Android to confirm Hermes has the time-zone data.
