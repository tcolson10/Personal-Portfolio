import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { createApp } from '../server/app.mjs';
import { openMemory, wrapFirestore } from '../server/db.mjs';
import { loadConfig, parseAccount } from '../server/config.mjs';
import { decrypt } from '../server/crypto.mjs';
import { limitState } from '../server/strava.mjs';
import { encodePolyline, openSandbox, SANDBOX_TOKEN } from '../sandbox/seed.mjs';

const ORIGIN = 'https://site.test'; const OWNER = 'strava:777'; const CONN = `health/${OWNER}/state/strava`; const DAY = 86400000;
const ACCOUNT = JSON.stringify({ project_id: 'p', client_email: 'a@b', private_key: 'k' });
const ENV = { VERCEL_ENV: 'production', HEALTH_ORIGIN: ORIGIN, FIREBASE_SERVICE_ACCOUNT: ACCOUNT, TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), CRON_SECRET: 'cron-secret-value', STRAVA_CLIENT_ID: '1', STRAVA_CLIENT_SECRET: 'shh', STRAVA_OWNER_ATHLETE_ID: '777', STRAVA_WEBHOOK_VERIFY_TOKEN: 'verify-me', STRAVA_WEBHOOK_SUBSCRIPTION_ID: '55', ANTHROPIC_API_KEY: 'sk-test' };
let db; let app; let fake; let claude; let logs; const jobs = [];
const act = (id, x = {}) => ({ id, name: `Run ${id}`, sport_type: 'Run', distance: 5000 + id, moving_time: 1800, elapsed_time: 1850, total_elevation_gain: 10, start_date: `2026-12-${String((id % 27) + 1).padStart(2, '0')}T14:00:00Z`, start_date_local: `2026-12-${String((id % 27) + 1).padStart(2, '0')}T07:00:00Z`, has_heartrate: false, athlete: { id: 777 }, map: { summary_polyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' }, ...x });
function fakeStrava() {
  const s = { athlete: 777, list: [act(1), act(2), act(3, { sport_type: 'Ride' })], calls: [], n: 0, live: 'a0', refresh: 'r0', fail: null, onList: null };
  const J = (b, status = 200, h = {}) => new Response(b === null ? null : JSON.stringify(b), { status, headers: h }); s.J = J;
  s.fetch = async (url, init = {}) => {
    const u = new URL(url); const q = init.body ? new URLSearchParams(init.body.toString()) : null; s.calls.push(u.pathname + (q?.get('grant_type') ? `#${q.get('grant_type')}` : ''));
    if (u.pathname === '/oauth/token') {
      if (q.get('grant_type') === 'refresh_token') { if (q.get('refresh_token') !== s.refresh) return J({}, 400); await new Promise((r) => { setTimeout(r, 15); }); }
      s.n += 1; s.live = `a${s.n}`; s.refresh = `r${s.n}`;
      return J({ access_token: s.live, refresh_token: s.refresh, expires_at: Math.floor(Date.now() / 1000) + 21600, athlete: { id: s.athlete } });
    }
    if (u.pathname === '/oauth/revoke') return J(null);
    if (init.headers.Authorization !== `Bearer ${s.live}`) return J({}, 401);
    if (s.fail) return s.fail(u);
    if (u.pathname.endsWith('/athlete/activities')) { const p = Number(u.searchParams.get('page')); const list = [...s.list]; if (p === 1) await s.onList?.(); return J(p === 1 ? list : []); }
    if (u.pathname.endsWith('/streams')) return J({ time: { data: [0, 900, 1800] }, distance: { data: [0, 2500, 5001] } });
    const a = s.list.find((x) => x.id === Number(u.pathname.split('/').pop())); return a ? J(a) : J({}, 404);
  };
  return s;
}
const make = (env = ENV, extra = {}) => createApp({ db, config: loadConfig(env), fetch: (...a) => fake.fetch(...a), log: (l) => logs.push(l), claude, ...extra });
beforeEach(() => {
  db = openMemory(); fake = fakeStrava(); logs = []; jobs.length = 0;
  claude = { sent: [], reply: () => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify({ roasts: ['one', 'two', ' '] }) }] }) };
  claude.beta = { messages: { create: async (r) => { claude.sent.push(r); return claude.reply(); } } }; app = make();
});
const send = (method, path, { cookie, body, headers = {}, raw } = {}) => app(new Request(ORIGIN + path, { method, headers: { ...(cookie ? { cookie } : {}), ...(method !== 'GET' ? { origin: ORIGIN, 'x-trevs-health': '1', 'content-type': 'application/json' } : {}), ...headers }, body: raw ?? (body ? JSON.stringify(body) : undefined) }), { waitUntil: (p) => jobs.push(p) });
const settle = () => Promise.all(jobs.splice(0));
const jar = (r) => r.headers.getSetCookie().map((c) => c.split(';')[0]).filter((c) => !c.endsWith('=')).join('; ');
async function start() { const r = await send('GET', '/api/health/strava/connect'); return { cookie: jar(r), state: new URL(r.headers.get('location')).searchParams.get('state'), to: r.headers.get('location') }; }
async function signIn(scope = 'read,activity:read,activity:read_all') { const s = await start(); const r = await send('GET', `/api/health/strava/callback?code=c&state=${s.state}&scope=${scope}`, { cookie: s.cookie }); await settle(); return { r, cookie: jar(r) }; }
const home = async (cookie) => (await send('GET', '/api/health/home', { cookie })).json();
const sync = (cookie) => send('POST', '/api/health/strava/sync', { cookie }).then((r) => r.json());
const hook = async (x) => { const r = await send('POST', '/api/health/strava/webhook', { body: { object_type: 'activity', aspect_type: 'create', object_id: 1, owner_id: 777, subscription_id: 55, event_time: 1, ...x }, headers: { origin: '' } }); await settle(); return r; };
const cron = (auth = 'Bearer cron-secret-value') => send('GET', '/api/health/cron/morning', { headers: { authorization: auth } });
const phoneKey = async (cookie) => (await (await send('POST', '/api/health/phone', { cookie })).json()).token;
const upload = (token, raw, headers = {}) => send('POST', '/api/health/ingest', { raw, headers: { origin: '', 'content-type': 'text/plain', authorization: `Bearer ${token}`, ...headers } });

test('signed-out visitors get nothing private', async () => {
  for (const [m, p] of [['GET', 'home'], ['GET', 'runs/1'], ['POST', 'roast'], ['POST', 'phone'], ['DELETE', 'phone'], ['POST', 'erase'], ['POST', 'strava/sync'], ['POST', 'strava/bests'], ['POST', 'strava/disconnect'], ['POST', 'logout']]) assert.equal((await send(m, `/api/health/${p}`, m === 'GET' ? {} : { body: {} })).status, 401, p);
  const r = await send('GET', '/health/settings'); const t = await r.text();
  assert.equal(r.status, 401); assert.ok(!t.includes('app.js') && !/marathon|777/i.test(t)); assert.match(r.headers.get('cache-control'), /private, no-store/); assert.match(r.headers.get('x-robots-tag'), /noindex/); assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  const open = await send('GET', '/health'); const o = await open.text(); assert.equal(open.status, 200); assert.ok(o.includes('trev-guest') && !/777|weight|body fat/i.test(o)); assert.match(open.headers.get('x-robots-tag'), /noindex/); assert.equal((await send('GET', '/health/signin')).status, 200);
  assert.equal((await send('GET', '/api/health/home', { cookie: '__Host-th_session=forged' })).status, 401); assert.equal((await send('POST', '/api/health/sandbox/enter')).status, 404); assert.equal(claude.sent.length, 0);
});
test('visitors see body numbers, and runs only when the owner says so', async () => {
  const at = { lat: 41.2, lng: -111.9 }; const line = { lat: Array.from({ length: 60 }, (_, i) => at.lat + i * 0.001), lng: Array.from({ length: 60 }, () => at.lng) };
  fake.list = [act(1, { private: false, visibility: 'everyone', map: { summary_polyline: encodePolyline(line.lat, line.lng) } }), act(2, { private: true, visibility: 'only_me' }), act(4), act(5, { private: false, map: { summary_polyline: encodePolyline([41.2, 41.201, 41.2], [-111.9, -111.9, -111.9]) } })];
  const { cookie } = await signIn(); const key = await phoneKey(cookie); assert.equal((await upload(key, '[weight dates]\n2026-12-01T07:00:00-07:00\n[weight lb]\n150\n')).status, 200);
  const shut = await send('GET', '/api/health/open/home'); const s = await shut.json(); assert.equal(shut.status, 200); assert.equal(s.runs.length, 0); assert.equal(s.outline, null); assert.equal(Object.keys(s.days).length, 1); assert.equal((await send('GET', '/api/health/open/runs/1')).status, 404); assert.equal((await send('GET', '/health/body')).status, 200);
  app = make({ ...ENV, HEALTH_PUBLIC_RUNS: '1' }); const res = await send('GET', '/api/health/open/home'); const text = await res.text(); const o = JSON.parse(text); assert.match(res.headers.get('cache-control'), /s-maxage=60/);
  assert.deepEqual(o.runs.map((r) => r.name), ['Run 5', 'Run 1'], 'private and unknown runs stay out'); assert.equal(o.runs[0].thumb, null, 'too close to home to draw'); assert.equal(o.outline, null); const near = await (await send('GET', `/api/health/open/runs/${o.runs[0].id}`)).json(); assert.equal(near.outline, null); assert.ok(!/"(time|start|elapsed|origin|result|line)"|T14:00|777|41\.2|111\.9/.test(text), 'no start times, places or account');
  assert.ok(!['1', 1].includes(o.runs[1].id)); assert.ok(o.runs[1].thumb);
  const run = await (await send('GET', `/api/health/open/runs/${o.runs[1].id}`)).json(); assert.ok(Math.max(...run.outline.lat.filter((v) => v !== null)) < 0.06 && run.outline.lat[0] === null && run.outline.lat.at(-1) === null, 'moved to nowhere, ends cut off'); assert.ok(run.track.t.length === 3 && !JSON.stringify(run).includes('41.2')); assert.equal((await send('GET', '/api/health/open/runs/1')).status, 404); assert.equal((await send('POST', '/api/health/open/home', { body: {} })).status, 401);
  assert.equal((await send('GET', '/api/health/home')).status, 401);
});
test('oauth: read-only scope, state is bound, single-use and expiring', async () => {
  const s = await start(); const u = new URL(s.to); assert.equal(u.searchParams.get('scope'), 'read,activity:read,activity:read_all'); assert.equal(u.searchParams.get('redirect_uri'), `${ORIGIN}/api/health/strava/callback`); assert.ok(!s.to.includes('shh'));
  const go = (q, cookie = s.cookie) => send('GET', `/api/health/strava/callback?${q}`, { cookie }).then((r) => r.headers.get('location'));
  assert.equal(await go('code=c&state=wrong'), '/health?s=expired'); const other = await start(); assert.equal(await go(`code=c&state=${s.state}`, other.cookie), '/health?s=expired'); assert.equal(await go(`code=c&state=${s.state}`), '/health?s=expired', 'burned by the mismatch');
  const d = await start(); assert.equal(await go(`error=access_denied&state=${d.state}`, d.cookie), '/health?s=denied');
  const e = await start(); for (const x of await db.list('health_states')) await db.patch(`health_states/${x.id}`, { exp: 1 }); assert.equal(await go(`code=c&state=${e.state}`, e.cookie), '/health?s=expired'); assert.equal((await db.list('health_sessions')).length, 0);
});
test('oauth: another athlete is refused, revoked and never stored', async () => {
  fake.athlete = 778; const { r } = await signIn(); assert.equal(r.headers.get('location'), '/health?s=owner'); assert.equal(await db.get(CONN), null); assert.equal((await db.list('health_sessions')).length, 0); assert.ok(fake.calls.includes('/oauth/revoke'));
});
test('oauth: declined activity scope gives no session and keeps a working connection', async () => {
  const no = await signIn('read'); assert.equal(no.r.headers.get('location'), '/health?s=scope'); assert.ok(!/th_session=./.test(no.cookie)); await signIn(); const was = await db.get(CONN); await signIn('read'); assert.deepEqual((await db.get(CONN)).refresh, was.refresh);
});
test('owner signs in, runs arrive, tokens are encrypted and never sent', async () => {
  const { r, cookie } = await signIn(); assert.equal(r.headers.get('location'), '/health'); assert.match(r.headers.getSetCookie().join(), /__Host-th_session=.+HttpOnly; SameSite=Lax.+Secure/);
  const d = await home(cookie); assert.deepEqual(d.runs.map((x) => x.id), ['2', '1'], 'newest first, no ride'); assert.equal(d.runs[0].hr, null); assert.match(d.runs[0].thumb, /^M/); assert.ok(d.outline.lat.length); assert.equal(d.strava.status, 'connected'); assert.ok(d.strava.syncedAt);
  assert.ok(!/"v1\.|"a\d+"|"r\d+"|shh|sk-test/.test(JSON.stringify(d))); const c = await db.get(CONN); assert.ok(c.refresh.startsWith('v1.')); assert.equal(decrypt(c.refresh, loadConfig(ENV), `strava:${OWNER}:refresh`), fake.refresh); assert.throws(() => decrypt(c.refresh, loadConfig(ENV), `strava:${OWNER}:access`));
  assert.equal((await send('GET', '/health', { cookie })).status, 200);
});
test('changes need the right origin, header and type; sign-out ends the session', async () => {
  const { cookie } = await signIn(); const f = (h) => send('POST', '/api/health/phone', { cookie, body: {}, headers: h }).then((r) => r.status);
  assert.equal(await f({ origin: 'https://evil.test' }), 403); assert.equal(await f({ 'x-trevs-health': '' }), 403); assert.equal(await f({}), 201);
  assert.equal((await send('POST', '/api/health/erase', { cookie, raw: `{"a":"${'x'.repeat(4000)}"}` })).status, 413); assert.equal((await send('POST', '/api/health/erase', { cookie, body: { confirm: 'delete' } })).status, 400);
  await send('POST', '/api/health/logout', { cookie }); assert.equal((await send('GET', '/api/health/home', { cookie })).status, 401);
});
test('a session for anyone but the configured owner is worthless', async () => { const { cookie } = await signIn(); app = make({ ...ENV, STRAVA_OWNER_ATHLETE_ID: '778' }); assert.equal((await send('GET', '/api/health/home', { cookie })).status, 401); });

test('sync mirrors edits and deletions, and a failed sync changes nothing', async () => {
  const { cookie } = await signIn(); fake.list = [act(1, { name: 'Renamed' }), act(4)]; await sync(cookie); assert.deepEqual((await home(cookie)).runs.map((r) => r.name), ['Run 4', 'Renamed']);
  fake.fail = () => fake.J({}, 500); fake.list = []; assert.equal((await sync(cookie)).error, 'unavailable'); const d = await home(cookie); assert.equal(d.runs.length, 2); assert.equal(d.strava.error, 'unavailable'); assert.equal((await send('POST', '/api/health/strava/sync', { cookie })).status, 429);
});
test('twenty callers share one token refresh', async () => {
  const { cookie } = await signIn(); await db.patch(CONN, { expires: 0 }); fake.calls = []; const all = await Promise.all(Array.from({ length: 20 }, () => send('GET', '/api/health/runs/1', { cookie }).then((r) => r.json())));
  assert.equal(fake.calls.filter((c) => c.endsWith('#refresh_token')).length, 1); assert.ok(all.every((x) => x.track && !x.notice));
});
test('a refused token asks for a new sign-in; a lost key does too, and both can still be deleted', async () => {
  const { cookie } = await signIn(); fake.live = 'gone'; fake.refresh = 'gone'; await sync(cookie); assert.equal((await home(cookie)).strava.status, 'reconnect');
  const two = await signIn(); app = make({ ...ENV, TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64') }); await sync(two.cookie); assert.equal((await home(two.cookie)).strava.error, 'token_unreadable');
  const r = await (await send('POST', '/api/health/strava/disconnect', { cookie: two.cookie })).json(); assert.equal(r.revoked, false); assert.equal((await home(two.cookie)).runs.length, 0);
});
test('rate limits are respected', async () => {
  const { cookie } = await signIn(); fake.fail = () => fake.J({}, 429); assert.equal((await sync(cookie)).error, 'rate_limited'); fake.fail = null; fake.calls = []; assert.equal((await sync(cookie)).error, 'rate_limited'); assert.equal(fake.calls.length, 0, 'no call before the wait is over');
  const h = (l, u) => new Headers({ 'x-ratelimit-limit': l, 'x-ratelimit-usage': u }); assert.equal(limitState(h('200,2000', '10,20')).wait, 0); assert.ok(limitState(h('200,2000', '199,300')).wait <= 900); assert.ok(limitState(h('200,2000', '1,1990')).wait > 0);
});
test('disconnecting mid-sync leaves nothing behind', async () => {
  const { cookie } = await signIn(); await send('GET', '/api/health/runs/1', { cookie }); fake.onList = async () => { fake.onList = null; await send('POST', '/api/health/strava/disconnect', { cookie }); };
  await sync(cookie); assert.equal((await db.list(`health/${OWNER}/runs`)).length, 0); assert.equal((await db.list(`health/${OWNER}/tracks`)).length, 0); const c = await db.get(CONN); assert.equal(c.status, 'disconnected'); assert.ok(!c.access && !c.refresh);
});
test('webhook: only the real subscription and owner count, and the truth is re-read', async () => {
  const { cookie } = await signIn(); fake.calls = []; await hook({ subscription_id: 1 }); await hook({ owner_id: 5 }); assert.equal(fake.calls.length, 0);
  fake.list.push(act(5)); await hook({ object_id: 5 }); await hook({ object_id: 5 }); assert.equal((await home(cookie)).runs.length, 3); await hook({ object_id: 1, aspect_type: 'delete' }); assert.equal((await home(cookie)).runs.length, 3, 'a forged delete changes nothing');
  fake.list = fake.list.filter((a) => a.id !== 1); await hook({ object_id: 1, aspect_type: 'delete' }); assert.deepEqual((await home(cookie)).runs.map((r) => r.id), ['5', '2']);
  fake.list[0] = act(2, { start_date: '2026-11-02T14:00:00Z', start_date_local: '2026-11-02T07:00:00Z' }); await hook({ object_id: 2, aspect_type: 'update' }); assert.deepEqual((await home(cookie)).runs.map((r) => r.date), ['2026-12-06', '2026-11-02'], 'a run moved to another month is not doubled');
  fake.fail = () => fake.J({}, 500); await hook({ object_id: 5, aspect_type: 'update' }); assert.equal((await home(cookie)).strava.stale, true); fake.fail = null;
  await hook({ object_type: 'athlete', aspect_type: 'update', object_id: 777, updates: { authorized: 'false' } }); assert.equal((await home(cookie)).runs.length, 2, 'a forged deauthorization changes nothing');
  fake.live = 'x'; fake.refresh = 'x'; await hook({ object_type: 'athlete', aspect_type: 'update', object_id: 777, updates: { authorized: 'false' } }); assert.equal((await home(cookie)).runs.length, 0);
  assert.equal((await send('GET', '/api/health/strava/webhook?hub.mode=subscribe&hub.verify_token=no&hub.challenge=x')).status, 403); assert.deepEqual(await (await send('GET', '/api/health/strava/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=x')).json(), { 'hub.challenge': 'x' });
});
test('a webhook that lands mid-sync is not lost', async () => {
  const { cookie } = await signIn(); fake.onList = async () => { fake.onList = null; fake.list.push(act(9)); await hook({ object_id: 9 }); }; await sync(cookie); assert.equal((await home(cookie)).strava.stale, true, 'the next visit syncs again'); await sync(cookie); assert.equal((await home(cookie)).runs.length, 3);
});
test('seven-day limit: old copies are hidden, then deleted even when Strava is down', async () => {
  const { cookie } = await signIn(); await send('GET', '/api/health/runs/1', { cookie }); const [m] = await db.list(`health/${OWNER}/runs`); await db.patch(`health/${OWNER}/runs/${m.id}`, { at: Date.now() - 7.1 * DAY }); await db.patch(`health/${OWNER}/tracks/1`, { at: Date.now() - 6.1 * DAY });
  assert.equal((await home(cookie)).runs.length, 0); fake.fail = () => fake.J({}, 500); assert.equal((await cron('Bearer no')).status, 401); assert.equal((await cron()).status, 200); assert.equal((await db.list(`health/${OWNER}/runs`)).length, 0); assert.equal((await db.list(`health/${OWNER}/tracks`)).length, 0);
  fake.fail = null; await cron(); assert.equal((await home(cookie)).runs.length, 2); const sid = (await db.list('health_sessions'))[0].id; await db.patch(`health_sessions/${sid}`, { exp: 1 }); await cron(); assert.equal(await db.get(`health_sessions/${sid}`), null);
});

test('phone: uploads repeat safely, the key can only add, and it can be replaced', async () => {
  const { cookie } = await signIn(); const token = await phoneKey(cookie); const text = '[weight dates]\n2026-12-28T06:30:00-07:00\n[weight lb]\n180\n[sleep starts]\n2026-12-27T22:00:00-07:00\n[sleep ends]\n2026-12-28T06:00:00-07:00\n[sleep stages]\nCore\n';
  assert.deepEqual(await (await upload(token, text)).json(), { weights: 1, nights: 1, skipped: 0, problems: [], message: 'Got 1 weigh-in, 1 night of sleep, no days of steps.' }); await upload(token, text); await upload(token, '[sleep]\n2026-12-28T02:00:00-07:00 | 2026-12-28T06:00:00-07:00 | Core');
  const d = await home(cookie); assert.deepEqual(Object.keys(d.days), ['2026-12-28']); assert.equal(d.days['2026-12-28'].sleep, 480, 'half a night never replaces a whole one'); assert.ok(d.phone.on && d.phone.last); assert.ok(!JSON.stringify(d).includes(token)); assert.ok(!JSON.stringify(await db.list('health_phones')).includes(token));
  assert.equal((await send('GET', '/api/health/home', { headers: { authorization: `Bearer ${token}` } })).status, 401); assert.equal((await upload('thp_' + 'x'.repeat(43), text)).status, 401); assert.equal((await upload(token, '')).status, 400); assert.equal((await upload(token, 'x'.repeat(4.3e6))).status, 413);
  const next = await phoneKey(cookie); assert.equal((await upload(token, text)).status, 401); assert.equal((await upload(next, text)).status, 200); await send('DELETE', '/api/health/phone', { cookie }); assert.equal((await upload(next, text)).status, 401);
});
test('phone: a bad upload tells the owner what was skipped', async () => { const { cookie } = await signIn(); const token = await phoneKey(cookie); assert.equal((await upload(token, '[weight dates]\n2026-12-28\n2026-12-27\n[weight lb]\n180')).status, 200); assert.match((await home(cookie)).phone.result.problems[0], /different lengths/); });

test('roasts: Claude gets body and race facts, never anything from Strava', async () => {
  const { cookie } = await signIn(); await upload(await phoneKey(cookie), `[weight]\n${new Date(Date.now() - DAY).toISOString().slice(0, 10)} | 187 | lb`); const r = await (await send('POST', '/api/health/roast', { cookie })).json(); assert.deepEqual(r, { roasts: ['one', 'two'], ai: true });
  const req = claude.sent[0]; const sent = JSON.stringify(req); assert.match(sent, /187\.0 lb/); assert.ok(!/Run \d|500\d|777|2026-12-0|12-02|polyline|heart/i.test(sent), sent); assert.equal(req.model, 'claude-opus-5-6'); assert.ok(!('temperature' in req)); assert.equal(req.fallbacks, 'default');
  await send('POST', '/api/health/roast', { cookie }); assert.match(claude.sent[1].messages[0].content, /one\ntwo/, 'recent lines are passed back so they are not repeated');
});
test('roasts: refusals, bad output, outages and the daily cap are handled', async () => {
  const { cookie } = await signIn(); const go = () => send('POST', '/api/health/roast', { cookie }).then((r) => r.status); const ok = claude.reply;
  claude.reply = () => ({ stop_reason: 'refusal', content: [] }); assert.equal(await go(), 502); claude.reply = () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{oops' }] }); assert.equal(await go(), 502); claude.reply = () => { throw new Anthropic.APIConnectionError({ message: 'x' }); }; assert.equal(await go(), 502); claude.reply = ok;
  let last; for (let i = 0; i < 23; i += 1) last = await go(); assert.equal(last, 429); assert.equal(claude.sent.length, 25); app = make({ ...ENV, ANTHROPIC_API_KEY: '' }); assert.deepEqual(await (await send('POST', '/api/health/roast', { cookie })).json(), { roasts: [], ai: false });
});
test('erase removes everything', async () => {
  const { cookie } = await signIn(); const token = await phoneKey(cookie); await upload(token, '[weight]\n2026-12-28 | 180 | lb'); await send('POST', '/api/health/roast', { cookie }); assert.equal((await send('POST', '/api/health/erase', { cookie, body: { confirm: 'DELETE' } })).status, 200);
  for (const c of ['runs', 'tracks', 'body']) assert.equal((await db.list(`health/${OWNER}/${c}`)).length, 0, c); assert.deepEqual((await db.list(`health/${OWNER}/state`)).map((x) => [x.id, x.status]), [['strava', 'disconnected']]); assert.equal((await db.list('health_phones')).length, 0); assert.ok(fake.calls.includes('/oauth/revoke'));
});
test('errors never leak details', async () => { const { cookie } = await signIn(); db.list = async () => { throw new Error('secret 180.4'); }; const r = await send('GET', '/api/health/home', { cookie }); assert.equal(r.status, 500); assert.ok(!(await r.text()).includes('180')); assert.ok(!logs.join().includes('180')); });

test('previews can only be the sandbox, and nothing there connects or writes', async () => {
  const c = loadConfig({ ...ENV, VERCEL_ENV: 'preview' }); assert.ok(c.sandbox && !c.firebase && !c.claudeKey); assert.equal(loadConfig({ ...ENV, HEALTH_SANDBOX: '1' }).sandbox, false); db = await openSandbox(); app = make({ ...ENV, VERCEL_ENV: 'preview' });
  const cookie = `__Host-th_session=${SANDBOX_TOKEN}`; const d = await home(cookie); assert.ok(d.sandbox && d.runs.length > 60 && Object.keys(d.days).length > 100); assert.ok((await (await send('GET', `/api/health/runs/${d.runs[0].id}`, { cookie })).json()).splits.imperial.length); for (const p of ['phone', 'strava/sync', 'erase']) assert.equal((await send('POST', `/api/health/${p}`, { cookie, body: { confirm: 'DELETE' } })).status, 400, p);
  assert.equal((await send('GET', '/api/health/strava/connect')).status, 404); assert.equal((await send('POST', '/api/health/ingest', { raw: 'x' })).status, 404); assert.equal(fake.calls.length, 0);
});
test('the service account may be JSON or base64, and anything else means not set up', async () => {
  assert.equal(parseAccount(ACCOUNT).project_id, 'p'); assert.equal(parseAccount(Buffer.from(ACCOUNT).toString('base64')).project_id, 'p'); assert.equal(parseAccount('nope'), null); assert.equal(parseAccount('{}'), null); app = make({ ...ENV, FIREBASE_SERVICE_ACCOUNT: 'nope' }); assert.equal((await send('GET', '/health')).status, 503);
});
test('the Firestore adapter makes the calls Firestore expects', async () => {
  const calls = []; const ref = (p) => ({ p, get: async () => ({ exists: true, data: () => ({ p }) }), set: async (v) => calls.push(['set', p, v]), update: async () => { throw Object.assign(new Error('gone'), { code: 5 }); }, delete: async () => calls.push(['delete', p]) });
  const col = (c) => ({ c, get: async () => ({ docs: [{ id: 'x', data: () => ({ a: 1 }) }] }) }); const f = wrapFirestore({ doc: ref, collection: col, runTransaction: (fn) => fn({ get: (r) => r.get(), set: (r, v) => calls.push(['tset', r.p, v]), delete: (r) => calls.push(['tdel', r.p]) }) });
  assert.deepEqual(await f.get('a/b'), { p: 'a/b' }); assert.deepEqual(await f.list('a'), [{ id: 'x', a: 1 }]); await f.patch('a/b', { x: 1 }); await f.set('a/b', { v: 1 }); await f.del('a/b'); assert.equal(await f.tx(async (t) => { await t.get('a/b'); await t.list('a'); t.set('a/b', { v: 2 }); t.del('a/c'); return 7; }), 7); assert.deepEqual(calls, [['set', 'a/b', { v: 1 }], ['delete', 'a/b'], ['tset', 'a/b', { v: 2 }], ['tdel', 'a/c']]);
});
test('fastest times: read once, kept across syncs, dropped when the run changes, gone within seven days', async () => {
  const best_efforts = [{ name: '1 mile', distance: 1609, elapsed_time: 400 }, { name: '5K', distance: 5000, elapsed_time: 1500 }]; const s = fake.fetch;
  // Like the real one, the list leaves the best efforts out.
  fake.fetch = async (url, init) => { const r = await s(url, init); if (!new URL(url).pathname.endsWith('/athlete/activities') || !r.ok) return r; return fake.J((await r.json()).map(({ best_efforts: _, ...a }) => a)); };
  fake.list = [act(1, { best_efforts }), act(2), act(4, { distance: 1500 })]; const { cookie } = await signIn(); assert.equal((await home(cookie)).strava.unread, 2, 'too short to matter is not counted');
  const read = async () => (await send('POST', '/api/health/strava/bests', { cookie })).json(); assert.deepEqual(await read(), { left: 0, error: null });
  const of = async (id) => (await home(cookie)).runs.find((r) => r.id === id); assert.deepEqual((await of('1')).best, { mile: 400, k5: 1500 }); assert.deepEqual((await of('2')).best, { mile: null }); assert.equal((await of('1')).bestAt, undefined);
  await sync(cookie); assert.deepEqual((await of('1')).best, { mile: 400, k5: 1500 }); fake.calls = []; await read(); assert.equal(fake.calls.length, 0, 'nothing is read twice');
  fake.list[0] = act(1, { distance: 5200 }); await sync(cookie); assert.equal((await of('1')).best, undefined, 'a cropped run is read again');
  fake.list[0] = act(1, { distance: 5200, best_efforts }); await hook({ object_id: 1, aspect_type: 'update' }); assert.deepEqual((await of('1')).best, { mile: 400, k5: 1500 });
  const m = await db.get(`health/${OWNER}/runs/2026-12`); m.runs[1].bestAt = Date.now() - 6.1 * DAY; await db.set(`health/${OWNER}/runs/2026-12`, m); fake.fail = () => fake.J({}, 500); await cron(); assert.equal((await db.get(`health/${OWNER}/runs/2026-12`)).runs[1].best, undefined);
  fake.fail = () => fake.J({}, 429); assert.equal((await read()).error, 'rate_limited'); assert.equal((await home(cookie)).runs.length, 3, 'a limit changes nothing');
});
test('phone: a bare key works, step counts only go up, and a wrong key says so', async () => {
  const { cookie } = await signIn(); const token = await phoneKey(cookie); const go = (n) => upload(token, `[steps dates]\n2026-12-28\n[steps values]\n${n}`, { authorization: token }); assert.equal((await go(5000)).status, 200); await go(1200); assert.equal((await home(cookie)).days['2026-12-28'].steps, 5000); await go(9000); assert.equal((await home(cookie)).days['2026-12-28'].steps, 9000);
  const no = await upload('thp_' + 'x'.repeat(43), 'x'); assert.equal(no.status, 401); assert.match((await no.json()).message, /new one/);
});
