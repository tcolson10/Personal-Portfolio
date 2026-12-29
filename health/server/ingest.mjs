import { randomUUID } from 'node:crypto';
import { HttpError, rateLimit, readJson } from './http.mjs';
import { randomToken, sha256 } from './crypto.mjs';
import { parseHae } from '../shared/parse/hae.mjs';
import { MEASURES } from '../shared/measures.mjs';
import { cleanMeasure, cleanSleep, insertMeasures, insertSleep, uuid } from './store.mjs';

const PREFIX = 'thi_';
const LIMIT = 4 * 1024 * 1024;
export const TYPES = [...Object.keys(MEASURES), 'sleep'];

export async function createDevice(ctx, owner, b) {
  const types = Array.isArray(b.types) && b.types.length && b.types.every((t) => TYPES.includes(t)) ? [...new Set(b.types)] : null;
  if (!types) throw new HttpError(400, 'Choose at least one data type.');
  const [{ n }] = await ctx.db.query('select count(*)::int as n from ingest_tokens where owner_id=$1 and revoked_at is null', [owner]);
  if (n >= 5) throw new HttpError(400, 'Remove an old device first. The limit is five.');
  const token = PREFIX + randomToken();
  const id = randomUUID();
  await ctx.db.query('insert into ingest_tokens(id, owner_id, label, token_hash, types) values ($1,$2,$3,$4,$5)', [id, owner, String(b.label || 'iPhone').slice(0, 40), sha256(token), types]);
  return { id, token }; // shown once; only the hash is kept
}
export async function revokeDevice(ctx, owner, id) {
  const r = await ctx.db.query('update ingest_tokens set revoked_at=now() where owner_id=$1 and id=$2 and revoked_at is null returning id', [owner, uuid(id)]);
  if (!r.length) throw new HttpError(404, 'That device was not found.');
  return { ok: true };
}

export async function ingest(ctx, req) {
  await rateLimit(ctx.db, `ingest-ip:${ctx.ip}`, 120, 900);
  const token = /^Bearer (thi_[A-Za-z0-9_-]{43})$/.exec(req.headers.get('authorization') || '')?.[1];
  const [device] = token ? await ctx.db.query('select id, owner_id, types from ingest_tokens where token_hash=$1 and revoked_at is null', [sha256(token)]) : [];
  if (!device) throw new HttpError(401, 'Not authorized.');
  await rateLimit(ctx.db, `ingest:${device.id}`, 60, 900);
  const body = await readJson(req, LIMIT);
  let parsed;
  try { parsed = parseHae(body); } catch (e) { throw new HttpError(400, e.message); }
  let rejected = parsed.errors.length;
  const keep = (list, clean, type) => list.flatMap((x) => {
    if (!device.types.includes(type(x))) return [];
    try { return [clean(x)]; } catch { rejected += 1; return []; }
  });
  const measures = keep(parsed.measurements, (m) => cleanMeasure(m), (m) => m.type);
  const sleep = keep(parsed.sleep, (s) => cleanSleep(s), () => 'sleep');
  return ctx.db.tx(async (t) => {
    const added = (await insertMeasures(t, device.owner_id, measures, null, false)).length + (await insertSleep(t, device.owner_id, sleep, null, false)).length;
    const result = { accepted: added, duplicates: measures.length + sleep.length - added, rejected };
    await t.query('update ingest_tokens set last_used_at=now(), last_result=$2 where id=$1', [device.id, JSON.stringify({ ...result, unsupported: [...new Set(parsed.unsupported)].slice(0, 20), problems: [...new Set(parsed.errors.map((e) => e.message))].slice(0, 5) })]);
    return result;
  });
}
