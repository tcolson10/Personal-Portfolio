import { HttpError, rateLimit, readText } from './http.mjs';
import { randomToken, sha256 } from './crypto.mjs';
import { parsePhone } from '../shared/phone.mjs';
import { fmtDate } from '../shared/dates.mjs';

export const PHONE = (owner) => `health/${owner}/state/phone`;
const BODY = (owner) => `health/${owner}/body`; // one document per year
const KEYS = 'health_phones';

/** A key that can only add numbers. Making a new one replaces the old. It is shown once; only its hash is kept. */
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
      // The first day of an upload is cut short, and today isn't over. These only ever go up.
      for (const k of ['steps', 'active', 'flights']) if (was[k] > (now[k] || 0)) now[k] = was[k];
      all[date] = now;
    }
    t.set(`${BODY(owner)}/${y}`, { days: all });
  });
}
const sane = (days) => Object.entries(days).filter(([d]) => d >= '2010-01-01' && Date.parse(d) < Date.now() + 86400000);
/** One line for the phone to show when it is done. It says how far back the weigh-ins go, because that is what goes missing. */
function summary(days, skipped) {
  const count = (k, one, many) => { const n = days.filter(([, d]) => d[k] != null).length; return `${n || 'no'} ${n === 1 ? one : many}`; }; const first = days.filter(([, d]) => d.weight != null).map(([d]) => d).sort()[0];
  return `Got ${count('weight', 'weigh-in', 'weigh-ins')}${first ? ` back to ${fmtDate(first, { month: 'short', year: 'numeric' })}` : ''}, ${count('steps', 'day of steps', 'days of steps')}.${skipped ? ' Some of it was skipped. See Settings.' : ''}`;
}
export async function ingest(ctx, req) {
  await rateLimit(ctx.db, `phone-ip:${ctx.ip}`, 60, 900);
  const token = /^(?:Bearer )?(thp_[A-Za-z0-9_-]{43})$/.exec((req.headers.get('authorization') || '').trim())?.[1];
  const key = token ? await ctx.db.get(`${KEYS}/${sha256(token)}`) : null;
  if (!key || key.owner !== ctx.owner) throw new HttpError(401, 'Not authorized.');
  let r; try { r = parsePhone(await readText(req, 4 * 1024 * 1024)); } catch (e) { throw e instanceof HttpError ? e : new HttpError(400, e.message); }
  const all = sane(r.days);
  const result = { weights: all.filter(([, d]) => d.weight).length, skipped: r.skipped, problems: r.problems, message: summary(all, r.skipped) };
  if (!all.length && !r.skipped) throw new HttpError(400, 'Nothing arrived. Check that Shortcuts may read Health.');
  await ctx.db.tx(async (t) => { const p = await t.get(PHONE(key.owner)); if (all.length) await mergeDays(t, key.owner, Object.fromEntries(all)); if (p) t.set(PHONE(key.owner), { ...p, last: Date.now(), result }); });
  return result;
}
export async function eraseBody(db, owner) { for (const y of await db.list(BODY(owner))) await db.del(`${BODY(owner)}/${y.id}`); }
