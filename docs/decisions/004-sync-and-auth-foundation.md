# 004: Sync and sign-in foundation (Phase 3)

**Date:** 2026-11-28 · **Status:** accepted

**PowerSync SDK v2.** `@powersync/react-native` 2.x bundles the OP-SQLite driver, so the separate
`@powersync/op-sqlite` package the plan listed is no longer needed and was not installed. Only
`@op-engineering/op-sqlite` is installed, pinned to `^18.2.5` because the SDK's peer range is `>=17.1 <19`.
SQLCipher is switched on with `"op-sqlite": { "sqlcipher": true }` in package.json. The database key is
32 random bytes from `expo-crypto`, stored in SecureStore (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`) and passed
as `database.sqliteOptions.encryptionKey`. The SDK's hooks come from `@powersync/react`. No polyfills are
needed in v2.

**Sync Streams (edition 3)** replace the plan's "buckets", in `powersync/sync-config.yaml`. There are three
auto-subscribed streams: `family` (every table with a `family_id` the user is an active member of),
`co_member_profiles`, and `user_private` (own profile, consents, personal module settings). They mirror the
RLS policies. A test checks that the streamed tables, the `powersync` publication and the `powersync_role`
grants list the same tables.

**Uploads.** The connector follows §7: PUT → upsert, PATCH → update of the changed columns only, and
DELETE → never sent. A permanent rejection is written to the device-only `sync_errors` table and the
remaining operations still upload, so one bad row can't block the queue. This goes beyond the reference
connector, which discards the rest of the transaction. Besides classes 22, 23 and 42501, these errors are
also permanent, because a retry can never succeed: `42703`, `42P01`, `PGRST204` and `PGRST205`, which all
mean the table or column doesn't exist. Everything else is retried.

**Sign-in.** The Supabase session lives in SecureStore, split into chunks of 1,800 characters because
Android warns above 2 KB per value. We use our own chunking instead of the AES + AsyncStorage pattern in
Supabase's docs, which needs two dependencies that aren't on the approved list. Sign in with Apple and
`expo-apple-authentication` are deferred until the Apple Developer account exists (Android-first). The sign-in
screen marks the iPhone-only slot. The Google config plugin is only added once an iOS client ID exists,
because Android needs no native Google config.

**Root guard.** After sign-in, the app waits for PowerSync's first full download before deciding between
onboarding and the app, so a returning user on a new phone isn't shown "create a family". After that the
decision is made offline from local data: the app opens when the user has an active family and a health-data
consent. Membership changes (create, join, leave) remain online-only RPCs.

**Connection method (added 2026-11-29).** The app connects with `SyncStreamConnectionMethod.WEB_SOCKET`,
not the SDK's default HTTP streaming. In Android development builds, `expo-dev-launcher` instruments OkHttp for
its network inspector, and that holds streamed responses: every `/sync/stream` request timed out after 30 s even
though the service was healthy. WebSockets bypass OkHttp's response handling and are a fully supported method
(the SDK's own fallback). Turning the inspector off (`EX_DEV_CLIENT_NETWORK_INSPECTOR=false`) would also work
but needs a config plugin and a new build.
