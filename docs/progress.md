# Progress log

Newest phase first. Each entry: what was built, deviations, owner's manual checks, open questions.

> **Android-first (owner's decision, 2026-11-23):** there is no paid Apple Developer account yet, so iPhone
> builds and Apple-only work are paused. Until it exists: build and test on Android only (emulator + a second
> Android device); defer Sign in with Apple, the iOS Google client ID and every "iPhone" manual check. Code
> stays cross-platform (R35–R38 still apply), and the iPhone checks run once the account exists.

> **Icon library (owner's decision, 2026-12-04):** Phosphor Icons (MIT) is approved as the base icon family,
> replacing the `@expo/vector-icons` proposal. It needs `phosphor-react-native` + `react-native-svg` (install with
> `npx expo install`, add both to tech_stack.md §5 in the phase that builds it). Glyphs Phosphor lacks are drawn as
> SVG on its 24 grid; weights: regular by day, bold in the night quick log, fill when selected or running. The
> icon set is in `docs/design/ourfold-icons.html`. Not installed yet.
> **App icon (same day):** "Two circles": olive `#6f7d3c` and terracotta `#c9673f` overlapping on cream
> `#f4efe4`, overlap `#3d4224`; dark icon on `#262a19` with a cream overlap. Not yet exported or wired into
> `app.config.ts`.
> **Palette (same day):** olive + terracotta approved for the whole app. Token values (light / dark / night,
> same names as `src/ui/theme/tokens.ts` plus `accentSoft` and a `night` set; member colour "clay" → "slate")
> are in `docs/design/ourfold-colour.html`. `tokens.ts` not changed yet.
> **Navigation redesign (started same day):** the owner wants fixed tabs Home · Calendar · Today · Settings, with
> modules switched on/off and some pinnable to the tab bar. This replaces plan §5's "modules never add tabs" and
> the Track hub; needs an ADR and a plan update before it is built. Proposal: `docs/design/ourfold-navigation.html`.
> Decided: **5 tabs max** = the 4 fixed + **one pinned module** per person (pinnable: Baby, Pregnancy, Cycle,
> Chores, Lists; Home-only: Development, Night shifts, Fair Share). Household splits into Chores and Lists. Home
> lists every module that's on; pinning a second module swaps out the first, with Undo. App opens on Today.
> **Calendar redesign (approved by the owner, same day):** events, tasks and baby items, each for a person,
> several, the whole family, or "Anyone"; tasks can be given to the partner with up to 2 reminders plus "tell me
> when done / if not done by". Needs data changes (chore reminders, `assigned_by`, explicit whole-family,
> per-recipient reminders, baby tasks). See `docs/design/ourfold-calendar.html`.
> **Today redesign (approved by the owner, same day):** ranked per viewer in 5 tiers (live, needs you,
> coming up, good to know, gentle), 6 cards then "Show N more"; changes by time of day (morning, day, evening,
> night, Sunday evening); at night with a baby only the on-duty phone shows the quick log. See
> `docs/design/ourfold-today.html`.
>
> **Baby and 3 a.m. log redesign (approved by the owner, same day, with Notes):** by day the Baby tab is an overview
> (summary, quick log, today's log, History/Charts/Growth/Medicine); at night (on-duty shift, a 22:00–06:00 window
> or by hand) it becomes a night look with one thing at a time: next side, running timers, four big buttons.
> Starting a feed ends a running sleep in the same tap; Bottle remembers the last amount; Undo replaces
> confirmations. Medicine takes 3 taps on purpose, an owner-approved exception to plan §2's "two taps to log anything".
> Lock-screen timer = stretch S2 (Live Activity / Android ongoing notification); handover brief = Phase 12.
> Owner asked (same day) for baby Notes: a Notes section on the Baby tab (last weight, pinned notes, "Add a
> note") and a Notes screen with search, filters (Pinned, Weight and size, Health, Feeding, Sleep, Other) and
> pinning, shared by both parents. Needs a new `child_notes` table (migration); weight notes write
> `growth_measurements`. See `docs/design/ourfold-baby.html`.
>
> **Home and module screens redesign (approved by the owner, same day):** Home lists every module that's on
> as one row with a live line (no badges), marks your pinned one, keeps your own order, and shows asks from the
> partner as a quiet card. Every module screen shares one pattern (back, title + line, chips, grouped list, + in
> thumb reach). Chores: Overdue/Today/This week/Done, Anyone, effort dots, "Skip this time". Lists: shopping,
> to-do, packing. Night shifts: tonight's bar, Swap tonight, split or alternate, handover time. Fair Share: on only
> when both opt in, one balance bar, four rows, one gentle line a week, nothing stored. Needs: a homeRow manifest
> contribution replacing the Track hub (plan change), a skip marker on chore_completions (migration). See
> `docs/design/ourfold-home.html`.
>
> **Settings, privacy and family redesign (approved by the owner, same day, including the night-look lock switch):** Settings replaces the Family
> tab: You (name, colour, sign-in), Family (name, time zone, adults and invite code, children and due dates,
> leave), Your day (notifications with "hide details on the lock screen", night look hours, Fair Share weights),
> Privacy and security (app lock with an opt-out for the night look during your shift, what Ourfold stores,
> permissions, cycle privacy in step 8, download data, delete account), Appearance and units, Help and about.
> Shared logs of a deleted or departed member show as "a former member". Needs: Fair Share weights in the app
> (plan change; plan has file-only weights). App lock uses expo-local-authentication, already in stack §5.4.
> See `docs/design/ourfold-settings.html`.
>
> **Onboarding, joining and free trial redesign (proposal, same day, not yet approved):** The owner decided
> Ourfold is a paid app with a 14-day free trial. One plan per family covers every member on iPhone and Android.
> Starting a family: welcome, sign in (Apple on iPhone, Google, email code), name and colour, consent, life stage
> with the fields that stage needs (due date, or baby name, birth date, twins, "born early"), family name and time
> zone, then the trial ("14 days free, then €39.99 a year" as one headline; example prices), then invite. Joining:
> link or code, sign in, "Join Sam's family?", name and colour, consent, "You're covered", with no payment.
> Reminder to the payer on day 12 at 10:00. Nothing about plans appears in the night look. Open decision: after
> the trial with no plan, read and download only (recommended) or keep baby logging free. Needs: plan change (§1.3
> lists subscriptions/paywall as a v1 non-goal), approval for react-native-purchases (stack §5.5), a family_plans
> table and an Edge Function for RevenueCat events (cross-platform family access isn't built in), owner store
> setup, "Your plan" in Settings. See `docs/design/ourfold-onboarding.html`.
>
> **Redesign build plan (written 2026-12-04, not started):** `docs/redesign_plan.md` turns the approved designs
> into D-phases D0–D16 plus M1–M3 (paid app, gated), with decision gates, rules G1–G16 and known hurdles. Start
> with D0. Phases 8–14 of `execution_plan.md` get the addenda in its section F.

---

## D16: Push between parents (2026-12-07)

**Status:** ✅ complete. The owner replied “Approve D16” on 2026-12-08. Built, live on `ourfold-dev` and
checked on two Android phones. Gate
**G-j** is done for Android: the Firebase project `ourfold`, its Android app `com.ourfoldapp.app`,
`google-services.json` and the FCM V1 key in EAS (uploaded by the owner on 2026-12-08). Migrations 0024 and 0025
and the function are live on `ourfold-dev` (owner's OK, 2026-12-07).

### Built (tasks 1–4)
- **Firebase (G-j), done in the built-in browser and the CLI with the owner's OK:**
  - Firebase project on the existing Google Cloud project `ourfold`, with Analytics off.
  - Android app `com.ourfoldapp.app` ("Ourfold Android").
  - `google-services.json` is in the project root and kept out of git (`.gitignore`). It is uploaded as the EAS
    **file variable `GOOGLE_SERVICES_JSON`** (visibility "sensitive") for development, preview and production.
    `app.config.ts` already turns it into `android.googleServicesFile`. Checked with `expo config`.
- **Migration 0024 `notify_family`:**
  - `push_outbox`: a server-only table. RLS is on, there are no policies, and only `service_role` has grants. It
    is not in the PowerSync publication.
  - **Triggers write the messages, with who did it.** A plain database webhook can't say who ticked or handed
    back a task, so triggers on `chores` and `chore_completions` write the rows instead:
    - **asked**: a task given to someone else is new, comes back from deleted, or changes doer;
    - **handed back**: the doer moves a task someone else gave them to Anyone or back to the asker. The asker
      is told, and that move isn't also an "asked";
    - **finished**: someone other than the creator ticks it (not a skip), and the creator switched on "Tell me
      when it's done". Once per occurrence (`dedupe_key`).
  - **Sending:** a statement trigger kicks the function at once through `pg_net` (sent after commit).
    A **`pg_cron` job every minute** (`notify-family-sweep`) kicks it again when messages wait. Every 5 minutes
    it also lets the function look for "not done by". `pg_cron` and `pg_net` come with every Supabase plan,
    the free one included.
  - The kick reads the function URL and the shared secret from **Supabase Vault**. There are no secrets in the
    migration (R5). Until the owner adds them (H6b), the kick does nothing and messages wait.
- **Migration 0025 `notify_family_secret_check`** (asked for by the owner, to make H6b simpler):
  - `notify_family_secret_ok(secret)` (service_role only) tells the function whether the secret it was sent
    is the one in Vault.
  - So the secret exists only in the database. The owner's step is one SQL paste, with nothing to copy into the
    function's settings, the chat or a shell history.
  - Values shorter than 32 characters never match.
  - `claim_push_outbox(limit)` (service_role only) claims waiting rows with `for update skip locked`. A claim
    older than 5 minutes counts as failed. There are 5 tries at most. Rows are deleted after 30 days.
- **Edge Function `supabase/functions/notify-family`** (Deno; `verify_jwt = false` in `config.toml`, because the
  caller is the database, which proves itself with `x-notify-secret`, checked against Vault through 0025):
  - On a sweep it queues **"…isn't done yet"** for today's tasks past their "not done by" time in the family's
    zone that are still open (a skip closes them). Only today's, so switching it on never sends a backlog.
  - It **re-checks each message before sending**. It drops a message if the task was deleted, is done
    already, was given to someone else or taken back, if "not done by" was switched off, or if the recipient left
    the family.
  - It reads the recipient's **Settings** from their prefs row: "Tasks given to you" off stops asks;
    **Hide details** sends "You have an update in Ourfold.".
  - **Quiet nights** 22:00–07:00 in the family's home zone: a message is held until 07:00.
  - It sends to every phone of the recipient through Expo Push (channel `chores`, opening `/chore/<id>`). A token
    Expo calls `DeviceNotRegistered` is deleted.
  - **The wording** is the design's table, word for word: "Sam asked you: Buy nappies · today by 18:00",
    "Alex finished Buy nappies", "Buy nappies isn't done yet. It's Alex's." / "…It's for anyone.", "Alex handed
    back Buy nappies".
  - The service role key exists only in the function's environment (R5). Logs carry no names or titles.
  - The pure part, `logic.ts` (wording, quiet nights, occurrences with the app's `rrule` the app's way, "not done
    by"), has no Deno APIs. `tsc` checks it through a `paths` entry for `npm:rrule@2.8.1`, and Jest tests it
    (`jest.config.js` roots include `supabase/functions`). Only the Deno entry file is left out of `tsc`.
- **D7's stand-ins:** the editor caption "For now these show on your Today screen, not as notifications." is
  gone. The **Today cards stay** as the in-app record. The comments saying "until D16" are updated.
- **`manual_tasks.md` H6b:** two SQL lines in the editor: the function's address, and a random secret made
  inside Vault.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **1305 tests**, all 6 time zones.
- **New Jest tests (25)** in `supabase/functions/notify-family/logic.test.ts`:
  - every sentence of the wording table, and "Someone" for a former member;
  - "today by 18:00", "tomorrow", "Mon by 09:30" and "any time";
  - the Settings defaults;
  - the quiet-night table;
  - local time in three zones and across a DST change;
  - repeating and one-off occurrences, and broken rules occurring never;
  - "not done by": the time passed, closed by a tick or a skip, today only, Anyone, the creator's own task.
- **pgTAP:** `supabase/tests/150-notify-family.sql` has **22 assertions**, all passing:
  - parents can't read the outbox or claim from it;
  - asks, edits, finishes (once, not for skips or the creator's own tick, not when it's switched off), both
    kinds of hand-back, and deleted tasks;
  - a claim is never taken twice;
  - with Vault secrets, a parent's change kicks the function once with the secret, the function's own rows
    don't kick it again, and the sweep kicks when a message waits.

  `supabase/tests/160-notify-family-secret.sql` has **7 assertions**, all passing:
  - parents and signed-out callers can't call the check;
  - nothing matches before the secret exists;
  - the Vault secret matches, and a different, null or empty value doesn't.

  Every other pgTAP file still passes (run with `psql` in the container).
- **`functions serve` with a mocked Expo endpoint:** `scripts/notify-family-e2e.mjs` (not part of `verify`).
  It seeds a family through the real triggers, calls the function as the sweep does, and checks what the mock
  received. The made-up secret sits in the local Vault, as on `ourfold-dev`. **12 checks pass:** a wrong secret
  is refused, a long wrong one too; the design's sentences reach Sam; Alex gets only the
  open ask, on both phones, as "You have an update in Ourfold." (Hide details); a tap opens the task; the
  re-check drops the ask Alex already ticked and the one he handed back; the uninstalled phone's token is
  deleted; a second run sends nothing.
  - **It found a real bug:** in Deno, rrule loads as CommonJS, so the named import failed to boot the function
    (Jest and `tsc` hadn't shown it). The import is now fixed in `logic.ts`.
  - **Windows note:** Windows has reserved ports 54266–54365 here, which covers Supabase's default ports. With
    the owner's OK the local stack was restarted (data kept) on other ports:
    `SUPABASE_API_PORT=55321 SUPABASE_DB_PORT=55322 SUPABASE_DB_SHADOW_PORT=55320 npx supabase start -x …`.
    `config.toml` is unchanged.

### On-device results (2026-12-08, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, new dev build 554166da with `google-services.json`, `ourfold-dev`)
- **The build:** EAS dev build `554166da` (Android) was installed on both phones over the old one, data kept.
  Firebase starts in the app on both. Notifications are allowed, and there's no "push skipped" warning.
- **Tokens:** both phones saved an Android Expo push token to `push_tokens` on start (read-only query).
- **Asked:** A made "Buy nappies" for Alex with "Tell me when it's done" on, while B's app was in the
  background. The outbox row `asked` was claimed and **sent 1 s after the save**. B's tray showed
  **"Alina asked you: Buy nappies · today"** from Ourfold, on the `chores` channel.
- **Tap:** tapping the push on B opened that task ("Edit chore · Buy nappies").
- **Finished:** B ticked it from the "Alina asked you" card on Today while A's app was in the background. The
  row `finished` was sent in the same second, and A's tray showed **"Alex finished Buy nappies"**.
- Not checked on a device: "…isn't done yet" (cron, every 5 minutes), "handed back", quiet nights and Hide
  details. The Jest, pgTAP and `functions serve` checks above cover them.

### Deviations
- **Triggers and an outbox instead of a webhook calling the function directly.** A webhook payload doesn't say
  who made the change, which "Alex finished…" and "Alex handed back…" need. Triggers also cover
  `chore_completions`, not only `chores`. The outbox lets quiet nights hold messages and failed sends retry.
- **"Not done by" is checked every 5 minutes**, so a 18:00 time is told between 18:00 and 18:05.
- **Quiet nights use the family's home time zone.** The server doesn't know each phone's zone. The hold counts
  wall-clock minutes, so on the two nights a year the clocks change it can land an hour off 07:00.
- **No lock-screen buttons yet** ("Done · Hand back", "I'll do it · Leave it", "I'll do it · Anyone"). They need
  notification categories and a write from the background, which aren't in D16's tasks. A tap opens the task.
- **"An event is coming up"** stays a local reminder on each phone (D7). It isn't a partner message.
- **Times read "18:00"**, as in the design: the server doesn't know the phone's 12/24-hour setting. The text is
  English only, like the app.
- **The partner's baby logs** (the Settings switch kept in D12) are not sent yet. They belong with Phase 12's
  handover brief on the same function.

### Owner's steps (Android; iPhone paused)
1. ~~**H6 steps 3–5:** the FCM V1 key~~ **done** on 2026-12-08. Claude got the pages ready in Chrome. The owner
   generated the key in Firebase and uploaded it on expo.dev (Credentials → Android → `com.ourfoldapp.app` → FCM
   V1 service account key). Expo uses one key for every build profile. The key file is gone from Downloads.
2. ~~Push migration 0024 and deploy `notify-family`~~ **done** with the owner's OK on 2026-12-07:
   - the dry run showed only 0024, then it was pushed;
   - `notify-family` v1 is ACTIVE with `verify_jwt` off;
   - on the hosted runtime, a GET gets the function's own 405, and a POST without the secret gets its own 401;
   - the `notify-family-sweep` cron job runs every minute but sends nothing until the H6b Vault secrets exist;
   - **0025 pushed and `notify-family` v2 deployed** the same day, with the owner's OK. The dry run showed only
     0025, and v2 answers 405 to a GET and 401 to a wrong 40-character secret.
3. ~~**H6b:** two SQL lines in the SQL editor~~ **done** on 2026-12-07. Claude typed them into the owner's Chrome
   and the owner ran them. A read-only check lists `notify_family_secret` (64 characters) and `notify_family_url`
   in Vault.
4. ~~A new Android dev build~~ **done**: build `554166da`, installed on both emulators by Claude.
5. ~~Check: Alina gives Alex a task~~ **done**; see On-device results.
- iPhone: paused (push on iPhone needs the Apple account, G-k).

### Open questions
- Should the lock-screen buttons come next (a small phase of their own), or wait for Phase 12?
- Should quiet nights follow each person's own night-look hours instead of 22:00–07:00?

### Checklist (H)
- [x] Gate G-j (Android): Firebase, `google-services.json` and the FCM V1 key are done
- [x] Only this phase's tasks
- [x] `npm run verify` green; pgTAP green
- [x] Migration pushed and function deployed only with the owner's OK (dry run first)
- [x] On device: asked → Alex and finished → Alina arrive as real pushes on two Android phones
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). Approved by the owner on 2026-12-08.

---

## D15: Onboarding and joining (2026-12-07)

**Status:** ✅ complete. The owner replied “approve D15 continue with D16” on 2026-12-07. Gate **G-h**
was answered by the owner on 2026-12-07: "Approve as designed". The trial and payment screens stay with M1–M3.

### Built (tasks 1–6)
- **The order** comes from `ourfold-onboarding.html`, without the trial:
  - **Starting a family:** Welcome ("Start a family" / "I have an invite code") → Sign in → About you → Your
    data → "Where is your family right now?" → Your family → Invite your partner → Today. The bar reads
    "1 of 5" to "5 of 5".
  - **Joining:** Welcome or the `ourfold://join/CODE` link ("Sign in to join", code filled in) → Enter your
    invite code → "Join Sam's family?" → About you → Your data → Today. The bar reads "1 of 4" to "4 of 4".
  - Signing in with an account that has no family opens the same two ways in. That screen also has Sign out.
- **`src/core/family/flow.ts`** is pure. It holds:
  - `onboardingGuards`: the `Stack.Protected` guards in the new `OnboardingStack`, which only stop skipping ahead;
  - `onboardingRoute`: where "/" sends someone, after sign-in or a restart;
  - `onboardingStep`: the "i of n" count;
  - `stageReady` and `stageChildren`: the life stage → its fields → the children rows.
- **`onboardingStore`** remembers the run in memory only:
  - the intent, the stage draft, the checked code with its preview, the family just created, and "just joined";
  - after a restart, "/" works out the screen again from what is saved.
- **Root gate:** it now stays in onboarding right after creating a family (for the Invite step) and right after
  joining (for About you and Your data, even when both were done in an earlier family).
- **Life stage** asks only what the stage needs:
  - **Expecting:** the due date. The expected baby is saved as "Baby".
  - **Baby is here:** the name and birth date. "Born early? Add the due date" adds the due date and explains
    corrected age, using `isPreterm` (more than 3 weeks early). "Twins? Add a second baby" adds the second
    baby's name.
  - **Trying:** a privacy note.
  - **Family with kids:** "add children later".
  - "Turns on:" lists the preset's modules that exist, from the registry.
  - **Create the family** runs `create_family`, then adds the children rows (local writes, synced as usual),
    and keeps the preset. ModulesProvider switches the preset's modules on once the app opens.
- **Joining:**
  - The code is upper-cased as typed, spaces are dropped, and it stops at 6 characters. O, 0, I or 1 is pointed
    out straight away.
  - Continue asks the server who is behind the code. **"Join Sam's family?"** shows the members, the children
    (with age, or "baby due …") and what is shared, before anything happens. "Not my family" goes back.
- **Errors:**
  - Wrong, expired and used codes all say "That code didn't work. Check it with your partner, or ask them for a
    new one."
  - "Start a family" after an invite link asks "Joining someone? Use the code they shared instead.", with Use
    the code first; Start a family is one more tap.
  - Offline, Create, Continue and Join say "Needs a connection", and what was typed stays.
- **No notification permission** is asked anywhere in onboarding.
- **Migration 0023 `preview_invite(code)`:**
  - It is security definer and needs a signed-in caller. It returns the family name, the members (name, colour,
    role) and the children (name, birth and due date) for a live code, without joining or using the code up.
  - A failed preview counts toward `accept_invite`'s 10 failures an hour.
  - **Pushed to `ourfold-dev`** on 2026-12-07 with the owner's OK. The dry run showed only 0023.
- **Screens:**
  - new: `WelcomeScreen` (both "/welcome" and "/start"), `AboutYouScreen`, `LifeStageScreen` (moved from core/modules), `InviteScreen`,
    `JoinConfirmScreen`, plus the shared `OnboardingFrame` (Back, "i of n", the bar) and `TextLink`;
  - restyled: Consent, Your family, Enter your invite code, Sign in (Back, "Sign in to join").
- **Routes:**
  - `(auth)/welcome`, `(onboarding)/about-you` (was `welcome`), `invite`, `join-confirm`;
  - every route file is a one-line re-export;
  - the `(onboarding)` layout passes the registry, as the `(app)` layout does.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **1280 tests**, all 6 time zones.
- **New tests:**
  - `flow.test.ts`: the guards for each step, where "/" sends someone (always to an open screen), the step
    counts, stage → children rows, typed codes, and the shared error words;
  - previewInvite in `api.test.ts`;
  - the "just created or joined" gate case;
  - screen tests for Welcome (including the invite-link question), About you (the partner's colour locked),
    Your data, Life stage, Your family (children, preset, Invite; offline), Invite, Enter your code
    (look-alikes, same words for expired) and "Join …?" (nothing happens before Join).
- **pgTAP:** `supabase/tests/140-preview-invite.sql` has **12 assertions**, all passing:
  - it needs sign-in;
  - lower case works;
  - members, colours and children are returned;
  - the code is not used up, the caller doesn't join, and nothing is recorded on success;
  - a failure counts as an attempt, and the 10-an-hour limit applies;
  - a used code returns `invite_used`.

  `001-schema` and `030-membership-rpcs` still pass. The files were run with `psql` in the container, as in D11–D12.

### On-device results (two emulators, 2026-12-07)
- With the owner's OK, both test users left the old test family (Settings › Family › Leave). Both then saw the new
  Welcome.
- **Alina (emulator-5554), starting a family:**
  - About you "1 of 5" → Your data "2 of 5" → stage "3 of 5": Baby is here, Robin, born 10 Nov, due 10 Dec.
    The corrected-age note showed, and "Turns on: Calendar, Baby, Chores, Lists."
  - Your family "4 of 5" (Europe/Bucharest from the phone) → Invite "5 of 5" with a code. Share opened with
    the code and the `ourfold://join/…` link.
  - Do this later → Today with **Robin's baby card**: the preset was on and the child created.
- **Alex (emulator-5556), joining:**
  - Opening the shared link showed "Enter your invite code" "1 of 4" with the code filled in.
  - Continue → "Join Our family?" "2 of 4": Alina · owner · Robin, 3 weeks · 3 days until due date, and both
    "what's shared" lines.
  - Join → **Today within one sync**, with Robin's card.
- **Found on device and fixed:**
  - After Join, Alex skipped About you and Your data, because his name and consent already existed from the old
    family. The gate now holds onboarding after joining.
  - With that fix live, Alex was on About you "3 of 4" with no Back and "Rose, Alina's colour" locked →
    Your data "4 of 4" → I agree → Today.
  - **About you had no screen behind it:** it navigated before the navigator knew the new guard, which restarted
    the stack. Navigation now waits one tick (`useGoWhen`).
  - **Back didn't show:** `router.canGoBack()` is stale during render, so the frame uses `useCanGoBack()`.
  - **"Twins? Add a second baby" was cut short** on Android: the links are now full-width text links.
- **Not run on device:**
  - signed-out Welcome → Sign in → email code, because signing in again needs the owner (R6);
  - the offline label;
  - a wrong or expired code.

  All three are covered by the screen tests.

### Deviations
- **No trial, payment or "You're covered" screens** (M-phases). Starting has 5 steps, not 6. The trial line on
  Welcome and the "Covered by Sam's plan" line on "Join …?" are left out.
- **An expected baby is saved as "Baby"**, because a child needs a name and the design asks only for the due date.
  It can be renamed in Settings › Family.
- **No "Welcome, Sam" card on Today**, and no "Waiting for your partner" card. They are in the design's Today
  mock-up but not in D15's tasks.
- **"Change" (time zone)** opens a text field for a zone name, as before, not a list.
- **"Sign out"** is on the two-ways-in screen when you're already signed in, so a wrong account can get out.
- `LifeStageScreen` moved from `core/modules/screens` to `core/family/screens`. `usePresetStore` is now exported
  from `@/core/modules`.

### Owner's steps (Android; iPhone paused)
- Nothing new to set up. 0023 is on `ourfold-dev`.
- The old test family is closed, and the emulators are now in "Our family" with Robin. Your own phone, if it was
  in the old family, will show the Welcome: join "Our family" from Alina's Settings › Family › Invite.
- The new dev build from D13/D14 is still needed for the lock and icons. D15 needs no native change.
- iPhone: paused (Apple sign-in waits for G-k).

### Open questions
- Should "Baby" for an expected baby be something else, for example the family's name for the bump?
- The policy and terms links are still the placeholders in `src/core/config/links.ts`.

### Checklist (H)
- [x] Gate G-h ✅ (approved as designed)
- [x] Only this phase's tasks
- [x] `npm run verify` green; pgTAP green
- [x] Migration pushed only with the owner's OK (dry run first)
- [x] Checked on two emulators: Sam creates with a baby, Alex joins from the link and lands on Today
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D14: App icon, splash and notification icon (2026-12-07)

**Status:** ✅ complete. The owner replied “approved continue with d15” on 2026-12-07; recorded here as D14's
approval. **The icons show only after a new dev build** (app icon, splash and notification icon are native
resources); the on-device check waits for that build.

### Built (tasks 1–3)
- **Gate G-l answered** by the owner on 2026-12-07: "Headless Edge". The PNGs are rendered from the SVGs by the
  Edge already on this PC (`--headless --screenshot`, transparent background, scale factor 1). Nothing is
  downloaded and nothing is added to the project.
- **SVG sources** in `assets/icon-src/`. Each uses the exact "Two circles" geometry from `ourfold-icons.html`
  (circles r 23 at x 40 and 60 on a 100 grid, the lens between them):
  - `icon-light.svg`: olive `#6f7d3c` and terracotta `#c9673f` on cream `#f4efe4`, overlap `#3d4224`;
  - `icon-dark.svg`: on `#262a19`, with a cream overlap;
  - `icon-tinted.svg`: the one-colour outline (stroke 5), white on black;
  - `android-icon-foreground.svg`: transparent, art scaled to 2/3 around the centre, so it fills the adaptive mask
    as much as it fills the iOS tile and stays inside the 66 dp safe zone;
  - `android-icon-monochrome.svg`: the outline at the same scale, white on transparent;
  - `splash-icon.svg` / `splash-icon-dark.svg`: the art cropped, on transparent;
  - `notification-icon.svg`: the two rings, heavier (stroke 7) for 24 dp, white on transparent, 96 px.
- **PNGs** in `assets/images/`:
  - `icon.png`, `icon-dark.png`, `icon-tinted.png`, `android-icon-foreground.png`, `android-icon-monochrome.png`,
    `splash-icon.png`, `splash-icon-dark.png`: 1024 px;
  - `notification-icon.png`: 96 px.
  - Pixels checked: background, overlap and both circles are the exact hex values, and the corners of the
    transparent layers are fully transparent.
  - Re-render one: `msedge --headless=new --force-device-scale-factor=1 --default-background-color=00000000
    --window-size=1024,1024 --screenshot=<out.png> file:///<path>/assets/icon-src/<name>.svg` (96 for the
    notification icon).
- **`app.config.ts`:**
  - `icon`;
  - `ios.icon` {light, dark, tinted}, replacing Expo's template `.icon` folder;
  - `android.adaptiveIcon`: cream background colour, the foreground and the monochrome;
  - `expo-notifications` gets `icon`, keeping the olive colour;
  - `expo-splash-screen`: cream `#F4EFE4` with the light art, `imageWidth` 120, and dark `#16180F` with the dark art.
  - `expo config` shows all of these.
- **Removed:** Expo's template `assets/expo.icon/` and `android-icon-background.png` (the background is now a
  colour).

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **1241 tests**, all 6 time zones (no code changed).
- Expo's own `@expo/image-utils` (what prebuild uses to make each density) read and resized every new PNG: the
  adaptive foreground and monochrome at 432 px (xxxhdpi), the icon, the notification icon and the splash.
- A full `expo prebuild` in a scratch copy stalled on Expo's package-rename step, which has nothing to do with the
  icons. I stopped it; the dev build is the real check.

### On-device acceptance (waiting for the new dev build)
- Not run. After the build, check:
  - the launcher icon and the round icon;
  - the themed (monochrome) icon on Android 13+ (Pixel: Wallpaper & style › Themed icons);
  - the splash in light and dark mode;
  - the small notification icon in the status bar.

### Deviations
- **The iOS icon is three PNGs** (light, dark, tinted), as the plan says, instead of an Icon Composer `.icon`
  folder. iPhone builds are paused anyway.
- **The tinted icon is the outline**, white on black, like the design's "one colour" tile.
- **The notification icon's rings are heavier** than the app icon's outline (stroke 7 instead of 5), so they stay
  readable at 24 dp.
- **The splash art is 120 dp wide** (it was 76). The plan doesn't give a size.

### Owner's steps (Android; iPhone paused)
- **New dev build** (one build covers D13's app lock and D14's icons):
  `eas build --profile development --platform android`, then install it on the emulators or your phone.
- To change the art later: edit `assets/icon-src/*.svg` and re-render (the command is in this entry's Built list).
- iPhone checks: paused (no Apple Developer account).

### Open questions
- Should the Play Store listing icon (512 px, a separate upload in Play Console) use `icon.png` as it is?

### Checklist (H)
- [x] Gate G-l answered (headless Edge), D1 done
- [x] Only this phase's tasks
- [x] `npm run verify` green
- [x] Colours exactly as the design, checked by pixel
- [ ] Checked on a device after a new build: **waiting for the build**
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D13: App lock (2026-12-07)

**Status:** ✅ complete. The owner replied “approved without device check, go to D14” on 2026-12-07; recorded
here as D13's approval. **The on-device acceptance was not run** (it needs the new dev build). It's still worth
doing once the build is in: fingerprint enrolled, the lock asks at start, and at 03:00 with "Night look opens
without the lock" the night look opens while Settings stays locked.

### Built (tasks 1–5)
- **Package:** `npx expo install expo-local-authentication` → `~58.0.3` (tech_stack §5.4, gate G-g).
  - `app.config.ts` adds its config plugin with the Face ID purpose string ("Ourfold uses Face ID to open when App
    lock is on.").
  - On Android the plugin adds `USE_BIOMETRIC` and `USE_FINGERPRINT` (checked with `expo config --type introspect`).
- **Loaded only when present** (`core/lock/biometrics.ts`):
  - The package asks for its native module as soon as it loads, and Metro reports a failing `require` to the
    global error handler instead of throwing it. A plain try/catch gave a red screen on today's dev build.
  - So the module is looked up first with `requireOptionalNativeModule` from `expo`. Without it App lock is
    "unavailable" and the app never fails to start.
  - Support states: ready, not enrolled, no hardware, unavailable.
  - `authenticate` keeps the phone's PIN or pattern as the fallback. "Can't check any more" (no face, fingerprint
    or screen lock left) opens the app instead of locking someone out of their own data.
- **Device-only settings** (`core/lock/settings.ts`, `store.ts`):
  - SecureStore key `ourfold.appLock`, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, never synced;
  - `enabled` (default off), `afterMinutes` 0 | 1 | 5 (default 1, as in the design), `nightOpen` (default **on**);
  - read synchronously at start, so a locked app never shows a frame of the family's data. A cold start with the
    lock on starts locked.
- **The decisions** (`core/lock/decision.ts`, pure):
  - `shouldLockOnReturn`: lock on, and away at least "Lock after". A clock set backwards counts as long enough;
  - `gateView`: open / locked / nightOnly;
  - `isNightLookRoute`.
- **The gate** (`core/lock/LockGate.tsx`):
  - AppShell wraps the whole signed-in app in it, sheets included;
  - the app stays mounted underneath (unlocking returns to the same screen) but is hidden from screen readers;
  - the locked screen reads "Ourfold is locked" and "Use Face ID to open" (iPhone) or "Use your fingerprint or face"
    (Android), with an Unlock button. It asks straight away;
  - leaving the app starts the "Lock after" count, using the injected clock (R23). A background caused by the face
    or fingerprint prompt itself (or the PIN screen behind it) doesn't count;
  - while locked, a minute tick moves the gate between night and day.
- **The night look gets through:**
  - modules declare `nightLookRoutes` in their manifest; the Baby module's are `/infant/night` and
    `/infant/entry/new`, the bottle entry the night look opens;
  - locked, with "Night look opens without the lock" on, in the night look hours, the app opens the night look by
    itself without asking;
  - anything else (Settings, Today…) shows the locked screen, with "Open the night look" and Unlock. It doesn't
    prompt by itself there, so the way back stays one tap.
- **Settings › Privacy and security**, This phone:
  - "Lock with fingerprint or face" (Android) or "Lock with Face ID" (iPhone), "Asks when Ourfold opens";
  - turning it on asks for a face or fingerprint first;
  - without one enrolled, the switch is disabled with the reason ("Set up a fingerprint or face unlock in your
    phone's settings first.", "This phone has no fingerprint or face unlock.", or "App lock needs the newest version
    of Ourfold on this phone.");
  - when on: "Lock after" (At once · 1 min · 5 min) and "Night look opens without the lock";
  - "Only on this phone. Your partner's phone is unaffected."
  - The Settings root's Privacy row now reads "App lock on" or "App lock off", as in the design.
- **Fixed from D12:** switch rows in Settings' grouped cards had no inset, so their text touched the card's edge
  (seen on the phone). A shared `SettingToggle` now insets them like a list row, on Privacy and Notifications.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **1241 tests**, all 6 time zones.
- New tests:
  - `core/lock/__tests__/decision.test.ts`:
    - `gateView` cases, and **every combination of on × locked × nightOpen × night**;
    - `shouldLockOnReturn` for at once, 1 min and 5 min at the edges; lock off; not left; clock backwards;
    - `isNightLookRoute`;
    - settings parsing and defaults.
  - `biometrics.test.ts`: support states; the PIN fallback; which errors stay locked and which open.
  - `unavailable.test.ts`: without the native module, "unavailable" and "can't lock", and the package is never
    loaded.
  - `gate.test.tsx` (11), on a fixed clock in Bucharest:
    - lock off opens;
    - locked at start asks at once; cancelled stays locked with the content hidden; Unlock opens;
    - "can't check" opens;
    - **at 03:00 the night look opens without asking, and Settings stays locked** with "Open the night look";
    - with the switch off, the night look is locked too;
    - no Baby module means no night pass;
    - by day the night look is locked;
    - 30 s away with "1 min" stays open, 2 min locks; "At once" locks;
    - the prompt's own background doesn't relock.
  - `settings/__tests__/screens.test.tsx` (+4): turning on asks first and then shows Lock after and the night
    switch; a cancelled check leaves it off; not enrolled → disabled with the reason; the root line.
- **On today's dev build** (no native module yet, emulator-5554): the app starts normally. Privacy shows the
  switch off and disabled, with "App lock needs the newest version of Ourfold on this phone." The root reads "App
  lock off", and the Notifications switches are inset.

### On-device acceptance (waiting for the new dev build)
- Not run yet. The plan once the build is installed:
  - enrol a fingerprint on emulator-5554 (Settings › Security; `adb -e emu finger touch 1` to touch);
  - turn on App lock; restart, and check that "Ourfold is locked" asks;
  - set the emulator to 03:00 (or a night window around now), lock, and check that the night look opens without
    asking while Settings shows the lock;
  - check "Lock after".

### Deviations
- **"Night look opens without the lock" follows the night look hours** (Settings › Night look). The design says
  "during your night shift", and night shifts come with Phase 12. Its hint says "In your night look hours, so
  logging stays two taps".
- **Turning the lock on asks for a face or fingerprint first**, so nobody locks themselves out with a sensor that
  doesn't work. Turning it off doesn't ask (you're already in).
- **The locked screen has an Unlock button**, and "Open the night look" when the night look may open. After a
  cancelled prompt there is otherwise no way to try again.
- **The phone's PIN or pattern also unlocks** (the system fallback). If the phone can't check at all any more, the
  app opens rather than locking you out.
- **The locked screen shows the lock icon**, not a face glyph: one icon for both platforms.
- **The bottle entry (`/infant/entry/new`) counts as part of the night look**, because the night look opens it when
  there's no bottle to repeat.

### Owner's steps (Android; iPhone paused)
- **New dev build** (G15; the native module is new):
  `eas build --profile development --platform android`, then install it on the emulators (drag the APK onto each
  window) or on your phone. Tell me when it's in, and I'll run the on-device acceptance.
- Optional, on your phone after the build: Settings › Privacy and security → Lock with fingerprint or face. Leave
  the app for a minute and come back: it asks.
- iPhone checks: paused (no Apple Developer account). The Face ID purpose string is already in `app.config.ts`.

### Open questions
- Should the app switcher's preview be blurred while the lock is on (a privacy screen in recents)? That's a
  separate native setting, not in D13.
- Once Night shifts (Phase 12) exist, should "Night look opens without the lock" follow the shift only, or the
  shift and the night look hours?

### Checklist (H)
- [x] Gate was ✅ before starting (G-g ✅, D12 approved)
- [x] Only this phase's tasks (plus the D12 switch-row inset seen on the phone)
- [x] `npm run verify` green
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [ ] Checked on an Android emulator with a fingerprint enrolled: **not run**; the owner approved without it
- [x] Accessibility: the locked screen is modal, the app behind it hidden from screen readers; labelled switches
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for the dev build, then approval.**

---

## D12: Settings (2026-12-07)

**Status:** ✅ complete. The owner replied “approve and continue with d13” on 2026-12-07 (to "Approve D12 and push
migration 0022?"); recorded here as D12's approval. **Migration 0022 pushed to ourfold-dev** the same day (the dry
run had shown only 0022).

### Built (tasks 1–9)
- **Root** (`core/settings/screens/SettingsScreen.tsx`, on `ModuleScreen` with the sync badge):
  - the You card (avatar, name, "Name and colour · email");
  - Family: Family ("Nae · Lisa, Olive", or "Waiting for your partner") and Life stage & modules ("3 on · Baby
    pinned");
  - Your day: Notifications and Night look ("Every night 22:00–06:00"). The Fair Share row stays hidden until
    Phase 13;
  - Privacy and security;
  - App: Appearance and units ("System · kg, cm, ml") and Help and about (plus Developer tools in dev builds);
  - Sign out on its own, last.
- **You** (`/settings/profile`):
  - the name, saved on blur or return (an empty name is refused);
  - 6 colour swatches. The partner's colour is disabled and dimmed, with their name under it ("Blue, Alex's
    colour" for the screen reader);
  - Signing in: the email, and the sign-in methods (opens the existing account screen).
  - The colour is written to the profile and to your own `family_members.color`, which wins for everyone.
- **Family** (`/settings/family`):
  - the family name (editable) and home time zone;
  - the adults, with role and "Joined …". Before the partner joins, a dashed "Waiting for your partner" row opens
    **Invite** (`/settings/invite`): the code, "Valid for 72 hours · works once", Share and New code. Offline, it
    says "Needs a connection";
  - children, each opening the child page. That page now has a corrected-age note for babies born early, and an
    optional sex "only for growth charts" (`children.sex`);
  - "Leave this family" → an explanation ("What you logged stays … shown as “a former member”", "Alex becomes the
    owner") → `leave_family`. Offline, it says "Needs a connection". The "Something difficult has happened" link
    stays hidden.
- **Migration `0022_leave_family_handover.sql`** (`create or replace public.leave_family`):
  - when the last owner leaves, the adult who joined first becomes the owner;
  - `last_owner` is raised only when nobody but caregivers would be left;
  - the leaver's open chores become "for anyone";
  - completions, logs and notes stay.
- **Prefs** (`core/prefs/prefs.ts`; every key is optional and falls back if unreadable):
  - `theme` → D1's preference store (`ThemeFromPrefs` in AppShell);
  - `weightUnit` kg|lb (lengths follow it: cm|in) and `volumeUnit` ml|oz. These are **display only**: stored values
    stay metric. `core/prefs/units.ts` holds the converters and formatters, and `useUnits()` applies them;
  - `weekStart` mon|sun → the week strip, month and timeline views (`startOfWeek` in `core/time`);
  - `nightLook` {mode window|off, from, to} → `shouldShowNightLook` (Night look screen: mode and hour steppers);
  - `notifications` {tasks, reminders, handoverBrief, partnerLogs (default off), hideDetails}.
- **Notifications:**
  - requests carry `kind` 'task' (a task someone else gave you) or 'reminder'. The planner drops each kind when
    its switch is off;
  - with **Hide details**, every local notification reads "Ourfold · You have an update in Ourfold."
- **Units across the app:** growth values, chart and labels; note numbers and changes; the pump and bottle
  details; the bottle toast.
- **"A former member"** (`core/family/formerMember.ts`, `useMemberName`). It is used wherever a creator, logger or
  completer has no readable member row: calendar ask lines, chores, Ask cards, baby notes, stopped-by-other,
  today's log.
- **Help and about:** the full disclaimer, privacy policy and terms links (placeholder `TERMS_URL` with a
  TODO(owner)), and the version.
- **Sign out:** with nothing unsent it signs out at once. Otherwise "3 logs haven't reached the family yet." with
  "Wait and sign out" (signs out by itself once the queue is empty), "Sign out anyway" and Cancel.
- **Privacy:** the "No ads, no tracking, no analytics" card. The Phase 14 rows are hidden.
- **Kit and other changes:**
  - icons `modules`, `shield`, `palette`, `help`, `doc`, `signOut`;
  - `sizes.avatarLarge`;
  - `ColorSwatches` takes `taken`.
  - The old Family screen is deleted (Settings replaces it). All routes are one-line re-exports.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **1192 tests**, all 6 time zones.
- **pgTAP: 282 assertions in 15 files, PASS** (0022 applied with `psql` in the container, as in D11).
  - New `130-leave-handover.sql` (9):
    - the owner leaves and Adam (the adult who joined first, not the caregiver who joined earlier) becomes owner;
    - Bea stays an adult;
    - the leaver is gone;
    - their own chore becomes "for anyone", but a chore they gave Adam stays Adam's;
    - their completion stays theirs;
    - caregiver-only → `last_owner`;
    - the leaver no longer sees the family.
  - `030-membership-rpcs.sql` is updated: the last owner's leaving now hands the family to Fay instead of failing.
- New and changed tests:
  - `prefs/__tests__/units.test.ts`:
    - round trips (fast-check);
    - pounds and ounces, with the 16 oz carry;
    - display rounding (kg to 2 decimals, cm/in to 1, fl oz to the half);
    - signed changes.
  - `prefs.test.ts`: the new keys parse or fall back, `resolvePrefs` defaults (partner logs off), and
    `nightLookPrefsOf`.
  - `scheduler.test.ts`: Hide details text, and the Tasks and Reminders switches.
  - `chores/reminders.test.ts`: the request kind.
  - `family/formerMember.test.ts`, `settings/helpers.test.ts` (the colour lock, the hour stepper), and
    `calendarDate.test.ts` (`startOfWeek`, with a property test).
  - `settings/__tests__/screens.test.tsx` (11):
    - the root rows and lines, and the waiting line;
    - sign out at once vs. asking first;
    - the colour lock and saving a colour;
    - name saving and refusal;
    - a notification switch writes only itself;
    - lb / fl oz / Sunday;
    - Wait and sign out, and Sign out anyway;
    - the invite code online, and "Needs a connection" offline.

### On-device results (2026-12-07, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, same dev build + Metro, JS only)
- **Root on A** matches the design: the You card, then Family "Nae · Lisa, Olive", Life stage & modules "3 on · Baby
  pinned", Notifications, Night look "Every night 22:00–06:00", Privacy "No ads, no tracking", Appearance
  "System · kg, cm, ml", Help and about, and Sign out.
- **Colour, acceptance:**
  - on A's You screen, Blue was disabled with "Alex" under it;
  - A picked Violet, and **B's Family screen showed Alina's avatar violet within about 6 s** (it was rose);
  - A was set back to Rose afterwards.
- **Units, acceptance:**
  - A switched to lb, in and fl oz. A's Baby screen read **"9 lb 15 oz · 21.7 in"**, while **B's read "4.5 kg ·
    55 cm"** for the same weight;
  - the root line on A read "System · lb, in, fl oz";
  - A is back on kg and ml.
- **Hide details, acceptance:**
  - B has two scheduled Swimming reminders. Read from expo-notifications' store on the phone, they were "Swimming ·
    Starts at 6:00 PM";
  - after B turned on Hide details, both read **"Ourfold · You have an update in Ourfold."**;
  - turned off again, they went back to "Swimming". I didn't wait for one to fire.
- Also opened on A: Night look (Every night / Off, the From and Until steppers), Privacy (the card and "App lock
  comes in the next update."), Help and about (disclaimer, Privacy policy, Terms, Version 0.1.0), and Leave this
  family (the explanation with "Alex becomes the owner"; **not pressed**). B's Family showed both adults, with
  Alina's "Joined Nov 29, 2026" and the Owner and Adult roles.
- **Not checked on device:**
  - Invite (both have joined, so the waiting row doesn't show) and actually leaving (0022 isn't on ourfold-dev);
  - the sign-out wait with pending logs, the offline "Needs a connection";
  - week start on Sunday, dark mode, TalkBack, iPhone.
  - These are covered by the screen and unit tests.

### Deviations
- **Lengths follow the weight unit** (kg → cm, lb → in). There is no separate length switch.
- **Inputs stay metric:** the bottle sheet and the quick "Bottle: 120 ml" button still take ml. Only what's shown
  is converted.
- **"My shifts" in Night look waits for Phase 12.** The screen says so.
- **App lock:** a "comes in the next update" caption until D13.
- **Handover brief and partner logs are stored** but nothing sends them yet (Phases 12 and later).
- **"New code" makes another invite.** Older codes still expire on their own; the server can't revoke them yet.
- **Language, 24-hour time and Text size** are static "Follows your phone" rows.
- **"a former member"** is lowercase, because it sits mid-sentence ("Asked by a former member").
- **`leave_family` changed (0022)** so that the design's "Alex becomes the owner" is true. Before, the owner
  couldn't leave at all while others remained.
- **The Settings root sign-out** skips the confirm screen when nothing is waiting to upload.

### Owner's steps (Android; iPhone paused)
- None for the server: 0022 is on ourfold-dev (with your OK). No Sync Streams change is needed.
- Optional, on your phone: Settings › Appearance and units → lb. The baby's weight changes on your phone only.
  Settings › Notifications → Hide details.
- Replace the placeholder `TERMS_URL` (and the privacy policy URL) in `src/core/config/links.ts` when the pages
  exist.
- iPhone checks: paused (no Apple Developer account).

### Open questions
- Should the bottle sheet also **take fl oz** when Bottles is set to fl oz (stored as ml)?
- **Invite revocation:** should "New code" also cancel the earlier codes (needs a small RPC)?
- When a leaver's chores become "for anyone", should the **other parent get a note** ("Alina's 3 chores are now
  for anyone")?

### Checklist (H)
- [x] Gate was ✅ before starting (D11 approved)
- [x] Only this phase's tasks
- [x] `npm run verify` green; pgTAP green
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [x] Checked on two Android emulators: a colour change recolours on the other phone; lb on one phone only; Hide
      details changes the scheduled reminder text
- [x] Accessibility labels on new touchables (the You card, rows, swatches with the owner's name, steppers,
      switches)
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Migration 0022 pushed to ourfold-dev (with the owner's OK)
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D11: Chores and Lists screens (2026-12-07)

**Status:** ✅ complete. The owner replied “approved, continue with d12” on 2026-12-07 (after the 0021 push
question); recorded here as D11's approval.

### Built (tasks 1–6)
- **Migration `0021_chore_skip.sql`:**
  - `chore_completions.skipped boolean not null default false`, with a column comment.
  - `private.completion_owner()` is redefined. While the old and new rows are both live, the first close wins:
    it keeps `completed_by`, `completed_at` **and** `skipped`. Otherwise (a new row, or an undeleted one) it
    stamps `completed_by` with the caller.
  - RLS, the publication, the `powersync_role` grant and the Sync Streams need no change (`SELECT *`).
- **Fair Share (Phase 13) must count only `skipped = false`.** This is written in the migration header, in
  `logic/completion.ts` and in `repo.ts`. Every credit read in the app already excludes skips
  (`useCompletionsSince`, `useEverCompletedChoreIds`, the "finished" lines). Only a tick emits
  `household.choreCompleted`.
- **Chores client:**
  - `schema.ts` has `skipped`.
  - `repo.ts`:
    - one internal `writeOccurrence` closes or reopens an occurrence through its stable id
      (`stableId('chore', id, date)`);
    - `tickOccurrence` and `skipOccurrence` return the write ('none' when the partner's tick or skip came first);
    - `setChoreCompleted` keeps its old shape for Today, Calendar and the Ask cards;
    - `useCompletedKeys` and `useChoresForDate` also return who closed each occurrence, when, and whether it was
      a skip.
  - `logic/groups.ts`:
    - `groupChores` sorts the plan into Overdue · Today · This week · Later · Any time · Done, filtered by Whose
      (Everyone, Mine, a member's, Anyone);
    - `countForYou` gives the title line;
    - `homeCounts` gives the Home line;
    - `canSkip`.
- **The Chores screen** (on `ModuleScreen`):
  - the title line "3 for you today" (or "Nothing for you today");
  - the Whose chips;
  - the groups. Each row has the tick on the left and the title. Under it: "Overdue · since Mon, Mar 15" (in the
    accent), "by 6:00 PM", the date, or "Any time", then the repeat icon and rule and 1–3 effort dots. Who is on
    the right (their avatar, or an "Anyone" pill).
  - Done rows read "Done at 14:02", "Alex did this at 14:02", "Skipped this time" or "Alex skipped this time".
  - A tick, skip or delete offers the floating Undo for 6 s.
  - The "+" FAB opens the chore editor (`/chore/new`), the same task sheet Calendar opens.
- **Skip this time:**
  - overdue rows of a repeating chore show a "Skip this time" link;
  - a screen reader gets "Skip this time" as an action on overdue and today rows;
  - the chore editor has a "Skip this time" button with the caption "It moves on to the next time, and nobody
    gets credit for it." The editor closes, and the Chores screen offers the Undo (`choreUndo.ts`, the same
    hand-back pattern as D10's notes).
  - A skip writes the same stable completion id with `skipped = 1`. Undo reopens the occurrence.
- **Both tick the same chore:** the first upload wins on the server, and the local write is a no-op once the row
  has arrived. The other phone's Done row reads "Alex did this at 14:02".
- **A missed repeating chore stays as one overdue row:** the planner keeps only the newest missed occurrence and
  shows no upcoming entry while it is overdue.
- **Lists screen** (on `ModuleScreen`):
  - "Shared with Alex";
  - lists grouped by kind (Shopping · To-do · Packing), each with an icon and what's left ("4 to get", "2 of 6
    packed", "All done", "Nothing on it yet");
  - drag a list by its handle, or "Move up / down", within its kind;
  - swipe left (or the screen reader's "Delete") to delete, with Undo;
  - "New list" opens an inline form (name, kind, Create) and then opens the new list.
- **One list:**
  - the name, and what's left as the subtitle ("2 to get");
  - Rename;
  - the add field at the top: type, press return, type the next one. New items go **on top**;
  - open items in your order (drag or Move up / down);
  - ticked items below under "In the basket · 2" / "Done · 2" / "Packed · 2". Shopping and to-do lists have
    Clear, with Undo; packing keeps its ticks;
  - swipe right to tick (or untick), left to delete, or the screen reader's actions;
  - who added an item shows on the right;
  - toasts "In the basket: Milk", "Done: …", "Packed: …", "“Eggs” deleted", "Cleared 2", each with Undo.
- **Home rows:**
  - Chores: "1 overdue · 3 today", "3 today · 1 yours", "Nothing due today". The overdue count is yours plus
    Anyone's.
  - Lists: "Groceries · 4 to get" / "· 2 to pack", or "Groceries · all done".
- **Kit:**
  - icons `repeat`, `cart`, `todo`, `bag` (Phosphor);
  - `sizes.effortDot`;
  - `ListRow` takes accessibility actions.
  - `ChoresPanel` and `ListsPanel` are deleted (their screens replace them).
- Strings: `chores.*` and `lists.*` in `en.json`. Unused keys were removed.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **1133 tests**, all 6 time zones.
- pgTAP: `supabase/tests/120-chore-skip.sql` has 14 assertions:
  - the column, not null, default false;
  - a plain tick reads `skipped = false`;
  - a skip is stamped with the caller;
  - Bob's later tick keeps Alice's skip, and a later skip keeps a tick (the first wins);
  - a wrong-id duplicate fails (23505);
  - undo, then a re-tick belongs to the new caller;
  - a credit query counts only the tick;
  - a non-member can't insert or read.
  - The whole suite: **273 assertions in 14 files, PASS** on the local database.
  - Port 54322 was inside Windows' reserved range again, so `supabase test db` couldn't connect. I applied 0021
    and ran each test file with `psql` inside the `supabase_db_ourfold` container. Freeing the port needs the
    admin WinNAT restart.
- New and changed tests:
  - `chores/__tests__/skip.test.ts` (14): real SQL on Node's built-in `node:sqlite`:
    - skip vs tick on the same occurrence, either order (the first wins);
    - undo, then re-tick or re-skip;
    - a fast-check property: at most one row per occurrence;
    - a missed every-other-day chore is one overdue row, and a property test of the same;
    - skipping moves the chore on;
    - `canSkip`;
    - `groupChores` groups and Whose filters;
    - the counts.
  - `chores/__tests__/repo.test.ts`: the `skipped` column in inserts and undeletes; a skip earns no
    `choreCompleted` event.
  - `chores/__tests__/screens.test.tsx`:
    - the empty state and "+";
    - the groups, with who, when, repeat and effort;
    - the Whose chips;
    - one-tap tick with Undo;
    - skip on an overdue row and by the screen reader's action;
    - the Done lines ("Sam did this at…", "Skipped this time");
    - swipe delete;
    - the 6 s toast;
    - the Home line;
    - the editor's Skip this time with its hand-back Undo, and no Skip for a one-off.
  - `lists/__tests__/screens.test.tsx`:
    - groups by kind with the count lines and "Shared with Sam";
    - the inline New list form;
    - Move down within a kind;
    - delete a list with Undo;
    - the add field (Enter and the + button);
    - tick, untick, delete with Undo;
    - Clear with Undo;
    - packing has no Clear;
    - item Move down;
    - rename.
  - `lists/__tests__/repo.test.ts`: new items at the top; Clear and its Undo.

### On-device results (2026-12-07, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, same dev build + Metro, JS + migration)
- **Migration 0021 pushed to ourfold-dev** with the owner's OK. A dry run first showed only 0021. No Sync Streams
  change.
- **A, Chores:**
  - "1 for you today";
  - the chips Everyone · Mine · Alex's (with his colour dot) · Anyone;
  - Overdue: "Bins / Overdue · since Sun, Dec 6 · Every week ●●●" with Alex's avatar and "Skip this time", and
    "Night reminder check" (●○○) with Alina's.
- **A tick shows on B within about 8 s:** A ticked "Night reminder check" and got "“Night reminder check” done ·
  Undo", and the row moved to Done ("Done at 12:22 PM"). On B the row was under Done as **"Alina did this at
  12:22 PM"**.
- **Skip on B:** "Skip this time" on Bins gave "“Bins” skipped this time · Undo".
  - Bins moved on to **This week · Sun, Dec 13**;
  - Done read "Skipped this time" on B and **"Alex skipped this time"** on A;
  - A's Today showed no "finished" line or other credit for it.
- **Home rows:** "Chores · Nothing due today" and "Lists · Groceries · 3 to get"; B's row followed A's changes.
- **Lists:**
  - "Shared with Alex" on A, "Shared with Alina" on B;
  - Shopping › Groceries with the cart icon and "3 to get".
- **One list:**
  - A typed "Oat milk" and pressed return. It went **on top**, the field cleared, and the subtitle read "4 to get";
  - A ticked Pears: "In the basket: Pears · Undo", and Pears moved under "IN THE BASKET · 4" with Clear;
  - on B, Groceries showed Oat milk on top (Alina's avatar), Wipes with Alex's, and the same basket.
- **Swipe on B:** swiping right on Wipes ticked it ("In the basket: Wipes").
  - My first Undo tap reached the toast after it had gone (adb is slow), so I unticked Wipes by its box.
  - A quick tick-then-Undo on Nappies brought it back. A matched B.
- Not checked on device: drag reorder (Move up / down is unit-tested), Clear, the New list form, dark mode,
  large text, TalkBack (labels and actions are unit-tested), iPhone.
- Test entries stay in the dev family: "Night reminder check" ticked and Bins skipped (both closed today, for their Dec 6
  occurrence), and "Oat milk" on Groceries with Pears ticked.
- Seen in passing: in the ticked section, the avatars sit a little further right than in the open rows, because
  ticked rows have no drag handle. Left as it is.

### Deviations
- **Two extra groups, "Later" and "Any time"**, so no chore is hidden. "This week" is the next 6 days.
- **Done also shows anything closed today**, most recent first, including skips.
- **Skip only for a repeating chore's open occurrence** (a one-off has no "next time"):
  - a visible link on overdue rows;
  - a screen-reader action on overdue and today rows;
  - a button in the editor.
  - On a skipped Done row, the box brings it back.
- **A skipped occurrence counts as closed** on Calendar and Today (shown as done there).
- **The Home overdue count** is yours plus Anyone's, not the partner's own chores.
- **List items are now added at the top** (next to the add field). Lists themselves are still added at the end.
- **"New list" is an inline form**, not a sheet or a FAB (the prototype has no FAB on Lists).
- **The ticked section isn't collapsible.** The design text says they "drop below with a count".
- **The Whose chips show their label** ("Whose") because `ChoiceChips` always does.
- **"Asked you" and "Alex finished…" ignore skips:** only a tick finishes an ask.
- **Tests use Node's built-in `node:sqlite`** for real SQL. This is not a new dependency.

### Owner's steps (Android; iPhone paused)
- None needed: 0021 is already on ourfold-dev (with your OK), the Sync Streams are unchanged, and there's no new
  dependency or dev build (JS only).
- Optional, on your phone: open Chores, skip an overdue repeating chore ("Skip this time"), and check that the
  other phone shows "… skipped this time" and the chore moved on to its next day.
- iPhone checks: paused (no Apple Developer account).

### Open questions
- **A missed monthly chore leaves Overdue after 7 days** (the planner looks back 7 days). Keep it overdue until
  its next due day instead?
- **Skipped occurrences show as done (checked) on Calendar.** Show them differently there (struck through, or
  hidden)?
- **Fair Share (Phase 13)** must read `chore_completions` with `skipped = false`. This is noted here for whoever
  builds it.

### Checklist (H)
- [x] Gate was ✅ before starting (D10 approved)
- [x] Only this phase's tasks
- [x] `npm run verify` green; pgTAP green
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [x] Checked on two Android emulators (two people, one family): a tick on one shows on the other with "did this
      at", a skip shows "skipped this time" with no credit, list add/tick/swipe/Undo sync
- [x] Accessibility labels on new touchables (ticks, skip, who, Whose chips, add, Clear, Rename, list rows), and
      screen-reader actions for swipe (tick, skip, delete) and reorder
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D10: Baby notes (2026-12-06)

**Status:** ✅ complete, approved by the owner on 2026-12-07.

### Built (tasks 1–5)
- **Migration `0020_child_notes.sql`:**
  - a new table `child_notes`:
    - `kind` is weight | health | feeding | sleep | other;
    - `text` is at most 2000 characters;
    - `pinned` defaults to false;
    - `measurement_id` is a nullable link to `growth_measurements`;
    - `edited_by` and the usual audit columns.
  - Foreign keys:
    - `(family_id, child_id)` to the child, cascade;
    - `(family_id, child_id, measurement_id)` to the measurement, set null. A note can only point at its own
      child's measurement. This needs a new unique `(family_id, child_id, id)` on `growth_measurements`.
  - Triggers:
    - the usual audit triggers: delete wins; family and child can't move;
    - `private.child_note_rules`: the server stamps `edited_by` with the real editor, and a new note has none.
  - RLS: members read, insert and update. No hard delete.
  - Publication and `powersync_role` grant. Sync Streams: `child_notes` added to the `family` stream.
- **Client:**
  - `schema.ts` has the `child_notes` table. It is in `SYNCED_MODULE_TABLES`, so the sync guard test covers it.
  - `logic/notes.ts`:
    - kinds and filters;
    - LIKE escaping;
    - grouping into Pinned and months;
    - the two pinned notes for the Baby tab;
    - the "+0.3 kg since Dec 3" change;
    - steppers (0.1 kg, 1 cm, clamped to the Growth limits, starting at the last values);
    - the empty-note rule.
  - `repo.ts` reads:
    - `useChildNotes(childId, {query, kind, pinnedOnly})` searches in SQL with LIKE. A query matches the words, a
      kind's name ("health"), or a weight note's numbers ("4.5", "55 cm"; "4,5" works too). Newest first;
    - `useChildNote` and `useLastWeight`.
  - `repo.ts` writes:
    - `addNote`: a weight note writes **one `growth_measurements` row and the note in one transaction**;
    - `updateNote`: only the changed columns; `edited_by` when the words, kind or numbers change;
    - `setNotePinned`;
    - `deleteNote` / `restoreNote` (the note and its measurement together);
    - `undoAddNote`.
  - `deleteMeasurement` in Growth now also deletes its weight note, and its Undo brings both back.
  - `formatMonthHeading` in `core/time` ("December", "January 2025").
  - Icons: `pin`, `heart`, `search` (Phosphor).
- **UI:**
  - **The Notes section on the Baby tab:** the last weight ("4.5 kg · 55 cm / Last weight · Today · Alina", which
    opens Growth), up to two pinned notes, "Add a note", and "See all N".
  - **The Notes screen** (`/infant/notes`):
    - "Lisa · shared with Alex";
    - search, then the filter chips: All, Pinned, Weight and size, Health, Feeding, Sleep, Other;
    - groups: Pinned, then months (the year shows when it isn't this year);
    - each note shows the kind and date, the author's avatar, a weight note's numbers and change, the words,
      "edited by Alex", and a pin button;
    - swipe (or the screen reader action) to delete, with the floating Undo;
    - the + button adds a note of the filtered kind;
    - empty states: "Notes you add about Lisa stay here.", "No notes match “zebra”.", "No notes here yet."
  - **The note editor** (`/infant/notes/new`, `/infant/notes/<id>`):
    - the kind chips;
    - for Weight and size, two steppers (− / + in 0.1 kg and 1 cm; tap the number to type it);
    - the words (up to 2000);
    - "Pin to the top";
    - "Shared with Alex. Weights also appear on Growth.";
    - Save, and Delete when editing.
    - An empty note shows "Write a few words first." in the calm accent colour. A weight note with no numbers
      shows "Enter a weight or a length first."
    - Saving or deleting goes back and offers Undo there ("Note saved" / "Note deleted").
  - Strings: `infant.notes.*` in `en.json`.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **1104 tests**, all 6 time zones.
- pgTAP: `supabase/tests/110-child-notes.sql` has 23 assertions:
  - stamping and `edited_by`;
  - a weight note with its measurement;
  - another child's or a missing measurement is refused;
  - kind and length checks (2000 is fine, 2001 is not);
  - another family's child;
  - family and child can't move;
  - the co-parent reads and edits;
  - unpin keeps `edited_by`;
  - delete wins; no hard delete;
  - non-members can't read, insert or update.
  - `001-schema.sql` lists `child_notes` in the publication.
  - The whole suite: 259 assertions in 13 files, PASS (local stack).
- New and changed tests:
  - `infant/__tests__/notes.test.ts` (28): pure logic, plus real SQL against Node's built-in `node:sqlite`:
    - search by words, kind and numbers;
    - LIKE wildcards are taken literally;
    - the filters;
    - a weight note is one transaction with one measurement;
    - edits only touch changed columns;
    - Undo of add and delete;
    - a deleted measurement hides its numbers;
  - `infant/__tests__/repo.test.ts`: deleting a measurement deletes its note, and Undo restores both;
  - `infant/__tests__/screens.test.tsx` (10 more):
    - the Baby tab section;
    - the screen's search, filters, empty states, pin and delete with Undo;
    - the editor's calm error;
    - steppers that start at the last weight;
    - a weight note saved with Undo;
    - "edited by".
  - `core/time/__tests__/dayPart.test.ts`: month headings.

### On-device results (2026-12-06, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, same dev build + Metro, JS + migration)
- **Migration 0020 pushed to ourfold-dev** with the owner's OK. A dry run first showed only 0020.
- **Sync Streams version 7 deployed** in the PowerSync dashboard, with the owner's OK. The only change is the
  `child_notes` line in the `family` stream, and Validate passed.
- **A, Baby tab:** the Notes section showed "4.2 kg · 55 cm / Last weight · Dec 3, 2026 · Alina" and "Add a note".
- **A, new weight note:**
  - the steppers started at 4.2 kg and 55 cm; three taps on "0.1 kg more" gave 4.5;
  - "Checkup at the clinic", then Save;
  - "Note saved · Undo", and the Baby tab read "Last weight · Today · Alina".
- **B got it within about 7 s:** the note was there on the first look at B (a look takes about 2.5 s). Growth on
  B listed **Sun, Dec 6, 2026 · 4.5 kg · 55 cm**, and the chart included Dec 6.
- **B, Notes screen:** "December", "Weight and size · Today", Alina's avatar, 4.5 kg · 55 cm, **"+0.3 kg since Dec
  3, 2026"**, the words.
- **B edited the note** (", all good"): B showed **"edited by Alex"**, and so did A moments later.
- **A, empty Health note:** Save showed **"Write a few words first."** in terracotta, and typing cleared it.
- **Pin:** pinning from the list moved the note under **Pinned** on A, and B showed it pinned too. The Baby tab
  showed "Checkup at the clinic, all good / Pinned · Weight and size · Alina".
- **Search on A:**
  - "vitamin" found the Health note;
  - "4.5" found the weight note by its number;
  - "health" found it by kind;
  - "zebra" showed "No notes match “zebra”. Tap + to add one."
- **Filters on A:** Pinned, Weight and size and All filtered as expected; Feeding showed "No notes here yet."
- **Swipe to delete:** "Note deleted · Undo" floated over the content.
  - The first time, my tap reached the Undo bar too late (adb is slow), so that Health note stayed deleted.
  - The second time (the weight note), Undo brought it back, and Growth on B still listed 4.5 kg.
- **Found and fixed on device:** on A (1080 px wide) the note's meta line drew "Weight and size ·" without
  "Today". The shrink-wrapped text was measured a hair too narrow and wrapped onto a clipped line. The text now
  fills the row and the avatar sits at its end. Checked again on A after Fast Refresh.
- **Dark mode on B:** the Notes screen looked right (tokens, nothing white).
- Not checked on device: large text, TalkBack (labels are unit-tested), iPhone.
- Test entries stay in the dev family: the 4.5 kg note and measurement, and a deleted Health note.

### Deviations
- **The editor is a full screen, not a sheet**, so the keyboard and a long note have room. Editing and deleting
  happen there; the list has swipe-to-delete and the pin button.
- **One record, two places:** deleting a measurement in Growth deletes its weight note, and deleting a weight note
  deletes its measurement. Undo brings both back.
- **A first weight note has empty steppers.** Ourfold never suggests a weight (G11). After that they start at the
  last values.
- **A typed value takes a decimal comma** ("4,5").
- **The server stamps `edited_by`** with whoever really edited. The app also writes it, so it shows at once.
- **Undo for adds and deletes only**, not for edits.
- **The calm error uses the accent colour** (design `.err`), never the danger red.
- **Tests use Node's built-in `node:sqlite`** for real SQL. This is not a new dependency.
- **The stack header reads "Baby" with back**, and the screen draws the big "Notes" title under it, like the other
  module screens.

### Owner's steps (Android; iPhone paused)
- None needed: 0020 is already on ourfold-dev, Sync Streams version 7 is deployed (both with your OK), and there's
  no new dependency or dev build (JS only).
- Optional, on your phone:
  - open Baby, then "Add a note" → Weight and size, tap + once, then Save;
  - check that Growth shows the weight and that the other phone shows the note;
  - search for the number on the Notes screen.
- iPhone checks: paused (no Apple Developer account).

### Open questions
- **Undo for edits?** Today only adding and deleting have Undo. Proposed: not needed, since an edit can be edited
  back.
- **"Pin to the top" only toggles on the switch**, not on its label. That's the existing `ToggleRow` in the kit,
  used everywhere. Proposed: make the whole row tappable in a later kit pass, not in D10.

### Checklist (H)
- [x] Gate was ✅ before starting (D9 approved)
- [x] Only this phase's tasks
- [x] `npm run verify` green; pgTAP green
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [x] Checked on two Android emulators (two people, one family): sync, Growth, edit by the partner, search,
      filters, pin, delete with Undo, the empty note
- [x] Accessibility labels on new touchables (notes, pin, steppers, search, chips, Add a note, See all), and a
      screen-reader delete action
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D9: The night look (2026-12-06)

**Status:** ✅ complete, approved by the owner on 2026-12-06.

### Built (tasks 1–7, plus the two D8 suggestions)
- **The night look** (`NightLookScreen.tsx`, route `/infant/night`) in `NightTheme`, with no app header or tab bar
  (`useAppHeader`, new in `core/modules/shell`) and a light-on-dark status bar. Top to bottom:
  - the twins' name switch;
  - the baby's name, "Last feed 2 h 04 ago · 5:46 PM · bottle" (or "Feeding now"), and "Next side Right";
  - "Sleep · Alex stopped it at 7:52 PM" when it applies (below);
  - anything running, as a strip with the elapsed time, a big **Switch to Right** (feeds) and **Stop** or
    **Woke up**, and "Still going?" when long;
  - in the lower part of the screen, four big tiles (104 pt high, bold glyphs): **Left**, **Right** (the next side
    marked "Next"), **Sleep** or **Woke up**, **Diaper**; then **Bottle** and **More** (58 pt).
  - No charts, no history.
- **Taps:**
  - a feed: 1;
  - a diaper: 2 (a sheet of three big tiles);
  - a bottle: 2 (the D8 sheet; the first bottle ever opens the form);
  - a medicine: 3 (More → the medicine → **Log a dose**, a step inside the sheet with the dose and the calm
    interval line);
  - temperature, pumping, a note, a bath: More, then the short form, which opens in the night colours (`night=1`:
    the editor's header and body are dark). At night, More hides growth and solids.
- **Undo at night is a footer row**, in the same place as "Day look", so nothing moves: 6 s, then "Day look" again.
- **One light haptic per log** (`hapticLog`: Android `CONFIRM`, iOS light impact). Never a sound.
- **Turning it on:**
  - by hand: a **Night** button in the Baby header;
  - by itself: between 22:00 and 06:00 on the family's wall clock, once per night (after "Day look" or back, it
    stays in the day look until the next night);
  - decided by the pure `shouldShowNightLook({ now, tz, prefs, onDuty })` in `core/time/nightLook.ts`. `onDuty` is
    `null` until Night shifts (Phase 12); `prefs.window` can be changed or turned off once Settings has it (D12).
- **Leaving never stops a timer.** "Day look" and Android back only go back; Android back closes an open sheet
  first.
- **Accessibility:**
  - labels such as "Start feed, Right side, next side";
  - after a log, screen readers hear "Breastfeed started. Undo available." (`announce`, once; the toast's live
    region is off when the screen announces);
  - from 130% text the tiles sit one per row.
- **D8 suggestion (a): the earliest stop wins, and the other phone says so.**
  - Migration `0019_care_stopped_by.sql`: `care_events.stopped_by` (the user, set null when the account goes).
    The server's care rule now stamps who stopped a timer:
    - a stop arriving later than one already kept keeps the earlier end and its stopper;
    - an earlier stop arriving last wins, with its stopper;
    - resuming clears it; an edit keeps it.
  - The app writes `stopped_by` with every stop and clears it on Undo or resume. It remembers which timers this
    phone stopped (in memory). When one comes back stopped by the partner, the Baby screen and the night look show
    "Sleep · Alex stopped it at 7:52 PM" for 30 minutes. Calm, not a warning.
- **D8 suggestion (b): Undo floats over the content.**
  - New kit pieces: `useUndoOffers` (one offer per screen, 6 s, with the announcement), `UndoOfferProvider` /
    `useUndoOffer`, and a `Screen` / `ModuleScreen` `overlay`.
  - The Baby screen and Today draw the toast over their content. The cards inside (the quick log, running timers,
    chores, "asked" tasks) hand their Undo to it, so the screen never moves when an offer comes or goes. Outside
    such a screen, the cards still draw their own line.
  - `UndoToast` can show a message with no Undo button (`onUndo` optional).
- **Night palette:** `primary` is now the night terracotta (`#E9A27F`, text `#0E0C08`, from the design's `.t-n`),
  so the big night actions are warm, not green. Sheets follow the night look (their portal is wrapped in
  `NightTheme`).
- Strings: `infant.night.*` and `common.undoAvailable` in `en.json`.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **1064 tests**, all 6 time zones.
- pgTAP: `supabase/tests/100-care-stopped-by.sql` (12 assertions: who stops, a later stop keeps the earlier one and
  its stopper, an earlier stop arriving last wins, resume clears, edits keep, the foreign key sets null). The whole
  suite: 236 assertions in 12 files, PASS (local stack).
- New and changed tests:
  - `core/time/__tests__/nightLook.test.ts`: the window edges in Bucharest, UTC, Kolkata (+5:30) and Auckland; both
    DST nights in New York and London's October night (01:30 twice is night both times); the duty override; the
    window off; a window inside one day; from = to; a property that a crossing window is the complement of the same
    window turned round;
  - `infant/__tests__/night.test.ts`: "2 h 04", opening once per night, a hand-opened evening look doesn't count,
    the duty rule, `stoppedByOther` (only this phone's stops, only the partner's, 30 minutes, newest first);
  - `infant/__tests__/repo.test.ts`: every stop writes `stopped_by`, Undo and resume clear it, and the editor's
    "Still running" off / on;
  - `infant/__tests__/screens.test.tsx`: the night look hides the header and marks the next side; **one press
    starts a feed**, with Undo in the footer in place of "Day look"; diaper 2 presses, bottle 2; medicine 3 (nothing
    is logged before "Log a dose"); short forms open with `night=1`; Switch and Stop in the running strip; leaving
    writes nothing; one press stops a sleep as this parent; the "stopped it" line; the Night button; opening by
    itself at 03:00 and not again the same night;
  - `ui/__tests__/kit.test.tsx`: a card inside a screen offer hands its Undo to the floating toast, announced once;
    without one, the card's own line; a toast with nothing to undo.

### On-device results (2026-12-06, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, same dev build + Metro, JS + migration)
- **Migration 0019 pushed to ourfold-dev** with the owner's OK (a dry run first showed only 0019).
- **Night button → the night look** on A: as described above, nothing white, no header or tab bar, light status
  bar, "Last feed 2 h 04 ago · 5:46 PM · bottle", Next on Right, the running sleep with a big Woke up.
- **Diaper:** the sheet is dark. **Android back** closed the sheet first, and a second back left the night look
  with the sleep **still running** (2:06:08 on the day Baby screen, header and tab bar back in day colours).
- **Diaper → Wet** (2 taps): "Diaper · Wet logged · Undo" in the footer, where "Day look" was; the tiles didn't
  move. B showed "1 wet" moments later.
- **Both parents stop:** A offline (airplane mode); B tapped Stop on the sleep; 6 s later A tapped Woke up; A back
  online. The server kept B's earlier stop, and A showed **"Sleep · Alex stopped it at 7:52 PM"**.
- **03:00:** with A offline, its clock set to 03:00 (Android Date & time settings; this image has no root), the
  app restarted and Baby opened **straight into the night look**. The clock and network were set back to automatic
  afterwards (19:56 again).
- **More at night:** a dark sheet with temperature, pumping, note, bath. Temperature opened a **dark form, header
  included**. Back returned to the night look without the header; back again to the day Baby screen.
- **Today's floating Undo:** ticking a chore showed the toast over the content (nothing moved); Undo unticked it.
- Not checked on device: the haptic (adb can't feel it), TalkBack's announcement (unit-tested), the one-column
  tiles at 130%+ text.
- Test entries stay in the dev family (a wet diaper, the stopped sleep). Dev-only red PowerSync logs appeared while
  A was offline; that's expected in a dev build.

### Deviations
- **The running view is a strip in the night look**, not a separate full-screen run view: elapsed time, Switch and
  Stop are big (56 pt) and the tiles stay below. While a sleep runs, "Woke up" appears in the strip and as a tile
  (both stop it).
- **The night palette's `primary` changed** from green to the night terracotta (design `.t-n`). It only affects
  night colours (Today at night, the night look).
- **Today and the chores cards now use the floating toast** (part of suggestion b), not only the Baby screen.
- **"I stopped it" is remembered in memory**, per app session: after an app restart, the "stopped it" line no
  longer shows for older stops.
- **No Settings for the night window until D12**; 22:00–06:00 is the default constant.
- **The "On duty" bar is hidden until Phase 12** (Night shifts), and so is "Saved here, will sync" at night (G10).
- **Medicine stays 3 taps** with "Log a dose", the approved exception.

### Owner's steps (Android; iPhone paused)
- None needed: the migration is already on ourfold-dev, and there's no new dependency or dev build (JS only).
- Optional, on your phone: tap **Night** on the Baby tab, start a feed with one tap, tap Undo in the footer, then
  press back and check the timer still runs. After 22:00, the Baby tab should open in the night look by itself.
- iPhone checks: paused (no Apple Developer account).

### Open questions
- **Remember "I stopped it" across restarts?** Today it's in memory, which covers the 30-minute window unless the
  app is closed. A small local table would keep it. Proposed: not needed now.
- **"Woke up" twice while a sleep runs** (strip and tile): keep both (big targets, same action), or show only the
  strip's? Proposed: keep both.

### Checklist (H)
- [x] Gate was ✅ before starting (D8 approved)
- [x] Only this phase's tasks (plus the two approved D8 suggestions)
- [x] `npm run verify` green; pgTAP green
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [x] Checked on two Android emulators (two people, one family), night look, both-stop race, 03:00 auto-open
- [x] Accessibility labels on new touchables (tiles, Switch, Stop, Undo, Day look, Night), announcement after a log
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D8: Baby by day (2026-12-06)

**Status:** ✅ complete, approved by the owner on 2026-12-06.

### Built (tasks 1–8)
- **The Baby screen** (`InfantScreen.tsx`) is on `ModuleScreen`: the pinned tab, or `/infant` from Home (one
  component, G13).
  - Header: the baby's name ("Ada and Ben" for twins), then "8 weeks old · Sunday, December 6".
  - Top to bottom:
    - the twins' name switch;
    - running timers in terracotta (the screen's only accent);
    - the summary card: since feed (with the side or bottle), next side, wet · dirty today, then the existing
      lines in short form;
    - the quick log;
    - today's log;
    - links to History · Charts · Growth · Medicine.
  - `ModuleScreen.back` is now optional (see Deviations).
- **A start ends the other timer** (`repo.startTimer(…, end)`, `undoStart`):
  - a feed start stops that baby's running sleep, and a sleep start stops the running feeds, in **one write
    transaction**;
  - the toast reads "Breastfeed started · sleep stopped";
  - **one Undo** removes the new timer and resumes the stopped one with its old data, also in one transaction.
- **The quick log grid**: Left, Right, Bottle, Sleep / Woke up, Diaper, More, with icons. The suggested side says
  "Next side".
  - **Bottle in 2 taps**: Bottle opens a sheet with last time's amount and milk ("120 · ml · same as last time"),
    − and + in 10 ml steps (10–1000), and "Save 120 ml". It reads the last bottle from the log, so there's no
    schema change. The first bottle ever opens the full form, so Ourfold never suggests an amount (G11).
  - **More** (sheet):
    - the baby's medicines, each with "Next from 4:00 PM" or "Last 10:00 AM", which log again with the same
      details;
    - "Add a medicine";
    - temperature, pumping, note, bath, solids, weight or length.
- **"Still going?"**:
  - a running feed of 2 h or more, or a sleep of 14 h or more, shows "Still going? Stop it at…" with a time field
    (default now) and "Stop at 06:10";
  - the stop is the latest such wall time after the start and not after now (across midnight and DST changes);
  - the limits are app constants (`STILL_GOING_AFTER_MS`), not advice.
- **Born early** (due − birth > 21 days): `formatChildAge` in `core/time` writes "10 weeks · 6 weeks corrected", or
  "3 weeks · 3 weeks until due date" before the due date; from age 2, the age alone.
- **Medicine before the interval**:
  - a calm line in the editor: "Your interval allows the next dose from 4:00 PM. You can still log it." Saving
    still works, with no red;
  - the same wording in the summary and on the new **Medicine screen** (`/infant/medicine`): each medicine's last
    dose and interval, tapping logs it again (`/infant/entry/new?from=<id>`, prefilled, note cleared), plus
    "Add a medicine" and a footer saying the name, dose and interval come from the parent.
- **Twins**:
  - a big name switch (segmented control);
  - "Log for both" covers diapers, bottles and sleep;
  - feeds stay with the baby shown, so two can run at once.
- **Restyled with the kit, no logic change:**
  - History: overline day headers, an icon per row, "Add earlier" in the header;
  - Growth: rows in a grouped list;
  - the measurement editor: fields in a card;
  - the entry editor: What / When / Details cards.
- **Today's log**: today's entries (up to 8), each with time, icon, "what · details" and who logged it. Tapping
  one opens its editor.
- Strings: the five that D8 stopped using are removed. "Today: 1 feed" is now singular (it said "1 feeds" before
  D8, and this screen shows it).
- Hidden until later phases (G10): the Notes slot (D10) and the "Night" button (D9).

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **1010 tests**, all 6 time zones.
- New and changed tests:
  - `core/time/__tests__/format.test.ts`: `formatChildAge`, including exactly 3 weeks early, before the due date, age 2,
    and not born yet;
  - `infant/__tests__/repo.test.ts`: a start stops the other timer in the same transaction, and one Undo restores
    both in one transaction (the transactions are counted); nothing stops when no timer started;
  - `infant/__tests__/logic.test.ts`:
    - still going at 2 h and 14 h, only while running;
    - the stop time across midnight, at now, before the start, and on the October DST night;
    - the last bottle;
    - the 10 ml step and its limits;
  - `infant/__tests__/screens.test.tsx`:
    - sleep then feed (one Undo restores both) and feed then sleep;
    - Bottle → Save logs last time's amount and milk in 2 taps, and − / + step 10 ml;
    - twins: a feed per baby, sleep for both, the name switch;
    - "Still going?" after 14 h, with the stop at the chosen time, and not before;
    - today's log and its empty line;
    - More (medicines, log again, other entries);
    - the born-early header;
    - the Medicine screen;
    - the editor: log again with the calm line, and no line once the interval has passed;
    - the panel links.

### On-device results (2026-12-06, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, same dev build + Metro, JS only)
- **Sleep, then a feed:** on A's Baby tab, Sleep, then Left. The sleep stopped and the feed ran, with the toast
  "Breastfeed started · sleep stopped". One **Undo**: the feed went and the sleep ran on from its first start
  (0:17 a moment later).
- **Bottle → Save:**
  - the first bottle went through the form (120 ml breast milk);
  - then **Bottle, Save** logged "Bottle · 120 ml Breast milk" again in 2 taps, with the sheet showing "same as
    last time".
- **B** saw the restored sleep running and all four feeds on Today (sync).
- **Dark mode and 200% text:** everything readable. The four links broke mid-word ("Histor y"), so they now sit
  two per row from 130% text. Checked again after the fix.
- **Android back** on the Bottle sheet closes the sheet and stays on Baby; nothing is logged.
- The test entries stay in the dev family. A sleep for Lisa is still running on the emulators.

### Deviations
- **"Sam stopped it at 03:21" isn't built.** It needs a `stopped_by` column (a migration). Also, two phones that
  stop the same timer while offline each write `ended_at`, and the last sync wins, not the earliest stop. Each
  phone's own stop works, and the stop button only shows while the timer runs on that phone. See Open questions.
- **Diaper stays inline** (Wet / Dirty / Wet + dirty under the grid), not a sheet: still 2 taps.
- **From Home, the Baby screen keeps the app's header with Back** (the module stack's header); `ModuleScreen` shows
  no second back button there.
- **The Medicine screen and "log again"** were added for the design's Medicine link. They reuse the entry editor;
  there's no new table.
- **Medicine is 3 taps** (More → medicine → Save), as the owner approved in the redesign.
- **Today's log shows at most 8** entries; History has the rest.
- **"Next side" during a running feed** already points to the other side.

### Owner's steps (Android; iPhone paused)
- None. JS only: no migration, no new dependency, no new dev build.
- Optional: on your phone, start a sleep, then a feed, and tap Undo; then Bottle → Save.
- iPhone checks: paused (no Apple Developer account).

### Open questions
- **"Sam stopped it at 03:21"**: add a `stopped_by` column and keep the earliest stop when both phones stop a
  timer (a migration and a small server rule)? Proposed: in D9 (night look), where it matters most.
- **The Undo bar moves the screen**: when it appears or leaves (after 6 s), the content below shifts by one row.
  On the emulator, a tap on Undo just as it left opened the Today log entry beneath it (nothing was changed).
  Float the bar over the content instead (a kit change, all Undo bars)? Proposed: yes, in D9.

### Checklist (H)
- [x] Gate was ✅ before starting (D7 approved)
- [x] Only this phase's tasks
- [x] `npm run verify` green
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [x] Checked on two Android emulators (two people, one family), light, dark and 200% text
- [x] Accessibility labels on new touchables (grid, Bottle −/+, links, today's log, "Stop at")
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D7: Calendar data (2026-12-06)

**Status:** ✅ complete, approved by the owner on 2026-12-06.

### Built (tasks 1–7)
- **Migration `0018_calendar_tasks.sql`** (pushed to ourfold-dev with the owner's OK):
  - `chores` gains:
    - `assigned_by` (who gave it; a trigger rejects anyone but the signed-in user, 42501);
    - `reminders` (jsonb, at most two, checked by `private.valid_reminders`);
    - `notify_when_done`, `notify_if_not_done_by` (HH:mm);
    - `due_time` (see Deviations);
    - `child_id` (a foreign key to the family's children; deleting the child clears it).
  - `calendar_events` gains `whole_family` and `reminders`.
    - Events with no attendees get `whole_family = true`.
    - `reminder_minutes` is copied into `reminders` where a kind says the same thing:
      - 0 → at the time;
      - 60 → 1 hour before;
      - all-day 09:00 → morning of;
      - 10 or 30 minutes earlier the same day → a set time.
    - The old column stays readable for one release.
  - RLS is per row, so it covers the new columns unchanged. Sync Streams select `*`, so nothing changed there.
  - Client schemas: booleans as INTEGER, JSON as TEXT; `JSON_TEXT_COLUMNS` lists the new jsonb columns, and the
    guard test now also reads `alter table … add column … jsonb`.
- **Reminders** (`src/core/notifications/reminders.ts`, `ReminderPicker.tsx`):
  - kinds: morning of (09:00), 1 hour before, at the time, at a set time;
  - a zod schema; bad JSON is logged ("reminders: not JSON" / "reminders: invalid") and skipped;
  - one picker for tasks and events: up to two, with a time field for "at a set time". "1 hour before" and "at the
    time" need a time on the item.
- **Only the doer's phone** (`chores/logic/reminders.ts`):
  - a task given to someone reminds only that person's phone;
  - an Anyone task reminds both phones;
  - ticking an occurrence drops its reminders. Each phone re-plans when the chores tables change (a 5 s throttled
    `db.onChange` in `useNotifications`), so the first tick cancels the other phone's reminder once it syncs;
  - reminders are planned 14 days ahead for repeating tasks.
- **Quiet nights** (`plan.ts`, `quietNightShift`): a reminder that isn't urgent and falls between 22:00 and 07:00
  moves to 07:00 that morning, in the family's time zone (DST-safe). Baby tasks are urgent, so they fire at night;
  an Anyone baby task goes to both phones until Phase 12.
- **Task editor** (`ChoreEditorScreen.tsx`):
  - "For": each person or Anyone;
  - "About": no child or a child (children are attached, never doers);
  - "Due by a set time" with a time;
  - up to two reminders, with a caption saying whose phone gets them;
  - when you give a task to someone else: "Tell me when it's done" and "If it's not done by a set time, tell me";
  - `assigned_by` is set on save (and when the person changes, also from "Assign").
- **Event editor:** "For" with "Whole family", and the new reminder picker. An old reminder that couldn't be copied
  ("1 day before") is shown as a note and still fires until it's replaced.
- **Partner messages, in the app only** (no fake notifications):
  - the doer sees a tier-2 card **"Alina asked you"** with the task until its first tick (it then leaves "For you
    today" alone, so it isn't listed twice);
  - the creator sees a tier-4 card **"Your asks"**: "Alex finished Buy nappies" (when "tell me when it's done" is
    on) and "Buy nappies isn't done yet" after the set time.
- **Baby tasks:** a task about a child shows on the calendar as a baby item with a checkbox (`kind: 'baby'`).
- **Daily baby summary** in the Day view: "6 feeds · 5 diapers" per child per day, from the infant module, at the
  top of the day; not in Month, List or the strip dots.
- **Tasks with a time** show at their time on the calendar, with "by 6:00 PM · Alex · asked by Alina".

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **983 tests**, all 6 time zones.
- pgTAP green: **224 assertions** in 11 files; new `090-calendar-tasks.sql` (24): defaults, reminder shapes,
  the `assigned_by` trigger, the child foreign key, RLS, events.
- A rolled-back local check of the reminder copy (each mapping, and "1 day before" left alone).
- New and changed tests:
  - `core/notifications/__tests__/reminders.test.ts`: parsing (bad JSON and bad shapes logged and skipped), fire
    times, quiet nights (23:30 → 07:00, 06:59, 07:00, urgent, both DST changes), a property test.
  - `chores/__tests__/reminders.test.ts`: doer only (table), the Anyone close-out, baby tasks urgent, a property
    test, "asked" and the creator's lines.
  - `infant/__tests__/calendarSummary.test.ts`: per local day and child.
  - Chores repo and screens tests (`assigned_by`, the editor's new fields), calendar edit/occurrences/repo/screens
    tests (Whole family, reminders, the old-reminder note), `syncedTables.test.ts`.

### On-device results (2026-12-06, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, same dev build + Metro, JS only)
- **"1 hour before" on the doer's phone only:** A made "Buy nappies", for Alex, due today by 15:30, "1 hour
  before", with both "tell me" switches on. B scheduled one alarm at **14:30** and A none (`dumpsys alarm`).
  - B showed **"Buy nappies · Due by 3:30 PM"** at 14:32 (B has no exact-alarm permission, so Android may fire up to
    about 2 minutes late, ADR 008); A showed nothing.
  - B's Today had **"Alina asked you · Buy nappies · today by 3:30 PM"** at the top. B ticked it there; the task
    moved to "For you today" as done, and A's Today showed **"Your asks · Alex finished Buy
    nappies"** (tier 4, under the baby card).
- **Quiet nights:** A made "Night reminder check" for herself, today, reminder at a set time **23:30**. A scheduled
  it for **07:00 on Dec 7** (`dumpsys alarm`).
- Both stay in the dev family as test data.

### Deviations
- **`chores.due_time` added** (not in the task list): "1 hour before" and "at the time" need a time on the task,
  and the design shows "by 18:00".
- **Not copied:** "1 day before" and "the evening before" have no reminder kind. They stay in `reminder_minutes`,
  still fire, and the event editor says so until they're replaced.
- **"diapers", not "nappies"**: the app's existing word.
- **Baby tasks are always urgent** (they fire at night), as the design's 02:00 medicine example needs.
- **"Asked you" card:** shows until the task's first tick; "For you today" leaves those tasks out.
- **Creator lines** read the last 7 days of completions and show today's.
- **Quiet nights can move a reminder past an early event** (a 06:30 event's "1 hour before" fires at 07:00).
- **A copied "set time" reminder** uses the event's own planned time; on a phone in another time zone it fires at
  that wall time in the viewer's zone.
- **`whole_family`** is derived from "no attendees" in the editor (choosing "Whole family" clears the people).
- **Partner messages are in the app only** until D16 (push).

### Owner's steps (Android; iPhone paused)
- None. The migration is already on ourfold-dev (pushed with your OK). JS only, no new dev build.
- Optional: give your partner a task with "1 hour before" and check that only their phone rings.
- iPhone checks: paused (no Apple Developer account).

### Open questions
- D6 asked about a "Mine" chip in the calendar filter: not added. Still wanted?
- Should the "Asked you" card also leave when the task is ticked by the other parent (now: on any first tick)?
  Proposed: keep as is.

### Checklist (H)
- [x] Gate was ✅ before starting (D6 approved)
- [x] Only this phase's tasks
- [x] `npm run verify` green; pgTAP green; migration pushed to dev with the owner's OK
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [x] Checked on two Android emulators (two people, one family)
- [x] Accessibility labels on new touchables (chips, switches, reminder picker, task checkboxes)
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D6: Calendar look (2026-12-06)

**Status:** ✅ complete, approved by the owner on 2026-12-06.

### Built (tasks 1–5)
- **Three views on phones: Day, Month and List** (`calendarStore.ts`: `'day' | 'month' | 'list'`, opens on Day).
  - **The 7-column Week view is deleted** on phones (its timeline code, the "Week" string and its test).
  - **Day** (`DayView.tsx`):
    - the week strip on top (`WeekStrip.tsx`): Monday to Sunday, the shown day filled olive, today ringed in olive,
      up to three dots in member colours; tapping a day shows it;
    - then the day's all-day events (a soft band), baby items, and **"To do"** with "N open" / "All done";
    - then the timeline of timed events (`@howljs/calendar-kit`, one day at a time; swiping moves a day).
  - **Month** (`MonthView.tsx`): react-native-calendars with one dot per member colour, today filled in olive, a
    legend that puts an initial and a name to each colour ("Whole family" with the two-circles mark), and the hint
    "Dots show whose things are on each day. Tap a day to open it." Tapping a day opens it in the Day view.
  - **List** (`ListView.tsx`, was `AgendaView.tsx`): "Coming up", the next 30 days that have something on them,
    each item in its shape.
- **Item shapes** (`shapes.tsx`, `who.tsx`):
  - event = a bar in the member's colour (a solid stripe on a soft fill of the same colour), with title and who;
  - task = a row with a checkbox; ticking it on the calendar completes that occurrence, with Undo;
  - baby item = a rounded chip with the baby glyph;
  - every item carries avatars (initials) or names ("Alex and Sam"); "Whole family" (events) and "anyone" (tasks)
    use the two-circles mark (`FamilyMark` in `src/ui`, from the app icon's colours).
- **The item contract** (`CalendarItem` in `src/core/modules/types.ts`, TypeScript only, no data change):
  `kind` ('event' | 'task' | 'baby'), `done`, `setDone`, and `overdueSince`.
  - Calendar events say `kind: 'event'`.
  - Chores now come as tasks with `done` and `setDone`. Chores overdue today (the chores module's own rule, the
    same as on Today) come with `overdueSince`, even from before the visible range, so the calendar lists them
    first under today's "To do", as "Overdue since Mon" in terracotta.
- **Filter chips in one scrolling row** (`FilterBar.tsx`): Whose (each member with their avatar, and **Anyone**
  with the two-circles mark) and Show (Events, Chores; later sources join by themselves).
- **Header:** "Calendar" with a line under it (the shown day in Day, "Coming up" in List), "Today", and an olive
  round "+" for a new event on the shown day.
- **Event editor restyled with the kit:** the fields sit in cards (When · Who's going · Details · Reminder) under
  small labels; "This event / All events" is kept, in its own card at the top. No field or behaviour changed.
- **Colours:** today is olive everywhere (strip, month, the timeline's now line). Nothing is terracotta except an
  overdue task.
- **One members query per screen** (`MemberDirectoryProvider` in `members.ts`): found on the phones, see below.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **918 tests**, all 6 time zones.
- New and changed tests:
  - Calendar `screens.test.tsx`:
    - Day: the strip (selected, "today" label), all-day rows, "To do" with "2 open" and "Any time · Sam", timed
      events only on the timeline, tapping an event, an empty slot starting a new event;
    - today lists an overdue task first, in terracotta, and other days don't;
    - ticking a task calls the source's `setDone(true)`, shows "“Bins” done", and Undo calls `setDone(false)`;
    - a strip day, a swipe and "Today" move the shown day; "+" uses it;
    - Month: the legend and hint; tapping a day opens it in the Day view;
    - filters: a person, "Anyone", and a source;
    - List: day labels, "Alex and Sam", times, opening an item; the empty state;
    - only Day, Month and List (no Week); the ranges each view loads.
  - `display.test.ts`: `kind: 'event'` on calendar items, and the Anyone filter (see Deviations).
  - Chores `screens.test.tsx`: the calendar source gives tasks with `done`, `setDone` (which writes the
    completion) and `overdueSince`, also for an overdue day before the range.

### On-device results (2026-12-06, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, same dev build + Metro, JS only)
- **Day view on both phones:** strip with member-colour dots, "To do · 1 open · Bins · Any time · Alex" with
  Alex's avatar, then the timeline with the olive now line.
  - **Found and fixed:** at first the filter row stretched to fill the screen and pushed the timeline off it (a
    horizontal ScrollView grows in a screen that doesn't scroll). It now takes only its own height.
- **Time zones (Phase 6 check):** A made "Zone check", daily, 15:00–16:00, for Alina, from a tap on the 15:00 slot
  (the editor opened at 3:00 PM). B was set to **America/New_York**: the event showed at **08:00–09:00** on B, and
  its editor said "Planned in Europe/Bucharest. Times are shown in your time zone (America/New_York)."
- **Recurrence (Phase 6 check):** on B, "This event" renamed only Sunday's occurrence to "Zone check moved".
  Monday still showed "Zone check" at 08:00 on B, and A showed "Zone check moved" on Sunday at 15:00 and "Zone
  check" on the other days.
- **Month on A:** today filled olive, a pink dot every day from the 7th, legend "Alina · Alex · Whole family".
  Tapping the 13th opened Sunday, December 13 in the Day view.
  - **Found and fixed:** the legend cut "Whole family" to "Whole". Its entries no longer shrink.
- **List on A:** days with their items.
  - **Found and fixed:** "3:00 PM" wrapped in the time column (now wide enough for 12-hour times).
  - **Found and fixed:** some rows showed a name that didn't match their avatar ("Whole family" next to Alina's
    avatar): every row, name and avatar ran its own members query, and they arrived at different times. The screen
    now reads the members once and shares them.
  - **Found and fixed:** the timeline's hour lines showed through the event fill; it is now a solid blend.
- **Ticking from the calendar on B:** Bins → ticked, "Done · Alex", "All done", "“Bins” done · Undo" toast;
  unticked again from the calendar ("1 open").
- Afterwards B went back to Europe/Bucharest with automatic time zone. The "Zone check" series stays in the dev
  family as test data.

### Deviations
- **Week view deleted on phones**, as the task says.
- **"Anyone" filter changes behaviour (G2):** before, whole-family items stayed under any member filter. Now a
  person's chip shows their things, and whole-family / anyone items show with the "Anyone" chip (as in the
  design). `display.test.ts` changed for this.
- **Tapping a month day opens it in the Day view** (the design), instead of the old list of that day under the
  grid.
- **The Day view keeps the timeline** (the plan's calendar-kit) and lists all-day items and tasks above it, in a
  part capped at 30% of the screen that scrolls on its own, so the timeline keeps most of the screen. The kit's own
  day bar is not used (the week strip replaces it).
- **No baby items yet:** the baby chip exists, but no module gives baby items until D7 (G10).
- **Not shown (no data yet, G10):** the design's "Done by X" (the calendar doesn't know who completed a chore),
  "Mine" and "Family" chips (Whose has each person and Anyone), and the " · baby" suffix on events about a child.
- **The two-circles mark uses the logo's terracotta** (`brandMark` in tokens). It's the logo, so it isn't an
  accent (G3).
- **Header line in Month:** none; the grid already shows the month and year.

### Owner's steps (Android; iPhone paused)
- None. JS only, no new dev build and no migration.
- Optional: open the Calendar and try Day, Month (tap a day) and List, and tick a chore from the Day view.
- iPhone checks: paused (no Apple Developer account).

### Open questions
- The design's Whose row also has "Mine" and "Family". Add "Mine" (a shortcut for your own chip) in D7 with the
  other calendar data changes (proposed), or not at all?
- Unticking a task on the calendar gives no Undo (only ticking does, as on Today). Keep it that way (proposed)?

### Checklist (H)
- [x] Gate was ✅ before starting (D3 and D4 approved)
- [x] Only this phase's tasks; no data or recurrence logic changed
- [x] `npm run verify` green; no SQL or migration changed
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [x] Checked on two Android emulators (two people, one family), including Europe/Bucharest → America/New_York
- [x] Accessibility labels on new touchables (strip days, chips, "+", task checkboxes, rows); a member colour
      always comes with an initial or a name
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D5: Today (2026-12-05)

**Status:** ✅ complete, approved by the owner on 2026-12-06.

### Built (tasks 1–8)
- **Day parts** (`src/core/time/dayPart.ts`):
  - `dayPart(instant, tz)` returns morning (06–11), day (11–18), evening (18–22) or night (22–06), from the wall
    clock in the family's time zone.
  - `isSundayEvening(instant, tz)` is true on Sunday from 17:00 to 21:00.
  - `formatDayHeading(date)` gives the header's date line ("Saturday, December 5").
  - `useDayPart(tz)` in `src/core/modules/useNow.ts` ticks once a minute while Today is visible (G6).
- **Ranking in five tiers** (`src/core/modules/surfaces.ts`):
  - A widget's `priority` / `usePriority` now returns `{ tier: 1–5, soonest? }` or null.
  - Cards sort by tier, then the soonest moment (a card with one goes first), then registry order, then widget
    order. A rank that throws or isn't a tier 1–5 hides the card.
  - Still 6 cards, then "Show N more" / "Show less".
  - `todayView(plan, part)` decides what shows: the day feed; the night cards; or the calm night. It also reports
    whether Today is quiet and how many cards there are for the plan line.
  - Widgets say what they do at night: `night: 'always'` (Baby's running timer and quick log) or `'calm'`
    (Calendar's Next up, shown as the first thing tomorrow).
- **Widgets moved to tiers:**
  - Running timer → 1 (live).
  - Chores now has two cards, **"For you today"** and **"For anyone"**:
    - your own overdue chore → 2;
    - your own due today → 2 from 11:00, 3 in the morning;
    - Anyone's → 4;
    - a card whose chores are all done → 4 for the rest of the day.
    - Your partner's own chores are not on your Today.
  - Next up → 3 when a timed event starts within 3 hours, else 4, with its start as `soonest`.
  - Baby summary (quick log) → 3.
- **Header:**
  - "Good morning/afternoon/evening, Alex" (plain "Good morning" without a name); "Tonight" at night.
  - The date line.
  - The terracotta "+" circle that opens the Quick-Log sheet.
  - In the morning, the plan line "3 things today, 2 for you" ("none for you" when nothing is tier 2).
- **Quiet state:** when no card is tier 1 or 2, a `QuietCard` "Nothing needs you right now · Enjoy the quiet."
  sits above the remaining cards, so the next thing still shows.
- **Night (22:00–06:00):**
  - Today, and the tab bar while Today is open, use the night colours (G5).
  - With Baby on, only the running timer and the baby's quick log show, on both phones (on-duty is Phase 12).
  - Without night cards, Today shows "Nothing needs you tonight" plus Next up.
- **Card rules:**
  - Chores cards have a title, a "why now" line ("1 overdue · first to tick closes it", "All done for today"),
    one action ("Open chores"), and ticks on the card with an inline Undo ("“Water plants” done · Undo", 6 s).
  - New `useInlineUndo` in `src/ui`: the Undo line sits inside the card, so it doesn't scroll away from it.
- **States:**
  - First sync: "Getting your family’s things…".
  - Offline: "Saved on this phone. It will sync when you’re back online."
  - When a module is switched off while Today is open, its cards fade out where they were, and one line says
    "Alina turned off Chores." (`FadeView` in `src/ui`, plus `useShownCards` in TodayFeed).

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **914 tests** (1 skipped in the plain run, as before), all 6 time zones.
- New and changed tests:
  - `dayPart.test.ts` (31 tests):
    - every band edge;
    - Bucharest spring-forward, New York fall-back;
    - Sydney, Kiritimati, Pago Pago;
    - Sunday evening;
    - the date heading.
  - `surfaces.test.ts`:
    - the ranking table (tier, soonest, a time before none, tier beats soonest, ties, null);
    - invalid tiers;
    - the cap;
    - a property test (tiers ascending, nothing lost);
    - `todayView`: quiet, not quiet, the plan count, night, calm night, "Show N more".
  - Core `screens.test.tsx`:
    - 6 cards, "Show more" and "Show less";
    - a live hook rank;
    - greeting, date and "+";
    - the morning plan line;
    - quiet and not quiet;
    - night and calm night;
    - first-sync and offline lines, and no line while everything is in step;
    - the partner turning a module off (the card fades, then goes; one line).
  - Chores:
    - the `dueTodayRank` table and `planFor`;
    - both cards with tick and Undo;
    - your own overdue chore outranks an Anyone chore;
    - a card keeps its rank while its Undo shows, and lets go after 6 s.
  - Calendar: `nextUpRank` (within 3 hours, 3 h 01 away, all-day, nothing), and the move from tier 4 to 3 as
    time passes.
  - Infant: the running card is tier 1 only while a timer runs; the baby card is tier 3.
  - `tabs.test.tsx`: the tab bar takes the night colours on Today at night, and only there.

### On-device results (2026-12-05, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, same dev build + Metro, JS only)
- **Evening, nothing urgent:** both phones showed "Good evening, Alina/Alex", "Saturday, December 5", the
  terracotta "+", "Nothing needs you right now · Enjoy the quiet." and the baby card.
- **Running feed first on both phones:** A tapped Feed right. "Running now · Breastfeed · Lisa" became the first
  card on A and on B, and the quiet card went away.
- **Your overdue chore outranks Anyone's:** B added "Hoover" (Alex, due yesterday) and "Water plants" (Anyone, due
  yesterday).
  - B's Today read: Running now → **For you today** "1 overdue · Hoover" → Lisa → **For anyone** "1 overdue · first
    to tick closes it · Water plants".
  - A's Today had no "For you today" (Hoover is Alex's), with For anyone last.
- **Found on device and fixed:** ticking Hoover, B's last overdue one-off chore, took the whole card off Today,
  and its Undo with it: a done past-due chore leaves the day's plan, so the card ranked itself away.
  - Fix: while a tick's Undo is offered, the card keeps the rank it had (`todayHold.ts`, with tests).
  - Re-checked: ticking Water plants left "For anyone · All done for today · “Water plants” done · Undo" in place.
    After 6 s the card faded out.
- **Night at 23:00:** the emulators can't change their clock (production images, no root), so both were set to
  Asia/Tehran (UTC+3:30, 23:05 local).
  - Both phones showed **"Tonight"** on the night colours, with only Running now and the baby's quick log; the
    chores cards were hidden.
  - The tab bar was still white at night. **Fixed:** it now takes the night colours while Today is open.
    Re-checked: dark on Today; switching to Home brings back the day screen and bar.
- Afterwards the feed was stopped and both phones went back to Europe/Bucharest with automatic time and time zone.
  The two test chores are done and stay in the dev family.

### Deviations
- **Header title:** the design's greeting ("Good evening, Alex") instead of the plan's "Today", and "Tonight" at
  night. The date line is below it.
- **Chores have a day but no time:** the plan's "due within 2 h → tier 2" can't apply. Your own chore due today is
  tier 2 from 11:00 and tier 3 in the morning; overdue is always tier 2.
- **Two chores cards** ("For you today", "For anyone") instead of one "chores due today" card, so yours rank
  above Anyone's. Your partner's own chores stay off your Today, as in the design.
- **A card whose chores are all done stays at tier 4 for the day**, and keeps its rank while Undo shows. That
  way Undo is always reachable.
- **"For you" in the plan line counts tier-2 cards** (cards, not chores).
- **The quiet card leaves out the design's "Alex has nothing overdue either":** Today doesn't read the partner's
  chores yet.
- **Calm night:** "Nothing needs you tonight" plus Next up as the first thing tomorrow. No on/off-duty text until
  Phase 12.
- **Fades:** React Native's own `Animated` (native driver), not Reanimated. Reanimated's layout animations need
  worklets, which can't start in Jest, and its Jest mocks broke gesture-handler and bottom-sheet tests. Only a
  module going off fades a card out; cards that only move or drop past the sixth go at once.
- **Tab bar at night:** the plan only asks for Today, but a white bar under a dark Today breaks G5. It takes the
  night colours only while Today is open. `NightTheme` gained `on={false}` so the tree doesn't remount.
- **`QuietCard`'s body is optional** (the calm night has a title only).
- **Not built (later phases, G10):**
  - the Sunday-evening card (`isSundayEvening` exists; week-ahead and Fair Share are Phase 13);
  - "Move to tomorrow" in the evening;
  - the on-duty phone (Phase 12).

### Owner's steps (Android; iPhone paused)
- None. JS only, no new dev build and no migration.
- Optional: open Today in the morning to see the plan line, and after 22:00 to see the night Today.
- iPhone checks: paused (no Apple Developer account).

### Open questions
- At night, should Calendar's "Next up" also show under the baby's quick log (proposed: no, keep the night to one
  thing), or only on the calm night as now? **Owner (2026-12-06): agreed, keep the night to one thing.**
- Several terracotta lines can show at once: the "+", and each card with something overdue. G3 allows terracotta
  for overdue, but the design keeps one terracotta thing per screen. Keep overdue lines terracotta (proposed), or
  make them olive when a live timer is on screen? **Owner (2026-12-06): agreed, keep them
  terracotta.**

### Checklist (H)
- [x] Gate was ✅ before starting (D4 approved)
- [x] Only this phase's tasks; nothing from a later phase
- [x] `npm run verify` green; no SQL or migration changed
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [x] Checked on two Android emulators (two people, one family), by day and at night
- [x] Accessibility labels on new touchables ("+", ticks, Undo, Show more); the Undo line is a live region
- [x] `usePriority` hooks run unconditionally, each in its own collector component
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D4: Navigation shell (2026-12-05)

**Status:** ✅ complete, approved by the owner on 2026-12-05.

### Built (tasks 1–11)
- **Tabs** (`src/core/modules/shell/AppTabs.tsx`, ADR 010):
  - The bar reads `Home · Calendar · Today · [one pinned module] · Settings`.
  - Every tab is always declared in a fixed order (`home`, `calendar`, `today`, `baby`, `chores`, `lists`,
    `settings`).
  - A module tab is hidden with `href: null` unless this person pinned it **and** it's on.
  - The app opens on Today (`unstable_settings.anchor`). Screens draw their own `ScreenHeader`.
- **Track and Family tabs gone.**
  - `track.tsx`, `TrackHub` and `TrackScreen` are deleted, along with their tests and the `trackHub` /
    `planTrackHub` / `showHomeTab` code.
  - `family.tsx` became `settings.tsx`: the Family screen under the title "Settings", with the sync badge in its
    header.
- **Types:**
  - The manifest adds `homeRow { order, useLine(ctx) }` and `tab { pinnable: true, route }`.
  - `ModuleId` adds `chores` and `lists`.
  - `household` is now only a legacy id.
- **Household split** into `src/modules/chores` and `src/modules/lists`, with no imports between them (R11):
  - Shared helpers moved out of the module:
    - `planMove` / sort keys → `src/core/sync/order.ts`;
    - `Checkbox` and `useUndo` → `src/ui`.
  - Each module has its own schema, repo, manifest, Home line and root screen (`ChoresScreen`, `ListsScreen`).
  - The registry and `moduleTables` are updated.
  - The stack routes are `/chore/…` and `/list/…` (see Deviations).
- **Legacy enablement:** a module with no rows of its own in a scope reads the `household` rows in that scope.
  There is no migration; `prefs` and unknown ids are ignored.
- **Preferences** (`src/core/prefs/`):
  - The pin and the Home order are stored in one user-scope `module_settings` row, `module_id = 'prefs'`, with a
    deterministic id.
  - The config is read with zod; a write merges into it and keeps unknown keys.
  - `PrefsProvider` is mounted in `AppShell`; screens use `usePrefs()`.
  - Default pin: Baby while it's on.
- **Home tab** (core `HomeScreen`):
  - one row per module that's on, each with a live line and no badges:
    - Baby: "Last feed 6 h ago";
    - Chores: "1 overdue · 3 today" or "Nothing due today";
    - Lists: "Groceries · 3 to get".
  - The rows follow this person's order. The default is life stage, then Chores, Lists, then the rest.
  - The pinned row says "In your tab bar" and switches to that tab; the others push their stack screen, which has
    a back button.
  - "Edit" reorders the rows (drag, or Move up / Move down for screen readers).
  - "Add or remove modules" is always there.
  - The header shows the family's names and the adults' avatars.
- **Settings › Life stage & modules:**
  - Each module has "On" plus "In the tab bar" (pinnable modules) or "On Home and Today", and "Hide for me" stays.
  - Pinning a second module swaps out the first with "Chores replaced Baby in the tab bar · Undo" (6 s).
  - Night shifts and Fair Share don't show, because they aren't registered yet (G10).
- **Partner switches off your open tab:** you move to Home with one quiet line, "Alina turned off Chores." This
  is `useLeaveTurnedOffTab` in the tab layout.
- **Quick log "+":** removed from the global header and now sits in Today's header.
- **Presets:** "household" became Chores + Lists in every preset.
- **One root screen per module (G13):** `ModuleRootScreen` draws a large header and no back button as a tab
  root; from Home, the stack header provides the back button. Baby, Chores and Lists use it.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **850 tests** (1 skipped in the plain run, as before), all 6 time zones.
- New tests:
  - `home.test.ts`: default and saved Home order, with a property test that no row is lost or doubled; moves;
    the default pin; pinned × on × pinnable; the swap rules.
  - `prefs.test.ts`: parsing bad configs, merging, and the row write (create, merge, undelete).
  - `enablement.test.ts`: nine legacy-fallback cases, plus ignoring `prefs` and unknown ids.
  - `tabs.test.tsx`:
    - tab order and the anchor;
    - the default pin;
    - six pinned × enabled cases;
    - moving to Home when the open tab is switched off;
    - no move from another tab or on a swap.
  - Core `screens.test.tsx`:
    - Home rows, order, tag and navigation;
    - Edit with Move down;
    - "Add or remove modules";
    - the quiet line;
    - the swap toast and Undo;
    - the tab guard.
  - `registry.test.tsx`: every pinnable module has a `(tabs)` route file that the layout declares.
  - Chores and lists screen and repo tests are split by module.

### On-device results (2026-12-05, Claude via adb; A = Alina on emulator-5554, B = Alex on emulator-5556, same dev build + Metro, JS only)
- **Opens on Today** on both phones. The bar reads **Home · Calendar · Today · Baby · Settings** (default pin).
- **Legacy fallback on real data:** the family's old `household` row turned both Chores and Lists on, with no
  migration.
- **Home** on B: Baby "In your tab bar", "Last feed 6 h ago"; Chores "Nothing due today"; Lists "Groceries ·
  3 to get"; "Add or remove modules".
- **Per-person pin:** on B, "In the tab bar" for Chores showed "Chores replaced Baby in the tab bar · Undo".
  B's bar became Home · Calendar · Today · **Chores** · Settings, while A kept **Baby**.
- **Sync:**
  - A turned Chores on: B's Chores tab came back in about 5.3 s (measured with UI dumps, which add about 1 s
    each).
  - A turned Chores off while B was on the Chores tab: B moved to Home with "Alina turned off Chores." in about
    4.5 s. Chores was gone from B's Home and tab bar.
- **Deep links:**
  - `ourfold://infant` opens Baby (the stack copy, with back).
  - `ourfold://chore` while Chores is off shows "Chores is off · Turn on".
- **Found on device and fixed:** the first run moved B to Today with no quiet line. When a tab is hidden, the
  navigator falls back to its anchor before the tab's own guard can react. The move now lives in the tab layout
  and is covered by tests. Re-checked on device as above.
- Chores was switched back on afterwards. B still has Chores pinned.

### Deviations
- **Stack routes `/chore` and `/list`, not `/chores` and `/lists`:** `chores/index` would be the same URL as the
  `chores` tab. Notification and calendar links use `/chore/<id>`. Recorded in ADR 010.
- **Opening on Today uses `unstable_settings.anchor`:** the plan names `initialRouteName`, which is deprecated in
  Expo Router 58 (R2).
- **Quick log "+":** placed in Today's header now, rather than leaving Today without it until D5.
- **"Alina turned off Chores":** `module_settings` doesn't record who changed it. The name is shown only when
  the family has exactly one other adult; otherwise the line reads "Chores was turned off."
- **Undo on every pin change:** pin and unpin toasts also offer Undo, not only the swap.
- **`ListRow` has a `tag` prop** for the "In your tab bar" pill.
- **Calendar:** reads the server's legacy `household` source as Chores. The `household.choreCompleted` event name
  is kept, so the subscribers don't change.
- **Settings tab:** it's the existing Family screen with a "Settings" header. The full Settings redesign is D12.
- **Home avatars:** the header shows up to 3 adults' avatars; children appear by name only.

### Owner's steps (Android; iPhone paused)
- None. JS only, no new dev build and no migration.
- Optional: on each phone, try Settings › Life stage & modules › "In the tab bar".
- iPhone checks: paused (no Apple Developer account).

### Open questions
- Preset descriptions still name modules that aren't built yet ("night shifts", "Fair Share", "development"),
  while Settings hides them (G10). Should the descriptions drop them until their phases land? (Proposed: leave
  them as the life-stage promise; they come with D13/D14.) **Owner (2026-12-05): agreed, leave them.**
- When someone unpins on purpose (`pinned: null`), nothing is pinned until they choose again, even after Baby is
  switched off and on. Is that right? (Proposed: yes, their choice wins.) **Owner (2026-12-05):
  agreed.**

### Checklist (H)
- [x] Gate was ✅ before starting (D3 approved)
- [x] Only this phase's tasks; nothing from a later phase
- [x] `npm run verify` green; no SQL or migration changed
- [x] No raw colours or sizes outside tokens; every string in `en.json`
- [x] Checked on two Android emulators (two people, one family); light theme only (D4 adds no new colours)
- [x] Accessibility labels on new touchables (Home rows, Edit, reorder handles, pin switches)
- [x] Android back: stack copies of a module go back to Home; tab roots have no back
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D3: UI kit (2026-12-05)

**Status:** ✅ complete, approved by the owner on 2026-12-05.

### Built (tasks 1–4)
- **Tokens** (`src/ui/theme/tokens.ts`):
  - new colours in all three sets: `switchThumb`, and `inverseSurface` / `inverseText` / `inversePrimary` for
    the undo toast;
  - typography `overline` (12/16 bold, uppercase, letter-spaced) for group labels;
  - `onMemberColor` (white or ink for an initial on a member colour);
  - sizes `button` 48, `row` 52, `rowLead` 30, `rowLeadIcon` 18, `fab` 56, `avatar` 28, `emptyIcon` 56.
- **Restyled primitives:**
  - `Button`: primary is filled olive, `secondary` is an olive outline, plus `ghost` and `danger`. Radius
    `button`, min height 48.
  - `Card`: surface with a hairline border. `variant="quiet"` is primarySoft with no border, and
    `variant="live"` is accentSoft. The old shadow is gone.
  - `Switch` (new, used by `ToggleRow`): olive when on.
  - `SegmentedControl`: pill track in primarySoft, with the selected segment on surface.
  - `ChoiceChips`: one row that scrolls sideways and never wraps.
  - `TextField`: the border turns olive while focused and red with an error.
  - `Banner`: info is primarySoft; error is surface with a red border and red text.
  - `EmptyState`: optional icon in a primarySoft circle.
  - `UndoToast`: dark inverse pill with the Undo icon. It tells the Fab its height through `useUndoToastLift`.
- **New components:**
  - `GroupedList`: overline label, optional action, rounded box, hairline dividers.
  - `ListRow`: lead icon in a 30 pt tinted square (olive or terracotta), title, subline, chevron or trailing
    control. Variants `link` and `danger`.
  - `ScreenHeader`: large title, one muted line, optional "‹ Home" back.
  - `Fab`: circle at the bottom right; it moves up while an UndoToast shows.
  - `OptionCard` (radio card), `Timeline` (dot, date, text), `QuietCard`.
  - `Sheet`: wraps `@gorhom/bottom-sheet`, closes on Android back.
  - `Avatar`: an initial on the member colour, white or ink, whichever reads at 3:1.
- **`ModuleScreen`:**
  - back to Home unless `isTabRoot`;
  - title plus one line, an optional chip row, scrolling content and an optional Fab.
- **Exports:** everything is exported from `src/ui/index.ts`.
- **Gallery:** a temporary "UI kit" section at the bottom of `/debug` (`src/core/db/UiKitGallery.tsx`). It has
  its own System / Light / Dark switch and shows every component, including a Fab + undo toast stage, a
  ModuleScreen stage and a Sheet.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **800 tests**, all 6 time zones.
  - `src/ui/__tests__/kit.test.tsx` (14 tests) covers:
    - card variants; the Switch role and change; horizontal and radio chips;
    - GroupedList / ListRow labels, roles and variants; the ScreenHeader back;
    - the Fab lifting over the undo toast and dropping back; OptionCard; Timeline labels;
    - Avatar initial and contrast; Sheet closing on Android back; ModuleScreen with and without back.
  - `theme.test.tsx` adds contrast checks:
    - undo toast text and action at 4.5:1 in every set;
    - text on the danger button at 4.5:1;
    - the icon on the terracotta Fab at 3:1.

### On-device results (2026-12-05, Claude via adb; A = Pixel_10 emulator-5554, dev build eb30b8c1 + Metro)
- **Light and dark:** every component in the gallery looks right in both.
- **Undo toast:** shows the inverse pill with the Undo icon; the Fab moves up above it and back down when it
  hides after 6 s.
- **Sheet:** opens, closes with Android back, Done, a swipe down and a tap outside, and reopens every time.
- **Largest text (font scale 2.0):** labels wrap, rows grow, chips stay on one row and scroll, nothing is cut
  off. Avatars keep their size on purpose.
- **Accessibility tree:** checked with `uiautomator`; roles and labels are covered by the tests. A TalkBack
  run by ear wasn't done.
- **Quick log:** "+" now opens on the first tap after a cold start (see Deviations).

### Deviations
- **Quick Log sheet bug fixed, outside D3's scope.**
  - The cause: calling `BottomSheetModal.dismiss()` on a sheet that was never shown leaves it stuck in
    "dismissing", so the next `present()` does nothing. That's why "+" opened only on the second tap after a
    cold start.
  - `QuickLogSheet` and the new `Sheet` now dismiss only a sheet they presented.
- **Fab colour:** `Fab` has a `tone` prop. It defaults to terracotta as the plan says, but `ModuleScreen` uses
  olive, because `ourfold-home.html` draws the module-screen "+" in olive (G3).
- **Dark undo toast colours are mine:** the design has no dark undo toast, so the dark set uses the light
  colours turned over (light pill, dark text). Night uses the night palette.
- **Switch:** the native Switch is kept and coloured from tokens, not redrawn, so it stays platform-correct and
  existing tests keep working.
- **Card shadow:** the default Card no longer has a shadow (hairline border instead, as in the designs).
- **Gallery strings:** the gallery is temporary and dev-only; its sample text isn't in `en.json` (only the
  "UI kit" heading is).
- **Debug-screen test:** it now wraps the screen in a `SafeAreaProvider`, because the gallery's undo toast
  needs insets.

### Owner's steps (Android; iPhone paused)
- None. JS only, no new dev build. Open Developer tools → scroll to "UI kit" to look through it.
- iPhone checks: paused (no Apple Developer account).

### Open questions
- The gallery should be removed once D8–D11 use the components on real screens. Which phase should do it?
  (Proposed: D11, the last module-screen phase.)

### Checklist (H)
- [x] Gate was ✅ before starting (D1, D2 approved)
- [x] Only this phase's tasks; nothing from a later phase (plus the Quick Log bug fix noted above)
- [x] `npm run verify` green; no SQL changed
- [x] No raw colours or sizes outside tokens; every string in `en.json` (except the temporary gallery samples)
- [x] Light and dark checked on the Android emulator (night isn't used by D3 components yet)
- [x] Largest text size checked on the gallery
- [x] Accessibility labels on new touchables (tests plus the accessibility tree; no spoken TalkBack run)
- [x] Android back behaviour checked (Sheet and Quick Log)
- [x] Owner's steps written, iPhone steps marked "paused"
- [x] Deviations and open questions written
- [x] Committed (conventional message, `verify` green). **STOP and wait for approval.**

---

## D2: Icons (2026-12-05)

**Status:** ✅ complete, approved by the owner on 2026-12-05.

### Built (tasks 1–5)
- **Packages:** `phosphor-react-native` 3.0.6 and `react-native-svg` 15.16.0 (`npx expo install`). Jest's
  `transformIgnorePatterns` now include `phosphor-react-native`.
- **`src/ui/Icon.tsx` rewritten:**
  - props are `{ name, size?, color?, colorToken?, weight?: 'regular' | 'bold' | 'fill', knockout? }`;
  - decorative: hidden from screen readers (`accessible={false}`, and on Android `no-hide-descendants` on the
    Phosphor wrapper);
  - all 34 old and new Phosphor names are mapped as in the plan. `more` and `share` pick their glyph with
    `Platform.select` (iOS DotsThree and Export, Android DotsThreeVertical and ShareNetwork).
- **Per-icon imports:** each Phosphor icon is imported from its own file through `src/ui/icons/phosphor.js`,
  typed by `phosphor.d.ts` beside it. Importing from the package root would bundle all 1,500 icons. The
  per-icon paths point at the library's TypeScript source, which fails our `exactOptionalPropertyTypes`
  (every icon's `defs` file). That is why the import file is plain JavaScript: TypeScript reads only the
  declarations. Adding an icon means one line in each of the two files.
- **Drawn glyphs** (`src/ui/icons/drawn.ts`): the 17 Ourfold glyphs below, copied from the `I` object in
  `docs/design/ourfold-icons.html`. Circles are turned into arc paths:
  - track, family, cycle, pregnancy, fairshare;
  - feed, feedLeft, feedRight, bottle, sleep;
  - diaper, diaperWet, diaperDirty, pump, onDuty, shared, both.

  They are drawn the way the design's renderer draws them:
  - 24 grid, round caps and joins, stroke 1.5 (regular) or 2.25 (bold);
  - `dot` parts are filled;
  - for `fill`, the glyph's fill shapes go under the outline, and the inner details (the bump in pregnancy,
    bottle marks, diaper tabs, drop and dot) are drawn in the `knockout` colour so they read as cut-outs. The
    knockout colour is the colour behind the icon, by default `surface`, which is the tab bar's colour.

  Glyphs without fill shapes (feed, feedLeft, feedRight, both) stay outlined when filled, as in the design.
- **Tab bar** (`AppTabs.tsx`): the focused tab's icon is `fill` in olive, the others `regular` in muted. The
  colours come from tokens, because the tab bar types its colour as `ColorValue` and the icons take a string.
  They match the tint colours of the labels.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **780 tests**, all 6 time zones. The 6 new tests are in
  `src/ui/__tests__/Icon.test.tsx`:
  - every one of the 51 names renders at least one SVG path in regular, bold and fill (none blank);
  - no name appears twice;
  - a filled drawn glyph uses the knockout colour for its inner details, and the regular weight doesn't;
  - fill shapes appear only for `fill`.

  No snapshots.
- New Android dev build **eb30b8c1** (EAS; react-native-svg is native). Installed over 12d99824 on both
  emulators, accounts kept.

### On-device results (2026-12-05, Claude via adb; A = Pixel_10 emulator-5554 = Alina, B = Pixel_7_Pro emulator-5556 = Alex, build eb30b8c1 + Metro)
- The tab bar shows real icons on both phones: SunHorizon, CalendarBlank, House and the drawn family glyph.
  The selected tab switches between outline and fill, checked on A for Today, Calendar, Home and Family. The
  filled family glyph shows its three heads solid.
- The header "+" (Plus) and the Quick Log sheet's "Add to list" (ListChecks) render in olive. No blank icons.
- Baby and its Track tab are still switched off for the family, so the baby quick actions and the Track icon
  were not seen on a device. They are covered by the render test.

### Deviations
- Added a `knockout` prop (the colour behind the icon), not in the plan's prop list. The design cuts the inner
  details out with that colour (`--knock`). `fillRule="evenodd"` can't cut out the open strokes (bottle marks,
  diaper tabs), so the knockout colour does it instead.
- Phosphor icons are imported through a JavaScript file plus declarations (see above), not straight from
  TypeScript.
- Icons that aren't used anywhere yet (most of the new names) are mapped but not placed. Each D-phase places
  its own.

### Owner's steps (Android; iPhone paused)
- Done by Claude: dev build eb30b8c1 installed on both emulators, emulator checks (above).

### Open questions
- None.

---

## D1: Design tokens and theme (2026-12-05)

**Status:** ✅ complete, approved by the owner on 2026-12-05 (the AbortError dev toast left as is). Gates: G-c ✅,
G-d ✅ (Figtree).

### Built (tasks 1–7)
- **Tokens** (`src/ui/theme/tokens.ts`): the light and dark palettes are the approved olive/terracotta values,
  plus a new `night` set (blank design cells use the dark value) and `accentSoft` + `primarySoft` in every set.
  `ColorScheme` is now `'light' | 'dark' | 'night'`. Radii gain `card` 16, `button` 14, `sheet` 22, `tile` 22 (old
  names kept). Member colours: teal, blue, violet, ochre, rose, **slate**; clay is listed in `retiredMemberColors`.
- **Typography:** Figtree, one family per weight (`fonts.regular/medium/semiBold/bold` = the file names and
  PostScript names). `fontWeight` is removed from the type scale on purpose: React Native's Android font manager
  (`ReactFontManager.kt`) looks for `<family>_bold.ttf` when a weight is set and otherwise falls back to the
  system font. Sizes unchanged. The calendar month and timeline views pass the font families to their libraries.
- **Fonts linked** through the `expo-font` config plugin in `app.config.ts` (the four TTFs in `assets/fonts/`).
  `npx expo config --type prebuild` resolves it. Until the new dev build is installed, text falls back to the
  system font (no crash).
- **Effective theme** (`src/ui/theme/index.ts`): `useTheme()` returns `{ scheme, colors }` from the pure
  `resolveScheme(night, preference, system)`: `NightTheme` wins, then the person's choice from the new zustand
  store `preferenceStore.ts` (`'system' | 'light' | 'dark'`, default system, memory only until D12), then the
  system (null or unspecified = light). The root layout's navigation theme and status bar now follow the
  effective scheme instead of the system one.
- **Contrast** (`contrast.ts`): `contrastRatio(a, b)` (WCAG 2). All required pairs pass, so no approved colour
  needed changing: text on background/surface 14.2/15.7 (light), 15.1/13.4 (dark), 9.3/8.5 (night); muted text
  on background 5.2 (light), 7.5 (dark), 4.8 (night, needed 3); text on olive 5.7 (light), 8.8 (dark).
- **Clay → slate:** migration `0017_member_colour_slate.sql` rewrites existing clay in `profiles` and
  `family_members` and adds a trigger (`private.retire_member_colour`) that keeps rewriting it, because a build
  from before D1 still offers clay. pgTAP `080-member-colour.sql` (5 assertions). On the phone, the core/family
  zod row schemas map clay to slate (`displayMemberColor`), so an unsynced old row never shows it anywhere
  (members, profile, calendar, chores). `useColorNames` and `en.json` have Slate instead of Clay.
- **Raw colours:** none left in `src/**/*.tsx` outside the theme (only `'transparent'`). The Android notification
  accent in `app.config.ts` is now olive `#5F6D2F`.
- **Undo:** `UNDO_TOAST_MS = 6000` (G4); the household toast test now checks it is still there at 5.999 s and
  gone at 6 s.

### Verified
- `npm run verify` green: typecheck, lint, depcheck, **774 tests** (25 new in `src/ui/__tests__/theme.test.tsx`:
  contrast pairs per scheme, same keys in every set, no white at night, Figtree per weight and no `fontWeight`,
  slate/clay, `resolveScheme` table, `NightTheme` and the preference in a render), all 6 time zones.
- The household calendar-source test now shows Sam's stored clay as slate through the real core member query.
- `npx supabase test db` green: **200 assertions** (5 new in `080-member-colour.sql`), after freeing the
  reserved port (WinNAT restart, owner-approved UAC prompt) and `npx supabase db start`.
- Migration 0017 pushed to `ourfold-dev` (`npx supabase db push --remote`, owner's OK 2026-12-05; dry run
  showed only 0017).
- New Android dev build **12d99824** (EAS, fingerprint changed by the font plugin); the APK contains the four
  Figtree files under `assets/fonts/`. Installed over the old build on both emulators (accounts kept).

### On-device results (2026-12-05, Claude via adb; A = Pixel_10 emulator-5554 = Alina, B = Pixel_7_Pro emulator-5556 = Alex, build 12d99824 + Metro)
- Light (A and B): cream background, white cards, olive buttons, olive selected tab and "+"; body text in Figtree.
- Dark (B, system dark mode): deep olive-black background, light olive accents, cream text.
- The header titles and tab labels were still Roboto: they come from the navigation theme's `fonts`. Fixed in the
  root layout (Figtree per weight, `fontWeight: 'normal'`); confirmed on B after the hot reload.
- Member colours: Alina rose, Alex blue on both phones. No member had clay, so the slate fallback could not be
  seen on a device; the trigger and the client map are covered by pgTAP and the household test.
- Undo 6 s: not timed on a device (it would mean deleting real family data); covered by the boundary test.
- Today was empty and there is no Baby tab because **Baby is switched off for the family** (Life stage &
  modules). That's existing data, not D1; left as is.
- The Android switch knob is the system teal (`ToggleRow` sets only the track colour). D3 restyles it.

### Deviations
- `fontWeight` removed from `typography` (see above); the plan only said "map weights to families".
- Clay is also rewritten by a trigger, not only once, so old app builds can't bring it back.
- The theme preference is memory-only until D12 stores it in `prefs`.
- Charts (`src/ui/charts.tsx`) keep the system font: Skia needs its own font loading, left for when charts are
  restyled (D8).

### Owner's steps (Android; iPhone paused)
- Done by Claude at the owner's request: pgTAP, migration push, dev build 12d99824, emulator checks (above).
  No Sync Streams change.
- Optional: turn Baby back on (Life stage & modules) if it was switched off by accident.

### Open questions
- **Explained (dev only, not D1):** the red toast `[PowerSync]: Error in watched query [AbortError: signal is
  aborted without reason]` appears when **Fast Refresh remounts the root layout** (editing `src/app/_layout.tsx`
  or a module only it imports). The remount runs `DbProvider`'s cleanup, which closes the database
  (`OPSQLiteDBAdapter#close` aborts its signal), so every live `useQuery` (about 8–11 per phone) logs one error;
  the new `DbProvider` then reopens and reconnects. Reproduced 2026-12-05: a cold start and a plain JS reload give
  no errors; touching `_layout.tsx` gives 16–18 at once on the two emulators. The 22 seen first came from the
  navigation-font edit. A release build never remounts the root, and sign-out uses `disconnectAndClear`, not
  `close`, so users are not affected. Possible fix: keep the open database across remounts (one per JS runtime)
  instead of closing it in the effect cleanup.
- If Windows reserves port 54322 again after a reboot, `net stop winnat; net start winnat` (Administrator)
  frees it.

---

## D0: Decisions and plan updates (2026-12-05)

**Status:** ✅ complete, approved by the owner on 2026-12-05.

Documents only; no code changed. The master plan, the stack list and the ADRs now match the approved designs.

### Built
- **Gate G-d answered:** the owner chose **Figtree** (2026-12-05), bundled as `.ttf` through the `expo-font` config
  plugin (already installed). Recorded in ADR 011 and the gate table in `docs/redesign_plan.md` §C.
- `docs/decisions/010-navigation-redesign.md`: four fixed tabs (Home · Calendar · Today · Settings) plus one pinned
  module per person, app opens on Today, Track hub → `homeRow`, Family tab → Settings, `household` → `chores` +
  `lists` (legacy id kept for enablement), pin and Home order in a user-scope `module_settings` row `prefs` read by
  `src/core/prefs/`, tabs hidden with `href: null`.
- `docs/decisions/011-design-system.md`: tokens (olive/terracotta/cream, `accentSoft`, `primarySoft`, the `night`
  scheme, new radii, slate replaces clay), colour jobs (G3), Phosphor + drawn glyphs in three weights, Figtree,
  Undo 6 s.
- `execution_plan.md` (smallest edits): companion-file pointer to the redesign plan; §1 pillar 1 ("A person may pin
  one module as a tab (ADR 010)", Home instead of Track in the surface list); §1 principles note the medicine 3-tap
  exception (G-e); §4 tabs folder (`home · calendar · today · baby · chores · lists · settings`, `chores/` +
  `lists/` route groups, `src/core/prefs/`); §5 as-built note, `ModuleId` with `chores`/`lists`, manifest
  `trackHub` → `homeRow` + `tab`, Today `TodayRank` tiers, surface rules for Tabs, Today (tiers), Home (rows) and
  Quick-Log (Today's header), Track rules deleted; §7 sync status moves to the Settings header; Phase 3 task 8 and
  Phase 4 marked historical; Phase 10 "Track panel" → Home row and pinnable tab; Phase 13 task 1 weights editable
  in the app (G-f); a one-line redesign addendum pointer in Phases 8–14. §1.3 unchanged (G-i pending).
- `tech_stack.md`: §5.4 adds `phosphor-react-native` + `react-native-svg`. Also, to remove contradictions, the §3.1
  diagram (tabs, `chores · lists`), §3.3 (Home row instead of Track panel) and §3.4 (tabs) now follow ADR 010.
- `docs/redesign_plan.md` §C: G-b, G-d and G-f rows updated to say what D0 did.
- `CLAUDE.md` "Read first": item 4 points to `docs/redesign_plan.md` sections A–F for redesign work (owner OK'd the
  edit after the auto-mode check blocked it).

### Verified
- `grep -n -i track execution_plan.md`: "Track" appears only in the §5 as-built note and the historical Phase 4
  text (plus unrelated words such as "baby tracking").
- `npm run verify` green (typecheck, lint, depcheck, 48 suites / 749 tests, all 6 time zones); no code changed.

### Deviations
- `tech_stack.md` §3.1/§3.3/§3.4 were edited too (D0 named only §5.4), because they still described the Track and
  Family tabs.

### Owner's steps
- ~~Before D1: download Figtree into `assets/fonts/`~~ Done by Claude at the owner's request (2026-12-05):
  `Figtree-Regular/Medium/SemiBold/Bold.ttf` (OS/2 weights 400/500/600/700) and `OFL.txt` from
  `erikdkennedy/figtree` (the upstream Google Fonts names in `ofl/figtree/upstream_info.md`), pinned to commit
  `032dfa7fe219`, `fonts/ttf/`. Google Fonts' own repo ships only the variable font. Each file's PostScript name
  equals its file name (`Figtree-Regular` …), so iOS and Android can use the same font-family names in D1.
- D1 needs a new Android dev build once the `expo-font` plugin is wired.

### Open questions
- `docs/redesign_plan.md` says the Undo time changes to 6 s in D3 (rule G4) but lists it as D1 task 7. Suggest D1
  (where the task is written); confirm when starting D1.

---

## Phase 7: Infant tracking module (2026-12-01)

**Status:** 🟢 all 8 two-emulator checks pass on dev build `74b2525e` (2026-12-03); waiting for your approval (R1).
Committed locally on `main` (not pushed). The checks found a frozen-timer bug (the React Compiler memoized "now"),
fixed with a test that reproduces it; jest now compiles with the React Compiler like the app does. `verify` green
(**749 tests**, also under the 6 zones); `supabase test db` green (**195 assertions**, 35 new).

### Built (tasks 1–11, plus exact alarms)
1. **Migration 0016** (`supabase/migrations/0016_infant.sql`): `care_events` and `growth_measurements`, family
   scope, RLS, audit triggers (`created_by` = caller, `family_id` immutable, delete wins), no client hard delete,
   the baby must be in the same family (composite FK). `logged_by` is stamped by the server. Only `breastfeed`,
   `sleep` and `pump` may run (`ended_at` null); other types end when they start; never end before the start.
   **Earliest stop wins:** a later stop of an already-stopped timer keeps the first stop *and its data*, whatever
   the upload order. Undo of a stop (`ended_at` → null) is allowed, and an edit from History sets `edited_at`, so
   moving an end later on purpose still works. Publication + `powersync_role`, `powersync/sync-config.yaml`
   (`family` stream), `SYNCED_MODULE_TABLES`, `JSON_TEXT_COLUMNS` (`care_events.data`), seed (Robin: a night's
   sleep, two feeds, a diaper, a measurement).
2. **`logic/dataSchemas.ts`:** a zod schema per type (breastfeed side + per-side seconds + side switches; bottle ml
   + breast milk/formula; diaper wet/dirty/both; medication name, dose, unit, the parent's own minimum interval;
   temperature °C; sleep location; solids, pump, bath, note).
3. **`logic/summaries.ts` (pure):** last feed, minutes since it, last side and the suggested next side, totals per
   local day of the **viewer** (feeds, breastfeed minutes, bottle ml, sleep minutes, wet/dirty diapers), wake
   window, each medication's next allowed time from the interval the parent entered.
4. **Quick log** (Today's baby card and the Track tab): Feed left / Feed right (1 tap, starts a timer; the next side
   is highlighted), Sleep / Woke up (1 tap), Diaper → Wet / Dirty / Wet + dirty (2 taps). Each gives a haptic and an
   inline "… logged · Undo" line. Bottle, Medication and Temperature open a short form (prefilled with now).
5. **Running timers:** "Running now" on Today (first while any timer runs, on both phones), elapsed time from
   `started_at` (1 s tick only while visible), Stop from either phone, Switch side for feeds, and a **merge** prompt
   when two timers of the same kind run for one baby (keeps the earliest).
6. **History** (`/infant/history`, FlashList): grouped by local day, newest first; tap to edit, swipe left to delete
   with Undo; a duplicate hint ("You and Alex both logged a Diaper at 10:00. Was it the same one?") with
   "Keep both" / "Remove Alex's"; "Show older entries" loads 30 more days.
7. **Charts** (`/infant/charts`, victory-native): feeds per day and sleep hours per day for the last 14 days.
8. **Child switcher** (Zustand) when there's more than one baby, and **"Log for both"** (twins): one row per baby.
9. **Growth** (`/infant/growth`): list (kg, cm), a weight line chart, add/edit/delete (swipe, Undo). No
   percentiles ("Percentile curves come later").
10. `infant.careEventLogged` is emitted for every new entry (event bus).
11. **Requirement:** a child with a birth date; otherwise the module page says "Add your baby's birth date to start
    tracking" with a link to that child (or "Add your baby").
- **Exact alarms (your decision, ADR 008):** `SCHEDULE_EXACT_ALARM` declared, `USE_EXACT_ALARM` blocked (checked in
  the generated manifest: `tools:node="remove"`). expo-notifications schedules exactly when Android allows it and
  inexactly when not. Family tab → **Reminders on time** card (Android only): says whether reminders are on time and
  opens "Alarms & reminders". When the state changes, every pending reminder is rescheduled.

### Verified
- `npm run verify` green: 734 tests (44 new in the module, 4 in notifications), also under the 6 time zones.
  depcruise: no violations. Line coverage of `src/modules/infant/logic`: 99 % (branches 88 %).
- **Acceptance (unit):** summaries fully tested, including a sleep across midnight (20:00 → 06:00 split 240/360 min),
  the 2027 spring-forward and fall-back nights in Bucharest (9 h and 11 h of real sleep), New York's DST night, a
  running sleep up to now, the viewer's zone vs the logging zone, and a property test (the days covering any sleep
  add up to its length in 5 zones). Timer side seconds: examples + a property test.
- **pgTAP** `070-infant-rls.sql` (35): member read/write, non-member read/insert/update refused, no hard delete,
  shape checks, cross-family child refused, `logged_by` = caller (kept when the partner stops it), earliest stop
  wins in both upload orders (with its data), an edit may move the end later, Undo clears the end, delete wins.

### Deviations (ADR 009)
- **`edited_at` column** on `care_events` (not in §6.4): marks deliberate edits, so "earliest stop wins" doesn't
  block a later end set on purpose. Clearing `ended_at` (Undo) is allowed too.
- **Two taps** are counted from Today/Track (Today is the home). From the "+" sheet a diaper is three taps ("+" →
  "Feed, sleep, diaper" → Wet), because quick actions are links in the module contract.
- **Undo on cards** is an inline line under the buttons, not the floating toast (inside a scrolling card a toast
  would scroll away); History and Growth use the floating toast.
- **victory-native pinned to 42.0.1:** 43 moved to Skia's renamed `react-native-skia` package; SDK 58 (and
  tech_stack) use `@shopify/react-native-skia` 2.14. Two Skia copies would be wrong.
- Feeds = breastfeeds and bottles (solids and pumping are logged but not counted as feeds). "Last feed" counts from
  the feed's start. "Keep both" on a duplicate hint lasts for the session.
- Jest: only `*.test.ts(x)` files are suites now (shared fixtures in `__tests__`); FlashList's `jestSetup.js` is
  loaded; victory-native and Skia have host stand-ins.

- **EAS dev builds ran out of memory** (builds `13bbb56c`, `0aeaa981`, `72f217b9`: "Gradle build daemon
  disappeared" in the C++ phase). A local copy of the builder (Ubuntu 26.04 in WSL, 4 CPUs, 15.62 GiB, no swap)
  showed why: Gradle ~4.4 GB + three Kotlin compiler JVMs ~4.5 GB + ninja running nproc + 2 clang++ jobs per CMake
  task at ~2 GB each, over 16.7 GB before Skia even compiled. Fix, dev profile only: `eas.json` builds
  `arm64-v8a,x86_64`, runs `--max-workers=2` and sets `OURFOLD_NINJA_JOBS=1`, which `plugins/withNativeBuildLimits.js`
  turns into a CMake job pool of 1 for every Android module (placed before React Native's root plugin, which
  configures `:app` at once; AGP 9 refuses `finalizeDsl` after that). Locally: 20 min, ~8.9 GB, no memory
  pressure. Preview and production builds are unchanged (they may need the same once they build native code).
- **React Compiler in jest:** `jest.config.js` passes `supportsReactCompiler` to babel-preset-expo, so tests run
  the compiled components the phones run (one Today test changed its fake priority hook into a real store-backed
  hook; a mutable variable read in render is not a hook).

### Owner's steps (Android; iPhone paused)
1. ✅ **New Android development build** `74b2525e` (commit `e9e8ed8`, after three out-of-memory failures; see
   Deviations). Installed on both emulators on 2026-12-03.
2. ✅ **Migration 0016** pushed to `ourfold-dev` (with your OK).
3. ✅ **Sync Streams version 6 (74bb)** deployed: the `care_events` and `growth_measurements` lines under `family`.

### Two-emulator results (2026-12-03, Claude via adb; A = Pixel_10 = Alina, B = Pixel_7_Pro = Alex, build 74b2525e)
- ✅ 1 Baby on (A) → the Baby tab and Lisa's card appear on both phones (Lisa already has a birth date).
- ✅ 2 Diaper → Wet: "Diaper · Wet logged · Undo", a 193 ms vibration from the app (`dumpsys vibrator_manager`);
  Undo removed it on both phones (it must be tapped within the 5 s the line stays). Feed left starts a timer.
- ✅ 3 **Acceptance, live timer:** A starts a feed → B shows "Running now · Breastfeed · Lisa" counting, **2.0 s**
  later (timed screenshots) → B taps Stop → A's card is gone within **3.0 s**; History on A: Started 5:22 PM,
  Ended 5:23 PM (B's stop).
- ✅ 4 **Acceptance, both stop offline:** A starts a sleep (17:24:45); both in airplane mode; A stops (17:25:11),
  B stops 64 s later (17:26:15); both online → both show it ending at **5:25 PM** (A's); Developer tools on both:
  **0 rejected uploads**, 0 pending, no upload error.
- ✅ 5 Merge: both offline, A then B start a sleep; online → "Two Sleep timers are running for Lisa…" → Keep the
  earlier one → both phones show A's sleep only (B within 6–28 s, its first sync after reconnecting).
- ✅ 6 History: bottle 90 → 120 ml (on both), swipe-delete + Undo (row gone, then back), duplicate hint ("You and
  Alex both logged a Diaper at 5:35 PM…") → Remove Alex's → one diaper on both. Charts (Skia) draw. Growth: two
  measurements, the weight line and "Percentile curves come later." (also on B).
- ✅ 7 Reminders on time: Off → Allow in system settings → `SCHEDULE_EXACT_ALARM: allow` → "On". A calendar event at
  18:00 with "10 min before": exact alarm (`window=0 exactAllowReason=permission`), notification posted at
  **17:50:00.179**.
- ✅ 8 Dark mode (B): Baby tab, History, Charts, Growth readable; Android Back returns from each to the Baby tab.

**Fixed during the checks** (committed with these results; the phones ran the fixed JS for checks 3–8):
- **Timers froze** (A at 0:00, B at 0:03) and "No feed logged yet" showed during a feed: the React Compiler memoized
  `clock.now()` in `useNow` on `clock` alone, so the 1 s tick re-rendered nothing new. `useNow` now keeps "now" in
  state, set from the interval and when the screen or app becomes visible. `useNow.test.tsx` failed on the old code
  under the compiler and passes now.
- Today's baby card ticked once a minute, so for up to a minute it ignored a feed the partner had just started
  ("Last feed 11 min ago", the wrong next side). It now ticks every second while a timer runs, like the Track panel.
- Bar charts with near-zero data (2 min of sleep) got an axis from −0.5; the axis now starts at 0 with a top of at
  least 1.

**Seen, not changed:** in dev builds LogBox shows PowerSync "WebSocket" errors while offline (expected, dev only).

**Follow-up, fixed after the checks:** `calendar/NextUpCard` read `clock.now()` and `clock.today()` during render.
The compiled code cached both on `clock` for as long as Today stayed mounted. So an event that had ended stayed
listed, the card never moved above chores when something was less than an hour away, and the today–tomorrow window
did not move on at midnight. `useNow` moved to `@/core/modules` (calendar can't import infant, R11). The card now
ticks every minute and works out "today" from that ticking time. Two new tests fail on the old card: one covers
events that have ended and midnight, the other the ranking.

**Also fixed (same pattern, at midnight):** seven screens read `clock.today()` during render, so they kept yesterday's
date if left open past midnight:
- household `DueTodayCard` (on Today), `ChoresPanel` and `ChoreEditorScreen`;
- calendar `AgendaView`;
- infant `ChartsScreen` and `MeasurementEditorScreen`;
- core `ChildForm`.

They now use `useToday()` from `@/core/modules`. It checks every minute while the screen is visible and re-renders
only when the date changes. ChildForm uses `useTodayOn(systemClock, zone)` because it has no module context in its
tests. Charts works out today from the `useNow` it already had.

New tests: `useToday` moves on at midnight, doesn't re-render within a day, and follows its zone. The Today chores
card picks up a chore due tomorrow at 00:30; that test fails on the old card.

The remaining `clock.today()` reads run once on purpose: the calendar's starting day, its Today button, and a new
event's default date.

Checked on emulator A (dev build 74b2525e with Metro, Dec 4), with screenshots of each screen. All seven show Dec 4:
- Today: Next up on top for an event less than an hour away, and the chores due today.
- The agenda's "Today, Fri, Dec 4".
- Chores, and the chore editor (due today by default).
- Charts ending on Dec 4, and the measurement editor (Dec 4 by default).
- Add a child, whose birth-date picker opens on Dec 4 and can't go later.

For the screenshots I switched Baby on, which someone had switched off since the checks, and added a test chore and
event. Afterwards I deleted both and switched Baby off again.

### Two-emulator checks (A = Pixel_10 emulator-5554 = Alina, B = Pixel_7_Pro emulator-5556 = Alex)
1. Settings → Life stage & modules → Baby on (A). If the dev family's child (Lisa) has no birth date yet, the module
   page links to her to add one. Then the Track tab becomes "Baby" and Today shows her card on both phones.
2. **Quick log (A):** Diaper → Wet: haptic, "Diaper · Wet logged · Undo"; Undo removes it. Feed left starts a timer.
3. **Acceptance, live timer:** A starts a feed → within ~5 s B's Today shows "Running now · Breastfeed · Lisa" with
   the time counting → B taps Stop → A's card disappears and History on A shows the feed with B's stop time.
4. **Acceptance, both stop offline:** A starts a sleep; both phones offline; A stops it, then ~1 min later B stops
   it; both online → both phones show the sleep ending at A's (earlier) time; 0 rejected uploads.
5. Merge: both offline, both start a sleep; online → "Two Sleep timers are running…" → Keep the earlier one.
6. History (edit a bottle, swipe-delete + Undo, duplicate hint from two diapers within 3 min), Charts, Growth.
7. Reminders on time (Family tab): Off → Allow in system settings → On; a calendar reminder 10 min ahead fires on
   the minute.
8. Dark mode and Android Back on the new screens.

### Open questions
- Medication reminders ("your interval has passed") as notifications? Not built: the summary shows the time only.
- Temperature in °C only; °F display wanted?
- Should "Keep both" on a duplicate hint be remembered across launches (a local table)?

---

## Phase 6: Shared calendar module (2026-12-01)

**Status:** ✅ complete, approved by the owner on 2026-12-01. Committed locally on `main` (not pushed yet). All
three acceptance checks pass on both emulators. `verify` green (647 tests, also under the 6 zones), `supabase test
db` green (160 assertions). Migration 0015 is on `ourfold-dev` and the Sync Streams are deployed (version 5).

### Two-device results (2026-12-01, Claude via adb; A = Pixel_10 = Alina, B = Pixel_7_Pro = Alex, dev build c93fade1)
- ✅ 1 Migration 0015 pushed (with your OK): remote history 0001–0015, `db diff` (public + private) empty.
- ✅ 2 Sync Streams **version 5 (a16b)** deployed in your Chrome: the two calendar lines added to `family`
  (checked line by line against `powersync/sync-config.yaml`), Validate passed, Deploy → Active.
- ✅ 4 New event (A, Bucharest): "Swimming", weekly on Tuesdays 18:00–19:00, Who's going = Alex, About = Lisa,
  30 min reminder. A's Today shows "Next up: Swimming, Today at 6:00 PM"; B had it within seconds; every Tuesday
  in the month has Alex's blue dot.
- ✅ 5 Views: Month (dots, the picked day's list), Week (all-day bar with Bins, the now line), Agenda (30 days).
- ✅ 7 **Acceptance, one occurrence:** B opened Dec 8 → This event → title "Swimming Grandma", 19:00–20:00 → Save.
  On A's Agenda only Dec 8 changed; Dec 1, 15, 22 and 29 stay "Swimming" at 6:00 PM.
- ✅ 8 All events (A, from Dec 15): place "Pool" → the Dec 8 occurrence (on B) shows Place "Pool" and keeps its
  own title and time.
- ✅ 9 **Acceptance, time zones:** B switched to America/New_York and reopened the app → "Next up: Swimming,
  Today at 11:00 AM"; the editor shows 11:00 AM–12:00 PM and "Planned in Europe/Bucharest. Times are shown in your
  time zone (America/New_York)." The moved Dec 8 occurrence shows 12:00–1:00 PM. Other way round: "Call", made on B
  at 8:13 AM New York time, shows on A at 3:13 PM. B is back on Europe/Bucharest (automatic zone on again).
- ✅ 10 Reminders: B (Alex, attendee) had alarms for Swimming at 10:30 (Dec 1), 11:30 (Dec 8, the moved one) and
  10:30 (Dec 15), New York time; A (Alina, not going) had none. "Call" with "10 min before" fired at 08:03:41:
  "Call · Starts at 8:13 AM"; tapping it opened the event. Android scheduled them as inexact alarms: the near one
  with a 40 s window, the ones hours away with a **1 h window** (see open questions).
- ✅ 12 **Offline, same occurrence:** both offline; A changed Dec 22's title ("Swimming Club"), B its notes
  ("Towels"). Back online → both phones show both changes; both Family headers "Synced"; Developer tools on both:
  0 pending, 0 rejected uploads.
- ✅ 13 Dark mode: Month and Week look right; light mode everywhere above.
- Not run: TalkBack; the Day view's swipe and filter chips on device (both covered by screen tests).

**Fixed during the check:**
- On the picked day the month grid hid whole-family dots (theme green on the green selection circle). They now
  use the selection's text colour there.
- The editor now asks for notification permission the first time someone sets a reminder (as Phase 4's demo
  did), before saving; refusing still saves. Screen test added.

**Seen during the check (not app bugs):** while offline, React Native's dev-only error toast ("Sync error:
WebSocket…") covers the bottom of the screen and swallowed taps on Save until dismissed. It doesn't exist in
release builds. The test events (Swimming, Call) stay in the dev family.

### Built (tasks 1–6)
1. **Migration 0015** (`supabase/migrations/0015_calendar.sql`): `calendar_events` (incl. `source_module`, default
   `calendar`, immutable) and `calendar_event_overrides`, family scope, RLS, audit triggers (created_by = caller,
   scope columns immutable, delete wins), no client hard delete. Also:
   - a timed event has `dtstart_local`/`dtend_local` + `tzid`; an all-day event has `start_date`/`end_date` only
     (check constraint); end ≥ start; no DTSTART/TZID in an RRULE; valid zones;
   - attendees (`attendee_user_ids`, jsonb array) must be family members when added; the linked child must be in
     the same family (composite FK; `children` got a `(family_id, id)` unique key);
   - one override row per occurrence (`unique (event_id, original_occurrence)`), id = uuidv5 computed on the
     device, so both parents' upserts merge; an override can't point at another family's event;
   - publication + `powersync_role` grants; `powersync/sync-config.yaml` streams both tables in `family`;
     `SYNCED_MODULE_TABLES` and `JSON_TEXT_COLUMNS` (`attendee_user_ids`) updated; the drift and registry tests
     cover them. The local seed has a weekly "Baby swimming" and an all-day "Grandparents visit".
2. **Libraries:** `react-native-calendars` (month grid, multi-dot) and `@howljs/calendar-kit` (week/day
   timeline) via `npx expo install`. Both are pure JS on gesture-handler + Reanimated: **no new dev build**
   (checked on device, below). Views: **Month** (one dot per member colour, the picked day's items below),
   **Week** / **Day** timelines (all-day bar, now line, tap an item to open it, tap an empty slot for a new event
   at that half hour), **Agenda** (next 30 days). Filter chips: **Whose** (members; whole-family items always
   stay) and **Show** (Events / Chores, one chip per module with a calendar source).
3. **Event editor** (`/calendar/event/new`, `/calendar/event/<id>`): title, all day, start/end date + time in the
   user's current zone (stored as `dtstart_local` + `tzid`), repeat (Never / Daily / Weekly on days / Monthly /
   Yearly), who's going (members; nobody = whole family), child ("About"), place, notes, reminder (timed: at the
   start, 10/30/60 min, 1 day before; all-day: 09:00 on the day, 18:00 the day before). A note shows when the
   event was planned in another zone. Delete offers **Undo** on the calendar.
4. **Recurring edits:** opened from one occurrence, the editor asks **This event** (an override row: only fields
   that differ from the series are stored) or **All events** (the series; a date/time change made on a later
   occurrence shifts the whole series; changing the timing or repeat rule clears single-event changes, with a
   warning). Deleting "this event" cancels that occurrence. Saving writes only the fields changed since the form
   opened.
5. **Merged sources:** the calendar's own events are a calendar source like Household's chores; the Calendar tab
   (moved from core into the module) shows them all. `CalendarItem` gained `memberIds` and `endDate`.
6. **Today "Next up":** the next 3 events today/tomorrow that haven't ended; ranks 70 when one starts within the
   hour, else 50, hidden when nothing's coming. **Reminders** go through the central scheduler (14 days ahead) on
   the attendees' phones (everyone's when the event is for the whole family).

### Verified
- `npm run verify` green: **647 tests** (114 new), also under the 6 time zones. depcruise: no violations.
- **Acceptance (unit):** the §8.6 tests pass through the module's adapter (`__tests__/occurrences.test.ts`):
  weekly 09:00 across spring-forward and fall-back in New York and both 2027 changes in Sydney; 02:30 on the
  spring-forward day → 03:00; monthly on the 31st skips short months; a cancelled occurrence; UNTIL and COUNT.
  Editing one occurrence doesn't alter others (examples + a property test over cancel/change of any of 30
  weeks). Bucharest 18:00 shows at 11:00 in New York (and the weekly series moves 11:00 → 12:00 → 11:00 in New
  York during the two weeks the US and Romania are on different DST).
- Line coverage of `src/modules/calendar/logic`: 98 % (branches 90 %).
- `npx supabase test db`: **160 assertions** (33 new in `060-calendar-rls.sql`: member read/write, non-member
  read/insert/update refused, no hard delete, shape checks, attendee must be a member, cross-family child or event
  refused, scope columns immutable, delete wins, both parents' override upserts merge into one row, wrong-id
  duplicate refused). `001-schema.sql` expects the two tables in the publication.

### First on-device look (before the server steps; read-only)
- ✅ Both emulators run the new bundle. Calendar tab (B): Month grid with Bins dots in Alex's colour on Sundays,
  Whose (Alina, Alex) and Show (Events, Chores) chips, "Nothing planned this day." for Dec 1.
- ✅ Week view (calendar-kit) renders on gesture-handler 3.3 / Reanimated 4.7: day bar, hours, now line, scrolled
  to now. Found and fixed: all-day items weren't drawn until `useAllDayEvent` was turned on; Bins now sits in
  the all-day bar.
- ✅ New event editor opens with the next full hour (3:00 PM, device in Bucharest); the new Android time picker
  opens on 3:00 PM (UTC-run picker, no zone shift). Nothing was saved.
- Reanimated logs a dev-only warning from calendar-kit ("Dependencies should only be used on the web"). Harmless.

### Deviations (ADR 007)
- **`reminder_minutes` column** on `calendar_events` (the §6.3 table has no reminder field). Series-level only.
- **Overrides** store only fields that differ from the series (null = same as the series); repeat, child,
  reminder and all-day can't differ per occurrence. A moved occurrence keeps the series' zone.
- **"This and following" deferred** (task 4). Today the choice is "This event" or "All events". Doing it right
  means splitting the series (UNTIL on the old one, a new event from that occurrence, moving overrides): a later
  phase, on request.
- An "All events" edit that changes the timing or repeat rule clears the single-event changes (Google Calendar
  does the same); the editor warns first.
- **Core changes:** `CalendarItem.memberIds` / `endDate`; always-on modules get their route group in the app
  stack; `getActiveDatabase()` in core/db so an async notification provider can read the local DB; time-picker
  and formatting helpers in core/time; `src/ui/TimeField`. The placeholder core Calendar screen was removed (its
  merge tests moved to the module).
- Repeat-choice logic is duplicated from Household (modules can't share code, R11) with Yearly added. Could move
  to core/time later.
- Reminders refresh after your own edits and on every launch/foreground; a partner's edit reaches your
  reminders the next time the app comes to the foreground.
- Events from other modules (`source_module` ≠ calendar) are shown whatever that module's state; none exist yet.
- No haptics on the timeline (calendar-kit would need `expo-haptics` in a new build).

### Owner's steps and manual checks (Android; iPhone paused)
1. ✅ (2026-12-01, with your OK) **Migration 0015 pushed** to `ourfold-dev` (`npx supabase db push --remote`).
2. ✅ (2026-12-01, Claude in your Chrome, at your request) **Sync Streams version 5** deployed (two new lines under
   `family`, identical to `powersync/sync-config.yaml`).
3. No new build: dev build c93fade1. `npx expo start --dev-client`; A = Pixel_10 (emulator-5554), B = Pixel_7_Pro
   (emulator-5556), same family.
4. **New event (A):** Calendar → New event → "Swimming", Weekly, tick a weekday, 09:00–10:00, Who's going = B's
   member, About = a child, Reminder 30 min → Save. It shows on A's month (B's colour dot) and on B within seconds.
5. **Views:** Month → tap a day with the event → it's listed with its time. Week → the event block in B's colour,
   Bins in the all-day bar; tap the block → editor. Tap an empty slot → New event at that half hour. Day: swipe
   between days. Agenda: the next 30 days.
6. **Filters:** Whose → A's member: B's swimming disappears, whole-family events stay. Show → Chores: only chores.
7. **Acceptance, one occurrence (B):** open next week's Swimming → This event → title "Swimming (Grandma)", time
   +1 h → Save. Only that week changes, on both phones; the weeks before and after are unchanged. Then open
   another week → This event → Delete this event → that week is gone; Undo brings it back.
8. **All events (A):** open a later week → All events → change the place → Save → every week shows it (and the
   changed week keeps its own title).
9. **Acceptance, time zones:** A in Europe/Bucharest makes "Call" today 18:00–18:30. On B set the zone to
   America/New_York (Settings → System → Date & time → turn off automatic time zone → pick New York), then
   force-stop and reopen the app →
   "Call" shows at 11:00 AM (10:00 AM while only one side is on summer time). Its editor notes "Planned in
   Europe/Bucharest". Set B back to Bucharest afterwards.
10. **Reminder:** an event starting in ~12 minutes with "10 min before" → the notification arrives on the
    attendee's phone (or both, for a whole-family event) and opens the event.
11. **Today:** with an event later today, "Next up" shows it (above "Chores due today" when it starts within the
    hour); tapping it opens the editor.
12. **Offline:** both phones offline; both edit the same occurrence (This event, different fields) → online → one
    override, both fields applied, Family header Synced, 0 rejected uploads.
13. Android Back leaves the editor (first Back closes the keyboard); edge-to-edge; light and dark mode on Month,
    Week, Agenda and the editor (the calendar libraries remount with the new theme).
14. ⏸ iPhone: paused (Android-first).

### Open questions
- ✅ **Reminder timing on Android — decided 2026-12-01:** the owner approved **`SCHEDULE_EXACT_ALARM`** (R37) so
  reminders fire on time (inexact alarms gave a 1 h window for a reminder 2.5 h away). `USE_EXACT_ALARM` stays
  banned. To be built with Phase 7's new dev build: declare the permission, schedule exactly when the user has
  granted it, fall back to inexact alarms when they haven't, and offer a way to the system setting.
- **"This and following"**: wanted in a later phase?
- The week timeline once opened at 01:00 instead of scrolling to now (dark-mode remount); minor.
- **Reminders for a partner's edits** refresh at the next foreground. Good enough, or should a change sync
  trigger a re-plan straight away?
- **Events of switched-off modules** (pregnancy appointments later): hide them while the module is off, or keep
  them visible as real appointments?
- Still open from Phase 5: haptics with the next build (would also enable timeline haptics), completion
  retention, icon library, preset storage, SMTP, consent wording, `set_member_role`. Also: the Quick-Log sheet on
  Pixel_10.

---

## Phase 5: Household module, chores & lists (2026-11-29)

**Status:** ✅ complete, approved by the owner on 2026-12-01 and pushed to GitHub (`origin/main`). `verify` green,
`supabase test db` green (127 assertions). Migration 0014 is on `ourfold-dev` and the Sync Streams are deployed
(version 4).
The two-device check ran on 2026-11-29 (results below): all acceptance checks pass. Two fixes came out of it (the
add-item field and late swipe actions), and one issue is open (the Quick-Log sheet on Pixel_10).

### On-device results (2026-11-29, Claude via adb; A = Pixel_10 emulator, B = Pixel_7_Pro emulator, Metro dev build c93fade1)
- ✅ 2 Sync Streams **version 4** deployed from the PowerSync dashboard (Validate passed, then Deploy).
- ✅ 4 Household on (A): both phones got the Home tab and the "+" within seconds.
- ✅ 5 Chores: Bins (Alex, Big, weekly on Sunday) and Fix shelf (any time) appeared on B. Bins shows under Today
  in Alex's colour. The calendar has Bins on Nov 29 and Dec 6.
- ✅ 6 Tick with the box → toast "“Bins” done" → Undo unticks it. Swipe right → done. Swipe left → deleted → Undo
  brings it back.
- ✅ 7 **Acceptance, same chore offline:** both phones in airplane mode, both tick Bins, both back online → Bins
  shows done once on both. Both phones: Synced, 0 pending, 0 rejected uploads.
- ✅ 8 Lists: Groceries (Shopping) created, items added, and B sees them. A tap moves an item to "Done (1)".
  Swipe left → deleted. Undo works (after the swipe-timing fix below, also right after a swipe).
- ✅ 9 **Acceptance, same item offline:** both phones tick Pears offline → after reconnecting, it's checked once on
  both.
- ✅ 10 **Acceptance, concurrent reorder:** offline, A drags Pears from last to first and B drags Milk from first
  to last. Online → both phones show Pears, Bread, Apples, Milk: both moves applied, same order.
- ✅ 11 Quick-Log on B: "+" → Add to list → it picks Groceries → "Wipes" + Enter → "Added to Groceries". On A
  the sheet won't open (see open issues). The Add to list screen works on A through its own route.
- ✅ 12 Fix shelf due yesterday → the Today card says "1 overdue" with Fix shelf first; ticking it from the card →
  "All done for today".
- ✅ 13 Android Back leaves the chore editor, the list screen and Add to list (the first Back closes the keyboard
  when it's open). The toast sits above the gesture bar. TalkBack wasn't run.
- ✅ 14 Dark mode: Today card, Home (both segments), the list screen with a toast, the chore editor and Add to
  list all look right. Light mode: every screen above.
- ✅ 15 Household off on A → the Home tab, "+", Today card and calendar chores disappear on both phones. On again →
  everything is back.
- Old rejected uploads: before the check, A had 5 and B had 1, all from 14:07–14:09 local time today
  (`module_settings_config_check`). They predate the Phase 4 fix `930ad68` (14:13), so I cleared them so the
  Synced check would mean something. No new ones appeared.

**Fixed during the check:** adding list items quickly. The field used to clear only after the write finished, so
letters typed straight after Enter could join the previous item ("EggsBre"), and a double Enter could add an item
twice. `ListScreen` and `AddToListScreen` now clear the field first and put the text back only if the write fails.
There's a regression test in `screens.test.tsx`. (adb types a whole word in a few milliseconds, which RN's
controlled input can't keep up with: at 150 ms per letter, items come out right.)

**Fixed after the check: swipes acted late.** It first looked like "the first tap after a swipe is lost". Timing it
showed the tap wasn't lost: the toast didn't exist yet. `SwipeableRow` ran its action on `onSwipeableOpen`, which
fires only once gesture handler's heavily damped open spring settles. That's about 0.8 s after release, and
another ~0.5 s before the toast showed. It now acts on `onSwipeableWillOpen`, the moment the release crosses the
threshold, and closes the row straight away. On device the toast is up within ~0.3 s, Undo 0.5 s after a swipe
works (list check, list delete, chore done), and a short swipe still does nothing. The Jest stand-in now forwards
only `onSwipeableWillOpen`, so going back to `onSwipeableOpen` fails the tests.

**Fixed: a flaky time-zone property test** (`src/core/time/__tests__/zones.test.ts`). A verify run failed once:
fast-check picked 1994-12-31 in Pacific/Kiritimati, the day Kiribati skipped when it moved from UTC−10 to UTC+14.
The code was right (a missing local time moves forward to the first valid minute, here 1995-01-01T00:00, up to
24 h later), but the property assumed shifts of at most 60 minutes. It now bounds the shift by the actual clock
jump at that instant, and fixed examples cover the skipped day (including that its `localDayRange` is 0 minutes
long). It passes on the failing seed and over 20,000 runs.

**Open issues found on device:**
- **Quick-Log sheet doesn't open on A (Pixel_10)**, even after a fresh reload. "+" sets the store and `present()`
  runs, but the sheet never animates (no onAnimate/onChange). On B it opens normally. Phase 5 didn't change the
  shell. In Phase 4 it opened on A, but slowly (2–5 s). Worth checking in a release build and on a real phone.
- Chore editor: "Weekly" starts with no weekday ticked (you have to pick one). Starting with today's weekday ticked
  would save a tap.

### Built (tasks 1–6)
1. **Migration 0014** (`supabase/migrations/0014_household.sql`): `chores`, `chore_completions`, `lists`,
   `list_items` (family scope), each with RLS, audit triggers (`created_by` = caller, scope columns immutable,
   delete wins) and no client hard delete. Also:
   - a completion or item must point at a chore or list **of the same family** (composite foreign keys);
   - one completion row per chore and date for ever; a second upload of the same occurrence merges and keeps the
     first completion's who and when; `completed_by` / `checked_by` are always the caller (for Fair Share);
   - checking an already-checked item keeps the first check; unchecking clears who checked it;
   - an assignee must be a family member when set or changed;
   - checks: title/name/text lengths, effort 1–3, list kind, no DTSTART/TZID in an RRULE, a repeating chore
     needs a start and a zone.
   Publication + `powersync_role` grants for the four tables, and `powersync/sync-config.yaml` streams them in the
   `family` stream. The client list (`SYNCED_MODULE_TABLES` in `core/db/tables.ts`) and the drift test
   (`src/core/db/__tests__/syncedTables.test.ts`) cover all of them. No jsonb columns, so `JSON_TEXT_COLUMNS` is
   unchanged. The local seed now has Household on, two chores and a Groceries list.
2. **`src/modules/household`:** `schema.ts`, `repo.ts` (hooks `useChores`, `useChore`, `useChoresForDate`,
   `useLists`, `useList`, `useListItems`; writes create / edit (changed fields only) / assign / complete /
   uncomplete / reorder / soft delete / restore for chores, lists and items).
3. **Logic:** `logic/occurrences.ts` (expansion via `core/time` `expandDates`; overdue / today / coming up /
   any time), `logic/completion.ts` (id = `stableId('chore', choreId, occurrenceDate)`, idempotent writes),
   `logic/repeat.ts` (editor choices ↔ RRULE), `logic/order.ts` (fractional keys, tie repair).
4. **Screens:** Home tab with **Chores · Lists**; chore editor (title, who: Anyone or a member, effort Quick /
   Medium / Big, repeat Once / Daily / Weekly on days / Monthly, due date or "any time", start date, notes);
   list screen (add, tap or swipe right to check, swipe left to delete, drag the ≡ handle to reorder, rename);
   every check/complete/delete offers **Undo** for 5 s instead of a confirm. Screen readers get the swipe actions
   and "Move up / Move down" as accessibility actions.
5. **Contributions:** Today card "Chores due today" (overdue first, tick from the card; ranked by overdue count),
   calendar source "chores due" (all-day, assignee colour, opens the chore), Quick-Log **Add to list**.
6. `household.choreCompleted` is emitted when an occurrence is completed (not on uncomplete or a no-op).

### Verified
- `npm run verify` green: **533 tests** (108 new, 1 skipped as before), also under the 6 time zones. depcruise: no violations.
- Acceptance unit tests: weekly occurrences across the 2027 DST changes of New York, Bucharest and Sydney stay
  on their weekday; monthly (15th across a year end; 31st skips short months); leap day; completion idempotency
  (same id on both phones, one row after both uploads, double tap is a no-op, property test); concurrent
  reorders converge (both moves apply, equal keys tie-break by id, property test).
- Line coverage of `src/modules/household/logic`: 100 %. The drag and swipe gestures themselves are checked on
  device (Jest can't run them).
- `npx supabase test db`: **127 assertions** (36 new in `050-household-rls.sql`: member read/write, non-member
  read/insert/update refused, no hard delete, cross-family references refused, assignee must be a member, delete
  wins, both parents' completion upserts merge with no error and keep the first, wrong-id duplicate refused,
  checked_by stamping). `001-schema.sql` now expects the four tables in the publication.

### Deviations (ADR 006)
- **Today priority from module data:** `TodayWidget` may use a hook `usePriority(ctx)` instead of `priority(ctx)`
  (the Phase 4 open question), because "priority by overdue count" needs the module's own data. Plan §5 annotated.
- **Synced table names in core:** core can't import modules, so module table names live in
  `SYNCED_MODULE_TABLES` (core/db/tables.ts); the registry test keeps them equal to the modules' schemas.
- **Drag reorder** is built on gesture-handler's v3 `usePanGesture` (`src/ui/ReorderableList`) and swipe on its
  `ReanimatedSwipeable` (`src/ui/SwipeableRow`). Both are already in the build: no new dependency, **no new dev
  build needed**. In Jest, `ReanimatedSwipeable` is replaced by a stand-in (Reanimated can't start there), and
  gesture handler's `jestSetup.js` is loaded.
- An "any time" chore (no due date) keys its completion by the day it was created, so both parents still merge.
- A repeating chore is overdue only for its latest missed occurrence in the last 7 days, and not when it is due
  again today (no pile-up of missed dailies).
- The core Home placeholder screen was removed; the Home tab route re-exports the module's screen.
- No haptics yet (`expo-haptics` is approved but not installed; it would need a new dev build). Suggest adding
  it together with the next native module.

### Owner's steps and manual checks (Android; iPhone paused)
1. ✅ (2026-11-29, with your OK) **Migration 0014 pushed** to `ourfold-dev` (`npx supabase db push --remote`).
   Remote history matches 0001–0014, and `db diff` (public + private) finds no differences.
2. ✅ (2026-11-29, Claude in your Chrome, at your request) **Sync Streams deployed:** dev instance → Sync Streams
   → the four household queries added to the `family` stream (now identical to `powersync/sync-config.yaml`) →
   Validate passed → Deploy → version 4.
3. No new build: use dev build c93fade1. `npx expo start --dev-client`, open the app on A = Pixel_10
   (emulator-5554) and B = Pixel_7_Pro (emulator-5556), same family.
4. **Switch it on:** A: Family → Life stage & modules → Household on. Both phones get a **Home** tab and a "+"
   with "Add to list". Today shows "Chores due today" only once a chore is due.
5. **Chores:** A: Home → Add a chore → "Bins", Who = B's member, Effort Big, Weekly, tick today's weekday → Save.
   Another: "Fix shelf", Once, tap "No date" (any time). Both appear on B within a few seconds (Bins under
   Today with B's name and colour; Fix shelf under Any time). Calendar tab shows Bins on each matching day.
6. **Complete + undo:** A: tap Bins' box → ticked, toast "“Bins” done" → Undo → unticked. Swipe Bins right →
   done; swipe Fix shelf left → deleted → Undo brings it back.
7. **Acceptance, same chore offline:** put both emulators offline (airplane mode in the emulator's quick
   settings). Both tick Bins. Both back online. Within a few seconds both show Bins done once, the Family tab
   header says Synced (not "Needs attention"), and Family → Developer tools shows 0 pending, no rejected uploads.
8. **Lists:** A: Home → Lists → name "Groceries", Shopping → Create list → add Milk, Eggs, Bread (Enter keeps the
   keyboard open). B sees them. Tap Milk's box → it moves to "Done (1)"; swipe Eggs left → Undo.
9. **Acceptance, same item offline:** both offline, both tick Bread, both online → Bread is checked once and both
   headers say Synced.
10. **Acceptance, concurrent reorder:** with 4+ items, both offline. A drags the last item (≡ handle) to the top;
    B drags the first item to the bottom. Both online → after a few seconds both phones show the **same order**,
    with both moves applied.
11. **Quick-Log:** "+" → Add to list → it picks Groceries → type "Nappies" → Add → "Added to Groceries".
12. **Today:** with an overdue chore (a Once chore due yesterday: edit Fix shelf, pick yesterday as Due), the
    card says "1 overdue" and ranks first; tick it from the card.
13. **Android:** the back button leaves the chore editor and list screen; edge-to-edge (nothing under the status
    or gesture bar, the toast sits above the gesture bar). TalkBack (optional): on a list item, swipe up/down for
    actions → "Delete"; on the ≡ handle → "Move up / Move down".
14. Light and dark mode: Home (both segments), chore editor, list screen, Add to list, Today card, the toast.
15. Switch Household off on A: the Home tab, Today card, calendar chores and "Add to list" disappear on both;
    switching it on brings everything back (nothing was deleted).
16. ⏸ iPhone: paused (Android-first).

### Open questions
- **Haptics:** add `expo-haptics` (approved) with the next dev build, for tick feedback?
- **Old completions:** chore_completions grow by one row per done occurrence and all sync. Fine for years of a
  family's chores, but we could later stream only the last N months. Keep for now?
- **Fair Share effort weights:** chore effort is 1–3 (Quick / Medium / Big). Phase 13 can map it to weights.
- Still open: icon library (`@expo/vector-icons`?), storing the chosen preset, email-code SMTP, consent wording,
  `set_member_role`.

---

## Phase 4: Module system & navigation shell (2026-11-29)

**Status:** ✅ complete, approved by the owner on 2026-11-29. `verify` green (426 tests), `supabase test db`
green, migration 0013 on `ourfold-dev`, build c93fade1 on both emulators. The on-device checks passed (results
below; step 12 not run, it needs a fresh Google account). The demo module was then deleted (its tests went with
it). Committed locally, not pushed. Its old `module_settings` row (`demo`) stays in the dev database: it's
ignored now that no module has that id.

### On-device results (2026-11-29, Claude via adb; A = Pixel_10 emulator, B = Pixel_7_Pro emulator)
- ✅ 5 Shell: opens on Today; tabs Today · Calendar · Family; no "+".
- ✅ 6 Demo on/off (acceptance): on → Today card, "+" sheet with "Demo", a "Demo module" tab with the panel, and
  "Demo calendar item" on today. Off → all of them disappear at once, no restart.
- ✅ 7 Partner (acceptance): B showed the card, tab and "+" about 15 s after A switched it on. When A switched
  it off, B, which was open on the Demo screen, went straight to "Demo module is off".
- ✅ 8 Hide for me (done on A, checked on B): A lost the tab and "+"; B still showed the module as on.
- ✅ 9 Deep link (acceptance): `ourfold://demo` with Demo off → "Demo module is off" → Turn on → "Open Demo
  module" → the Demo screen.
- ✅ 10 Reminder: the permission prompt appeared at the first "Remind me" (not at launch; it was ungranted
  until then). Android scheduled it as an inexact alarm (a 44 s window). "Demo reminder" arrived on the `demo`
  channel, and tapping it opened the Demo screen after leaving it. A reminder set and then cancelled by switching
  Demo off before it was due never arrived, and its alarm was removed.
- ✅ 11 Android back closes the Quick-Log sheet. Channels "Calendar" and "Demo module" exist.
- ⏭ 12 Onboarding preset: not run. It needs signing in with a fresh Google account (owner only). Covered by
  unit tests (life-stage screen, preset applied once the family syncs).
- ✅ 13 Dark mode: Life stage & modules, Quick-Log sheet, Track panel. Light mode: every screen above.

**Small things noticed on device (not blockers):**
- `/module-disabled` keeps the header "Turned off" after the module is turned on (the body says "on now").
- Demo screen: after its reminder fires, it still says "A demo reminder is set". Demo-only, deleted with it.
- The Quick-Log sheet took 2–5 s to appear in the dev build. Many `[Reanimated] Dependencies should only be
  used on the web` warnings come from `@gorhom/bottom-sheet` with Reanimated 4. Re-check the speed in a
  release build.
- After a while in the background, the dev build shows a red PowerSync toast ("No data received on WebSocket
  in 30000ms"). PowerSync reconnects by itself; it's a dev-only console error.
- Android stores a channel's PUBLIC lock-screen setting as "no override" (-1000). That's expected. PRIVATE for
  sensitive channels can only be checked once the first sensitive module exists (Phases 9–10): add it there.
- The dev client's floating "Tools" button sits on top of the header "+". Dev builds only.

### Built (tasks 1–8)
1. **`src/core/modules`:** `types.ts` (the §5 contract), `enablement.ts` (`computeModuleStates` /
   `computeEnabledModules`, pure), `repo.ts` (module_settings reads and writes), `ModulesProvider` with the
   hooks `useEnabledModules()`, `useModuleEnabled(id)`, `useModuleContext()`, `useModules()` and
   `useModuleState(id)`. Lifecycle: `onEnable`/`onDisable` and the `module.enabled`/`module.disabled` events
   fire on changes, never on first load.
2. **`src/modules/registry.ts`:** `calendar` (always on, stub) and a temporary `demo` module (dev builds
   only). The demo module contributes a Today card, a second card that only shows while a reminder is set,
   a Track panel, a calendar item, a Quick-Log action, a reminder notification and `onDisable`. It needs a
   child, which exercises the requirement path.
3. **Surfaces:** `TodayFeed` (ranked, 6 shown, "Show N more"), `TrackHub` (none / the module itself /
   segmented), the 5-tab shell (Track and Home hidden with `href: null`; Track takes the module's name when
   there's one), `QuickLogSheet` on `@gorhom/bottom-sheet` (header "+", hidden when empty, closes on Android
   back), and `CalendarSourcesProvider` (merge + sort). The Calendar tab lists the next 14 days from it until
   Phase 6.
4. **Guards:** one `Stack.Protected` per module route group, with `redirectTo` →
   `/module-disabled?module=<id>`. That screen explains why the module is off and offers the one action that
   helps: Turn on, Show it again, or the requirement's fix ("Add a child").
5. **`src/core/events`:** typed pub/sub (`events.emit/on`, `useEvent`). Events are a union in `types.ts`. A
   failing handler is isolated, and only the event type is logged.
6. **`src/core/notifications`:** pure planner (soonest 60, disabled modules and past times dropped, discreet
   text for sensitive modules, ids `moduleId:…`) and a scheduler that diffs against what's pending. Re-plans
   on launch, on foreground, on enablement change and on `requestReplan()`. Taps open the notification's link
   through the guards. Android: one channel per module (private on the lock screen for sensitive modules),
   inexact timing, and the permission is asked only when a reminder is first turned on. Push token →
   `push_tokens` through the new RPCs `register_push_token` / `unregister_push_token` (migration **0013**).
   On Android, push is skipped with a dev-only warning until Firebase (H6) is in the build. Sign-out cancels
   our reminders and removes the token first (`registerSignOutTask` in core/auth).
7. **Settings → Life stage & modules** (Family tab): presets (Trying to conceive · Expecting · New baby ·
   Family with kids · Custom), a switch per module with a one-line description and a "whole family" / "just
   for you" note, and "Hide for me" on family modules. **Onboarding:** "Start a family" → life-stage picker →
   create family. The choice is applied once the family has synced down. People joining a partner skip it.
8. **Tests:** enablement (24 table cases: 3 scopes × rows × hide × requirements), Today ranking (ties, cap,
   throwing or NaN priority, property test), Track hub 0/1/many, Quick-Log union, calendar merge, presets,
   scheduler (**75 → 60, soonest first, disabled module dropped**, diffing, merged re-plans, cancelAll,
   failing providers, property test), event bus, module_settings writes, provider (enablement follows rows
   live, lifecycle, preset), tab shell, registry contract, and smoke tests for every new screen.

### Verified
- `npm run verify` green: **429 tests** (109 new), also in all 6 time zones. depcruise: no violations.
- Line coverage of the pure logic is 100 % for `enablement`, `presets`, `surfaces`, `plan`, `scheduler` and
  `bus`. The thin native wrappers (`expoBackend`, `push`, `useNotifications`, `AppShell`) are checked on
  device.
- `npx supabase test db`: **91 assertions pass** (10 new in `040-push-token-rpcs.sql`: anon refused, bad
  input refused, one row per token, the token moves to whoever signs in next, unregister touches only your
  own token). I started Docker Desktop locally for this.
- `npx expo export --platform android` bundles. `npx expo-doctor`: 20/20.
- No sync config change: no new synced tables (module_settings already syncs, and "hide for me" rows are
  user-scope).

### Deviations (ADR 005)
- **Icons:** no icon library is on the approved list, so `src/ui/Icon` draws placeholder Unicode glyphs behind
  an `IconName` type. See open questions.
- **Contract additions:** `descriptionKey`. `requirement(ctx)` gets the context without `enabledModules`, and
  may return `fixHref`/`fixLabelKey`. Plan §5 is annotated.
- `/module-disabled` lives in `src/app/(app)/` (same URL) so it can switch the module on. Plan §4 is updated.
- Push registration goes through RPCs instead of a plain insert, because a device token must move between
  accounts on a shared phone.
- The demo module is **not deleted yet**: the acceptance check on the phone needs it. Afterwards it is
  removed in one commit.
- **Bug found on device and fixed (930ad68):** switching a module on was rolled back, because the upload sent
  `module_settings.config` (TEXT on the device) as a JSON *string*, and the server's "config is an object" check
  rejected it (23514). The connector now sends the listed JSON columns as real JSON (`JSON_TEXT_COLUMNS` in
  `core/db/tables.ts`), and a test keeps that list in step with every jsonb column in the migrations. Later
  modules with JSON columns (care event data, symptoms, attendees) must add theirs.
- `@gorhom/bottom-sheet` 5.2.14 and `expo-notifications` 58.1.10 were installed with `npx expo install` (both
  on tech_stack §5). `GestureHandlerRootView` now wraps the app.

### Owner's steps and manual checks
1. ✅ (2026-11-29, with your OK) **Migration 0013 pushed** to `ourfold-dev` (`npx supabase db push --remote`).
   Remote history matches 0001–0013, and `db diff` (public + private) finds no differences.
2. ✅ (2026-11-29, build c93fade1, with your OK) **New Android development build** (new native module:
   expo-notifications), same keystore as before. **Install it** on the emulator (drag the APK onto the window)
   and on the second phone: open the build page on expo.dev → Install, or download the APK from the build's
   artifact link.
3. (Can wait) **Firebase for Android push**, manual_tasks **H6**. Local reminders don't need it.
4. `npx expo start --dev-client`, open the app on both devices (A = emulator, B = second phone, same family).
5. **Shell:** the app opens on **Today**. The tabs are Today · Calendar · Family. Track and Home are hidden,
   and there's no "+" in the header.
6. **Demo on/off (acceptance):** A: Family → Life stage & modules → switch **Demo module** on.
   - If the family has no child, it says it needs a child profile: add one (Family → Add a child).
   - Without restarting: Today shows the **Demo card**, the header shows **+** (the sheet lists "Demo"),
     a **Demo module** tab appears, and Calendar shows "Demo calendar item" today.
   - Switch it off: all of these disappear at once.
7. **Partner (acceptance):** with Demo on at A, B shows the same card, tab and "+" within a few seconds. Switch
   it off at A, and it disappears on B.
8. **Hide for me:** B: Life stage & modules → "Hide Demo module for me". It disappears on B only, and A still
   has it.
9. **Deep link to a disabled module (acceptance):** with Demo off, run this in PowerShell while the app is open
   on the emulator:
   ```powershell
   adb shell am start -a android.intent.action.VIEW -d "ourfold://demo"
   ```
   You should see "Demo module is off" with **Turn on**. Tap it, then "Open Demo module".
10. **Reminder:** Demo on → tap **+** → Demo → "Remind me in a minute". Android 13+ asks for notification
    permission now (not at launch): allow it. Lock the phone. Within a minute or two (timing is inexact on
    purpose) "Demo reminder" arrives. Tap it, and the Demo screen opens. Then: set another reminder, switch
    Demo off before it fires, and no notification comes.
11. **Android specifics:** the back button closes the Quick-Log sheet. In system Settings → Apps → Ourfold →
    Notifications there are channels named "Calendar" and "Demo module".
12. **Onboarding preset:** with a fresh account, Start a family → the life-stage screen appears → pick one →
    create the family. (Only the demo module exists yet, so a preset just switches it off. Custom leaves it.)
13. Light and dark mode: Today, Track, the Quick-Log sheet, Life stage & modules, Module disabled.
14. ⏸ iPhone: paused (Android-first).
15. Then tell Claude the check passed: Claude deletes the demo module (one commit) and Phase 4 is done.

### Open questions
- **Icon library:** may I add `@expo/vector-icons` (Expo's own, works on both platforms)? Until then the tabs
  use simple symbols. Or name another set you prefer.
- **Reactive Today priorities:** `priority(ctx)` only sees the shared context, so a widget can't rank itself by
  its module's own data (e.g. "last feed 3 h ago" → urgent). I suggest Phase 7 adds a hook-based variant,
  decided when the first real widget needs it.
- **Presets and later modules:** a preset switches only modules that exist, and the choice isn't stored. A
  family that picks "New baby" now won't automatically get Baby tracking when Phase 7 adds it. Store the
  chosen preset (e.g. in the family's module_settings config) so new modules switch on by themselves, or
  keep it manual?
- Still open from earlier phases: email-code SMTP, consent wording and policy URL, `set_member_role`.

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
