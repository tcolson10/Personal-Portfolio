// Synthetic data for previews and tests. Not based on any real person or place:
// the routes float in the open Pacific. Never loaded in production.
import { randomUUID } from 'node:crypto';
import { openMemory, migrate } from '../server/db.mjs';
import { sha256 } from '../server/crypto.mjs';
import { addDays, localDate, localParts, weekStart, zonedToUtc, TZ } from '../shared/dates.mjs';

export const SANDBOX_TOKEN = 'sandbox-session-synthetic-data-only';
export const SANDBOX_OWNER = 'sandbox:demo';
export function prng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function makeTrack(distance, seconds, seed) {
  const rnd = prng(seed); const n = 400; const t = [0]; const d = [0]; const lat = []; const lng = []; const ele = []; const hr = []; const cad = [];
  const a = 0.25 + rnd() * 0.3; const b = 0.12 + rnd() * 0.2; const p1 = rnd() * 6; const p2 = rnd() * 6;
  const ring = (f) => { const th = f * 2 * Math.PI; const r = 1 + a * Math.sin(2 * th + p1) + b * Math.sin(5 * th + p2); return [Math.cos(th) * r, Math.sin(th) * r * 0.8]; };
  let len = 0; let prev = ring(0); const cum = [0];
  for (let i = 1; i < n; i += 1) { const q = ring(i / (n - 1)); len += Math.hypot(q[0] - prev[0], q[1] - prev[1]); cum.push(len); prev = q; }
  const scale = distance / len / 111195;
  const effort = cum.map((_, i) => 1 + 0.06 * Math.sin((i / n) * 9 + p1) + 0.03 * (rnd() - 0.5) - 0.05 * (i / n));
  let total = 0; for (let i = 1; i < n; i += 1) total += (cum[i] - cum[i - 1]) * effort[i];
  for (let i = 0; i < n; i += 1) {
    const q = ring(i / (n - 1));
    lat.push(Number((8 + q[1] * scale).toFixed(5))); lng.push(Number((-150 + (q[0] * scale) / Math.cos((8 * Math.PI) / 180)).toFixed(5)));
    if (i) { d.push(Number(((cum[i] / len) * distance).toFixed(1))); t.push(Number((t[i - 1] + (((cum[i] - cum[i - 1]) * effort[i]) / total) * seconds).toFixed(1))); }
    ele.push(Number((1400 + 28 * Math.sin((i / n) * 6.28 + p2) + 9 * Math.sin((i / n) * 21)).toFixed(1)));
    hr.push(Math.round(138 + 16 * Math.min(1, i / 60) + 6 * Math.sin(i / 30))); cad.push(Math.round(168 + 3 * Math.sin(i / 17)));
  }
  return { t, d, lat, lng, ele, hr, cad };
}

export async function openSandbox(now = Date.now()) {
  const db = await openMemory();
  await migrate(db);
  await seed(db, now);
  return db;
}
export async function seed(db, now) {
  const today = localDate(now); const rnd = prng(262);
  await db.query("insert into owners(id, provider, provider_user_id) values ($1,'sandbox','demo')", [SANDBOX_OWNER]);
  await db.query("insert into sessions(token_hash, owner_id, expires_at) values ($1,$2, now() + interval '30 days')", [sha256(SANDBOX_TOKEN), SANDBOX_OWNER]);
  await db.query('insert into preferences(owner_id, data) values ($1,$2)', [SANDBOX_OWNER, JSON.stringify({ reference: { weight: 80, bodyFat: 20, muscle: 60 } })]);
  await db.query("insert into goals(id, owner_id, kind, data) values ($1,$2,'weekly_distance',$3)", [randomUUID(), SANDBOX_OWNER, JSON.stringify({ value: 40233.6, unit: 'meters' })]);

  const addRun = async (date, time, distance, pace, extra = {}) => {
    const start = zonedToUtc(date, time, TZ);
    if (Date.parse(start) > now - 7200000) return;
    const moving = Math.round(distance * pace); const indoor = extra.sport === 'Treadmill';
    const track = !indoor && date > addDays(today, -120) ? makeTrack(distance, moving, Math.round(distance) + Number(date.slice(-2))) : null;
    await db.query(`insert into runs(id, owner_id, source, source_id, name, sport_type, indoor, start_at, local_date, local_time, timezone, distance_m, moving_s, elapsed_s, elev_gain_m, avg_hr, max_hr, avg_cadence, provider_kind, track)
      values ($1,$2,'sample',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
    [randomUUID(), SANDBOX_OWNER, start, extra.name || 'Easy loop', extra.sport || 'Run', indoor, start, date, time, TZ, distance, moving, moving + Math.round(rnd() * 90), indoor ? null : Math.round(distance / 110), extra.noHr ? null : 142 + Math.round(rnd() * 14), extra.noHr ? null : 168, 170, extra.kind || 'easy', track ? JSON.stringify(track) : null]);
  };
  const first = weekStart(addDays(today, -7 * 30));
  for (let w = 0; w <= 30; w += 1) {
    const wk = addDays(first, w * 7); const cut = w % 4 === 3 ? 0.75 : 1; const base = (4200 + w * 95) * cut; const pace = 0.372 - w * 0.0011;
    await addRun(addDays(wk, 1), '06:40:00', base + rnd() * 900, pace + rnd() * 0.012);
    if (w % 5 !== 4) await addRun(addDays(wk, 3), '18:10:00', base * 1.15 + rnd() * 700, pace - 0.012 + rnd() * 0.012, w % 3 === 0 ? { name: 'Cruise intervals', kind: 'workout' } : {});
    if (w % 6 === 2) await addRun(addDays(wk, 4), '12:05:00', 4800, pace + 0.01, { name: 'Treadmill miles', sport: 'Treadmill', noHr: true });
    if (w === 24) await addRun(addDays(wk, 5), '08:00:00', 10040, 0.302, { name: 'Harbor 10K', kind: 'race' });
    else await addRun(addDays(wk, 5), '07:30:00', (6400 + w * 390) * cut, pace + 0.014, { name: 'Long run', kind: 'long' });
  }
  let weight = 82.4;
  for (let i = 200; i >= 0; i -= 1) {
    weight += -0.012 + (rnd() - 0.5) * 0.05;
    if (rnd() < 0.38 && i) continue;
    const date = addDays(today, -i); const time = `06:${String(10 + Math.floor(rnd() * 40)).padStart(2, '0')}:00`; const at = zonedToUtc(date, time, TZ);
    if (Date.parse(at) > now) continue;
    const w = weight + (rnd() - 0.5) * 0.9; const bf = 21 - (200 - i) * 0.008 + (rnd() - 0.5) * 0.7;
    for (const [type, value] of [['weight', w], ['body_fat', bf], ['muscle_mass', w * (1 - bf / 100) * 0.945]]) await db.query('insert into measurements(id, owner_id, type, value, measured_at, local_date, local_time, source, dedupe_key) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [randomUUID(), SANDBOX_OWNER, type, Number(value.toFixed(2)), at, date, time, 'Sample scale', `sample|${at}`]);
  }
  for (let i = 90; i >= 0; i -= 1) {
    if (rnd() < 0.12) continue;
    const wake = addDays(today, -i); const end = zonedToUtc(wake, '06:05:00', TZ);
    if (Date.parse(end) > now) continue;
    const asleep = Math.round(390 + rnd() * 100); const start = new Date(Date.parse(end) - (asleep + 25) * 60000).toISOString();
    await db.query('insert into sleep(id, owner_id, wake_date, start_at, end_at, asleep_min, deep_min, rem_min, core_min, awake_min, score, source, dedupe_key) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)', [randomUUID(), SANDBOX_OWNER, wake, start, end, asleep, Math.round(asleep * 0.16), Math.round(asleep * 0.22), Math.round(asleep * 0.62), 25, Math.round(66 + rnd() * 24), 'Sample watch', `sample|${wake}|main`]);
    await db.query("insert into measurements(id, owner_id, type, value, measured_at, local_date, local_time, source, dedupe_key) values ($1,$2,'resting_hr',$3,$4,$5,'06:05:00','Sample watch',$6)", [randomUUID(), SANDBOX_OWNER, 50 + Math.round(rnd() * 6), end, wake, `sample|${end}`]);
  }
}
export { localParts };
