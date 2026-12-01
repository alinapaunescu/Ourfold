# 007: Shared calendar module (Phase 6)

**Date:** 2026-12-01 · **Status:** accepted (Phase 6 approved by the owner on 2026-12-01)

**Tables and server rules (migration 0015).** `calendar_events` and `calendar_event_overrides`, family scope, with
RLS, the usual audit triggers (`created_by` is the caller, scope columns immutable, delete wins) and no client hard
deletes. A timed event stores wall-clock `dtstart_local` / `dtend_local` + `tzid`; an all-day event stores
`start_date` / `end_date` (inclusive) and no zone; a check constraint enforces one shape or the other. Repeating
events add an RRULE without DTSTART/TZID. `source_module` (default `calendar`, immutable) says which module made the
event, for pregnancy appointments later (§6.6). `attendee_user_ids` is a jsonb array; a trigger checks that newly
added attendees are family members (people who left can stay on old events). `child_id` must be a child of the same
family (composite FK; `children` got a `(family_id, id)` unique key). `reminder_minutes` (not in the §6.3 table) is
a series setting: minutes before the start, and for all-day events before 00:00 of the first day, so −540 means
09:00 on the day.

**"This event" vs "All events".** An occurrence is identified by its *original* local date-time (all-day: date),
`original_occurrence`. A "This event" edit writes the occurrence's override row, whose id is
`uuidv5(event_id, original_occurrence)` (`stableId`), so two parents changing the same occurrence offline write the
same row (a random id is refused by a unique key). In the device check, both parents changing different fields of
one occurrence offline ended with both changes kept; the design only relies on the same row being written, and
field-level edits once the row exists. Override fields are null when they equal the series' value ("same as the series"), so a later series edit still
reaches them; an empty string clears notes or place for one occurrence. A moved occurrence keeps its key and the
series' zone. Repeat, child, reminder and all-day belong to the series. An "All events" edit started from a later
occurrence shifts the series by the same number of days and takes the new time of day; changing the series' timing
or rule soft-deletes its overrides (their keys no longer match). "This and following" is deferred.

**Field-level edits across zones.** The editor shows times in the viewer's zone. Saving writes only what changed
since the form opened, so an event planned in Bucharest keeps `tzid = Europe/Bucharest` when someone in New York
edits only its title; if they change its time, it is rewritten in their zone.

**Recurrence adapter.** `logic/occurrences.ts` expands events for a window of local days in the viewer's zone with
core/time's `expandTimed` / `expandDates` (§8.6), applies overrides, and also finds occurrences moved *into* the
window from outside it. All-day dates never shift with the viewer's zone.

**Calendar surface.** The calendar's own events are a calendar source like any other module's, so the Calendar tab
renders one merged list. `CalendarItem` gained `memberIds` (member filters and member-colour dots; chores use their
assignee) and `endDate` (multi-day all-day items). Items with no members are for the whole family and stay visible
under any member filter. The Calendar screen moved from core into the module (like Home in Phase 5). Always-on
modules now get their route group registered (unguarded) in the app stack.

**Libraries.** `react-native-calendars` draws the month grid (multi-dot marks); its header's `defaultProps` are
ignored by React 19, so `monthFormat` is passed explicitly. `@howljs/calendar-kit` draws the Week/Day timelines from
already-expanded occurrences (instants for timed items, dates for all-day) in the viewer's zone; drag-to-edit and
haptics are off (haptics would need `expo-haptics` in a new build). Both are pure JavaScript on gesture-handler and
Reanimated, which dev build c93fade1 already has: **no new dev build**. In Jest the timeline is replaced by a
stand-in (Reanimated worklets can't run); the month grid renders for real.

**Reminders.** `notifications(ctx)` is async and outside React, so core/db exposes `getActiveDatabase()`; the
calendar's repo reads the next 14 days with it, and the central scheduler keeps the soonest 60. A reminder fires on
the attendees' phones, or everyone's when the event is for the whole family. Writes call `requestReplan()`; a
partner's change is picked up at the next launch or foreground.

**Today.** "Next up" lists the next three events of today and tomorrow that haven't ended (`usePriority`: 70 when a
timed event starts within the hour, else 50, hidden when nothing is coming).
