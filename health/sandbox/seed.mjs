// Synthetic data for previews and tests. Not based on any real person or place:
// the routes float in the open Pacific. Never loaded in production.
import { openMemory } from '../server/db.mjs';
import { sha256 } from '../server/crypto.mjs';
import { mergeDays } from '../server/body.mjs';
import { RECORDS } from '../shared/analytics.mjs';
import { addDays, localDate, weekStart, zonedToUtc } from '../shared/dates.mjs';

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

/** Google's polyline format, the reverse of decodePolyline. */
export function encodePolyline(lat, lng) {
  let out = ''; let a = 0; let b = 0;
  const put = (v) => { let x = v < 0 ? ~(v << 1) : v << 1; while (x >= 32) { out += String.fromCharCode((32 | (x & 31)) + 63); x >>= 5; } out += String.fromCharCode(x + 63); };
  lat.forEach((v, i) => { const y = Math.round(v * 1e5); const x = Math.round(lng[i] * 1e5); put(y - a); put(x - b); a = y; b = x; });
  return out;
}

export async function openSandbox(now = Date.now()) { const db = openMemory(); await seed(db, now); return db; }
export async function seed(db, now) {
  const today = localDate(now); const rnd = prng(262); const at = `health/${SANDBOX_OWNER}`; const months = {}; let id = 0;
  await db.set(`health_sessions/${sha256(SANDBOX_TOKEN)}`, { owner: SANDBOX_OWNER, exp: now + 30 * 86400000 });
  const addRun = async (date, time, distance, pace, { name = 'Easy loop', indoor = false } = {}) => {
    const start = zonedToUtc(date, time); if (Date.parse(start) > now - 7200000) return;
    const moving = Math.round(distance * pace); const track = indoor ? null : makeTrack(distance, moving, Math.round(distance) + Number(date.slice(-2))); id += 1;
    (months[date.slice(0, 7)] ||= {})[id] = { id: String(id), name, indoor, start, date, time: time.slice(0, 5), distance, moving, elapsed: moving + Math.round(rnd() * 90), climb: indoor ? null : Math.round(distance / 110), hr: indoor ? null : 142 + Math.round(rnd() * 14), maxHr: indoor ? null : 168, line: track ? encodePolyline(track.lat, track.lng) : null, best: Object.fromEntries(RECORDS.filter(([, , m]) => !indoor && distance >= m).map(([k, , m]) => [k, Math.round(m * pace * 0.985)])) };
    await db.set(`${at}/tracks/${id}`, { at: now, json: JSON.stringify(track) });
  };
  const first = weekStart(addDays(today, -7 * 30));
  for (let w = 0; w <= 30; w += 1) {
    const wk = addDays(first, w * 7); const cut = w % 4 === 3 ? 0.75 : 1; const base = (4200 + w * 95) * cut; const pace = 0.372 - w * 0.0011;
    await addRun(addDays(wk, 1), '06:40:00', base + rnd() * 900, pace + rnd() * 0.012);
    if (w % 5 !== 4) await addRun(addDays(wk, 3), '18:10:00', base * 1.15 + rnd() * 700, pace - 0.012 + rnd() * 0.012, w % 3 === 0 ? { name: 'Cruise intervals' } : {});
    if (w % 6 === 2) await addRun(addDays(wk, 4), '12:05:00', 4800, pace + 0.01, { name: 'Treadmill miles', indoor: true });
    if (w === 24) await addRun(addDays(wk, 5), '08:00:00', 10040, 0.302, { name: 'Harbor 10K' });
    else if (w === 28) await addRun(addDays(wk, 5), '08:00:00', 21180, 0.334, { name: 'Lakeside Half' });
    else await addRun(addDays(wk, 5), '07:30:00', (6400 + w * 390) * cut, pace + 0.014, { name: 'Long run' });
  }
  for (const [m, runs] of Object.entries(months)) await db.set(`${at}/runs/${m}`, { at: now, runs });
  const days = {}; let weight = 82.4;
  for (let i = 200; i >= 0; i -= 1) {
    weight += -0.012 + (rnd() - 0.5) * 0.05; const d = {}; const asleep = Math.round(390 + rnd() * 100);
    if (rnd() > 0.38 || !i) { d.weight = Number((weight + (rnd() - 0.5) * 0.9).toFixed(2)); d.fat = Number((21 - (200 - i) * 0.008 + (rnd() - 0.5) * 0.7).toFixed(2)); const lean = d.weight * (1 - d.fat / 100); Object.assign(d, { lean: Number(lean.toFixed(2)), muscle: Number((lean * 0.95).toFixed(2)), bone: Number((lean * 0.05).toFixed(2)), age: Math.round(36 + (d.fat - 20) * 1.5), bmi: Number((d.weight / 3.3).toFixed(1)), visceral: Math.round(d.fat / 2.3), skeletal: Number((66 - d.fat * 0.75).toFixed(1)), water: Number((72 - d.fat * 0.7).toFixed(1)), bmr: Math.round(370 + 21.6 * lean) }); }
    if (i <= 90 && (rnd() > 0.12 || !i)) Object.assign(d, { sleep: asleep, deep: Math.round(asleep * 0.16), rem: Math.round(asleep * 0.22) });
    if (i <= 30) Object.assign(d, { steps: Math.round(5200 + rnd() * 8000), active: Math.round(320 + rnd() * 600), flights: Math.round(rnd() * 18), rhr: Math.round(54 + rnd() * 5) });
    if (Object.keys(d).length) days[addDays(today, -i)] = d;
  }
  await db.tx((t) => mergeDays(t, SANDBOX_OWNER, days));
  await db.set(`${at}/state/phone`, { hash: null, last: now - 3 * 3600000, result: null });
}
