import { addDays, daysBetween, weekStart } from './dates.mjs';
import { paceSecPerM } from './units.mjs';

export const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun', 'Treadmill']);
export const isRun = (r) => RUN_TYPES.has(r.sportType);
export const sum = (a, f = (x) => x) => a.reduce((t, x) => t + (f(x) || 0), 0);
export const mean = (a) => (a.length ? sum(a) / a.length : null);
const within = (iso, from, to) => iso >= from && iso <= to;

export const runsBetween = (runs, from, to) => runs.filter((r) => within(r.date, from, to));

export function weekly(runs, today, weeks = 12) {
  const start = addDays(weekStart(today), -7 * (weeks - 1));
  const out = Array.from({ length: weeks }, (_, i) => ({ start: addDays(start, i * 7), distance: 0, seconds: 0, count: 0, longest: 0 }));
  for (const r of runs) {
    const i = Math.floor(daysBetween(start, r.date) / 7);
    if (i < 0 || i >= weeks || r.date > today) continue;
    const w = out[i];
    w.distance += r.distance; w.seconds += r.moving || 0; w.count += 1;
    w.longest = Math.max(w.longest, r.distance);
  }
  // Weeks before the first known run are unknown history, not zero exercise.
  const first = runs.reduce((m, r) => (!m || r.date < m ? r.date : m), null);
  return out.map((w) => ({ ...w, known: Boolean(first) && addDays(w.start, 6) >= first, current: w.start === weekStart(today) }));
}

export function monthly(runs, today, months = 12) {
  const out = [];
  let [y, m] = today.split('-').map(Number);
  for (let i = 0; i < months; i += 1) {
    out.unshift({ month: `${y}-${String(m).padStart(2, '0')}`, distance: 0, count: 0, longest: 0 });
    m -= 1;
    if (!m) { m = 12; y -= 1; }
  }
  const idx = new Map(out.map((o) => [o.month, o]));
  for (const r of runs) {
    const o = idx.get(r.date.slice(0, 7));
    if (!o || r.date > today) continue;
    o.distance += r.distance; o.count += 1; o.longest = Math.max(o.longest, r.distance);
  }
  return out;
}

/** Trailing calendar-day window that includes today. */
export function rolling(runs, today, days) {
  const list = runsBetween(runs, addDays(today, -(days - 1)), today);
  return { distance: sum(list, (r) => r.distance), seconds: sum(list, (r) => r.moving), count: list.length, longest: list.reduce((m, r) => Math.max(m, r.distance), 0) };
}

export const RECORD_DISTANCES = [['1 mile', 1609.344], ['5K', 5000], ['10K', 10000], ['Half marathon', 21097.5], ['Marathon', 42195]];

/** Fastest complete activity close to each distance. Not a measured best effort. */
export function activityRecords(runs) {
  return RECORD_DISTANCES.map(([label, d]) => {
    const best = runs.filter((r) => r.distance >= d * 0.995 && r.distance <= d * 1.06 && r.moving > 0)
      .sort((a, b) => a.moving / a.distance - b.moving / b.distance)[0];
    return best ? { label, target: d, run: best, seconds: best.moving } : null;
  }).filter(Boolean);
}

// ---- Body ----------------------------------------------------------------
/** Named daily rule: earliest reading between 03:00 and 11:59 local, else earliest reading of the day. */
export const DAILY_RULE = 'earliest morning reading (3 am to noon), otherwise the first reading that day';
export function dailySeries(measurements, type) {
  const days = new Map();
  for (const m of measurements) {
    if (m.type !== type) continue;
    if (!days.has(m.date)) days.set(m.date, []);
    days.get(m.date).push(m);
  }
  const morning = (m) => m.time && m.time >= '03:00' && m.time < '12:00';
  return [...days.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, list]) => {
    const sorted = [...list].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    const pick = sorted.find(morning) || sorted[0];
    return { date, value: pick.value, at: pick.at, source: pick.source, readings: list.length };
  });
}

export function trailingAverage(series, date, days = 7) {
  const pts = series.filter((p) => within(p.date, addDays(date, -(days - 1)), date));
  return { value: mean(pts.map((p) => p.value)), n: pts.length };
}

/** Compares two 7-day averages. Both windows need `min` weigh-in days, or there is no answer. */
export function changeOver(series, today, days = 28, min = 3) {
  const now = trailingAverage(series, today);
  const then = trailingAverage(series, addDays(today, -days));
  const ok = now.n >= min && then.n >= min;
  return { ok, delta: ok ? now.value - then.value : null, now, then };
}

export function pearson(pairs) {
  const n = pairs.length;
  if (n < 3) return null;
  const mx = mean(pairs.map((p) => p.x));
  const my = mean(pairs.map((p) => p.y));
  let sxy = 0; let sxx = 0; let syy = 0;
  for (const { x, y } of pairs) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  if (!sxx || !syy) return null;
  const r = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
  let ci = null;
  if (n > 3 && Math.abs(r) < 1) {
    const z = Math.atanh(r);
    const e = 1.96 / Math.sqrt(n - 3);
    ci = [Math.tanh(z - e), Math.tanh(z + e)];
  }
  return { r, ci, n };
}

export const MIN_PAIRS = 10;
function finish(pairs, excluded) {
  const distinct = new Set(pairs.map((p) => p.x.toFixed(2))).size;
  const enough = pairs.length >= MIN_PAIRS && distinct >= 6;
  return { pairs, excluded, distinct, enough, stats: enough ? pearson(pairs) : null };
}

/** Each run pairs with the most recent earlier weigh-in, up to 3 days old. Never a later one. */
export function weightVsPace(runs, measurements, { band = null, hrBand = null, kind = null } = {}) {
  const weights = measurements.filter((m) => m.type === 'weight' && m.at).sort((a, b) => (a.at < b.at ? -1 : 1));
  const excluded = { band: 0, noWeight: 0 };
  const pairs = [];
  for (const r of runs) {
    const pace = paceSecPerM(r.distance, r.moving);
    if (!pace || (band && (r.distance < band[0] || r.distance >= band[1])) || (kind && r.kind !== kind)
      || (hrBand && !(r.avgHr >= hrBand[0] && r.avgHr < hrBand[1]))) { excluded.band += 1; continue; }
    let match = null;
    for (const w of weights) { if (Date.parse(w.at) <= Date.parse(r.start)) match = w; else break; }
    if (!match || Date.parse(r.start) - Date.parse(match.at) > 3 * 86400000) { excluded.noWeight += 1; continue; }
    pairs.push({ x: match.value, y: pace, runId: r.id, date: r.date, weighDate: match.date });
  }
  return finish(pairs, excluded);
}

/** Sleep that ended on the morning of the run, and before it started. */
export function sleepVsPace(runs, nights, { band = null, kind = null } = {}) {
  const byDate = new Map(nights.map((n) => [n.wakeDate, n]));
  const excluded = { band: 0, noSleep: 0 };
  const pairs = [];
  for (const r of runs) {
    const pace = paceSecPerM(r.distance, r.moving);
    if (!pace || (band && (r.distance < band[0] || r.distance >= band[1])) || (kind && r.kind !== kind)) { excluded.band += 1; continue; }
    const n = byDate.get(r.date);
    if (!n || !n.asleepMin || (n.endAt && Date.parse(n.endAt) > Date.parse(r.start))) { excluded.noSleep += 1; continue; }
    pairs.push({ x: n.asleepMin / 60, y: pace, runId: r.id, date: r.date });
  }
  return finish(pairs, excluded);
}

/** One 4-week block of volume against average pace in the following 4 weeks. */
export function volumeVsPace(runs, today, blocks = 12) {
  const pairs = [];
  for (let i = 1; i <= blocks; i += 1) {
    const end = addDays(today, -28 * i);
    const vol = runsBetween(runs, addDays(end, -27), end);
    const next = runsBetween(runs, addDays(end, 1), addDays(end, 28)).filter((r) => r.moving);
    if (vol.length < 4 || next.length < 4) continue;
    pairs.push({ x: sum(vol, (r) => r.distance) / 4, y: sum(next, (r) => r.moving) / sum(next, (r) => r.distance), date: end });
  }
  return finish(pairs, {});
}

// ---- Sleep ---------------------------------------------------------------
/**
 * One main sleep per wake date. Records from different sources are never added
 * together; the preferred source wins, then the one with the most sleep. Naps stay apart.
 */
export function nightly(sleep, preferred = null) {
  const by = new Map();
  for (const s of sleep) {
    if (!by.has(s.wakeDate)) by.set(s.wakeDate, []);
    by.get(s.wakeDate).push(s);
  }
  return [...by.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([wakeDate, list]) => {
    const main = list.filter((s) => !s.nap);
    const pool = (preferred && main.filter((s) => s.source === preferred).length) ? main.filter((s) => s.source === preferred) : main;
    const pick = [...pool].sort((a, b) => (b.asleepMin || 0) - (a.asleepMin || 0))[0];
    const naps = list.filter((s) => s.nap);
    return { ...(pick || { asleepMin: null }), wakeDate, napMin: sum(naps, (n) => n.asleepMin), alternatives: main.length - (pick ? 1 : 0) };
  });
}

// ---- Milestones ----------------------------------------------------------
export function milestones(runs) {
  const sorted = [...runs].sort((a, b) => (a.start < b.start ? -1 : 1));
  const out = [];
  for (const [key, label, d] of [['first5k', 'First 5K on record', 5000], ['first10k', 'First 10K on record', 10000], ['firsthalf', 'First half marathon on record', 21097.5], ['firstmarathon', 'First marathon on record', 42195]]) {
    const r = sorted.find((x) => x.distance >= d);
    if (r) out.push({ key, label, runId: r.id, date: r.date });
  }
  const longest = sorted.reduce((m, r) => (!m || r.distance > m.distance ? r : m), null);
  if (longest && sorted.length >= 3) out.push({ key: `longest:${longest.date}:${Math.round(longest.distance / 100)}`, label: 'Longest run on record', runId: longest.id, date: longest.date });
  for (const rec of activityRecords(runs)) {
    if (runs.filter((r) => r.distance >= rec.target * 0.995 && r.distance <= rec.target * 1.06).length > 1) {
      out.push({ key: `record:${rec.label}:${rec.run.date}`, label: `Fastest ${rec.label}-length run on record`, runId: rec.run.id, date: rec.run.date });
    }
  }
  return out;
}
