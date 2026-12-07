// notify-family (D16): sends the partner messages queued in push_outbox (migration 0024) as Expo pushes.
//
// Called with POST by the database (pg_net), never by the app: on a new message, and by the pg_cron sweep every
// minute. The caller proves itself with the shared secret in `x-notify-secret`. The secret lives only in the
// database's Vault (made there by the owner, manual_tasks.md H6b); the function asks the database whether the one
// it was sent matches (notify_family_secret_ok, migration 0025), so nothing is copied into the function's settings.
// verify_jwt is off for this function in config.toml because the database has no user JWT to send.
//
// Each run:
//   1. On a sweep, queue "isn't done yet" for today's tasks past their "not done by" time (logic.ts).
//   2. Claim waiting messages, re-check each (the task may be done, deleted or given to someone else by now; the
//      recipient may have left), apply their Settings, hold them through the quiet night, and send the rest.
//
// Environment: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase. The service role key lives
// only here (R5). EXPO_PUSH_URL is only for tests (a mocked endpoint); EXPO_ACCESS_TOKEN only if the owner turns
// on Expo's push security.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import {
  HIDDEN_BODY,
  askedDate,
  lateMessages,
  localNow,
  messageBody,
  notificationSettings,
  quietDelayMinutes,
  wanted,
  whenLabel,
  type ChoreFacts,
  type OutboxKind,
} from './logic.ts';

const EXPO_PUSH_URL = Deno.env.get('EXPO_PUSH_URL') ?? 'https://exp.host/--/api/v2/push/send';
const EXPO_BATCH = 100;
const CLAIM_LIMIT = 100;
/** The Android channel the app creates for chores (core/notifications, one channel per module). */
const CHANNEL_ID = 'chores';

interface OutboxRow {
  id: number;
  kind: OutboxKind;
  family_id: string;
  chore_id: string;
  recipient: string;
  actor: string | null;
  occurrence_date: string | null;
}

interface ChoreRow extends ChoreFacts {
  family_id: string;
  assigned_by: string | null;
  notify_when_done: boolean;
  deleted_at: string | null;
}

const CHORE_COLUMNS =
  'id, family_id, title, rrule, dtstart_local, due_date, due_time, assignee_user_id, assigned_by, created_by, ' +
  'notify_when_done, notify_if_not_done_by, deleted_at';

/** Whether the caller sent the Vault secret. Anything short, missing or unreadable is a no. */
async function callerAllowed(db: SupabaseClient, given: string | null): Promise<boolean> {
  if (!given || given.length < 32 || given.length > 512) return false;
  const { data, error } = await db.rpc('notify_family_secret_ok', { p_secret: given });
  return !error && data === true;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

// Reads -----------------------------------------------------------------------------------------------------------

async function familyZones(db: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await db.from('families').select('id, home_timezone').in('id', ids);
  if (error) throw new Error(`families: ${error.code}`);
  return new Map((data ?? []).map((row) => [row.id as string, row.home_timezone as string]));
}

/** Live completion (or skip) of one occurrence: null when it's open. */
async function completionOf(
  db: SupabaseClient,
  choreId: string,
  date: string,
): Promise<{ skipped: boolean } | null> {
  const { data, error } = await db
    .from('chore_completions')
    .select('skipped')
    .eq('chore_id', choreId)
    .eq('occurrence_date', date)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw new Error(`chore_completions: ${error.code}`);
  return data ? { skipped: data.skipped as boolean } : null;
}

async function isMember(db: SupabaseClient, familyId: string, userId: string): Promise<boolean> {
  const { data, error } = await db
    .from('family_members')
    .select('user_id')
    .eq('family_id', familyId)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw new Error(`family_members: ${error.code}`);
  return data !== null;
}

async function displayName(db: SupabaseClient, userId: string | null): Promise<string | null> {
  if (userId === null) return null;
  const { data } = await db.from('profiles').select('display_name').eq('id', userId).maybeSingle();
  const name = typeof data?.display_name === 'string' ? data.display_name.trim() : '';
  return name.length > 0 ? name : null;
}

async function prefsOf(db: SupabaseClient, userId: string) {
  const { data } = await db
    .from('module_settings')
    .select('config')
    .eq('user_id', userId)
    .eq('module_id', 'prefs')
    .is('deleted_at', null)
    .maybeSingle();
  return notificationSettings(data?.config ?? null);
}

// 1. "Not done by" --------------------------------------------------------------------------------------------------

async function queueLate(db: SupabaseClient, nowMs: number): Promise<number> {
  const { data, error } = await db
    .from('chores')
    .select(CHORE_COLUMNS)
    .not('notify_if_not_done_by', 'is', null)
    .is('deleted_at', null);
  if (error) throw new Error(`chores: ${error.code}`);
  const chores = (data ?? []) as unknown as ChoreRow[];
  if (chores.length === 0) return 0;

  const zones = await familyZones(db, [...new Set(chores.map((chore) => chore.family_id))]);
  const rows: Record<string, unknown>[] = [];
  for (const [familyId, zone] of zones) {
    const now = localNow(nowMs, zone);
    const own = chores.filter((chore) => chore.family_id === familyId);
    const { data: done, error: doneError } = await db
      .from('chore_completions')
      .select('chore_id, occurrence_date')
      .in('chore_id', own.map((chore) => chore.id))
      .eq('occurrence_date', now.date)
      .is('deleted_at', null);
    if (doneError) throw new Error(`chore_completions: ${doneError.code}`);
    const closed = new Set((done ?? []).map((row) => `${row.chore_id}:${row.occurrence_date}`));
    for (const late of lateMessages(own, closed, now)) {
      rows.push({
        kind: 'late',
        family_id: familyId,
        chore_id: late.choreId,
        recipient: late.recipient,
        actor: late.doer,
        occurrence_date: late.date,
        dedupe_key: `late:${late.choreId}:${late.date}`,
      });
    }
  }
  if (rows.length === 0) return 0;
  // Already told today: the unique dedupe_key skips it. Returns only the rows that are new.
  const { data: queued, error: insertError } = await db
    .from('push_outbox')
    .upsert(rows, { onConflict: 'dedupe_key', ignoreDuplicates: true })
    .select('id');
  if (insertError) throw new Error(`push_outbox: ${insertError.code}`);
  return queued?.length ?? 0;
}

// 2. Sending ----------------------------------------------------------------------------------------------------------

type Decision =
  | { send: true; body: string }
  | { send: false; outcome: string }
  | { holdMinutes: number };

/** Re-checks a message against the database as it is now, and words it. */
async function decide(db: SupabaseClient, row: OutboxRow, nowMs: number, zone: string): Promise<Decision> {
  const { data, error } = await db.from('chores').select(CHORE_COLUMNS).eq('id', row.chore_id).maybeSingle();
  if (error) throw new Error(`chores: ${error.code}`);
  const chore = data as unknown as ChoreRow | null;
  if (chore === null || chore.deleted_at !== null) return { send: false, outcome: 'deleted' };
  if (!(await isMember(db, row.family_id, row.recipient))) return { send: false, outcome: 'left' };

  const now = localNow(nowMs, zone);
  let when: string | undefined;
  switch (row.kind) {
    case 'asked': {
      if (chore.assignee_user_id !== row.recipient) return { send: false, outcome: 'reassigned' };
      const date = askedDate(chore, now.date);
      if (date !== null && (await completionOf(db, chore.id, date)) !== null) return { send: false, outcome: 'done' };
      when = whenLabel(date, chore.due_time, now.date);
      break;
    }
    case 'finished': {
      const done = row.occurrence_date === null ? null : await completionOf(db, chore.id, row.occurrence_date);
      if (done === null || done.skipped) return { send: false, outcome: 'undone' };
      break;
    }
    case 'late': {
      if (chore.notify_if_not_done_by === null) return { send: false, outcome: 'off' };
      if (chore.assignee_user_id === row.recipient) return { send: false, outcome: 'mine' };
      if (row.occurrence_date === null || (await completionOf(db, chore.id, row.occurrence_date)) !== null) {
        return { send: false, outcome: 'done' };
      }
      break;
    }
    case 'handed_back': {
      if (row.actor !== null && chore.assignee_user_id === row.actor) return { send: false, outcome: 'taken_back' };
      break;
    }
  }

  const settings = await prefsOf(db, row.recipient);
  if (!wanted(row.kind, settings)) return { send: false, outcome: 'off' };

  const hold = quietDelayMinutes(now.minutes);
  if (hold > 0) return { holdMinutes: hold };

  // For 'late' the name is the doer's, as it is now (null = Anyone).
  const who = row.kind === 'late' ? chore.assignee_user_id : row.actor;
  const body = settings.hideDetails
    ? HIDDEN_BODY
    : messageBody({
        kind: row.kind,
        title: chore.title,
        actorName: row.kind === 'late' && who === null ? null : ((await displayName(db, who)) ?? 'Someone'),
        ...(when === undefined ? {} : { when }),
      });
  return { send: true, body };
}

interface ExpoMessage {
  to: string;
  body: string;
  sound: 'default';
  priority: 'high';
  channelId: string;
  data: { url: string };
}

interface ExpoTicket {
  status: 'ok' | 'error';
  details?: { error?: string };
}

async function sendToExpo(messages: ExpoMessage[]): Promise<ExpoTicket[] | null> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const token = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (token) headers.Authorization = `Bearer ${token}`;
  const tickets: ExpoTicket[] = [];
  for (let i = 0; i < messages.length; i += EXPO_BATCH) {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(messages.slice(i, i + EXPO_BATCH)),
    });
    if (!response.ok) return null;
    const parsed = (await response.json()) as { data?: ExpoTicket[] };
    tickets.push(...(parsed.data ?? []));
  }
  return tickets;
}

async function finish(db: SupabaseClient, id: number, outcome: string) {
  await db.from('push_outbox').update({ sent_at: new Date().toISOString(), outcome }).eq('id', id);
}

async function drain(db: SupabaseClient, nowMs: number) {
  const { data, error } = await db.rpc('claim_push_outbox', { p_limit: CLAIM_LIMIT });
  if (error) throw new Error(`claim_push_outbox: ${error.code}`);
  const rows = (data ?? []) as OutboxRow[];
  const zones = await familyZones(db, [...new Set(rows.map((row) => row.family_id))]);
  const counts = { sent: 0, dropped: 0, held: 0, failed: 0 };

  for (const row of rows) {
    try {
      const decision = await decide(db, row, nowMs, zones.get(row.family_id) ?? 'UTC');
      if ('holdMinutes' in decision) {
        const sendAfter = new Date(nowMs + decision.holdMinutes * 60_000).toISOString();
        await db.from('push_outbox').update({ send_after: sendAfter, claimed_at: null }).eq('id', row.id);
        counts.held += 1;
        continue;
      }
      if (!decision.send) {
        await finish(db, row.id, decision.outcome);
        counts.dropped += 1;
        continue;
      }
      const { data: tokens } = await db.from('push_tokens').select('token').eq('user_id', row.recipient);
      const list = (tokens ?? []).map((t) => t.token as string);
      if (list.length === 0) {
        await finish(db, row.id, 'no_tokens');
        counts.dropped += 1;
        continue;
      }
      const messages = list.map<ExpoMessage>((to) => ({
        to,
        body: decision.body,
        sound: 'default',
        priority: 'high',
        channelId: CHANNEL_ID,
        data: { url: `/chore/${row.chore_id}` },
      }));
      const tickets = await sendToExpo(messages);
      if (tickets === null) {
        // Expo didn't take it: unclaim, and the next sweep tries again (five tries in all).
        await db.from('push_outbox').update({ claimed_at: null, outcome: 'expo_unavailable' }).eq('id', row.id);
        counts.failed += 1;
        continue;
      }
      // A phone that uninstalled the app: forget its token.
      const gone = list.filter((_, i) => tickets[i]?.details?.error === 'DeviceNotRegistered');
      if (gone.length > 0) await db.from('push_tokens').delete().in('token', gone);
      await finish(db, row.id, tickets.some((ticket) => ticket.status === 'ok') ? 'sent' : 'expo_error');
      counts.sent += 1;
    } catch (cause) {
      // Logged without names or task titles (privacy); the claim lapses and a later sweep retries.
      console.error('notify-family: message failed', row.id, cause instanceof Error ? cause.message : 'unknown');
      counts.failed += 1;
    }
  }
  return counts;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  if (!(await callerAllowed(db, request.headers.get('x-notify-secret')))) {
    return json({ error: 'unauthorized' }, 401);
  }
  const reason = await request
    .json()
    .then((body: { reason?: unknown }) => (typeof body?.reason === 'string' ? body.reason : 'queued'))
    .catch(() => 'queued');

  const nowMs = Date.now();
  try {
    const late = reason === 'sweep' ? await queueLate(db, nowMs) : 0;
    const counts = await drain(db, nowMs);
    return json({ late, ...counts });
  } catch (cause) {
    console.error('notify-family: run failed', cause instanceof Error ? cause.message : 'unknown');
    return json({ error: 'failed' }, 500);
  }
});
