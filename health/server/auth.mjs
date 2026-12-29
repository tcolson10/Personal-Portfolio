import { cookies, HttpError } from './http.mjs';
import { randomToken, sha256, safeEqual } from './crypto.mjs';

const DAYS = 30;
// The __Host- prefix makes browsers require Secure, Path=/ and no Domain. It needs https.
export const cookieName = (secure, base) => (secure ? `__Host-${base}` : base);
const attrs = (secure, maxAge) => `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
export const setCookie = (secure, base, value, maxAge) => `${cookieName(secure, base)}=${value}; ${attrs(secure, maxAge)}`;

export async function createSession(db, ownerId, token = randomToken()) {
  await db.query('delete from sessions where expires_at < now()');
  await db.query("insert into sessions(token_hash, owner_id, expires_at) values ($1,$2, now() + make_interval(days => $3)) on conflict (token_hash) do nothing", [sha256(token), ownerId, DAYS]);
  return token;
}
/** Returns the owner id for a live session, checked again against the configured owner. */
export async function sessionOwner(ctx, req) {
  const token = cookies(req)[cookieName(ctx.secure, 'th_session')];
  if (!token || token.length > 100) return null;
  const [row] = await ctx.db.query('select s.owner_id, o.provider, o.provider_user_id from sessions s join owners o on o.id = s.owner_id where s.token_hash = $1 and s.expires_at > now()', [sha256(token)]);
  if (!row) return null;
  if (ctx.config.sandbox) return row.provider === 'sandbox' ? row.owner_id : null;
  return row.provider === 'strava' && safeEqual(row.provider_user_id, ctx.config.strava.ownerId) ? row.owner_id : null;
}
export async function endSession(ctx, req) {
  const token = cookies(req)[cookieName(ctx.secure, 'th_session')];
  if (token) await ctx.db.query('delete from sessions where token_hash = $1', [sha256(token)]);
}
/** Mutations need the exact site origin plus a header that a cross-site form can't send. */
export function assertSameOrigin(ctx, req) {
  if (req.headers.get('origin') !== ctx.origin || req.headers.get('x-trevs-health') !== '1') throw new HttpError(403, 'Request blocked.');
}

export async function beginState(ctx) {
  const state = randomToken(); const browser = randomToken();
  await ctx.db.query('delete from oauth_states where expires_at < now()');
  await ctx.db.query("insert into oauth_states(state_hash, browser_hash, expires_at) values ($1,$2, now() + interval '10 minutes')", [sha256(state), sha256(browser)]);
  return { state, cookie: setCookie(ctx.secure, 'th_oauth', browser, 600) };
}
/** Deletes the state as it is read, so a second use always fails. */
export async function consumeState(ctx, req, state) {
  const browser = cookies(req)[cookieName(ctx.secure, 'th_oauth')];
  if (!state || !browser || state.length > 100) return false;
  const rows = await ctx.db.query('delete from oauth_states where state_hash = $1 and expires_at > now() returning browser_hash', [sha256(state)]);
  return rows.length === 1 && safeEqual(rows[0].browser_hash, sha256(browser));
}
