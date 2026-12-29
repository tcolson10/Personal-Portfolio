import { randomUUID } from 'node:crypto';
import { encrypt, decrypt } from './crypto.mjs';
import { HttpError } from './http.mjs';
import { RUN_TYPES } from '../shared/analytics.mjs';
import { downsample } from '../shared/track.mjs';

const API = 'https://www.strava.com/api/v3';
const OAUTH = 'https://www.strava.com/oauth';
export const SCOPE = 'read,activity:read,activity:read_all';
export const PER_PAGE = 200;
const LEASE = 90;
const LOOKUPS = 10;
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
export async function saveConnection(ctx, ownerId, tokens, scopes) {
  // Declining the activity permission must not replace a connection that already works.
  if (!scopes.includes('activity:read_all') && !scopes.includes('activity:read')) return false;
  await ctx.db.query(`insert into connections(owner_id, provider, status, scopes, access_token_enc, refresh_token_enc, token_expires_at)
    values ($1,'strava',$2,$3,$4,$5,to_timestamp($6)) on conflict (owner_id, provider) do update set status=excluded.status, scopes=excluded.scopes,
    access_token_enc=excluded.access_token_enc, refresh_token_enc=excluded.refresh_token_enc, token_expires_at=excluded.token_expires_at, last_error=null, retry_after=null, updated_at=now()`,
  [ownerId, scopes.includes('activity:read_all') ? 'connected' : 'limited', scopes.join(','), encrypt(tokens.access_token, ctx.config, aad(ownerId, 'access')), encrypt(tokens.refresh_token, ctx.config, aad(ownerId, 'refresh')), tokens.expires_at]);
  return true;
}
export const revoke = async (ctx, token) => {
  const basic = Buffer.from(`${ctx.config.strava.clientId}:${ctx.config.strava.clientSecret}`).toString('base64');
  const r = await call(ctx, `${OAUTH}/revoke`, { method: 'POST', headers: { Authorization: `Basic ${basic}` }, body: new URLSearchParams({ token }) });
  if (!r.ok) throw new ProviderError('revoke_failed', r.status);
};

/**
 * A row lock serializes refreshes. Strava invalidates the old refresh token the moment
 * it issues a new one, so two racing refreshes would lose the connection.
 */
export async function accessToken(ctx, ownerId, rejected = null) {
  const result = await ctx.db.tx(async (t) => {
    const [c] = await t.query("select * from connections where owner_id=$1 and provider='strava' for update", [ownerId]);
    if (!c || !c.refresh_token_enc || c.status === 'disconnected') return { error: 'not_connected' };
    if (c.status === 'reconnect') return { error: c.last_error === 'token_unreadable' ? 'token_unreadable' : 'reconnect' };
    let current; let refresh;
    try { current = decrypt(c.access_token_enc, ctx.config, aad(ownerId, 'access')); refresh = decrypt(c.refresh_token_enc, ctx.config, aad(ownerId, 'refresh')); } catch {
      // The encryption key was changed or lost. Signing in again is the only way back.
      await t.query("update connections set status='reconnect', last_error='token_unreadable', updated_at=now() where owner_id=$1 and provider='strava'", [ownerId]);
      return { error: 'token_unreadable' };
    }
    const fresh = new Date(c.token_expires_at).getTime() - Date.now() > 120000;
    if (fresh && current !== rejected) return { token: current };
    const r = await call(ctx, `${OAUTH}/token`, { method: 'POST', body: new URLSearchParams({ client_id: ctx.config.strava.clientId, client_secret: ctx.config.strava.clientSecret, grant_type: 'refresh_token', refresh_token: refresh }) });
    if (r.status === 400 || r.status === 401) {
      await t.query("update connections set status='reconnect', last_error='access_revoked', updated_at=now() where owner_id=$1 and provider='strava'", [ownerId]);
      return { error: 'reconnect' };
    }
    if (!r.ok) return { error: 'refresh_failed', status: r.status };
    const n = await r.json();
    if (!n.access_token || !n.refresh_token) return { error: 'refresh_failed', status: r.status };
    await t.query("update connections set access_token_enc=$2, refresh_token_enc=$3, token_expires_at=to_timestamp($4), updated_at=now() where owner_id=$1 and provider='strava'",
      [ownerId, encrypt(n.access_token, ctx.config, aad(ownerId, 'access')), encrypt(n.refresh_token, ctx.config, aad(ownerId, 'refresh')), n.expires_at]);
    return { token: n.access_token };
  });
  if (result.error) throw new ProviderError(result.error, result.status);
  return result.token;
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

export async function api(ctx, ownerId, path) {
  const [c] = await ctx.db.query("select retry_after from connections where owner_id=$1 and provider='strava'", [ownerId]);
  if (c?.retry_after && new Date(c.retry_after) > new Date()) throw new ProviderError('rate_limited', 429, c.retry_after);
  let token = await accessToken(ctx, ownerId);
  let r = await call(ctx, API + path, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 401) {
    token = await accessToken(ctx, ownerId, token);
    r = await call(ctx, API + path, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 401) {
      await ctx.db.query("update connections set status='reconnect', last_error='access_revoked', updated_at=now() where owner_id=$1 and provider='strava'", [ownerId]);
      throw new ProviderError('reconnect', 401);
    }
  }
  const { wait, limits } = limitState(r.headers);
  const pause = r.status === 429 ? Math.max(wait, 60) + Math.floor(Math.random() * 30) : wait;
  if (limits || pause) {
    await ctx.db.query("update connections set limits=coalesce($2::jsonb, limits), retry_after=case when $3::int > 0 then now() + make_interval(secs => $3::int) else null end where owner_id=$1 and provider='strava'", [ownerId, limits ? JSON.stringify(limits) : null, pause]);
  }
  if (r.status === 429) throw new ProviderError('rate_limited', 429, new Date(Date.now() + pause * 1000).toISOString());
  if (r.status === 404) return null;
  if (r.status === 403) throw new ProviderError('missing_permission', 403);
  if (!r.ok) throw new ProviderError('unavailable', r.status);
  return r.json();
}

const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const KIND = { 1: 'race', 2: 'long', 3: 'workout' };
export function toRun(a) {
  const type = a?.sport_type || a?.type;
  if (!a?.id || !RUN_TYPES.has(type) || !(a.distance > 0) || Number.isNaN(Date.parse(a.start_date))) return null;
  const local = String(a.start_date_local || a.start_date);
  const tz = /\) (.+)$/.exec(a.timezone || '')?.[1] || 'America/Denver';
  return {
    sourceId: String(a.id), name: String(a.name || '').slice(0, 200), sportType: type, indoor: Boolean(a.trainer) || type === 'VirtualRun',
    start: a.start_date, date: local.slice(0, 10), time: local.slice(11, 19), tz, distance: a.distance, moving: n(a.moving_time), elapsed: n(a.elapsed_time),
    // Indoor runs report zero climb. That is "not measured", not flat.
    elevGain: a.trainer ? null : n(a.total_elevation_gain), avgHr: a.has_heartrate === false ? null : n(a.average_heartrate), maxHr: a.has_heartrate === false ? null : n(a.max_heartrate),
    // Strava counts one foot for runs.
    avgCadence: n(a.average_cadence) ? a.average_cadence * 2 : null, kind: KIND[a.workout_type] || null, polyline: a.map?.summary_polyline || null, device: a.device_name ? String(a.device_name).slice(0, 80) : null,
  };
}
// Fetched detail has its own age. Refreshing the summary must not extend it past Strava's seven days.
const KEEP = "(runs.distance_m = excluded.distance_m and runs.elapsed_s is not distinct from excluded.elapsed_s and runs.detail_at > now() - interval '6 days')";
export const detailStale = (r) => !r.detail_at || Date.now() - new Date(r.detail_at).getTime() > 7 * 86400000;
export async function upsertRun(db, ownerId, r) {
  await db.query(`insert into runs(id, owner_id, source, source_id, external_id, name, sport_type, indoor, start_at, local_date, local_time, timezone, distance_m, moving_s, elapsed_s, elev_gain_m, avg_hr, max_hr, avg_cadence, provider_kind, polyline, device, fetched_at, expires_at)
    values ($1,$2,'strava',$3,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,now(),now() + interval '7 days')
    on conflict (owner_id, source, source_id) do update set name=excluded.name, sport_type=excluded.sport_type, indoor=excluded.indoor, start_at=excluded.start_at, local_date=excluded.local_date, local_time=excluded.local_time, timezone=excluded.timezone,
      track = case when ${KEEP} then runs.track end, best_efforts = case when ${KEEP} then runs.best_efforts end, detail_at = case when ${KEEP} then runs.detail_at end,
      distance_m=excluded.distance_m, moving_s=excluded.moving_s, elapsed_s=excluded.elapsed_s, elev_gain_m=excluded.elev_gain_m, avg_hr=excluded.avg_hr, max_hr=excluded.max_hr, avg_cadence=excluded.avg_cadence, provider_kind=excluded.provider_kind, polyline=excluded.polyline,
      device=coalesce(excluded.device, case when ${KEEP} then runs.device end), fetched_at=now(), expires_at=now() + interval '7 days', updated_at=now()`,
  [randomUUID(), ownerId, r.sourceId, r.name, r.sportType, r.indoor, r.start, r.date, r.time, r.tz, r.distance, r.moving, r.elapsed, r.elevGain, r.avgHr, r.maxHr, r.avgCadence, r.kind, r.polyline, r.device]);
}
export const removeRun = (db, ownerId, id) => db.query("delete from runs where owner_id=$1 and source='strava' and source_id=$2", [ownerId, String(id)]);

/** Locks the connection first, as a disconnect does, so a sync already in flight can't bring back purged runs. */
async function whileConnected(t, ownerId) {
  const [c] = await t.query("select status from connections where owner_id=$1 and provider='strava' for update", [ownerId]);
  if (!['connected', 'limited'].includes(c?.status)) throw new ProviderError('not_connected');
}
/**
 * Runs a finished pass did not see. The list shifts if something is deleted while it is being
 * read, so a few are looked up before removal. A larger number is removed; the next pass restores any still there.
 */
async function resolveUnseen(ctx, ownerId, since) {
  const rows = await ctx.db.query("select source_id from runs where owner_id=$1 and source='strava' and fetched_at < $2", [ownerId, since]);
  if (rows.length > LOOKUPS) return [];
  const found = [];
  for (const { source_id: id } of rows) {
    const a = await api(ctx, ownerId, `/activities/${encodeURIComponent(id)}`).catch((e) => { if (e.code === 'missing_permission') return null; throw e; });
    const run = a && toRun(a);
    if (run) found.push(run);
  }
  return found;
}
/**
 * Walks every page of the athlete's list, saving its place after each one. When a full
 * pass finishes, anything it did not see no longer exists on Strava and is removed.
 * Runs daily, which also renews the seven-day cache.
 */
export async function syncStrava(ctx, ownerId, { maxPages = 4, restart = false } = {}) {
  const job = await ctx.db.tx(async (t) => {
    await t.query("insert into sync_jobs(owner_id, provider, state) values ($1,'strava','idle') on conflict do nothing", [ownerId]);
    const [j] = await t.query("select * from sync_jobs where owner_id=$1 and provider='strava' for update", [ownerId]);
    if (j.lease_until && new Date(j.lease_until) > new Date()) return null;
    const resume = j.state === 'running' && !restart && Date.now() - new Date(j.started_at).getTime() < 6 * 3600000;
    const [u] = await t.query(`update sync_jobs set state='running', lease_until=now() + make_interval(secs => ${LEASE}), started_at=${resume ? 'started_at' : 'now()'}, page=${resume ? 'page' : '1'}, seen=${resume ? 'seen' : '0'} where owner_id=$1 and provider='strava' returning *`, [ownerId]);
    return u;
  });
  if (!job) return { busy: true };
  let { page, seen } = job;
  try {
    for (let i = 0; i < maxPages; i += 1) {
      const list = await api(ctx, ownerId, `/athlete/activities?per_page=${PER_PAGE}&page=${page}`);
      if (!Array.isArray(list)) throw new ProviderError('unavailable', 502);
      const runs = list.map(toRun).filter(Boolean);
      const done = list.length === 0; // short pages can appear mid-list, so only an empty page ends the pass
      if (done) runs.push(...await resolveUnseen(ctx, ownerId, job.started_at));
      seen += runs.length; page += 1;
      await ctx.db.tx(async (t) => {
        await whileConnected(t, ownerId);
        for (const r of runs) await upsertRun(t, ownerId, r);
        if (done) {
          await t.query("delete from runs where owner_id=$1 and source='strava' and fetched_at < $2", [ownerId, job.started_at]);
          await t.query("update connections set last_success_at=now(), last_error=null, updated_at=now() where owner_id=$1 and provider='strava'", [ownerId]);
        }
        await t.query("update sync_jobs set page=$2, seen=$3, state=$4, lease_until=case when $4='idle' then null else now() + make_interval(secs => 90) end where owner_id=$1 and provider='strava'", [ownerId, page, seen, done ? 'idle' : 'running']);
      });
      if (done) return { done: true, seen };
    }
    return { done: false, seen };
  } catch (e) {
    if (!(e instanceof ProviderError)) throw e;
    if (!['reconnect', 'not_connected'].includes(e.code)) await ctx.db.query("update connections set last_error=$2, updated_at=now() where owner_id=$1 and provider='strava'", [ownerId, e.code]);
    return { done: false, seen, error: e.code, retryAfter: e.retryAfter || null };
  } finally {
    await ctx.db.query("update sync_jobs set lease_until=null where owner_id=$1 and provider='strava'", [ownerId]);
  }
}

export async function fetchDetail(ctx, ownerId, run) {
  const id = encodeURIComponent(run.source_id);
  const a = await api(ctx, ownerId, `/activities/${id}?include_all_efforts=false`);
  if (!a) { await removeRun(ctx.db, ownerId, run.source_id); throw new HttpError(404, 'This run is no longer on Strava.'); }
  const s = await api(ctx, ownerId, `/activities/${id}/streams?keys=time,distance,latlng,altitude,heartrate,cadence&key_by_type=true`);
  let track = null;
  if (s?.time?.data?.length && s?.distance?.data?.length) {
    track = { t: s.time.data, d: s.distance.data };
    if (s.latlng?.data) { track.lat = s.latlng.data.map((p) => p?.[0] ?? null); track.lng = s.latlng.data.map((p) => p?.[1] ?? null); }
    if (s.altitude?.data) track.ele = s.altitude.data;
    if (s.heartrate?.data) track.hr = s.heartrate.data;
    if (s.cadence?.data) track.cad = s.cadence.data.map((c) => (c == null ? null : c * 2));
    track = downsample(track, 1500);
  }
  const efforts = Array.isArray(a.best_efforts) ? a.best_efforts.map((b) => ({ name: String(b.name).slice(0, 40), distance: n(b.distance), elapsed: n(b.elapsed_time) })).filter((b) => b.distance && b.elapsed) : null;
  await ctx.db.query('update runs set track=$3, best_efforts=$4, device=coalesce($5, device), detail_at=now() where owner_id=$1 and id=$2', [ownerId, run.id, track ? JSON.stringify(track) : null, efforts ? JSON.stringify(efforts) : null, a.device_name ? String(a.device_name).slice(0, 80) : null]);
  return { track, best_efforts: efforts, device: a.device_name || run.device };
}

/** Strava does not sign events, so the payload only says what to look up again. */
export function parseEvent(ctx, b) {
  const ok = ['activity', 'athlete'].includes(b.object_type) && ['create', 'update', 'delete'].includes(b.aspect_type) && /^\d{1,20}$/.test(String(b.object_id)) && Number.isInteger(b.event_time) && b.event_time > 1.4e9 && b.event_time < 4e9;
  if (!ok || String(b.owner_id) !== ctx.config.strava.ownerId) return null;
  if (!ctx.config.strava.subscriptionId || String(b.subscription_id) !== ctx.config.strava.subscriptionId) return null;
  const deauthorized = b.object_type === 'athlete' && String(b.updates?.authorized) === 'false';
  return { type: b.object_type, id: String(b.object_id), aspect: b.aspect_type, deauthorized, time: b.event_time, key: [b.object_type, b.object_id, b.aspect_type, b.event_time, Object.keys(b.updates || {}).sort().join('+').slice(0, 80)].join(':') };
}
export async function processEvents(ctx, limit = 20) {
  const owner = `strava:${ctx.config.strava.ownerId}`;
  let count = 0;
  for (; count < limit; count += 1) {
    const [e] = await ctx.db.query(`update webhook_events set attempts=attempts+1, run_after=now() + make_interval(mins => least(power(4, attempts)::int, 720))
      where dedupe_key = (select dedupe_key from webhook_events where done_at is null and run_after <= now() and attempts < 10 order by event_time limit 1 for update skip locked) returning *`);
    if (!e) break;
    try {
      if (e.deauthorized) {
        // A forged event must not wipe data. Only a refused token proves the access is gone.
        await api(ctx, owner, '/athlete').catch(async (err) => { if (err.code === 'reconnect') await purgeStrava(ctx.db, owner, 'reconnect'); else throw err; });
      } else if (e.object_type === 'activity') {
        // Always re-read the current state, so late or reordered events converge.
        const a = await api(ctx, owner, `/activities/${e.object_id}`);
        const run = a && String(a.athlete?.id) === ctx.config.strava.ownerId ? toRun(a) : null;
        if (run) await ctx.db.tx(async (t) => { await whileConnected(t, owner); await upsertRun(t, owner, { ...run, polyline: a.map?.summary_polyline || a.map?.polyline || null }); }); else await removeRun(ctx.db, owner, e.object_id);
      }
      await ctx.db.query('update webhook_events set done_at=now() where dedupe_key=$1', [e.dedupe_key]);
    } catch (err) {
      if (!(err instanceof ProviderError)) throw err;
      if (['rate_limited', 'reconnect', 'not_connected', 'token_unreadable'].includes(err.code)) break;
    }
  }
  return count;
}
export async function purgeStrava(db, ownerId, status = 'disconnected') {
  await db.tx(async (t) => {
    // The connection goes first: its row lock makes a running sync wait, then stop.
    await t.query("update connections set status=$2, access_token_enc=null, refresh_token_enc=null, token_expires_at=null, scopes='', limits=null, retry_after=null, last_success_at=null, updated_at=now() where owner_id=$1 and provider='strava'", [ownerId, status]);
    await t.query("delete from runs where owner_id=$1 and source='strava'", [ownerId]);
    await t.query('delete from celebrated where owner_id=$1', [ownerId]); // milestones carry run dates and distances
    await t.query("delete from sync_jobs where owner_id=$1 and provider='strava'", [ownerId]);
  });
}
export async function purgeExpired(db) {
  await db.query('delete from runs where expires_at < now()');
  // Six days, because this runs daily and nothing may reach eight.
  await db.query("update runs set track=null, best_efforts=null, device=null, detail_at=null where source='strava' and detail_at < now() - interval '6 days'");
}
export const currentToken = (ctx, ownerId) => accessToken(ctx, ownerId);
