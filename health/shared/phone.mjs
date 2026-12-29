// What the iPhone Shortcut sends: plain text. Shortcuts writes a list as one item per line, so each
// kind of sample arrives as matching lists: [weight dates] and [weight lb], [fat dates] and [fat],
// [sleep starts], [sleep ends] and [sleep stages]. One sample per line also works, split by "|",
// under [weight], [fat] or [sleep].
import { parseTimestamp } from './dates.mjs';
import { KG_PER_LB } from './units.mjs';

const RANGE = { weight: [30, 300], fat: [2, 70] };
const LIMIT = 20000;
const LISTS = { weight: ['dates', 'lb|kg'], fat: ['dates', '%?'], sleep: ['starts', 'ends', 'stages'] };
/** Turns matching lists into one line per sample. Lists of different lengths can't be paired, so they are reported. */
function pairLists(text) {
  const out = []; const lists = {}; const problems = []; let into = out;
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*\[(weight|fat|sleep)(?: ([a-z%]+))?\]\s*$/i.exec(line);
    if (!m) { if (line.trim()) into.push(line.trim()); continue; }
    const kind = m[1].toLowerCase(); const part = (m[2] || '').toLowerCase(); const at = LISTS[kind].findIndex((p) => new RegExp(`^(${p})$`).test(part));
    if (kind !== 'fat' ? !part : !part && !lists.fat) { into = out; out.push(`[${kind}]`); } else { lists[kind] ||= { cols: [] }; into = at < 0 ? [] : (lists[kind].cols[at] = []); if (/^(lb|kg)$/.test(part)) lists[kind].unit = part; }
  }
  for (const [kind, { cols, unit }] of Object.entries(lists)) {
    const n = cols[0]?.length || 0; const full = LISTS[kind].map((_, i) => cols[i] || []);
    if (full.some((c) => c.length !== n)) { problems.push(`The ${kind} lists have different lengths`); continue; }
    out.push(`[${kind}]`); for (let i = 0; i < n; i += 1) out.push([...full.map((c) => c[i]), unit || ''].join('|'));
  }
  return { lines: out, problems };
}
export function parsePhone(text) {
  const days = {}; const readings = { weight: [], fat: [] }; const segments = []; const paired = pairLists(String(text)); const problems = new Set(paired.problems); let section = null; let count = 0; let skipped = paired.problems.length;
  const skip = (why) => { skipped += 1; problems.add(why); };
  for (const line of paired.lines) {
    const head = /^\[(\w+)\]$/.exec(line); if (head) { section = head[1].toLowerCase(); continue; }
    count += 1; if (count > LIMIT) throw new Error('That is too many samples for one upload.');
    const cells = line.split('|').map((c) => c.trim());
    if (section === 'sleep') {
      const s = parseTimestamp(cells[0]); const e = parseTimestamp(cells[1]);
      if (!s?.instant || !e?.instant || e.instant <= s.instant) skip('Sleep times not understood'); else segments.push({ s, e, value: (cells[2] || '').toLowerCase() });
    } else if (section === 'weight' || section === 'fat') {
      const when = parseTimestamp(cells[0]); const m = /^(-?\d+(?:[.,]\d+)?)\s*([a-z%]*)$/i.exec(cells[1] || ''); if (!when || !m) { skip(`A ${section} line was not understood`); continue; }
      let v = Number(m[1].replace(',', '.')); const unit = (m[2] || cells[2] || '').toLowerCase();
      if (section === 'weight') { if (/^(lb|lbs|pounds?)$/.test(unit)) v *= KG_PER_LB; else if (!/^(kg|kilograms?)$/.test(unit)) { skip('Weight needs lb or kg'); continue; } }
      else if (v > 0 && v < 1) v *= 100; // nobody has under 1% body fat, so this is a fraction
      if (v < RANGE[section][0] || v > RANGE[section][1]) { skip(`A ${section} value was out of range`); continue; }
      readings[section].push({ date: when.date, time: when.time || '12:00:00', value: Number(v.toFixed(2)) });
    } else skip('Lines before [weight], [fat] or [sleep]');
  }
  const day = (d) => (days[d] ||= {});
  // One number a day: the first morning reading, or the first of the day.
  for (const [kind, list] of Object.entries(readings)) for (const r of list.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1))) {
    const morning = r.time >= '03:00' && r.time < '12:00'; const d = day(r.date); const had = d[`_${kind}`];
    if (had === undefined || (morning && !had)) { d[kind] = r.value; d[`_${kind}`] = morning; }
  }
  for (const n of nights(segments)) { const d = day(n.date); if (!(d.sleep >= n.sleep)) Object.assign(d, { sleep: n.sleep, deep: n.deep, rem: n.rem }); }
  for (const d of Object.values(days)) { delete d._weight; delete d._fat; }
  return { days, skipped, problems: [...problems].slice(0, 5) };
}

/** Joins segments into nights (gaps under 90 minutes). Two devices recording one night are merged, never added up. */
export function nights(segments) {
  const out = []; let cur = []; let end = 0;
  const flush = () => {
    const part = (re) => cur.filter((g) => re.test(g.value) && !/awake|in ?bed/.test(g.value)); const asleep = part(/core|deep|rem|asleep|unspecified/); const total = union(asleep);
    if (total >= 60) out.push({ date: asleep.reduce((m, g) => (g.e.instant > m.e.instant ? g : m)).e.date, sleep: total, deep: union(part(/deep/)) || null, rem: union(part(/rem/)) || null });
    cur = [];
  };
  for (const g of [...segments].sort((a, b) => (a.s.instant < b.s.instant ? -1 : 1))) {
    if (cur.length && Date.parse(g.s.instant) - end > 90 * 60000) flush();
    if (!cur.length) end = 0;
    cur.push(g); end = Math.max(end, Date.parse(g.e.instant));
  }
  flush();
  return out;
}
function union(list) {
  let total = 0; let end = -Infinity;
  for (const g of [...list].sort((a, b) => (a.s.instant < b.s.instant ? -1 : 1))) { const s = Math.max(Date.parse(g.s.instant), end); const e = Date.parse(g.e.instant); if (e > s) total += e - s; end = Math.max(end, e); }
  return Math.round(total / 60000);
}
