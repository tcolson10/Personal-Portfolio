import { encrypt, decrypt } from './crypto.mjs';
import { RECORDS, RUN_TYPES } from '../shared/analytics.mjs';
import { downsample } from '../shared/track.mjs';

const API = 'https://www.strava.com/api/v3';
const OAUTH = 'https://www.strava.com/oauth';
export const SCOPE = 'read,activity:read,activity:read_all';
export const PER_PAGE = 200;
export class ProviderError extends Error { constructor(code, status, retryAfter) { super(code); this.code = code; this.status = status; this.retryAfter = retryAfter; } }

const aad = (ownerId, kind) => `strava:${ownerId}:${kind}`;
export async function call(ctx, url, init = {}) {
  try { return await ctx.fetch(url, { ...init, signal: AbortSignal.timeout(12000), redirect: 'error' }); } catch { throw new ProviderError('unreachable', 0); }
}

export function authorizeUrl(ctx, state) {
  const u = new URL(`${OAUTH}/authorize`);
  u.search = new URLSearchParams({ client_id: ctx.config.strava.clientId, redirect_uri: `${ctx.origin}/api/health/strava/callback`, response_type: 'code', approval_prompt: 'auto', scope: SCOPE, state }).toString();
  return u.toString();
}
export async function exchangeCode(ctx, code) {
  const r = await call(ctx, `${OAUTH}/token`, { method: 'POST', body: new URLSearchParams({ client_id: ctx.config.strava.clientId, client_secret: ctx.config.strava.clientSecret, code, grant_type: 'authorization_code' }) });
  if (!r.ok) throw new ProviderError('exchange_failed', r.status);
  const t = await r.json();
  if (!t.access_token || !t.refresh_token || !t.expires_at || t.athlete?.id == null) throw new ProviderError('exchange_failed', r.status);
  return t;
}
const at = (owner) => `health/${owner}`;
export const CONN = (owner) => `${at(owner)}/state/strava`;
const RUNS = (owner) => `${at(owner)}/runs`; // one document per month
const TRACKS = (owner) => `${at(owner)}/tracks`;
const WEEK = 7 * 86400000;
const LIVE = ['connected', 'limited'];

export async function saveConnection(ctx, owner, tokens, scopes) {
  // Declining the activity permission must not replace a connection that already works.
  if (!scopes.includes('activity:read_all') && !scopes.includes('activity:read')) return false;
  await ctx.db.set(CONN(owner), { status: scopes.includes('activity:read_all') ? 'connected' : 'limited', access: encrypt(tokens.access_token, ctx.config, aad(owner, 'access')), refresh: encrypt(tokens.refresh_token, ctx.config, aad(owner, 'refresh')), expires: tokens.expires_at * 1000, syncedAt: null, error: null, retryAt: 0, lease: 0, refreshing: 0 });
  return true;
}
export const revoke = async (ctx, token) => {
  const basic = Buffer.from(`${ctx.config.strava.clientId}:${ctx.config.strava.clientSecret}`).toString('base64');
  const r = await call(ctx, `${OAUTH}/revoke`, { method: 'POST', headers: { Authorization: `Basic ${basic}` }, body: new URLSearchParams({ token }) });
  if (!r.ok) throw new ProviderError('revoke_failed', r.status);
};

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
/**
 * Strava drops the old refresh token when it issues a new one, so only one caller may refresh.
 * It takes a short lease first, because a transaction can be retried and must not call Strava itself.
 */
export async function accessToken(ctx, owner, rejected = null) {
  for (let i = 0; i < 40; i += 1) {
    const r = await ctx.db.tx(async (t) => {
      const c = await t.get(CONN(owner));
      if (!c?.refresh || c.status === 'disconnected') return { error: 'not_connected' };
      if (c.status === 'reconnect') return { error: c.error === 'token_unreadable' ? 'token_unreadable' : 'reconnect' };
      let access; let refresh;
      try { access = decrypt(c.access, ctx.config, aad(owner, 'access')); refresh = decrypt(c.refresh, ctx.config, aad(owner, 'refresh')); } catch {
        // The encryption key was changed or lost. Signing in again is the only way back.
        t.set(CONN(owner), { ...c, status: 'reconnect', error: 'token_unreadable' }); return { error: 'token_unreadable' };
      }
      if (c.expires - Date.now() > 120000 && access !== rejected) return { token: access };
      if (c.refreshing > Date.now()) return { busy: true };
      t.set(CONN(owner), { ...c, refreshing: Date.now() + 20000 }); return { refresh };
    });
    if (r.error) throw new ProviderError(r.error);
    if (r.token) return r.token;
    if (r.refresh) return refreshWith(ctx, owner, r.refresh);
    await wait(500);
  }
  throw new ProviderError('refresh_failed');
}
async function refreshWith(ctx, owner, refresh) {
  try {
    const r = await call(ctx, `${OAUTH}/token`, { method: 'POST', body: new URLSearchParams({ client_id: ctx.config.strava.clientId, client_secret: ctx.config.strava.clientSecret, grant_type: 'refresh_token', refresh_token: refresh }) });
    if (r.status === 400 || r.status === 401) { await ctx.db.patch(CONN(owner), { status: 'reconnect', error: 'access_revoked', refreshing: 0 }); throw new ProviderError('reconnect', 401); }
    const n = r.ok ? await r.json() : null;
    if (!n?.access_token || !n.refresh_token) throw new ProviderError('refresh_failed', r.status);
    const saved = await ctx.db.tx(async (t) => {
      const c = await t.get(CONN(owner)); if (!LIVE.includes(c?.status)) return false;
      t.set(CONN(owner), { ...c, access: encrypt(n.access_token, ctx.config, aad(owner, 'access')), refresh: encrypt(n.refresh_token, ctx.config, aad(owner, 'refresh')), expires: n.expires_at * 1000, refreshing: 0 }); return true;
    });
    if (!saved) throw new ProviderError('not_connected');
    return n.access_token;
  } catch (e) { if (e.code !== 'reconnect') await ctx.db.patch(CONN(owner), { refreshing: 0 }); throw e; }
}

const pair = (h, name) => (h.get(name) || '').split(',').map(Number);
/** Seconds to wait before the next call, from the response headers. */
export function limitState(headers, now = Date.now()) {
  const all = [['x-ratelimit-limit', 'x-ratelimit-usage'], ['x-readratelimit-limit', 'x-readratelimit-usage']].map(([l, u]) => [pair(headers, l), pair(headers, u)]).filter(([l]) => l[0] > 0);
  const day = all.some(([l, u]) => l[1] > 0 && u[1] >= l[1] * 0.95);
  const short = all.some(([l, u]) => u[0] >= l[0] * 0.95);
  const wait = day ? 86400 - (Math.floor(now / 1000) % 86400) : short ? 900 - (Math.floor(now / 1000) % 900) : 0;
  return { wait, limits: all.length ? { short: all.map(([l, u]) => [u[0], l[0]]), daily: all.map(([l, u]) => [u[1], l[1]]) } : null };
}

export async function api(ctx, owner, path) {
  const c = await ctx.db.get(CONN(owner));
  if (c?.retryAt > Date.now()) throw new ProviderError('rate_limited', 429, c.retryAt);
  let token = await accessToken(ctx, owner);
  let r = await call(ctx, API + path, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 401) {
    token = await accessToken(ctx, owner, token);
    r = await call(ctx, API + path, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 401) { await ctx.db.patch(CONN(owner), { status: 'reconnect', error: 'access_revoked' }); throw new ProviderError('reconnect', 401); }
  }
  const hold = limitState(r.headers).wait;
  const pause = r.status === 429 ? Math.max(hold, 60) + Math.floor(Math.random() * 30) : hold;
  if (pause) await ctx.db.patch(CONN(owner), { retryAt: Date.now() + pause * 1000 });
  if (r.status === 429) throw new ProviderError('rate_limited', 429, Date.now() + pause * 1000);
  if (r.status === 404) return null;
  if (r.status === 403) throw new ProviderError('missing_permission', 403);
  if (!r.ok) throw new ProviderError('unavailable', r.status);
  return r.json();
}

/** Strava's own fastest mile, 5K, 10K, half and marathon inside a run, in seconds. Only the full activity has them. `mile` is always there, so a run read before miles counted is read again. */
function bestsOf(a) { const out = { mile: null }; for (const e of a?.best_efforts || []) { const d = RECORDS.find(([, , m]) => Math.abs(e.distance - m) < 20); if (d && e.elapsed_time > 0) out[d[0]] = e.elapsed_time; } return out; }
const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export function toRun(a) {
  const type = a?.sport_type || a?.type;
  if (!a?.id || !RUN_TYPES.has(type) || !(a.distance > 0) || Number.isNaN(Date.parse(a.start_date))) return null;
  const local = String(a.start_date_local || a.start_date); const hr = a.has_heartrate !== false;
  return {
    id: String(a.id), name: String(a.name || 'Run').slice(0, 200), indoor: Boolean(a.trainer) || type === 'VirtualRun', start: a.start_date, date: local.slice(0, 10), time: local.slice(11, 16),
    distance: a.distance, moving: n(a.moving_time), elapsed: n(a.elapsed_time),
    // Indoor runs report zero climb. That is "not measured", not flat.
    climb: a.trainer ? null : n(a.total_elevation_gain), hr: hr ? n(a.average_heartrate) : null, maxHr: hr ? n(a.max_heartrate) : null,
    line: a.map?.summary_polyline || a.map?.polyline || null, open: a.private === false && a.visibility !== 'only_me',
    ...(Array.isArray(a.best_efforts) ? { best: bestsOf(a), bestAt: Date.now() } : {}),
  };
}

/** Everything copied from Strava that is still inside its seven days, newest first. */
export async function listRuns(db, owner) {
  const months = (await db.list(RUNS(owner))).filter((m) => m.at > Date.now() - WEEK);
  return months.flatMap((m) => Object.values(m.runs)).sort((a, b) => (a.start < b.start ? 1 : -1));
}
const DAY = 86400000; const same = (a, b) => a && a.distance === b.distance && a.moving === b.moving && a.start === b.start;
/** Long enough to hold a record, and not read yet. */
export const unread = (r) => r.distance >= RECORDS[0][2] && r.best?.mile === undefined;
/** Saves only while connected, inside the transaction, so work already in flight can't undo a disconnect. */
const whileConnected = async (t, owner) => { const c = await t.get(CONN(owner)); if (!LIVE.includes(c?.status)) throw new ProviderError('not_connected'); return c; };

/**
 * Reads the whole list, then swaps it in at once. Edits, deletions and the seven-day limit are
 * all handled by the swap, and a sync that fails halfway changes nothing.
 */
export async function syncStrava(ctx, owner) {
  const began = Date.now();
  const got = await ctx.db.tx(async (t) => {
    const c = await t.get(CONN(owner)); if (!LIVE.includes(c?.status)) return 'not_connected'; if (c.lease > Date.now()) return 'busy';
    t.set(CONN(owner), { ...c, lease: Date.now() + 90000 }); return null;
  });
  if (got) return { error: got };
  try {
    const runs = new Map();
    for (let page = 1; page <= 50; page += 1) {
      const list = await api(ctx, owner, `/athlete/activities?per_page=${PER_PAGE}&page=${page}`);
      if (!Array.isArray(list)) throw new ProviderError('unavailable', 502);
      if (!list.length) break; // short pages can appear mid-list, so only an empty one ends it
      for (const r of list.map(toRun)) if (r) runs.set(r.id, r);
    }
    const months = {}; for (const r of runs.values()) (months[r.date.slice(0, 7)] ||= {})[r.id] = r;
    await ctx.db.tx(async (t) => {
      const c = await whileConnected(t, owner); const old = await t.list(RUNS(owner)); const now = Date.now(); const was = Object.assign({}, ...old.map((m) => m.runs));
      for (const r of runs.values()) { const b = was[r.id]; if (b?.bestAt > now - 6 * DAY && same(b, r)) Object.assign(r, { best: b.best, bestAt: b.bestAt }); } // the list never has these
      for (const m of old) if (!months[m.id]) t.del(`${RUNS(owner)}/${m.id}`);
      for (const [id, set] of Object.entries(months)) t.set(`${RUNS(owner)}/${id}`, { at: now, runs: set });
      t.set(CONN(owner), { ...c, syncedAt: now, error: null, stale: c.touched >= began, lease: 0 });
    });
    return { done: true, runs: runs.size };
  } catch (e) {
    const known = e instanceof ProviderError;
    await ctx.db.patch(CONN(owner), known && !['reconnect', 'not_connected', 'token_unreadable'].includes(e.code) ? { lease: 0, error: e.code } : { lease: 0 });
    if (!known) throw e;
    return { error: e.code };
  }
}

/** Reads the fastest times out of a few runs at a time, likeliest records first. Copies older than four days are read again, because nothing may pass seven. */
export async function readBests(ctx, owner, max = 20) {
  const till = Date.now() + 25000; let error = null;
  const likely = (r) => (r.best && !unread(r) ? 3 + r.bestAt / 1e13 : r.distance > 21000 ? 0 : 1 + (r.moving || 0) / r.distance / 10);
  const todo = (await listRuns(ctx.db, owner)).filter((r) => unread(r) || r.bestAt < Date.now() - 4 * DAY).sort((a, b) => likely(a) - likely(b)).slice(0, max);
  try {
    while (todo.length && !error && Date.now() < till) {
      const got = await Promise.all(todo.splice(0, 5).map((r) => api(ctx, owner, `/activities/${r.id}`).then((a) => ({ r, best: bestsOf(a) }), (e) => { if (!(e instanceof ProviderError)) throw e; error = e.code; return null; })));
      await ctx.db.tx(async (t) => {
        await whileConnected(t, owner); const months = await t.list(RUNS(owner)); const changed = new Set();
        for (const g of got) { const m = g && months.find((x) => x.id === g.r.date.slice(0, 7)); if (m && same(m.runs[g.r.id], g.r)) { Object.assign(m.runs[g.r.id], { best: g.best, bestAt: Date.now() }); changed.add(m); } }
        for (const { id, ...m } of changed) t.set(`${RUNS(owner)}/${id}`, m);
      });
    }
  } catch (e) { if (!(e instanceof ProviderError)) throw e; error = e.code; }
  return { left: (await listRuns(ctx.db, owner)).filter(unread).length, error };
}

/** One run's points, fetched when it is opened and kept at most seven days. */
export const hasTrack = async (db, owner, id) => (await db.get(`${TRACKS(owner)}/${id}`))?.at > Date.now() - WEEK;
export async function runDetail(ctx, owner, id) {
  const path = `${TRACKS(owner)}/${id}`; const saved = await ctx.db.get(path);
  if (saved?.at > Date.now() - WEEK) return JSON.parse(saved.json);
  const s = await api(ctx, owner, `/activities/${encodeURIComponent(id)}/streams?keys=time,distance,latlng,altitude,heartrate&key_by_type=true`);
  let track = null;
  if (s?.time?.data?.length && s?.distance?.data?.length) {
    track = { t: s.time.data, d: s.distance.data };
    if (s.latlng?.data) { track.lat = s.latlng.data.map((p) => p?.[0] ?? null); track.lng = s.latlng.data.map((p) => p?.[1] ?? null); }
    if (s.altitude?.data) track.ele = s.altitude.data;
    if (s.heartrate?.data) track.hr = s.heartrate.data;
    track = downsample(track, 1200);
  }
  await ctx.db.tx(async (t) => { await whileConnected(t, owner); t.set(path, { at: Date.now(), json: JSON.stringify(track) }); });
  return track;
}

/** Strava does not sign events, so a payload only says what to look up again. */
export function parseEvent(ctx, b) {
  const ok = ['activity', 'athlete'].includes(b.object_type) && ['create', 'update', 'delete'].includes(b.aspect_type) && /^\d{1,20}$/.test(String(b.object_id));
  if (!ok || String(b.owner_id) !== ctx.config.strava.ownerId) return null;
  if (!ctx.config.strava.subscriptionId || String(b.subscription_id) !== ctx.config.strava.subscriptionId) return null;
  return { type: b.object_type, id: String(b.object_id), deauthorized: b.object_type === 'athlete' && String(b.updates?.authorized) === 'false' };
}
/** Always re-reads the current state, so repeated or late events settle on the truth. Any failure leaves a flag for the next sync. */
export async function handleEvent(ctx, owner, e) {
  try {
    if (e.deauthorized) { await api(ctx, owner, '/athlete'); return; }
    if (e.type !== 'activity') return;
    const a = await api(ctx, owner, `/activities/${e.id}`); const run = a && String(a.athlete?.id) === ctx.config.strava.ownerId ? toRun(a) : null;
    await ctx.db.tx(async (t) => {
      const c = await whileConnected(t, owner); const months = await t.list(RUNS(owner)); const home = run?.date.slice(0, 7);
      for (const { id, ...m } of months) if (m.runs[e.id] && id !== home) { delete m.runs[e.id]; t.set(`${RUNS(owner)}/${id}`, m); }
      if (run) { const { id: _, ...m } = months.find((x) => x.id === home) || { at: Date.now(), runs: {} }; t.set(`${RUNS(owner)}/${home}`, { ...m, runs: { ...m.runs, [run.id]: run } }); }
      t.del(`${TRACKS(owner)}/${e.id}`);
      t.set(CONN(owner), { ...c, touched: Date.now() }); // a sync already under way may have read the old list
    });
  } catch (err) {
    // A forged event must not wipe data. Only a refused token proves the access is gone.
    if (e.deauthorized && err.code === 'reconnect') await purgeStrava(ctx.db, owner, 'reconnect');
    else { await ctx.db.patch(CONN(owner), { stale: true }); if (!(err instanceof ProviderError)) throw err; }
  }
}
export async function purgeStrava(db, owner, status = 'disconnected') {
  await db.tx(async (t) => {
    const [runs, tracks] = [await t.list(RUNS(owner)), await t.list(TRACKS(owner))];
    t.set(CONN(owner), { status, error: null, syncedAt: null });
    for (const m of runs) t.del(`${RUNS(owner)}/${m.id}`); for (const k of tracks) t.del(`${TRACKS(owner)}/${k.id}`);
  });
}
/** Six days, because this runs daily and nothing may pass seven. */
export async function purgeExpired(db, owner) {
  const old = (x) => x.at < Date.now() - 6 * 86400000;
  for (const m of await db.list(RUNS(owner))) if (m.at < Date.now() - WEEK + 43200000) await db.del(`${RUNS(owner)}/${m.id}`);
  await db.tx(async (t) => { for (const { id, ...m } of await t.list(RUNS(owner))) { const gone = Object.values(m.runs).filter((r) => r.bestAt < Date.now() - 6 * DAY); for (const r of gone) { delete r.best; delete r.bestAt; } if (gone.length) t.set(`${RUNS(owner)}/${id}`, m); } });
  for (const k of await db.list(TRACKS(owner))) if (old(k)) await db.del(`${TRACKS(owner)}/${k.id}`);
}
