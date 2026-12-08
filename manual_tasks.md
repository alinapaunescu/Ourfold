# Manual Tasks: what you (the human) must do

> Claude Code can write, test and commit all the code, but it **cannot** buy accounts, accept legal agreements, type your passwords, tap things on your phones, or run interactive logins. This file lists every one of those steps.
>
> **Start with the "Order of operations" table**, which tells you what to do when. The lettered Parts below hold the step-by-step details. (The execution plan refers to these letters, so they stay fixed.)

**What I first checked on this PC (2026-11-23, before setup; see the checklist at the bottom for the current state):**
- ✅ Project folder `C:\Users\Alina\Documents\HomeBase` exists, holds only these docs, and is **not** inside OneDrive (good: OneDrive syncing `node_modules` causes constant breakage).
- ✅ Node.js **v24.21.0** (an LTS line, which Expo supports) and Git **2.54** are installed.
- ❌ Not installed yet: **Docker Desktop**, **EAS CLI**, **Android Studio**.
- ❌ Git identity (`user.name` / `user.email`) and Git long-path support are not set yet.
- ⚠️ This is a **Windows** PC: no Xcode, no iOS Simulator. You test on your **real iPhone** plus the **Android emulator** (that's the plan, nothing is missing).

---

## Order of operations

| When | Do this | Part |
|---|---|---|
| **Today** (things that take days or weeks) | Start Apple Developer enrollment (and the D-U-N-S number if you're enrolling as an organization) | B1 |
| | Run the name checks and register the domain | A3 |
| | *Optional now:* create the Google Play developer account (identity checks take days, and personal accounts face a 14-day testing rule) | I1 |
| **Before Phase 0** | Choose the app identifier | A4 |
| | Create Expo, Supabase (dev project) and GitHub accounts | B2–B4 |
| | Install Docker, EAS CLI and Android Studio; set up the emulator; set up Git | B5–B6 |
| | `eas login` | C |
| **During Phase 0** (Claude will ask) | Register the iPhone, run the first iOS and Android builds, install them | C1–C2 |
| **Before Phase 1** | Docker running; `npx supabase login`; link the project after Claude runs `supabase init` | C |
| **Before Phase 3** | PowerSync | D |
| | Google sign-in setup (Google Cloud + Supabase) | H1–H5 |
| | Supabase auth settings; fill in `.env.local` | E, E1 |
| **Before Phase 4** | Firebase for Android push | H6 |
| **Phases 8–14** | Content, legal, store items | F |
| **Android release** (after iOS) | Google Play listing and testing | I |

---

## Part A: Decisions & hardware

| # | Task | Why |
|---|---|---|
| A1 | **Have your iPhone** (recent iOS) and its cable handy. | Real-device testing through a development build. |
| A2 | **The Android emulator on this PC is now required** (set up in B6). If the co-parent has a real Android phone, it can be used too (C2). | Every phase is tested on iPhone **and** Android, so Android never breaks. |
| A3 | **Name: Ourfold** ✅ (a web search on 2026-11-08 found no conflicting app). Before you commit for good:<br>1. Search "Ourfold" in the App Store on your iPhone and in the Google Play Store.<br>2. Search the trademark registers for software and health-related services: the USPTO trademark search (US) and EUIPO eSearch (EU).<br>3. Register a domain at any registrar (Cloudflare, Namecheap, Porkbun…). **Chosen domain: ourfoldapp.com** (still unregistered on 2026-11-23: register it soon so nobody else takes it). It will host your privacy policy (F3) and make invite links open the app (F10).<br>4. Reserve the name in App Store Connect as soon as your Apple account is active (F5).<br>Suggested store name: "Ourfold: Family, Baby & Cycle". | The name ends up in the identifier, links and store listings. Changing it later is painful. |
| A4 | **App identifier: `com.ourfoldapp.app`** ✅ (matches the domain **ourfoldapp.com**). It is used as **both** the iOS bundle identifier and the Android package name. It must be globally unique and **can never be changed** after release. | Needed in `app.config.ts` and for the Google sign-in setup. |
| A5 | **Decide: individual or organization developer accounts** (see the warnings in B1 and I1). One D-U-N-S number works for both Apple and Google. | Affects how long setup takes. |

---

## Part B: Accounts & software

### B1. Apple Developer Program (**required**, US$99/year): start today
1. Make sure your Apple ID has two-factor authentication on (iPhone → Settings → your name → Sign-In & Security).
2. Go to https://developer.apple.com/programs/enroll/ and sign in.
3. **Individual or organization?** App Store Review Guideline 5.1.1(ix) says apps in highly regulated fields, explicitly including **healthcare**, *should be submitted by a legal entity*. Period, pregnancy and baby-health apps are often judged under this rule.
   - **Recommended: organization** (company/LLC/SRL, etc.). You need a free **D-U-N-S number**: Apple's enrollment flow links to a lookup/request tool. It can take **1–3 weeks**.
   - **Faster: individual.** Development and TestFlight work fine. You can transfer the account to an organization before public release.
4. Pay and wait for the "Welcome to the Apple Developer Program" email. You need it before the first iPhone build in Phase 0.

### B2. Expo account (free to start)
1. Sign up at https://expo.dev/signup.
2. The free plan includes a limited number of cloud builds per month in a slower queue. That's enough for development. Check https://expo.dev/pricing if you hit the limit (building iOS **and** Android counts double).

### B3. Supabase account + development project
1. Sign up at https://supabase.com.
2. Click **New project**. Name it `ourfold-dev`.
3. **Region:** the one closest to your users. If you or your users are in the EU, pick an **EU region** (e.g. Frankfurt), because health data is "special category" data under GDPR.
4. **Database password:** click *Generate*, then **save it in your password manager**. Never paste it into the Claude chat.
5. Don't create a production project yet (that's Phase 14).

### B4. GitHub account + private repository (recommended)
1. On https://github.com click **New repository**, name it `ourfold`, set it to **Private**, and leave it empty (no README, no .gitignore).
2. Optional: install the GitHub CLI with `winget install GitHub.cli`, then run `gh auth login` **yourself**.

### B5. Install software on this PC
Open **PowerShell** (Start → type "PowerShell"). Some installers ask for admin rights. Approve them yourself.

1. **Docker Desktop** (local database + security tests from Phase 1):
   ```bash
   winget install Docker.DockerDesktop
   ```
   Reboot. Start Docker Desktop, accept the **WSL 2** setup it offers, and sign-in is optional. Free for personal use and small businesses (check Docker's licence terms). Check it with `docker --version`.
2. **EAS CLI** (Expo's cloud build tool):
   ```bash
   npm install -g eas-cli
   ```
   Check it with `eas --version`.
3. **Git identity** (replace the placeholders with your name and email):
   ```bash
   git config --global user.name "Your Name"
   ```
   ```bash
   git config --global user.email "you@example.com"
   ```
4. **Git long paths:**
   ```bash
   git config --global core.longpaths true
   ```
5. **Windows long paths** (needs admin): **Settings → System → Advanced** (called *For developers* on some versions) → turn on **"Enable long paths"**. Claude won't change system settings for you.
6. Optional: VS Code, to browse the code yourself:
   ```bash
   winget install Microsoft.VisualStudioCode
   ```

### B6. Android Studio + emulator (**required**)
1. Install:
   ```bash
   winget install Google.AndroidStudio
   ```
2. Open Android Studio and run the setup wizard with **Standard** settings. It downloads the Android SDK. If it warns about virtualization or the "Windows Hypervisor Platform", follow its link and enable it (and enable virtualization in your PC's BIOS if it says it's off).
3. Create the emulator: **More Actions → Virtual Device Manager → Create virtual device** → pick a **Pixel** phone → choose a system image **labelled "Google Play"** (needed for Google sign-in and push notifications) → Finish. Press ▶ to start it once to check it boots.
4. Let the command line find the Android tools. These are user environment variables and only affect your account:
   - Start → type **"environment variables"** → *Edit environment variables for your account*.
   - **New…** → Name `ANDROID_HOME`, Value `C:\Users\Alina\AppData\Local\Android\Sdk`
   - Select **Path** → **Edit** → **New** → `C:\Users\Alina\AppData\Local\Android\Sdk\platform-tools`
   - Close and reopen PowerShell, then check it with `adb --version`.

---

## Part C: CLI logins you run yourself

These are **interactive and take passwords**, so you run them, not Claude. Open PowerShell **in the project folder** (`C:\Users\Alina\Documents\HomeBase`):

1. Before Phase 0:
   ```bash
   eas login
   ```
2. Before Phase 1 (opens your browser):
   ```bash
   npx supabase login
   ```
3. In Phase 1, after Claude has run `supabase init`, link the dev project. The **project ref** is in your dashboard URL (`supabase.com/dashboard/project/<ref>`). It asks for the database password from B3:
   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```

### C1. iPhone: register and install (⏸ paused: Android-first until the Apple account exists)
1. Run this, choose **Website**, and open the link/QR code **on the iPhone in Safari**:
   ```bash
   eas device:create
   ```
   Install the profile (iPhone **Settings → General → VPN & Device Management**).
2. Run the first iOS build. It asks for your Apple ID and lets EAS create certificates and switch on Sign in with Apple and Push. Answer **Yes** to letting EAS manage credentials:
   ```bash
   eas build --profile development --platform ios
   ```
3. Open the install link/QR code from EAS on the iPhone. Then go to **Settings → Privacy & Security → Developer Mode → On** (the phone restarts).

### C2. Android: install (during Phase 0, when Claude asks)
1. Run the first Android build. Answer **Yes** when EAS offers to generate an Android keystore (it stores it safely for you):
   ```bash
   eas build --profile development --platform android
   ```
2. **Emulator:** start it from Android Studio, download the `.apk` from the EAS link, and **drag the file onto the emulator window**.
3. **Partner's real Android phone (optional):** open the EAS link on the phone, download the APK, and allow "Install unknown apps" for the browser when asked.

### C3. Running the app day to day
Claude (or you) runs `npx expo start --dev-client`. On the iPhone, open Ourfold. For the emulator, press **`a`** in that terminal. Phones and PC must be on the **same Wi-Fi**. When Windows Firewall asks about Node.js, allow **private networks**. If the network blocks it, use `npx expo start --dev-client --tunnel`.

---

## Part D: PowerSync (before Phase 3, after Phase 1)

1. Sign up at https://www.powersync.com (free tier is fine for development).
2. Create a project/instance in a region near your Supabase region.
3. Connect it to `ourfold-dev` with the **manual** database connection, **not** the "Set Up with Supabase" button
   (that one creates a publication for *all* tables, including invites and push tokens, which must not sync).
   Use the `powersync_role` database user (Claude creates it in a migration, then you set its password in the
   Supabase SQL Editor) and Supabase's **Direct** connection string.
   - Don't run the guide's `CREATE PUBLICATION` SQL: Phase 1 already created the `powersync` publication.
4. In the instance's **client auth** settings, enable **Supabase Auth**.
5. Copy the **instance URL** (`https://<id>.powersync.journeyapps.com`) for Part E.
6. Deploy `powersync/sync-config.yaml` (Phase 3): PowerSync dashboard → dev instance → **Sync Streams** → replace the contents with the file → **Validate** → **Deploy**. Redeploy whenever that file changes.

---

## Part E: The `.env.local` file (before Phase 3)

Claude creates `.env.example`. You create `.env.local` next to it (it's gitignored) and fill in:

| Variable | Where to find it | Public? |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API / Data API → Project URL | ✅ yes |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys → **publishable** key (older projects call it **anon**) | ✅ yes (security rules protect data) |
| `EXPO_PUBLIC_POWERSYNC_URL` | D5 | ✅ yes |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | H2 | ✅ yes |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | H4 (leave empty while Android-first) | ✅ yes |

**Never** put these in the project folder, in git or in the chat:
- ❌ Supabase **secret / service_role** key. It only lives in Supabase as an Edge Function secret, which you set yourself when Phase 12/14 asks.
- ❌ Database password, Apple ID password, Apple `.p8` keys, PowerSync admin tokens.
- ❌ Google OAuth **client secret** (H5: you paste it straight into Supabase).
- ❌ Firebase **service account key** JSON (H6: you upload it straight to EAS, then delete it).

When you're done, tell Claude "the .env.local file is filled in".

### E1. Supabase Auth settings (before Phase 3)
1. ⏸ *(skip while Android-first)* **Apple:** Supabase → Authentication → Sign In / Providers → **Apple** → enable → put your identifier (A4) under *Client IDs* → Save. (The secret-key fields are for web sign-in. Leave them empty.)
2. **Email code:** Authentication → Email Templates → **Magic Link** template → make sure the body contains `{{ .Token }}` (users type the 6-digit code) → Save.
3. **Account linking:** Authentication → Sign In / Providers (or Settings) → turn on **"Allow manual linking"**, so users can add Google/email to an Apple account before switching to Android.
4. **Before TestFlight (Phase 14):** set up custom SMTP (Resend, Postmark, Amazon SES…) under Authentication → SMTP Settings. The built-in sender is heavily rate-limited.

---

## Part H: Google sign-in & Android push (H1–H5 before Phase 3, H6 before Phase 4)

### H1. Google Cloud project + consent screen
1. Go to https://console.cloud.google.com and sign in with the Google account that will own the app.
2. Top bar project picker → **New project** → name it `ourfold` → Create, then select it.
3. Menu → **Google Auth Platform** (older UI: *APIs & Services → OAuth consent screen*) → **Get started**: app name "Ourfold", your support email, audience **External**, your contact email → Create.
4. Under **Data access / Scopes**, keep only the basic `email`, `profile` and `openid` scopes.
5. While testing, add yourself and the co-parent under **Audience → Test users**. Before public release, click **Publish app** (Google may ask for a privacy policy URL, which is F3).

### H2. Web client ID (used by both platforms and by Supabase)
1. **Google Auth Platform → Clients → Create client** → type **Web application** → name it "Ourfold Supabase" → Create.
2. Copy the **Client ID** into `.env.local` as `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
3. Keep the **Client secret** dialog open for H5. Don't save it in the project.

### H3. Android client IDs (one per signing key)
1. After the first Android build (C2), run this in the project folder:
   ```bash
   eas credentials
   ```
   Choose **Android → development** (or the profile Claude names) → **Keystore**. Copy the **SHA-1 fingerprint** it shows.
2. **Clients → Create client** → type **Android** → package name = your identifier (A4) → paste the SHA-1 → Create. (Nothing to copy; Google matches it automatically.)
3. Repeat for every other signing key Claude tells you about: the EAS **production** keystore, and later the **Play App Signing** key from Play Console → *Test and release → App integrity*. A missing fingerprint causes the `DEVELOPER_ERROR` failure on Android.

### H4. iOS client ID (⏸ skip while Android-first)
1. **Clients → Create client** → type **iOS** → bundle ID = your identifier (A4) → Create.
2. Copy the **Client ID** into `.env.local` as `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`. Claude derives the "reversed client ID" URL scheme from it.

### H5. Turn on Google in Supabase
1. Supabase → Authentication → Sign In / Providers → **Google** → enable.
2. **Client IDs:** paste the Web, iOS and Android client IDs, comma-separated (Web first).
3. **Client secret:** paste the secret from H2 → Save.
4. If Supabase's React Native Google guide (Claude will point you to it) says to turn on **"Skip nonce checks"** for iOS, do so.

### H6. Firebase, used only for Android push notifications (before Phase 4)
✅ **Done 2026-12-08.** The key was uploaded on expo.dev → project → Credentials → Android → `com.ourfoldapp.app` →
**FCM V1 service account key**, which is simpler than step 4's `eas credentials` and covers every build profile.
1. Go to https://console.firebase.google.com → **Create a project** → pick the existing Google Cloud project **`ourfold`** from H1 → when asked about **Google Analytics, turn it OFF** (privacy) → Create.
2. Project overview → **Add app → Android** → package name = your identifier (A4) → Register → **Download `google-services.json`** → save it into `C:\Users\Alina\Documents\HomeBase\` (Claude keeps it out of git and wires it into the cloud build). Skip the remaining SDK steps in the wizard: Claude handles the config, and we don't use other Firebase SDKs.
3. ⚙️ **Project settings → Service accounts → Generate new private key** → this downloads a JSON key. **This one is secret.**
4. Upload it to EAS:
   ```bash
   eas credentials
   ```
   Choose **Android → production** (then repeat for **development**) → **Google Service Account → Push Notifications (FCM V1)** → upload the JSON.
5. **Delete the downloaded service-account JSON** from your Downloads folder (and empty the Recycle Bin). EAS keeps the copy it needs.
6. Tell Claude "Firebase is set up".

### H6b. Turn on push between parents (D16, after H6)
Migrations 0024–0025 and the `notify-family` Edge Function are pushed and deployed by Claude with your OK. The
database and the function share one secret, so only your database can make the function send. The secret is
made inside the database and never leaves it: there is nothing to copy.
1. Supabase (project **ourfold-dev**) → **SQL Editor** → paste these two lines → **Run**:
   ```sql
   select vault.create_secret('https://nhqfutvwitppqegnfxyq.supabase.co/functions/v1/notify-family', 'notify_family_url');
   select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'notify_family_secret');
   ```
   Each line shows an id. If one says the name already exists, that part is done.
2. Tell Claude "push secrets are set". From then on a change on one phone reaches the other within a minute.

---

## Part F: Content, legal & store items (start early; needed by Phases 8–14)

| # | Task | Needed by |
|---|---|---|
| F1 | **Medical/developmental content.** Claude creates placeholders (`TODO(content-review)`) and will **not** invent medical facts. You (ideally with a pediatric nurse/doctor or midwife) supply or approve: development-window texts and play ideas (**original wording, not copied or paraphrased from The Wonder Weeks**), milestone checklists (CDC's public-domain "Learn the Signs. Act Early." material is a starting point), pregnancy week-by-week texts. | Phases 8, 10 |
| F2 | **Support resources** for the pregnancy-loss flow (helplines/charities in your launch countries). | Phase 10 |
| F3 | **Privacy policy, terms, support page** at public URLs (on your domain from A3, or GitHub Pages/Notion). Because the app handles health data, **have a lawyer or a GDPR-aware privacy service review the policy**. | Phase 3 (placeholder OK), required by Phase 14 and Google's consent screen |
| F4 | **Effort weights** for Fair Share (Claude proposes defaults for you to tune). | Phase 13 |
| F5 | **App Store Connect record**: App Store Connect → Apps → **+** → New App → pick your bundle ID. This **reserves the name**. | Any time after B1 |
| F6 | **Demo accounts for reviewers** (Apple and Google): two accounts in the *production* project, in one family with sample data. Claude writes the seed and the notes. You create the accounts and enter the details in the store consoles. | Phase 14 / Android release |
| F7 | **Apple privacy labels**: Claude generates `docs/app_store/privacy_labels.md`, and you enter it in App Store Connect. | Phase 14 |
| F8 | **Screenshots, icon, description, keywords, age rating, export-compliance answer** (both stores). Claude drafts the texts. You approve and enter them. | Phase 14 / Android release |
| F9 | (Stretch) **WHO Child Growth Standards** tables, downloaded from the WHO website when that phase comes. | Stretch S3 |
| F10 | **Invite-link files on your domain**: Claude generates `apple-app-site-association` and `assetlinks.json`. You upload them to `https://<your-domain>/.well-known/`. | Phase 14 |

---

## Part I: Google Play (for the Android release; the account can be created early)

### I1. Google Play Console account (US$25 one-time)
1. Go to https://play.google.com/console/signup and sign in with the Google account from H1.
2. Choose **Organization** (recommended, using the same D-U-N-S number as Apple) or **Personal**.
   - ⚠️ New **personal** accounts must run a **closed test with at least 12 testers for 14 days in a row** before they may publish. Organization accounts skip this.
3. Complete identity verification (an ID document; it can take a few days) and pay the fee.

### I2. When Android release time comes (after the iOS launch)
1. Play Console → **Create app** → name "Ourfold", app type, free/paid, accept the declarations.
2. **App content** section: privacy policy URL (F3), **Data safety** form (Claude drafts `docs/play_store/data_safety.md`), **Health apps declaration** (Claude drafts `docs/play_store/health_declaration.md`), ads = none, target audience = adults, content rating questionnaire.
3. Testing: create a **closed testing** track and add your testers' emails (12+ for 14 days if personal).
4. **Upload the first app bundle (`.aab`) by hand** (Google requires the first upload to be manual). Claude produces it with `eas build --profile production --platform android`. Later uploads can use `eas submit -p android`, which needs a Play service-account key: Claude will walk you through it then.
5. After first upload: **Test and release → App integrity** → copy the **Play App Signing SHA-1** and add it as another Android client in H3.

---

## Part G: Claude Code permissions & working style

1. **Folder access:** Claude has read/write access to `C:\Users\Alina\Documents\HomeBase` in this session. Keep all project work inside it.
2. **Command approvals:** say *"set up the project permissions allowlist"* and Claude will propose a `.claude/settings.json` for you to approve. Suggested allowlist:
   - `npm run *`, `npm install`, `npm ci`, `npx expo install *`, `npx expo start *`, `npx jest *`, `npx tsc *`, `npx eslint *`, `npx depcruise *`
   - `npx supabase start | stop | status | test db | migration new | db reset` (local only)
   - `git status | diff | add | commit | log | branch | checkout -b`
   - **Keep asking for:** `npx supabase db push` (remote database), `git push`, `eas build`, `eas submit`, `eas update`, `eas credentials`, anything deleting files outside the project.
3. **Git:** Claude runs `git init` in Phase 0. Give it your GitHub repo URL (B4) to add the remote. Pushing needs your OK each time unless you say otherwise.
4. **Each phase:** start a session, paste the phase-start prompt from `execution_plan.md §0` (replace `<N>`), then do the iPhone **and** Android checks listed in `docs/progress.md` before approving the next phase.

---

## Checklist: ready for Phase 0?

- [x] A3: name chosen (Ourfold). Still to do: store + trademark search, **register ourfoldapp.com**
- [x] A4: identifier `com.ourfoldapp.app` (iOS and Android)
- [x] B1: Apple Developer enrollment started (reported 2026-11-23; must be approved before the first iPhone build)
- [x] B2: Expo account (verified: logged in as `alinanae`)
- [x] B3: Supabase `ourfold-dev` project, DB password in your password manager (reported)
- [x] B4: private GitHub repo `alinapaunescu/Ourfold` (added as the `origin` remote; nothing pushed yet)
- [x] B5: Docker 29.9 (running), EAS CLI 27.11, Git identity, Git long paths, Windows long paths (fixed)
- [x] B6: Android SDK, `Pixel_10` emulator with Google Play, platform-tools on PATH, `ANDROID_HOME` (fixed)
- [x] C: `eas login` done (verified)
- [ ] Optional: I1 Google Play account started

## Checklist: ready for Phase 3? (Android-first, done 2026-11-28 with Claude driving Chrome)

- [x] D: PowerSync Development instance connected to `ourfold-dev` as `powersync_role` (manual connection, no guided setup), Supabase Auth on (JWT signing keys, no legacy secret), instance URL in `.env.local`. Sync config is deployed in Phase 3.
- [x] E: `.env.local` filled (Supabase URL, publishable key, PowerSync URL, Google Web client ID; iOS ID empty).
- [x] E1: manual linking on. ⚠️ Email-code sign-in: the default Supabase email only has a link, and editing templates needs custom SMTP (decision pending; Google sign-in covers testing).
- [x] H1: Google Cloud project `ourfold` (no billing), consent screen External/Testing, test user: owner. ⏳ add the second parent's Gmail.
- [x] H2: Web client "Ourfold Supabase". [x] H3: Android client "Ourfold Android (EAS development)" with the EAS dev keystore SHA-1 (37:21:…:2C:71). ⏸ H4 (iOS).
- [x] H5: Google provider enabled in Supabase with Web + Android client IDs and the secret (pasted by the owner).

Parts F come later. Claude will remind you at the start of the phase that needs them.
