import { loadConfig, canSignIn, ownerOf } from './config.mjs';
import { openFirestore } from './db.mjs';
import { HttpError, html, json, rateLimit, readJson, redirect } from './http.mjs';
import * as auth from './auth.mjs';
import * as strava from './strava.mjs';
import { createKey, eraseBody, ingest, PHONE, readBody, removeKey } from './body.mjs';
import { eraseRoasts, freshRoasts } from './roast.mjs';
import { appPage, privacyPage, signInPage } from './page.mjs';
import { safeEqual } from './crypto.mjs';
import { splitsFrom, decodePolyline, hidePlace, projectRoute } from '../shared/track.mjs';
import { openHome, openId, openRun } from './open.mjs';
import { DEFAULT_RACE } from '../shared/defaults.mjs';

const KB = 1024;
const back = (code) => `/health${code ? `?s=${code}` : ''}`;

/** `deps` lets tests supply a database, a clock-free fetch and a background runner. */
export function createApp(deps = {}) {
  const config = deps.config || loadConfig();
  let dbPromise = deps.db ? Promise.resolve(deps.db) : null;
  const getDb = () => {
    if (!dbPromise) {
      dbPromise = (config.sandbox ? import('../sandbox/seed.mjs').then((m) => m.openSandbox()) : config.firebase ? openFirestore(config.firebase) : Promise.reject(new HttpError(503, 'Not set up yet.')));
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
    const ctx = { config, origin, owner: ownerOf(config), claude: deps.claude, secure: Boolean(origin?.startsWith('https:')), fetch: deps.fetch || fetch, ip: (req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-real-ip') || 'local').split(',')[0].slice(0, 60), waitUntil };
    let label = 'page';
    try {
      if (!path.startsWith('/api/health')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Not allowed.');
        if (path === '/health/privacy') return html(privacyPage(config.publicRuns));
        const code = url.searchParams.get('s');
        if (!config.sandbox && !canSignIn(config)) return html(signInPage(ctx), 503);
        ctx.db = await getDb();
        const owner = await auth.sessionOwner(ctx, req);
        if (owner) return path === '/health/signin' ? redirect('/health') : html(appPage()); return OPEN.test(path) && !code ? html(appPage(true)) : html(signInPage(ctx, code), path === '/health/signin' ? 200 : 401);
      }
      const parts = path.replace(/^\/api\/health\/?/, '').split('/').filter(Boolean).map((p) => decodeURIComponent(p));
      label = parts.slice(0, 2).map((p) => (/^[a-z-]{1,20}$/.test(p) ? p : ':id')).join('/');
      return await route(ctx, req, url, parts, getDb);
    } catch (e) {
      const isPage = !path.startsWith('/api/health');
      if (e instanceof HttpError) return isPage ? html(signInPage(ctx), e.status) : json({ error: e.message }, e.status, e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {});
      if (e instanceof URIError) return json({ error: 'Not found.' }, 404);
      if (e instanceof strava.ProviderError) return json({ error: PROVIDER[e.code] || PROVIDER.unavailable, code: e.code }, e.code === 'rate_limited' ? 429 : 502);
      // Codes only. Database messages can contain stored values.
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
    ctx.waitUntil(strava.handleEvent(ctx, ctx.owner, event).catch(() => {}));
    return json({ ok: true });
  }
  if (p[0] === 'cron' && m === 'GET' && p.length <= 2) {
    if (!safeEqual(req.headers.get('authorization') || '', config.cronSecret ? `Bearer ${config.cronSecret}` : '')) throw new HttpError(401, 'Not authorized.');
    ctx.db = await getDb();
    // Deletion comes first, so no provider problem or timeout can postpone it.
    await strava.purgeExpired(ctx.db, ctx.owner);
    for (const c of ['health_sessions', 'health_states', 'health_limits']) for (const x of await ctx.db.list(c)) if (x.exp < Date.now()) await ctx.db.del(`${c}/${x.id}`);
    const synced = await strava.syncStrava(ctx, ctx.owner); if (synced.done) await strava.readBests(ctx, ctx.owner, 60);
    return json({ ok: true, ...synced });
  }
  if (is('POST', 'ingest')) { if (config.sandbox) throw new HttpError(404, 'Not found.'); ctx.db = await getDb(); 
    // The phone shows `message` whatever happens, so a wrong key says so.
    try { return json(await ingest(ctx, req)); } catch (e) { if (e instanceof HttpError) return json({ error: e.message, message: e.status === 401 ? 'That key doesn’t work. Make a new one in Settings.' : e.message }, e.status); throw e; } }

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

  // ---- What anybody may look at. Read only, and cut down in open.mjs. ----
  if (p[0] === 'open' && m === 'GET') {
    ctx.db = await getDb(); const keep = { 'Cache-Control': 'public, max-age=0, s-maxage=60', Vary: 'Accept-Encoding' };
    if (is('GET', 'open', 'home')) return json(openHome(await home(ctx, ctx.owner, openRun), config), 200, keep);
    if (is('GET', 'open', 'runs', '*') && config.publicRuns) return json(await detail(ctx, ctx.owner, p[2], true), 200, keep);
    throw new HttpError(404, 'Not found.');
  }

  // ---- Everything below belongs to the signed-in owner ----
  ctx.db = await getDb();
  const owner = await auth.sessionOwner(ctx, req);
  if (!owner) throw new HttpError(401, 'Please sign in.');
  if (m !== 'GET') auth.assertSameOrigin(ctx, req);

  if (is('GET', 'home')) return json(await home(ctx, owner));
  if (is('GET', 'runs', '*')) return json(await detail(ctx, owner, p[1]));
  if (is('POST', 'roast')) return json(await freshRoasts(ctx, owner));
  if (is('POST', 'logout')) { if (!config.sandbox) await auth.endSession(ctx, req); // everyone in a preview shares one session
    return json({ ok: true }, 200, { 'Set-Cookie': auth.setCookie(ctx.secure, 'th_session', '', 0) }); }
  if (config.sandbox) throw new HttpError(m === 'GET' ? 404 : 400, m === 'GET' ? 'Not found.' : 'This is a preview, so that is switched off.');
  if (is('POST', 'phone')) return json(await createKey(ctx, owner), 201);
  if (is('DELETE', 'phone')) { await removeKey(ctx, owner); return json({ ok: true }); }
  if (is('POST', 'strava', 'sync')) { await rateLimit(ctx.db, 'sync', 2, 60); return json(await strava.syncStrava(ctx, owner)); }
  // Four goes of twenty leaves some of Strava's hundred reads per 15 minutes for everything else.
  if (is('POST', 'strava', 'bests')) { await rateLimit(ctx.db, 'bests', 4, 900); return json(await strava.readBests(ctx, owner)); }
  if (is('POST', 'strava', 'disconnect')) return json({ ok: true, revoked: await disconnect(ctx, owner) });
  if (is('POST', 'erase')) {
    if ((await readJson(req, KB)).confirm !== 'DELETE') throw new HttpError(400, 'Type DELETE to confirm.');
    await removeKey(ctx, owner); await eraseBody(ctx.db, owner); await eraseRoasts(ctx.db, owner);
    return json({ ok: true, revoked: await disconnect(ctx, owner) });
  }
  throw new HttpError(404, 'Not found.');
}

const OPEN = /^\/health(\/(runs(\/[\w-]+)?|body))?\/?$/;
/** One run in full. Visitors get it without its place on the map, and can't use up Strava's request limit. */
async function detail(ctx, owner, id, open = false) {
  const run = (await strava.listRuns(ctx.db, owner)).find((r) => (open ? r.open && openId(r.id) === id : r.id === id)); if (!run) throw new HttpError(404, 'That run isn’t here.');
  let track = null; let notice = null;
  try { if (open && !(await strava.hasTrack(ctx.db, owner, run.id))) await rateLimit(ctx.db, 'open-track', 25, 900); track = await strava.runDetail(ctx, owner, run.id); } catch (e) { if (e instanceof strava.ProviderError) notice = PROVIDER[e.code] || PROVIDER.unavailable; else if (open && e.status === 429) notice = 'A lot of people are looking right now, so this is only the outline. Try again in a few minutes.'; else throw e; }
  const outline = run.line ? decodePolyline(run.line) : null; const splits = track ? { imperial: splitsFrom(track, 1609.344), metric: splitsFrom(track, 1000) } : null;
  return { track: open ? hidePlace(track) : track, outline: open ? (hidePlace(outline)?.lat ? hidePlace(outline) : null) : outline, splits, notice };
}
const THUMB = 48;
/** A route as a small line of points in a square, for the list. */
function thumb(g) {
  const p = g && projectRoute(g.lat, g.lng, THUMB, THUMB, 4); if (!p) return null;
  const ok = g.lat.map((_, i) => i).filter((i) => g.lat[i] != null && g.lng[i] != null); const step = Math.max(1, (ok.length - 1) / 80); const out = [];
  for (let i = 0; i < ok.length; i += step) { const k = ok[Math.round(i)]; out.push(p.at(g.lat[k], g.lng[k]).map((v) => Number(v.toFixed(1))).join(' ')); }
  return `M${out.join('L')}`;
}
/** `open` is the visitor's cut of each run. */
async function home(ctx, owner, open = null) {
  const [all, days, conn, phone] = await Promise.all([strava.listRuns(ctx.db, owner), readBody(ctx.db, owner), ctx.db.get(strava.CONN(owner)), ctx.db.get(PHONE(owner))]);
  const runs = open ? all.filter((r) => ctx.config.publicRuns && r.open) : all; const shape = (line) => { const g = line ? decodePolyline(line) : null; const h = open ? hidePlace(g) : g; return h?.lat ? h : null; }; // a lap round the block has nothing left to show
  return {
    now: new Date().toISOString(), sandbox: ctx.config.sandbox, origin: ctx.origin, race: DEFAULT_RACE, ai: Boolean(ctx.config.claudeKey),
    strava: { status: ctx.config.sandbox ? 'sandbox' : conn?.status || 'disconnected', syncedAt: conn?.syncedAt || null, error: conn?.error || null, stale: Boolean(conn?.stale), unread: runs.filter(strava.unread).length },
    phone: { on: Boolean(phone?.hash), last: phone?.last || null, result: phone?.result || null },
    runs: runs.map((r) => { const { line, bestAt, open: _, ...rest } = r; return { ...(open ? open(rest) : rest), thumb: thumb(shape(line)) }; }), outline: shape(runs[0]?.line), days,
  };
}

/** Returns false when the saved token can't be read, so the owner knows to remove the app at Strava too. */
async function disconnect(ctx, owner) {
  let token = null; let revoked = true;
  try { token = await strava.accessToken(ctx, owner); } catch (e) { if (!(e instanceof strava.ProviderError) || !['not_connected', 'reconnect', 'token_unreadable'].includes(e.code)) throw e; revoked = e.code !== 'token_unreadable'; }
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
  const { owner } = ctx;
  const scopes = (q.get('scope') || '').split(/[ ,]/).filter((s) => /^[a-z_]+(:[a-z_]+)?$/.test(s)).slice(0, 10);
  if (!(await strava.saveConnection(ctx, owner, tokens, scopes))) return redirect(back('scope'), clear());
  const headers = clear();
  headers.append('Set-Cookie', auth.setCookie(ctx.secure, 'th_session', await auth.createSession(ctx.db, owner), 30 * 86400));
  ctx.waitUntil(strava.syncStrava(ctx, owner).catch(() => {}));
  return redirect('/health', headers);
}
