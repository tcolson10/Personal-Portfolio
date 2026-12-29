import { loadConfig, canSignIn } from './config.mjs';
import { openPg } from './db.mjs';
import { HttpError, html, json, rateLimit, readJson, redirect } from './http.mjs';
import * as auth from './auth.mjs';
import * as strava from './strava.mjs';
import * as store from './store.mjs';
import { createDevice, ingest, revokeDevice } from './ingest.mjs';
import { appPage, privacyPage, signInPage } from './page.mjs';
import { safeEqual } from './crypto.mjs';
import { splitsFrom, decodePolyline } from '../shared/track.mjs';

const KB = 1024;
const back = (code) => `/health${code ? `?s=${code}` : ''}`;

/** `deps` lets tests supply a database, a clock-free fetch and a background runner. */
export function createApp(deps = {}) {
  const config = deps.config || loadConfig();
  let dbPromise = deps.db ? Promise.resolve(deps.db) : null;
  const getDb = () => {
    if (!dbPromise) {
      dbPromise = (config.sandbox ? import('../sandbox/seed.mjs').then((m) => m.openSandbox()) : config.databaseUrl ? openPg(config.databaseUrl) : Promise.reject(new HttpError(503, 'Not set up yet.')));
      dbPromise.catch(() => { dbPromise = null; });
    }
    return dbPromise;
  };

  return async function handle(req, { path: given, waitUntil = (p) => p } = {}) {
    const url = new URL(req.url);
    const path = given ?? url.pathname;
    const fwdHost = req.headers.get('x-forwarded-host') || url.host;
    const proto = (req.headers.get('x-forwarded-proto') || url.protocol.replace(':', '')).split(',')[0];
    // Outside the sandbox the origin is configured, never taken from the request.
    const origin = config.sandbox ? `${proto}://${fwdHost}` : config.origin;
    const ctx = { config, origin, secure: Boolean(origin?.startsWith('https:')), fetch: deps.fetch || fetch, ip: (req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-real-ip') || 'local').split(',')[0].slice(0, 60), waitUntil };
    let label = 'page';
    try {
      if (!path.startsWith('/api/health')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Not allowed.');
        if (path === '/health/privacy') return html(privacyPage());
        const code = url.searchParams.get('s');
        if (!config.sandbox && !canSignIn(config)) return html(signInPage(ctx), 503);
        ctx.db = await getDb();
        const owner = await auth.sessionOwner(ctx, req);
        return owner ? html(appPage()) : html(signInPage(ctx, code), 401);
      }
      const parts = path.replace(/^\/api\/health\/?/, '').split('/').filter(Boolean).map((p) => decodeURIComponent(p));
      label = parts.slice(0, 2).map((p) => (/^[a-z-]{1,20}$/.test(p) ? p : ':id')).join('/');
      return await route(ctx, req, url, parts, getDb);
    } catch (e) {
      const isPage = !path.startsWith('/api/health');
      if (e instanceof HttpError) return isPage ? html(signInPage(ctx), e.status) : json({ error: e.message }, e.status, e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {});
      if (e instanceof URIError) return json({ error: 'Not found.' }, 404);
      if (e instanceof strava.ProviderError) return json({ error: PROVIDER[e.code] || PROVIDER.unavailable, code: e.code }, e.code === 'rate_limited' ? 429 : 502);
      // Codes only. Database messages can contain row values.
      (deps.log || console.error)(`trevs-health error route=${label} code=${String(e?.code || e?.name || 'unknown').slice(0, 40)}`);
      return isPage ? html(signInPage(ctx, 'failed'), 500) : json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  };
}
const PROVIDER = {
  rate_limited: 'Strava’s request limit was reached. It will resume on its own.', reconnect: 'Strava access ended. Connect again in Settings.', not_connected: 'Strava isn’t connected.',
  unreachable: 'Strava can’t be reached right now.', unavailable: 'Strava is having trouble right now.', refresh_failed: 'Strava is having trouble right now.', token_unreadable: 'The saved Strava access can’t be read. Connect again in Settings.', missing_permission: 'Strava didn’t give permission for this run.', revoke_failed: 'Strava didn’t confirm the disconnect. Please try again.',
};

async function route(ctx, req, url, p, getDb) {
  const { config } = ctx;
  const m = req.method;
  const is = (method, ...want) => m === method && p.length === want.length && want.every((w, i) => w === '*' || w === p[i]);

  // ---- Machine endpoints, each with its own credential ----
  if (is('GET', 'strava', 'webhook')) {
    const q = url.searchParams; const challenge = q.get('hub.challenge') || '';
    if (q.get('hub.mode') !== 'subscribe' || !safeEqual(q.get('hub.verify_token'), config.strava.verifyToken) || challenge.length > 200) throw new HttpError(403, 'Not allowed.');
    return json({ 'hub.challenge': challenge });
  }
  if (is('POST', 'strava', 'webhook')) {
    const event = strava.parseEvent(ctx, await readJson(req, 10 * KB));
    if (!event) return json({ ok: true }); // unknown senders learn nothing
    ctx.db = await getDb();
    await rateLimit(ctx.db, 'webhook', 300, 900);
    await ctx.db.query('insert into webhook_events(dedupe_key, object_type, object_id, aspect, deauthorized, event_time) values ($1,$2,$3,$4,$5,to_timestamp($6)) on conflict do nothing', [event.key, event.type, event.id, event.aspect, event.deauthorized, event.time]);
    ctx.waitUntil(strava.processEvents(ctx).catch(() => {}));
    return json({ ok: true });
  }
  if (p[0] === 'cron' && m === 'GET' && p.length <= 2) {
    if (!safeEqual(req.headers.get('authorization') || '', config.cronSecret ? `Bearer ${config.cronSecret}` : '')) throw new HttpError(401, 'Not authorized.');
    ctx.db = await getDb();
    // Deletion comes first, so no provider problem or timeout can postpone it.
    await strava.purgeExpired(ctx.db);
    await ctx.db.query("delete from webhook_events where received_at < now() - interval '30 days'");
    await ctx.db.query("delete from rate_limits where window_start < now() - interval '2 days'");
    await ctx.db.query('delete from sessions where expires_at < now()');
    await ctx.db.query("delete from measurements where deleted_at < now() - interval '30 days' and source = 'manual'");
    let failed = null; let events = 0; let sync = null;
    try { events = await strava.processEvents(ctx, 50); } catch (e) { failed = e; }
    const [c] = await ctx.db.query("select owner_id from connections where provider='strava' and status in ('connected','limited') limit 1");
    if (c) sync = await strava.syncStrava(ctx, c.owner_id, { maxPages: 25 });
    if (failed) throw failed;
    return json({ ok: true, events, done: sync?.done ?? null });
  }
  if (is('POST', 'ingest')) { if (config.sandbox) throw new HttpError(404, 'Not found.'); ctx.db = await getDb(); return json(await ingest(ctx, req)); }

  // ---- Sign-in ----
  if (is('POST', 'sandbox', 'enter')) {
    if (!config.sandbox) throw new HttpError(404, 'Not found.');
    if (req.headers.get('origin') !== ctx.origin && req.headers.get('sec-fetch-site') !== 'same-origin') throw new HttpError(403, 'Request blocked.');
    ctx.db = await getDb();
    const { SANDBOX_TOKEN } = await import('../sandbox/seed.mjs');
    return redirect('/health', new Headers({ 'Set-Cookie': auth.setCookie(ctx.secure, 'th_session', SANDBOX_TOKEN, 86400) }));
  }
  if (p[0] === 'strava' && ['connect', 'callback'].includes(p[1]) && m === 'GET') {
    if (!canSignIn(config)) throw new HttpError(404, 'Not found.');
    ctx.db = await getDb();
    await rateLimit(ctx.db, `auth:${ctx.ip}`, 20, 900);
    if (p[1] === 'connect') {
      const { state, cookie } = await auth.beginState(ctx);
      return redirect(strava.authorizeUrl(ctx, state), new Headers({ 'Set-Cookie': cookie }));
    }
    return callback(ctx, req, url);
  }

  // ---- Everything below belongs to the signed-in owner ----
  ctx.db = await getDb();
  const owner = await auth.sessionOwner(ctx, req);
  if (!owner) throw new HttpError(401, 'Please sign in.');
  if (m !== 'GET') auth.assertSameOrigin(ctx, req);
  const body = async (limit = 32 * KB) => readJson(req, limit);

  if (is('GET', 'dashboard')) {
    if (!config.sandbox) ctx.waitUntil(strava.processEvents(ctx, 5).catch(() => {}));
    return json(await store.dashboard(ctx, owner));
  }
  if (is('GET', 'runs', '*')) {
    let r = await store.findRun(ctx, owner, p[1]);
    let notice = null;
    if (r.source === 'strava' && strava.detailStale(r)) {
      r = { ...r, track: null, best_efforts: null };
      try { r = { ...r, ...(await strava.fetchDetail(ctx, owner, r)) }; } catch (e) { if (!(e instanceof strava.ProviderError)) throw e; notice = PROVIDER[e.code] || PROVIDER.unavailable; }
    }
    const line = !r.track?.lat && r.polyline ? decodePolyline(r.polyline) : null;
    return json({ run: store.shapeRun({ ...r, has_track: Boolean(r.track), has_map: Boolean(r.polyline) }), track: r.track, outline: line, bestEfforts: r.best_efforts, splits: r.track ? { imperial: splitsFrom(r.track, 1609.344), metric: splitsFrom(r.track, 1000) } : null, notice });
  }
  if (is('POST', 'runs')) {
    const run = store.cleanRun(await body(), { manual: true });
    await store.insertRuns(ctx.db, owner, [run], null);
    return json({ id: run.id }, 201);
  }
  if (is('POST', 'runs', 'pair')) return json(await store.decidePair(ctx, owner, await body()));
  if (is('PATCH', 'runs', '*')) return json(await store.patchRun(ctx, owner, p[1], await body()));
  if (is('POST', 'measurements')) {
    const b = await body();
    const list = (Array.isArray(b.items) ? b.items.slice(0, 20) : []).map((x) => store.cleanMeasure(x, 'manual'));
    if (!list.length) throw new HttpError(400, 'Enter at least one value.');
    // A second manual entry at the same moment is a deliberate one, so each gets its own key.
    for (const x of list) x.dedupe_key += `|${x.id}`;
    const saved = await ctx.db.tx((t) => store.insertMeasures(t, owner, list, null, true));
    if (!saved.length) throw new HttpError(409, 'That reading is already here.');
    return json({ ids: saved.map((x) => x.id), duplicates: list.length - saved.length }, 201);
  }
  if (is('PATCH', 'measurements', '*')) return json(await store.correctMeasure(ctx, owner, p[1], await body()));
  if (is('POST', 'sleep')) {
    const s = store.cleanSleep(await body(), 'manual');
    const [saved] = await store.insertSleep(ctx.db, owner, [s], null, true);
    if (!saved) throw new HttpError(409, 'There is already a manual entry for that night. Edit it instead.');
    return json({ id: saved.id }, 201);
  }
  if (is('PATCH', 'sleep', '*')) return json(await store.saveSleep(ctx, owner, p[1], await body()));
  if (['runs', 'measurements', 'sleep'].includes(p[0])) {
    if (is('DELETE', p[0], '*')) return json(await store.softDelete(ctx, owner, p[0], p[1]));
    if (is('POST', p[0], '*', 'restore')) return json(await store.softDelete(ctx, owner, p[0], p[1], true));
  }
  if (is('POST', 'import')) return json(await store.importBatch(ctx, owner, await body(4 * KB * KB)), 201);
  if (is('DELETE', 'import', '*')) return json(await store.undoImport(ctx, owner, p[1]));
  if (is('PUT', 'goals', '*')) return json(await store.setGoal(ctx, owner, p[1], await body()));
  if (is('PUT', 'preferences')) return json(await store.savePrefs(ctx, owner, await body()));
  if (is('POST', 'celebrated')) {
    const b = await body();
    for (const k of (Array.isArray(b.keys) ? b.keys : []).slice(0, 50)) if (typeof k === 'string' && k.length <= 80) await ctx.db.query('insert into celebrated(owner_id, key) values ($1,$2) on conflict do nothing', [owner, k]);
    return json({ ok: true });
  }
  if (is('GET', 'export')) return json(await store.exportData(ctx, owner), 200, { 'Content-Disposition': 'attachment; filename="trevs-health-export.json"' });
  if (is('POST', 'erase')) {
    const b = await body();
    if (b.confirm !== 'DELETE') throw new HttpError(400, 'Type DELETE to confirm.');
    const revoked = b.scope === 'all' && !config.sandbox ? await disconnect(ctx, owner) : true;
    return json({ ...await store.eraseData(ctx, owner, b.scope), revoked });
  }
  if (is('POST', 'devices')) return json(await createDevice(ctx, owner, await body()), 201);
  if (is('DELETE', 'devices', '*')) return json(await revokeDevice(ctx, owner, p[1]));
  if (is('POST', 'logout')) { await auth.endSession(ctx, req); return json({ ok: true }, 200, { 'Set-Cookie': auth.setCookie(ctx.secure, 'th_session', '', 0) }); }
  if (p[0] === 'strava' && config.sandbox) throw new HttpError(400, 'Strava is switched off in the sandbox.');
  if (is('POST', 'strava', 'sync')) {
    const [job] = await ctx.db.query("select state from sync_jobs where owner_id=$1 and provider='strava'", [owner]);
    if (job?.state !== 'running') await rateLimit(ctx.db, `sync:${owner}`, 1, 60);
    return json(await strava.syncStrava(ctx, owner));
  }
  if (is('POST', 'strava', 'disconnect')) return json({ ok: true, revoked: await disconnect(ctx, owner) });
  throw new HttpError(404, 'Not found.');
}

/** Returns false when the saved token can't be read, so the owner knows to remove the app at Strava too. */
async function disconnect(ctx, owner) {
  let token = null; let revoked = true;
  try { token = await strava.currentToken(ctx, owner); } catch (e) { if (!(e instanceof strava.ProviderError) || !['not_connected', 'reconnect', 'token_unreadable'].includes(e.code)) throw e; revoked = e.code !== 'token_unreadable'; }
  if (token) await strava.revoke(ctx, token);
  await strava.purgeStrava(ctx.db, owner);
  return revoked;
}

async function callback(ctx, req, url) {
  const clear = () => new Headers({ 'Set-Cookie': auth.setCookie(ctx.secure, 'th_oauth', '', 0) });
  const q = url.searchParams;
  if (!(await auth.consumeState(ctx, req, q.get('state')))) return redirect(back('expired'), clear());
  if (q.get('error')) return redirect(back('denied'), clear());
  const code = q.get('code');
  if (!code || code.length > 200) return redirect(back('failed'), clear());
  let tokens;
  try { tokens = await strava.exchangeCode(ctx, code); } catch { return redirect(back('failed'), clear()); }
  if (!safeEqual(String(tokens.athlete.id), ctx.config.strava.ownerId)) {
    // Someone else's grant: give it back and keep nothing.
    await strava.revoke(ctx, tokens.access_token).catch(() => {});
    return redirect(back('owner'), clear());
  }
  const owner = `strava:${tokens.athlete.id}`;
  await ctx.db.query("insert into owners(id, provider, provider_user_id) values ($1,'strava',$2) on conflict do nothing", [owner, String(tokens.athlete.id)]);
  const scopes = (q.get('scope') || '').split(/[ ,]/).filter((s) => /^[a-z_]+(:[a-z_]+)?$/.test(s)).slice(0, 10);
  if (!(await strava.saveConnection(ctx, owner, tokens, scopes))) return redirect(back('scope'), clear());
  const headers = clear();
  headers.append('Set-Cookie', auth.setCookie(ctx.secure, 'th_session', await auth.createSession(ctx.db, owner), 30 * 86400));
  ctx.waitUntil(strava.syncStrava(ctx, owner, { maxPages: 2 }).catch(() => {}));
  return redirect('/health', headers);
}
