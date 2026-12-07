// End-to-end test of the notify-family Edge Function (D16) against the local Supabase stack, with a mocked Expo
// push endpoint, as Phase 12 planned. Not part of `npm run verify` (it needs Docker and the full local stack).
//
//   npx supabase start            (the full stack: the function runs in the edge runtime behind Kong)
//   node scripts/notify-family-e2e.mjs
//
// It puts a made-up shared secret in the local Vault, starts `supabase functions serve notify-family` pointed at
// the mock, seeds a family through the real triggers, calls the function as the pg_cron sweep would, checks what the
// mock received, and removes what it seeded. Uses `docker exec` for SQL, so the database port needn't be open.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DB_CONTAINER = 'supabase_db_ourfold';
// The API port can be moved when Windows reserves 54321 (SUPABASE_API_PORT=55321 npx supabase start).
const FUNCTION_URL = `http://127.0.0.1:${process.env.SUPABASE_API_PORT ?? '54321'}/functions/v1/notify-family`;
const MOCK_PORT = 4599;
// A made-up value for the local database only; the real one is made in ourfold-dev's Vault (H6b).
const TEST_SECRET = 'local-e2e-test-value-not-a-real-secret-000000';

const SAM = 'e2e00000-0000-4000-8000-000000000001';
const ALEX = 'e2e00000-0000-4000-8000-000000000002';
const FAMILY = 'e2e0f000-0000-4000-8000-000000000001';
const NAPPIES = 'e2e0c000-0000-4000-8000-000000000001';
const BINS = 'e2e0c000-0000-4000-8000-000000000002';
const NURSERY = 'e2e0c000-0000-4000-8000-000000000003';

// A zone where it's daytime now, so quiet nights don't hold the messages.
const ZONES = ['Europe/Bucharest', 'UTC', 'America/New_York', 'America/Los_Angeles', 'Asia/Kolkata', 'Asia/Tokyo',
  'Pacific/Auckland'];
function localParts(zone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(Date.now());
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}
const zone = ZONES.find((candidate) => {
  const { hour } = localParts(candidate);
  return hour >= 8 && hour <= 20;
});
if (!zone) throw new Error('no daytime zone found');
const today = localParts(zone).date;

function psql(sql) {
  return execFileSync('docker', ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres',
    '-v', 'ON_ERROR_STOP=1', '-q', '-t', '-A'], { input: sql, encoding: 'utf8' }).trim();
}

const cleanup = `
  delete from public.push_outbox where family_id = '${FAMILY}';
  delete from public.chore_completions where family_id = '${FAMILY}';
  delete from public.chores where family_id = '${FAMILY}';
  delete from public.module_settings where user_id in ('${SAM}', '${ALEX}');
  delete from public.push_tokens where user_id in ('${SAM}', '${ALEX}');
  delete from public.family_members where family_id = '${FAMILY}';
  delete from public.families where id = '${FAMILY}';
  delete from auth.users where id in ('${SAM}', '${ALEX}');
  delete from vault.secrets where name = 'notify_family_secret';
`;

const seed = `
  begin;
  select vault.create_secret('${TEST_SECRET}', 'notify_family_secret');
  select tests.create_user('${SAM}', 'sam-e2e@test.local', 'Sam');
  select tests.create_user('${ALEX}', 'alex-e2e@test.local', 'Alex');
  insert into public.families (id, name, home_timezone) values ('${FAMILY}', 'E2E family', '${zone}');
  insert into public.family_members (family_id, user_id, role) values
    ('${FAMILY}', '${SAM}', 'owner'), ('${FAMILY}', '${ALEX}', 'adult');
  insert into public.push_tokens (user_id, token, platform) values
    ('${SAM}', 'ExponentPushToken[e2e-sam]', 'android'),
    ('${ALEX}', 'ExponentPushToken[e2e-alex]', 'android'),
    ('${ALEX}', 'ExponentPushToken[e2e-gone]', 'android');
  -- Alex hides details on the lock screen.
  insert into public.module_settings (module_id, user_id, enabled, config)
  values ('prefs', '${ALEX}', true, '{"notifications":{"hideDetails":true}}');

  -- Sam gives Alex three tasks.
  select tests.authenticate_as('${SAM}');
  insert into public.chores (id, family_id, title, effort, due_date, due_time, sort_key, assignee_user_id,
                             assigned_by, notify_when_done)
  values ('${NAPPIES}', '${FAMILY}', 'Buy nappies', 1, '${today}', '18:00', 'a0', '${ALEX}', '${SAM}', true);
  insert into public.chores (id, family_id, title, effort, due_date, sort_key, assignee_user_id, assigned_by,
                             notify_if_not_done_by)
  values ('${BINS}', '${FAMILY}', 'Bins', 1, '${today}', 'a1', '${ALEX}', '${SAM}', '00:00');
  insert into public.chores (id, family_id, title, effort, due_date, sort_key, assignee_user_id, assigned_by)
  values ('${NURSERY}', '${FAMILY}', 'Call nursery', 1, '${today}', 'a2', '${ALEX}', '${SAM}');

  -- Before anything is sent, Alex ticks Buy nappies and hands Call nursery back.
  select tests.authenticate_as('${ALEX}');
  insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at)
  values (gen_random_uuid(), '${FAMILY}', '${NAPPIES}', '${today}', now());
  update public.chores set assignee_user_id = null where id = '${NURSERY}';
  commit;
`;

// The mock Expo push endpoint ---------------------------------------------------------------------------------------
const received = [];
const mock = http.createServer((request, response) => {
  let body = '';
  request.on('data', (chunk) => (body += chunk));
  request.on('end', () => {
    const messages = JSON.parse(body);
    received.push(...messages);
    const data = messages.map((message) =>
      message.to === 'ExponentPushToken[e2e-gone]'
        ? { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }
        : { status: 'ok', id: `ticket-${received.length}` },
    );
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ data }));
  });
});

async function waitForFunction(serve) {
  for (let i = 0; i < 90; i += 1) {
    if (serve.exitCode !== null) throw new Error('functions serve exited');
    try {
      const response = await fetch(FUNCTION_URL, { method: 'GET' });
      if (response.status === 405) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('the function did not start');
}

async function call(secret) {
  const response = await fetch(FUNCTION_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-notify-secret': secret },
    body: JSON.stringify({ reason: 'sweep' }),
  });
  return { status: response.status, body: await response.json() };
}

let failures = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok' : 'NOT OK'} - ${name}${ok ? '' : `\n    expected ${JSON.stringify(expected)}\n    got      ${JSON.stringify(actual)}`}`);
}

const envDir = mkdtempSync(join(tmpdir(), 'notify-family-'));
const envFile = join(envDir, '.env');
writeFileSync(envFile, `EXPO_PUSH_URL=http://host.docker.internal:${MOCK_PORT}\n`);

await new Promise((resolve) => mock.listen(MOCK_PORT, '0.0.0.0', resolve));
const serve = spawn(`npx supabase functions serve notify-family --env-file "${envFile}"`, {
  shell: true,
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serveLog = '';
serve.stdout.on('data', (chunk) => (serveLog += chunk));
serve.stderr.on('data', (chunk) => (serveLog += chunk));

try {
  psql(cleanup);
  psql(seed);
  console.log(`# family zone ${zone}, today ${today}`);
  check('the triggers queued five messages',
    psql(`select string_agg(kind, ',' order by id) from public.push_outbox where family_id = '${FAMILY}'`),
    'asked,asked,asked,finished,handed_back');

  await waitForFunction(serve);

  check('a wrong secret is refused', (await call('wrong')).status, 401);
  check('a long wrong secret is refused too', (await call(TEST_SECRET.replace(/0$/, '1'))).status, 401);

  const first = await call(TEST_SECRET);
  check('the run answers', first.status, 200);
  check('one "isn\'t done yet" was queued', first.body.late, 1);

  const bySam = received.filter((m) => m.to === 'ExponentPushToken[e2e-sam]').map((m) => m.body).sort();
  check('Sam hears the design\'s sentences', bySam, [
    'Alex finished Buy nappies',
    'Alex handed back Call nursery',
    'Bins isn’t done yet. It’s Alex’s.',
  ]);
  const byAlex = received.filter((m) => m.to !== 'ExponentPushToken[e2e-sam]');
  check('Alex gets only the open ask, on both phones, with details hidden',
    byAlex.map((m) => `${m.to} ${m.body}`).sort(),
    ['ExponentPushToken[e2e-alex] You have an update in Ourfold.',
      'ExponentPushToken[e2e-gone] You have an update in Ourfold.']);
  check('messages open the task', byAlex[0]?.data?.url, `/chore/${BINS}`);
  check('messages use the chores channel', [...new Set(received.map((m) => m.channelId))], ['chores']);
  check('the re-check dropped what changed before sending',
    psql(`select string_agg(c.title || ':' || o.outcome, ',' order by c.title) from public.push_outbox o
            join public.chores c on c.id = o.chore_id
           where o.family_id = '${FAMILY}' and o.kind = 'asked'`),
    'Bins:sent,Buy nappies:done,Call nursery:reassigned');
  check('an uninstalled phone\'s token is forgotten',
    psql(`select string_agg(token, ',' order by token) from public.push_tokens where user_id = '${ALEX}'`),
    'ExponentPushToken[e2e-alex]');

  const count = received.length;
  const second = await call(TEST_SECRET);
  check('a second run queues and sends nothing again', [second.status, second.body.late, received.length],
    [200, 0, count]);
} catch (error) {
  failures += 1;
  console.log(`NOT OK - ${error instanceof Error ? error.message : error}`);
  console.log(serveLog.split('\n').slice(-30).join('\n'));
} finally {
  psql(cleanup);
  serve.kill();
  if (process.platform === 'win32' && serve.pid) {
    try {
      execFileSync('taskkill', ['/pid', String(serve.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // already gone
    }
  }
  mock.close();
  rmSync(envDir, { recursive: true, force: true });
}

console.log(failures === 0 ? '# notify-family e2e passed' : `# ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
