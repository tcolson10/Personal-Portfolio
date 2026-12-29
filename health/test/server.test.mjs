import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.mjs';
import { openMemory, migrate } from '../server/db.mjs';
import { loadConfig } from '../server/config.mjs';
import { decrypt } from '../server/crypto.mjs';
import { limitState } from '../server/strava.mjs';

const ORIGIN = 'https://site.test';
const ENV = { VERCEL_ENV: 'production', HEALTH_ORIGIN: ORIGIN, DATABASE_URL: 'x', TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), CRON_SECRET: 'cron-secret-value', STRAVA_CLIENT_ID: '1', STRAVA_CLIENT_SECRET: 'shh', STRAVA_OWNER_ATHLETE_ID: '777', STRAVA_WEBHOOK_VERIFY_TOKEN: 'verify-me', STRAVA_WEBHOOK_SUBSCRIPTION_ID: '55' };
let db; let app; let fake; const logs = []; const jobs = [];
const act = (id, x = {}) => ({ id, name: `Run ${id}`, sport_type: 'Run', distance: 5000 + id, moving_time: 1800, elapsed_time: 1850, total_elevation_gain: 10, start_date: `2026-12-${String((id % 27) + 1).padStart(2, '0')}T14:00:00Z`, start_date_local: `2026-12-${String((id % 27) + 1).padStart(2, '0')}T07:00:00Z`, timezone: '(GMT-07:00) America/Denver', has_heartrate: false, athlete: { id: 777 }, ...x });
function fakeStrava() {
  const s = { athlete: 777, list: [act(1), act(2), act(3, { sport_type: 'Ride' })], calls: [], n: 0, live: 'a0', refresh: 'r0', fail: null };
  const J = (b, status = 200, h = {}) => new Response(b === null ? null : JSON.stringify(b), { status, headers: h });
  s.fetch = async (url, init = {}) => {
    const u = new URL(url); const q = init.body ? new URLSearchParams(init.body.toString()) : null; s.calls.push(u.pathname + (q?.get('grant_type') ? `#${q.get('grant_type')}` : ''));
    if (u.pathname === '/oauth/token') {
      if (q.get('grant_type') === 'refresh_token') { if (q.get('refresh_token') !== s.refresh) return J({}, 400); await new Promise((r) => setTimeout(r, 15)); }
      s.n += 1; s.live = `a${s.n}`; s.refresh = `r${s.n}`;
      return J({ access_token: s.live, refresh_token: s.refresh, expires_at: Math.floor(Date.now() / 1000) + 21600, athlete: { id: s.athlete } });
    }
    if (u.pathname === '/oauth/revoke') return J(null);
    if (init.headers.Authorization !== `Bearer ${s.live}`) return J({}, 401);
    if (s.fail) return s.fail();
    if (u.pathname.endsWith('/athlete/activities')) { const p = Number(u.searchParams.get('page')); return J(p === 1 ? s.list : []); }
    if (u.pathname.endsWith('/streams')) return J({ time: { data: [0, 900, 1800] }, distance: { data: [0, 2500, 5001] } });
    const id = Number(u.pathname.split('/').pop()); const a = s.list.find((x) => x.id === id);
    return a ? J(a) : J({}, 404);
  };
  return s;
}
before(async () => { db = await openMemory(); await migrate(db); assert.deepEqual(await migrate(db), [], 'migrations run once'); fake = fakeStrava(); app = createApp({ db, config: loadConfig(ENV), fetch: (...a) => fake.fetch(...a), log: (l) => logs.push(l) }); });
after(() => db.close());
const send = (method, path, { cookie, body, headers = {}, raw } = {}) => app(new Request(ORIGIN + path, { method, headers: { ...(cookie ? { cookie } : {}), ...(method !== 'GET' ? { origin: ORIGIN, 'x-trevs-health': '1', 'content-type': 'application/json' } : {}), ...headers }, body: raw ?? (body ? JSON.stringify(body) : undefined) }), { waitUntil: (p) => jobs.push(p) });
const jar = (r) => r.headers.getSetCookie().map((c) => c.split(';')[0]).filter((c) => !c.endsWith('=')).join('; ');
async function start() { const r = await send('GET', '/api/health/strava/connect'); return { cookie: jar(r), state: new URL(r.headers.get('location')).searchParams.get('state'), to: r.headers.get('location') }; }
async function signIn(scope = 'read,activity:read,activity:read_all') { await db.query('delete from rate_limits'); const s = await start(); const r = await send('GET', `/api/health/strava/callback?code=c&state=${s.state}&scope=${scope}`, { cookie: s.cookie }); await Promise.all(jobs.splice(0)); return { r, cookie: jar(r) }; }
const count = async (t, w = 'true') => (await db.query(`select count(*)::int n from ${t} where ${w}`))[0].n;

test('signed-out visitors get nothing private', async () => {
  for (const p of ['dashboard', 'runs/x', 'export', 'strava/status']) assert.equal((await send('GET', `/api/health/${p}`)).status, 401, p);
  for (const [m, p] of [['POST', 'runs'], ['POST', 'import'], ['PUT', 'preferences'], ['POST', 'erase'], ['POST', 'devices'], ['POST', 'strava/sync'], ['DELETE', 'runs/x']]) assert.equal((await send(m, `/api/health/${p}`, { body: {} })).status, 401, p);
  const r = await send('GET', '/health/runs'); const t = await r.text();
  assert.equal(r.status, 401); assert.ok(!t.includes('app.js') && !/marathon|777/i.test(t)); assert.match(r.headers.get('cache-control'), /private, no-store/); assert.match(r.headers.get('x-robots-tag'), /noindex/); assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal((await send('GET', '/api/health/dashboard', { cookie: '__Host-th_session=forged' })).status, 401); assert.equal((await send('POST', '/api/health/sandbox/enter')).status, 404);
});
test('oauth: read-only scope, state is bound, single-use and expiring', async () => {
  const s = await start(); const u = new URL(s.to);
  assert.equal(u.searchParams.get('scope'), 'read,activity:read,activity:read_all'); assert.equal(u.searchParams.get('redirect_uri'), `${ORIGIN}/api/health/strava/callback`); assert.ok(!s.to.includes('shh'));
  const go = (q, cookie = s.cookie) => send('GET', `/api/health/strava/callback?${q}`, { cookie }).then((r) => r.headers.get('location'));
  assert.equal(await go('code=c&state=wrong'), '/health?s=expired');
  const other = await start(); assert.equal(await go(`code=c&state=${s.state}`, other.cookie), '/health?s=expired');
  assert.equal(await go(`code=c&state=${s.state}`), '/health?s=expired', 'burned by the mismatch');
  const d = await start(); assert.equal(await go(`error=access_denied&state=${d.state}`, d.cookie), '/health?s=denied');
  const e = await start(); await db.query("update oauth_states set expires_at = now() - interval '1 second'"); assert.equal(await go(`code=c&state=${e.state}`, e.cookie), '/health?s=expired');
  assert.equal(await count('sessions'), 0);
});
test('oauth: another athlete is refused, revoked and never stored', async () => {
  fake.athlete = 778; const { r } = await signIn(); fake.athlete = 777;
  assert.equal(r.headers.get('location'), '/health?s=owner'); assert.equal(await count('owners'), 0); assert.equal(await count('sessions'), 0); assert.ok(fake.calls.includes('/oauth/revoke'));
});
test('oauth: declined activity scope is reported and gives no session', async () => { const { r, cookie } = await signIn('read'); assert.equal(r.headers.get('location'), '/health?s=scope'); assert.ok(!/th_session=./.test(cookie)); });
test('owner signs in, runs import, tokens are encrypted', async () => {
  const { r, cookie } = await signIn(); assert.equal(r.headers.get('location'), '/health'); assert.match(r.headers.getSetCookie().join(), /__Host-th_session=.+HttpOnly; SameSite=Lax.+Secure/);
  const d = await (await send('GET', '/api/health/dashboard', { cookie })).json();
  assert.equal(d.runs.length, 2, 'the ride is excluded'); assert.equal(d.runs[0].avgHr, null); assert.equal(d.strava.status, 'connected'); assert.ok(d.strava.lastSuccess);
  assert.ok(!JSON.stringify(d).match(/token_enc|"a\d+"|"r\d+"|shh/)); const [c] = await db.query('select * from connections'); assert.ok(c.refresh_token_enc.startsWith('v1.'));
  assert.equal(decrypt(c.refresh_token_enc, loadConfig(ENV), 'strava:strava:777:refresh'), fake.refresh); assert.throws(() => decrypt(c.refresh_token_enc, loadConfig(ENV), 'strava:strava:777:access'));
  assert.equal((await send('GET', '/health', { cookie })).status, 200);
});
test('mutations need the right origin and header', async () => {
  const { cookie } = await signIn(); const f = (h) => send('PUT', '/api/health/preferences', { cookie, body: { units: 'metric' }, headers: h }).then((r) => r.status);
  assert.equal(await f({ origin: 'https://evil.test' }), 403); assert.equal(await f({ 'x-trevs-health': '' }), 403); assert.equal(await f({ 'content-type': 'text/plain' }), 415); assert.equal(await f({}), 200);
  assert.equal((await send('PUT', '/api/health/preferences', { cookie, body: { avatar: { shirt: 'red;}' } } })).status, 400); assert.equal((await send('POST', '/api/health/runs', { cookie, raw: `{"a":"${'x'.repeat(40000)}"}` })).status, 413); assert.equal((await send('PUT', '/api/health/goals/constructor', { cookie, body: { value: 1 } })).status, 400);
});
test('refresh: races share one refresh, a 401 retries once, revocation asks to reconnect', async () => {
  const { cookie } = await signIn(); await db.query("update connections set token_expires_at = now()"); fake.calls.length = 0;
  const ctx = { config: loadConfig(ENV), db, fetch: fake.fetch }; const { accessToken } = await import('../server/strava.mjs');
  const got = await Promise.all([1, 2, 3].map(() => accessToken(ctx, 'strava:777'))); assert.equal(new Set(got).size, 1); assert.equal(fake.calls.filter((c) => c.endsWith('refresh_token')).length, 1);
  fake.live = 'rotated'; await db.query('delete from rate_limits'); assert.equal((await (await send('POST', '/api/health/strava/sync', { cookie })).json()).done, true);
  fake.live = 'x'; fake.refresh = 'y'; await db.query('delete from rate_limits'); assert.equal((await (await send('POST', '/api/health/strava/sync', { cookie })).json()).error, 'reconnect');
  assert.equal((await (await send('GET', '/api/health/dashboard', { cookie })).json()).strava.status, 'reconnect');
});
test('429 pauses, sync has a cooldown, and data stays', async () => {
  const { cookie } = await signIn(); fake.calls.length = 0; fake.fail = () => new Response('{}', { status: 429, headers: { 'x-ratelimit-limit': '200,2000', 'x-ratelimit-usage': '200,900' } });
  const r = await (await send('POST', '/api/health/strava/sync', { cookie })).json(); assert.equal(r.error, 'rate_limited'); fake.fail = null; fake.calls.length = 0;
  await db.query('delete from rate_limits'); await send('POST', '/api/health/strava/sync', { cookie }); assert.equal(fake.calls.length, 0, 'no calls while paused');
  const d = await (await send('GET', '/api/health/dashboard', { cookie })).json(); assert.equal(d.runs.length, 2); assert.ok(d.strava.retryAfter); await db.query('update connections set retry_after=null; '.replace('; ', '')); await db.query("update sync_jobs set state='idle'"); await db.query('delete from rate_limits');
  assert.equal((await send('POST', '/api/health/strava/sync', { cookie })).status, 200); assert.equal((await send('POST', '/api/health/strava/sync', { cookie })).status, 429);
  assert.equal(limitState(new Headers({ 'x-ratelimit-limit': '200,2000', 'x-ratelimit-usage': '10,20' })).wait, 0); assert.ok(limitState(new Headers({ 'x-readratelimit-limit': '100,1000', 'x-readratelimit-usage': '3,999' }), 0).wait === 86400);
});
test('sync: edits update, deletions disappear, notes survive, cache expires', async () => {
  const { cookie } = await signIn(); let d = await (await send('GET', '/api/health/dashboard', { cookie })).json(); const r2 = d.runs.find((r) => r.externalId === '2');
  await send('PATCH', `/api/health/runs/${r2.id}`, { cookie, body: { note: '<img src=x onerror=alert(1)>', kind: 'long' } });
  fake.list = [act(2, { distance: 9000 }), act(4)]; await db.query('delete from rate_limits'); await send('POST', '/api/health/strava/sync', { cookie });
  d = await (await send('GET', '/api/health/dashboard', { cookie })).json(); assert.deepEqual(d.runs.map((r) => r.externalId).sort(), ['2', '4']); const n = d.runs.find((r) => r.externalId === '2'); assert.equal(n.distance, 9000); assert.equal(n.kind, 'long'); assert.match(n.note, /onerror/);
  const x = await (await send('GET', `/api/health/runs/${n.id}`, { cookie })).json(); assert.equal(x.track.t.length, 3); assert.ok(x.splits.metric.length);
  await db.query("update runs set expires_at = now() - interval '1 minute'"); d = await (await send('GET', '/api/health/dashboard', { cookie })).json(); assert.equal(d.runs.length, 0, 'expired provider data is never shown');
});
const hook = (b) => send('POST', '/api/health/strava/webhook', { body: { object_type: 'activity', object_id: 9, aspect_type: 'create', updates: {}, owner_id: 777, subscription_id: 55, event_time: 1798500000, ...b } });
const settle = () => Promise.all(jobs.splice(0));
test('webhook: verified challenge, strangers ignored, duplicates and order handled', async () => {
  await signIn(); const g = (t) => send('GET', `/api/health/strava/webhook?hub.mode=subscribe&hub.challenge=abc&hub.verify_token=${t}`);
  assert.deepEqual(await (await g('verify-me')).json(), { 'hub.challenge': 'abc' }); assert.equal((await g('nope')).status, 403);
  for (const b of [{ owner_id: 1 }, { subscription_id: 1 }, { object_id: '1;drop' }, { event_time: 'x' }]) assert.equal((await hook(b)).status, 200); assert.equal(await count('webhook_events'), 0);
  fake.list = [act(9)]; await hook({}); await hook({}); await settle(); assert.equal(await count('webhook_events'), 1); assert.equal(await count('runs', "source_id='9'"), 1);
  fake.list = []; await hook({ aspect_type: 'delete', event_time: 1798500100 }); await hook({ aspect_type: 'update', updates: { title: 'x' }, event_time: 1798500050 }); await settle(); assert.equal(await count('runs', "source_id='9'"), 0);
  fake.list = [act(10, { sport_type: 'Walk' })]; await hook({ object_id: 10, event_time: 1798500200 }); await settle(); assert.equal(await count('runs', "source_id='10'"), 0);
});
test('webhook: deauthorization is checked before anything is deleted', async () => {
  fake.list = [act(1)]; await signIn(); const ev = { object_type: 'athlete', object_id: 777, aspect_type: 'update', updates: { authorized: 'false' } };
  fake.list.push({ id: NaN }); const real = fake.fetch; fake.fetch = (u, i) => (String(u).endsWith('/athlete') ? Promise.resolve(new Response('{}')) : real(u, i));
  await hook({ ...ev, event_time: 1798600000 }); await settle(); assert.equal(await count('runs', "source='strava'"), 1, 'forged event changes nothing'); fake.fetch = real; fake.list = [act(1)];
  fake.live = 'gone'; fake.refresh = 'gone'; await hook({ ...ev, event_time: 1798600100 }); await settle(); assert.equal(await count('runs', "source='strava'"), 0); assert.equal(await count('connections', 'refresh_token_enc is not null'), 0);
});
test('cron needs its secret', async () => {
  await signIn(); assert.equal((await send('GET', '/api/health/cron/morning')).status, 401); assert.equal((await send('GET', '/api/health/cron/morning', { headers: { authorization: 'Bearer nope' } })).status, 401);
  assert.equal((await send('GET', '/api/health/cron/morning', { headers: { authorization: 'Bearer cron-secret-value' } })).status, 200);
});
test('devices: scoped, write-only, idempotent, revocable', async () => {
  const { cookie } = await signIn(); const { id, token } = await (await send('POST', '/api/health/devices', { cookie, body: { label: 'Phone', types: ['weight', 'body_fat'] } })).json();
  assert.equal(await count('ingest_tokens', `token_hash='${token}'`), 0); const post = (b, t = token) => send('POST', '/api/health/ingest', { body: b, headers: { authorization: `Bearer ${t}`, origin: '' } });
  const w = (qty, date, name = 'weight_body_mass', units = 'kg') => ({ data: { metrics: [{ name, units, data: [{ qty, date, source: 'Scale' }] }] } });
  assert.equal((await post(w(80, '2026-12-01 06:30:00 -0700'), 'bad')).status, 401); assert.deepEqual(await (await post(w(80, '2026-12-01 06:30:00 -0700'))).json(), { accepted: 1, duplicates: 0, rejected: 0 });
  assert.equal((await (await post(w(80, '2026-12-01 06:30:00 -0700'))).json()).duplicates, 1); assert.equal((await (await post(w(60, '2026-12-01 06:30:00 -0700', 'lean_body_mass'))).json()).accepted, 0, 'type not granted');
  assert.equal((await (await post(w(20, '2026-12-01 06:30:00 -0700', 'body_fat_percentage', '%'))).json()).accepted, 1, 'late fat reading still lands'); assert.equal((await post({ nope: 1 })).status, 400); assert.equal((await send('GET', '/api/health/dashboard', { headers: { authorization: `Bearer ${token}` } })).status, 401);
  const [m] = await db.query("select id from measurements where type='weight'"); await send('PATCH', `/api/health/measurements/${m.id}`, { cookie, body: { value: 79 } }); await post(w(80, '2026-12-01 06:30:00 -0700'));
  let d = await (await send('GET', '/api/health/dashboard', { cookie })).json(); assert.equal(d.measurements.find((x) => x.type === 'weight').value, 79, 'corrections survive sync');
  await send('DELETE', `/api/health/measurements/${m.id}`, { cookie }); await post(w(80, '2026-12-01 06:30:00 -0700')); d = await (await send('GET', '/api/health/dashboard', { cookie })).json(); assert.ok(!d.measurements.some((x) => x.type === 'weight'), 'deleted stays deleted');
  await send('POST', `/api/health/measurements/${m.id}/restore`, { cookie }); await send('DELETE', `/api/health/devices/${id}`, { cookie }); assert.equal((await post(w(81, '2026-12-02 06:30:00 -0700'))).status, 401);
});
test('import: duplicates across sources collapse, undo works, two same-day runs stay', async () => {
  fake.list = [act(1)]; const { cookie } = await signIn(); const r = (h, x = {}) => ({ source: 'gpx', name: 'File', sportType: 'Run', start: `2026-12-02T${h}:00:20Z`, distance: 5010, moving: 1805, elapsed: 1850, ...x });
  const i = await (await send('POST', '/api/health/import', { cookie, body: { label: 'a.gpx', runs: [r(14), r(23)] } })).json(); assert.equal(i.added, 2);
  let d = await (await send('GET', '/api/health/dashboard', { cookie })).json(); assert.equal(d.runs.length, 2); assert.equal(d.runs.find((x) => x.stravaId === '1').source, 'gpx'); assert.equal((await (await send('POST', '/api/health/import', { cookie, body: { runs: [r(14)] } })).json()).skipped, 1);
  const k = await db.query("select id, source from runs where deleted_at is null and (source='strava' or source_id like '%T14%')"); await send('POST', '/api/health/runs/pair', { cookie, body: { a: k[0].id, b: k[1].id, decision: 'different' } }); d = await (await send('GET', '/api/health/dashboard', { cookie })).json(); assert.equal(d.runs.length, 3);
  assert.equal((await send('DELETE', `/api/health/import/${i.id}`, { cookie })).status, 200); d = await (await send('GET', '/api/health/dashboard', { cookie })).json(); assert.equal(d.runs.length, 1);
  assert.equal((await (await send('POST', '/api/health/import', { cookie, body: { runs: [r(15, { source: 'strava' }), r(15, { sportType: 'Ride' }), null] } })).json()).rejected, 3); assert.equal(await count('runs', "source_id like '%T15%'"), 0);
});
const CTX = () => ({ config: loadConfig(ENV), db, fetch: (...a) => fake.fetch(...a) });
const post = async (path, cookie, body) => { const r = await send('POST', `/api/health/${path}`, { cookie, body }); return { status: r.status, ...await r.json() }; };
test('import: a shared timestamp or one bad row never blocks the rest', async () => {
  const { cookie } = await signIn(); const w = (value, x) => ({ type: 'weight', value, source: 'T', ...x });
  let r = await post('import', cookie, { measurements: [w(80, { at: '2026-11-01T14:01:00Z' }), w(81, { at: '2026-11-01T14:01:00Z' }), w(80, { date: '2026-11-02' }), w(80, { date: '2026-11-02' })] }); assert.equal(r.status, 201); assert.equal(r.added, 2); assert.equal(r.skipped, 2);
  const run = (x) => ({ source: 'strava_export', sportType: 'Run', distance: 5000, moving: 1500, ...x }); r = await post('import', cookie, { runs: [run({ start: '2026-11-03T14:00:00Z' }), run({ start: '2026-11-04T14:00:00Z', distance: 0.6 })] }); assert.equal(r.added, 1); assert.equal(r.rejected, 1); assert.match(r.reason, /Distance/);
});
test('a deleted manual reading can be entered again, and a repeat is reported', async () => {
  const { cookie } = await signIn(); const items = [{ type: 'weight', at: '2026-11-05T14:00:00Z', value: 80 }]; const live = () => count('measurements', "deleted_at is null and local_date='2026-11-05'");
  const a = await post('measurements', cookie, { items }); await send('DELETE', `/api/health/measurements/${a.ids[0]}`, { cookie }); const b = await post('measurements', cookie, { items }); assert.equal(b.status, 201); assert.equal(await live(), 1); assert.equal((await post('measurements', cookie, { items })).status, 409); assert.equal(await live(), 1);
});
test('sleep: undo keeps a night the phone sent, and split nights add up once', async () => {
  const { cookie } = await signIn(); const { insertSleep, cleanSleep } = await import('../server/store.mjs'); const phone = (s) => insertSleep(db, 'strava:777', [cleanSleep(s)], null, false);
  const night = (wakeDate, startAt, endAt, asleepMin) => ({ wakeDate, startAt, endAt, asleepMin, coreMin: asleepMin, source: 'W' }); const get = async (d) => (await db.query('select asleep_min, core_min, start_at, end_at from sleep where wake_date=$1 and deleted_at is null', [d]))[0];
  await phone(night('2026-11-06', '2026-11-06T06:00:00Z', '2026-11-06T13:30:00Z', 300)); const i = await post('import', cookie, { sleep: [night('2026-11-06', '2026-11-06T06:00:00Z', '2026-11-06T13:30:00Z', 420)] }); assert.equal(i.added, 1); await send('DELETE', `/api/health/import/${i.id}`, { cookie }); assert.equal((await get('2026-11-06'))?.asleep_min, 420);
  const j = await post('import', cookie, { sleep: [night('2026-11-08', '2026-11-08T06:00:00Z', '2026-11-08T13:30:00Z', 300)] }); await phone(night('2026-11-08', '2026-11-08T06:00:00Z', '2026-11-08T13:30:00Z', 400)); await send('DELETE', `/api/health/import/${j.id}`, { cookie }); assert.equal((await get('2026-11-08'))?.asleep_min, 400, 'the phone owns it now');
  const parts = [night('2026-11-07', '2026-11-07T06:00:00Z', '2026-11-07T09:00:00Z', 180), night('2026-11-07', '2026-11-07T09:05:00Z', '2026-11-07T13:30:00Z', 265)]; for (const p of [...parts, ...parts]) await phone(p);
  const n = await get('2026-11-07'); assert.equal(n.asleep_min, 445); assert.equal(n.core_min, 445); assert.equal(new Date(n.end_at) - new Date(n.start_at), 7.5 * 3600000);
});
test('disconnecting stops a sync that is already waiting on Strava', async () => {
  fake.list = [act(1), act(2)]; const { cookie } = await signIn(); const { syncStrava, processEvents } = await import('../server/strava.mjs'); await post('celebrated', cookie, { keys: ['longest:2026-12-02:50'] });
  const real = fake.fetch; const held = async (match, start) => { let go; let at; const gate = new Promise((r) => { go = r; }); const hit = new Promise((r) => { at = r; }); fake.fetch = async (u, o) => { const r = await real(u, o); if (String(u).includes(match)) { at(); await gate; } return r; }; const job = start(); await hit; assert.equal((await post('strava/disconnect', cookie, {})).revoked, true); go(); const out = await job; fake.fetch = real; return out; };
  const r = await held('/athlete/activities', () => syncStrava(CTX(), 'strava:777')); assert.equal(r.error, 'not_connected'); assert.equal(await count('runs', "source='strava'"), 0); assert.equal(await count('celebrated'), 0);
  await signIn(); await db.query("insert into webhook_events(dedupe_key, object_type, object_id, aspect, event_time) values ('race','activity','1','update',now())"); await held('/activities/1', () => processEvents(CTX())); assert.equal(await count('runs', "source='strava'"), 0); await db.query("delete from webhook_events where dedupe_key='race'");
});
test('fetched detail never outlives seven days, whatever the sync does', async () => {
  fake.list = [act(1), act(2)]; const { cookie } = await signIn(); const { syncStrava, purgeExpired } = await import('../server/strava.mjs'); const [{ id }] = await db.query("select id from runs where source='strava' and source_id='1'"); const open = async () => (await send('GET', `/api/health/runs/${id}`, { cookie })).json(); const age = (d) => db.query(`update runs set detail_at=now()-interval '${d} days', best_efforts='[]' where id=$1`, [id]); const kept = () => count('runs', `id='${id}' and (track is not null or best_efforts is not null or detail_at is not null)`);
  assert.ok((await open()).track); await syncStrava(CTX(), 'strava:777'); assert.equal(await kept(), 1, 'recent detail is kept'); await age(8); await syncStrava(CTX(), 'strava:777'); assert.equal(await kept(), 0); await open(); await age(6.5); await purgeExpired(db); assert.equal(await kept(), 0);
  await open(); await age(8); fake.fail = () => new Response('{}', { status: 500 }); const x = await open(); fake.fail = null; assert.equal(x.track, null, 'old detail is not shown when Strava is down'); assert.ok(x.notice);
});
test('a run the list skipped is looked up before it is removed', async () => {
  fake.list = [act(1), act(2)]; await signIn(); const { syncStrava } = await import('../server/strava.mjs'); const real = fake.fetch; fake.fetch = async (u, o) => (String(u).includes('/athlete/activities') ? new Response(JSON.stringify(String(u).endsWith('page=1') ? [act(1)] : [])) : real(u, o));
  await syncStrava(CTX(), 'strava:777'); assert.equal(await count('runs', "source='strava'"), 2); fake.list = [act(1)]; await syncStrava(CTX(), 'strava:777'); fake.fetch = real; assert.equal(await count('runs', "source='strava'"), 1);
});
test('a lost encryption key cannot stop deletion, and disconnect says so', async () => {
  fake.list = [act(1), act(2)]; const { cookie } = await signIn(); await db.query("update runs set expires_at=now()-interval '1 day' where source='strava' and source_id='1'"); const lost = createApp({ db, config: loadConfig({ ...ENV, TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64') }), fetch: (...a) => fake.fetch(...a), log: (l) => logs.push(l) });
  assert.equal((await lost(new Request(`${ORIGIN}/api/health/cron/morning`, { headers: { authorization: 'Bearer cron-secret-value' } }))).status, 200); assert.equal(await count('runs', 'expires_at < now()'), 0); assert.equal(await count('connections', "status='reconnect' and last_error='token_unreadable'"), 1);
  const r = await lost(new Request(`${ORIGIN}/api/health/strava/disconnect`, { method: 'POST', headers: { cookie, origin: ORIGIN, 'x-trevs-health': '1', 'content-type': 'application/json' }, body: '{}' })); assert.deepEqual(await r.json(), { ok: true, revoked: false }); assert.equal(await count('runs', "source='strava'"), 0);
});
test('declining the activity permission leaves a working connection alone', async () => {
  await signIn(); const [a] = await db.query('select status, refresh_token_enc from connections'); assert.equal((await signIn('read')).r.headers.get('location'), '/health?s=scope'); const [b] = await db.query('select status, refresh_token_enc from connections'); assert.deepEqual(b, a);
});
test('export leaves Strava out, disconnect purges, erase needs confirmation, sign-out ends the session', async () => {
  fake.list = [act(1)]; const { cookie } = await signIn(); await send('POST', '/api/health/runs', { cookie, body: { name: 'Mine', sportType: 'Run', start: '2026-12-20T14:00:00Z', distance: 3000, moving: 1000 } });
  const e = await (await send('GET', '/api/health/export', { cookie })).json(); assert.ok(e.runs.length >= 1 && e.runs.every((r) => r.source !== 'strava')); assert.ok(!JSON.stringify(e).includes('owner_id'));
  assert.equal((await send('POST', '/api/health/strava/disconnect', { cookie, body: {} })).status, 200); assert.equal(await count('runs', "source='strava'"), 0); assert.equal(await count('connections', "status='disconnected' and refresh_token_enc is null"), 1); assert.equal((await signIn()).r.headers.get('location'), '/health', 'reconnect works');
  assert.equal((await send('POST', '/api/health/erase', { cookie, body: { scope: 'all' } })).status, 400); assert.equal((await send('POST', '/api/health/erase', { cookie, body: { scope: 'all', confirm: 'DELETE' } })).status, 200); assert.equal(await count('runs'), 0);
  await send('POST', '/api/health/logout', { cookie, body: {} }); assert.equal((await send('GET', '/api/health/dashboard', { cookie })).status, 401);
});
test('fails closed, previews never reach a real database, logs carry no data', async () => {
  const c = loadConfig({ VERCEL_ENV: 'preview', DATABASE_URL: 'postgres://prod' }); assert.equal(c.databaseUrl, null); assert.ok(c.sandbox); assert.equal(loadConfig({ VERCEL_ENV: 'production', HEALTH_SANDBOX: '1' }).sandbox, false);
  const bare = createApp({ config: loadConfig({ ...ENV, STRAVA_OWNER_ATHLETE_ID: '' }), db }); assert.equal((await bare(new Request(`${ORIGIN}/health`))).status, 503); assert.equal((await bare(new Request(`${ORIGIN}/api/health/strava/connect`))).status, 404);
  const broken = createApp({ config: loadConfig(ENV), db: { query: async () => { throw Object.assign(new Error('secret row value'), { code: '22P02' }); } }, log: (l) => logs.push(l) }); const r = await broken(new Request(`${ORIGIN}/api/health/dashboard`, { headers: { cookie: '__Host-th_session=x' } }));
  assert.equal(r.status, 500); assert.ok(!(await r.text()).includes('secret')); assert.ok(logs.length && logs.every((l) => /^trevs-health error route=[a-z:/-]* code=\w+$/.test(l)), logs.join('|'));
});
