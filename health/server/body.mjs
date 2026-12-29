import { HttpError, rateLimit, readText } from './http.mjs';
import { randomToken, sha256 } from './crypto.mjs';
import { parsePhone } from '../shared/phone.mjs';
import { parseRenpho } from '../shared/renpho.mjs';

export const PHONE = (owner) => `health/${owner}/state/phone`;
const BODY = (owner) => `health/${owner}/body`; // one document per year
const KEYS = 'health_phones';

/** A key that can only add weight and sleep. Making a new one replaces the old. It is shown once; only its hash is kept. */
export async function createKey(ctx, owner) {
  const token = `thp_${randomToken()}`; const hash = sha256(token);
  await ctx.db.tx(async (t) => { const old = await t.get(PHONE(owner)); if (old?.hash) t.del(`${KEYS}/${old.hash}`); t.set(`${KEYS}/${hash}`, { owner }); t.set(PHONE(owner), { hash, last: old?.last || null, result: null }); });
  return { token };
}
export async function removeKey(ctx, owner) {
  await ctx.db.tx(async (t) => { const old = await t.get(PHONE(owner)); if (old?.hash) t.del(`${KEYS}/${old.hash}`); t.del(PHONE(owner)); });
}
export async function readBody(db, owner) { return Object.assign({}, ...(await db.list(BODY(owner))).map((y) => y.days)); }
export async function mergeDays(t, owner, days) {
  const years = [...new Set(Object.keys(days).map((d) => d.slice(0, 4)))]; const docs = await Promise.all(years.map((y) => t.get(`${BODY(owner)}/${y}`)));
  years.forEach((y, i) => {
    const all = docs[i]?.days || {};
    for (const [date, d] of Object.entries(days)) if (date.startsWith(y)) {
      const was = all[date] || {}; const now = { ...was, ...d };
      // An upload can start in the middle of a night. The longer record is the whole one.
      if (was.sleep > (d.sleep || 0)) Object.assign(now, { sleep: was.sleep, deep: was.deep ?? null, rem: was.rem ?? null });
      // The first day of an upload is cut short, and today isn't over. These only ever go up.
      for (const k of ['steps', 'active', 'flights']) if (was[k] > (now[k] || 0)) now[k] = was[k];
      all[date] = now;
    }
    t.set(`${BODY(owner)}/${y}`, { days: all });
  });
}
const sane = (days) => Object.entries(days).filter(([d]) => d >= '2010-01-01' && Date.parse(d) < Date.now() + 86400000);
/** The Renpho app's own export, picked by the signed-in owner. It adds to what the phone sent. */
export async function addFile(ctx, owner, text) {
  let r; try { r = parseRenpho(text); } catch (e) { throw new HttpError(400, e.message); }
  const all = sane(r.days); if (!all.length) throw new HttpError(400, 'No weigh-ins could be read from that file.');
  await ctx.db.tx((t) => mergeDays(t, owner, Object.fromEntries(all)));
  return { days: all.length, skipped: r.skipped };
}
/** One line for the phone to show when it is done. */
function summary(days, skipped) {
  const say = [['weight', 'weigh-in', 'weigh-ins'], ['sleep', 'night of sleep', 'nights of sleep'], ['steps', 'day of steps', 'days of steps']].map(([k, one, many]) => [days.filter((d) => d[k] != null).length, one, many]).map(([n, one, many]) => `${n || 'no'} ${n === 1 ? one : many}`);
  return `Got ${say.join(', ')}.${skipped ? ' Some of it was skipped. See Settings.' : ''}`;
}
export async function ingest(ctx, req) {
  await rateLimit(ctx.db, `phone-ip:${ctx.ip}`, 60, 900);
  const token = /^(?:Bearer )?(thp_[A-Za-z0-9_-]{43})$/.exec((req.headers.get('authorization') || '').trim())?.[1];
  const key = token ? await ctx.db.get(`${KEYS}/${sha256(token)}`) : null;
  if (!key || key.owner !== ctx.owner) throw new HttpError(401, 'Not authorized.');
  let r; try { r = parsePhone(await readText(req, 4 * 1024 * 1024)); } catch (e) { throw e instanceof HttpError ? e : new HttpError(400, e.message); }
  const all = sane(r.days);
  const result = { weights: all.filter(([, d]) => d.weight).length, nights: all.filter(([, d]) => d.sleep).length, skipped: r.skipped, problems: r.problems, message: summary(all.map(([, d]) => d), r.skipped) };
  if (!all.length && !r.skipped) throw new HttpError(400, 'Nothing arrived. Check that Shortcuts may read Health.');
  await ctx.db.tx(async (t) => { const p = await t.get(PHONE(key.owner)); if (all.length) await mergeDays(t, key.owner, Object.fromEntries(all)); if (p) t.set(PHONE(key.owner), { ...p, last: Date.now(), result }); });
  return result;
}
export async function eraseBody(db, owner) { for (const y of await db.list(BODY(owner))) await db.del(`${BODY(owner)}/${y.id}`); }
