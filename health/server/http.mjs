import { sha256 } from './crypto.mjs';

export class HttpError extends Error {
  constructor(status, message, extra = {}) { super(message); this.status = status; Object.assign(this, extra); }
}
export const PRIVATE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0', Pragma: 'no-cache', Vary: 'Cookie',
  'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=(), browsing-topics=()',
};
export const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { ...PRIVATE_HEADERS, 'Content-Type': 'application/json; charset=utf-8', ...headers } });
export const redirect = (to, headers = new Headers()) => {
  for (const [k, v] of Object.entries(PRIVATE_HEADERS)) headers.set(k, v);
  headers.set('Location', to);
  return new Response(null, { status: 302, headers });
};
export const html = (body, status = 200) => new Response(body, { status, headers: { ...PRIVATE_HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP } });

/** Reads at most `limit` bytes, whatever Content-Length claims. */
export async function readText(req, limit) {
  if (Number(req.headers.get('content-length') || 0) > limit) throw new HttpError(413, 'That is too large.');
  const chunks = []; let size = 0;
  if (req.body) {
    const reader = req.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new HttpError(413, 'That is too large.'); }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '');
}
export async function readJson(req, limit) {
  if (!/^application\/json\b/i.test(req.headers.get('content-type') || '')) throw new HttpError(415, 'Send JSON.');
  const text = await readText(req, limit); let data;
  try { data = JSON.parse(text); } catch { throw new HttpError(400, 'That is not valid JSON.'); }
  if (!data || typeof data !== 'object') throw new HttpError(400, 'Expected a JSON object.');
  return data;
}
export function cookies(req) {
  const out = {};
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
export async function rateLimit(db, key, max, seconds) {
  const window = Math.floor(Date.now() / (seconds * 1000)); const path = `health_limits/${sha256(`${key}|${window}`).slice(0, 40)}`;
  const n = await db.tx(async (t) => { const c = ((await t.get(path))?.n || 0) + 1; t.set(path, { n: c, exp: (window + 2) * seconds * 1000 }); return c; });
  if (n > max) throw new HttpError(429, 'Too many requests. Try again shortly.', { retryAfter: seconds });
}
