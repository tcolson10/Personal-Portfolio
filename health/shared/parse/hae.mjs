// Health Auto Export JSON. The published docs do not state body-fat units, so a value
// that could be a fraction is reported instead of being converted.
import { normalizeMeasure } from '../measures.mjs';
import { parseTimestamp } from '../dates.mjs';

const MAP = {
  weight_body_mass: 'weight', body_mass: 'weight', body_fat_percentage: 'body_fat', lean_body_mass: 'lean_mass',
  resting_heart_rate: 'resting_hr', heart_rate_variability: 'hrv_sdnn', heart_rate_variability_sdnn: 'hrv_sdnn',
};
const cleanSource = (s) => String(s || 'Apple Health').replace(/[^\p{L}\p{N} .,'’|()_-]/gu, '').slice(0, 60).trim() || 'Apple Health';
const LIMIT = 20000;

export function parseHae(body, { tz } = {}) {
  const metrics = body?.data?.metrics;
  if (!Array.isArray(metrics)) throw new Error('Expected Health Auto Export JSON with data.metrics.');
  const out = { kind: 'measurements', measurements: [], sleep: [], errors: [], unsupported: [] };
  let count = 0;
  for (const m of metrics.slice(0, 200)) {
    const name = String(m?.name || '').slice(0, 60);
    const rows = Array.isArray(m?.data) ? m.data : [];
    count += rows.length;
    if (count > LIMIT) throw new Error(`Too many samples in one batch. The limit is ${LIMIT}.`);
    if (name === 'sleep_analysis') { sleepRows(rows, out, tz); continue; }
    const type = MAP[name];
    if (!type) { if (name) out.unsupported.push(name); continue; }
    rows.forEach((r, i) => {
      const when = parseTimestamp(r?.date, tz);
      if (!when?.instant) { out.errors.push({ row: `${name} ${i + 1}`, message: 'Date not understood' }); return; }
      const res = normalizeMeasure(type, r.qty, /^(count\/min|bpm)$/i.test(m.units || '') ? undefined : m.units);
      if (res.error) { out.errors.push({ row: `${name} ${i + 1}`, message: res.error }); return; }
      out.measurements.push({ type, value: res.value, at: when.instant, date: when.date, time: when.time, source: cleanSource(r.source) });
    });
  }
  return out;
}

const min = (h) => (typeof h === 'number' && h >= 0 && h <= 24 ? h * 60 : null);
function sleepRows(rows, out, tz) {
  const segments = [];
  rows.forEach((r, i) => {
    const fail = (message) => out.errors.push({ row: `sleep_analysis ${i + 1}`, message });
    if (r?.value !== undefined || r?.startDate) {
      const s = parseTimestamp(r.startDate || r.start, tz); const e = parseTimestamp(r.endDate || r.end, tz);
      if (!s?.instant || !e?.instant || e.instant <= s.instant) { fail('Segment times not understood'); return; }
      segments.push({ s, e, value: String(r.value || '').toLowerCase(), source: cleanSource(r.source) });
      return;
    }
    const s = parseTimestamp(r?.sleepStart, tz); const e = parseTimestamp(r?.sleepEnd, tz);
    const day = e || parseTimestamp(r?.date, tz);
    const stages = [r?.core, r?.deep, r?.rem, r?.asleep].map(min).reduce((a, b) => a + (b || 0), 0);
    const total = min(r?.totalSleep) || stages || null;
    if (!day || !total) { fail('No sleep total'); return; }
    out.sleep.push(row(day.date, s, e, total, { core: min(r.core), deep: min(r.deep), rem: min(r.rem), awake: min(r.awake), inBed: min(r.inBed) }, cleanSource(r.source)));
  });
  for (const night of groupSegments(segments)) out.sleep.push(night);
}
const row = (wakeDate, s, e, asleepMin, st, source) => ({
  wakeDate, startAt: s?.instant || null, endAt: e?.instant || null, asleepMin: Math.round(asleepMin),
  coreMin: r0(st.core), deepMin: r0(st.deep), remMin: r0(st.rem), awakeMin: r0(st.awake), inBedMin: r0(st.inBed), score: null, source,
  nap: Boolean(s && e && asleepMin < 180 && s.time >= '09:00' && s.time < '20:00'),
});
const r0 = (v) => (v ? Math.round(v) : null);

/** Joins one source's segments into sessions (gaps under 90 min). Overlaps are merged, never summed. */
export function groupSegments(segments) {
  const by = new Map();
  for (const g of segments) { if (!by.has(g.source)) by.set(g.source, []); by.get(g.source).push(g); }
  const nights = [];
  for (const [source, list] of by) {
    list.sort((a, b) => (a.s.instant < b.s.instant ? -1 : 1));
    let cur = [];
    let end = 0;
    const flush = () => {
      const asleep = cur.filter((g) => /core|deep|rem|asleep|unspecified/.test(g.value) && !/awake|in bed/.test(g.value));
      if (asleep.length) {
        const tot = (re) => union(cur.filter((g) => re.test(g.value)));
        const last = asleep.reduce((m, g) => (g.e.instant > m.e.instant ? g : m));
        nights.push(row(last.e.date, asleep[0].s, last.e, union(asleep), { core: tot(/core/), deep: tot(/deep/), rem: tot(/rem/), awake: tot(/awake/), inBed: tot(/in bed/) }, source));
      }
      cur = [];
    };
    for (const g of list) {
      if (cur.length && Date.parse(g.s.instant) - end > 90 * 60000) flush();
      if (!cur.length) end = 0;
      cur.push(g); end = Math.max(end, Date.parse(g.e.instant));
    }
    flush();
  }
  return nights;
}
function union(list) {
  let total = 0; let end = -Infinity;
  for (const g of [...list].sort((a, b) => (a.s.instant < b.s.instant ? -1 : 1))) {
    const s = Math.max(Date.parse(g.s.instant), end); const e = Date.parse(g.e.instant);
    if (e > s) total += e - s;
    end = Math.max(end, e);
  }
  return total / 60000;
}
