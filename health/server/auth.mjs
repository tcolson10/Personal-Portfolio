import { cookies, HttpError } from './http.mjs';
import { randomToken, sha256, safeEqual } from './crypto.mjs';
import { ownerOf } from './config.mjs';

const DAYS = 30;
// The __Host- prefix makes browsers require Secure, Path=/ and no Domain. It needs https.
export const cookieName = (secure, base) => (secure ? `__Host-${base}` : base);
const attrs = (secure, maxAge) => `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
export const setCookie = (secure, base, value, maxAge) => `${cookieName(secure, base)}=${value}; ${attrs(secure, maxAge)}`;

export async function createSession(db, owner, token = randomToken()) {
  await db.set(`health_sessions/${sha256(token)}`, { owner, exp: Date.now() + DAYS * 86400000 });
  return token;
}
/** Returns the owner id for a live session, checked again against the one configured owner. */
export async function sessionOwner(ctx, req) {
  const token = cookies(req)[cookieName(ctx.secure, 'th_session')];
  if (!token || token.length > 100) return null;
  const s = await ctx.db.get(`health_sessions/${sha256(token)}`);
  return s && s.exp > Date.now() && safeEqual(s.owner, ownerOf(ctx.config)) ? s.owner : null;
}
export async function endSession(ctx, req) {
  const token = cookies(req)[cookieName(ctx.secure, 'th_session')];
  if (token) await ctx.db.del(`health_sessions/${sha256(token)}`);
}
/** Mutations need the exact site origin plus a header that a cross-site form can't send. */
export function assertSameOrigin(ctx, req) {
  if (req.headers.get('origin') !== ctx.origin || req.headers.get('x-trevs-health') !== '1') throw new HttpError(403, 'Request blocked.');
}

export async function beginState(ctx) {
  const state = randomToken(); const browser = randomToken();
  await ctx.db.set(`health_states/${sha256(state)}`, { browser: sha256(browser), exp: Date.now() + 600000 });
  return { state, cookie: setCookie(ctx.secure, 'th_oauth', browser, 600) };
}
/** Deletes the state as it is read, so a second use always fails. */
export async function consumeState(ctx, req, state) {
  const browser = cookies(req)[cookieName(ctx.secure, 'th_oauth')];
  if (!state || !browser || state.length > 100) return false;
  const path = `health_states/${sha256(state)}`;
  const s = await ctx.db.tx(async (t) => { const v = await t.get(path); if (v) t.del(path); return v; });
  return Boolean(s && s.exp > Date.now() && safeEqual(s.browser, sha256(browser)));
}
