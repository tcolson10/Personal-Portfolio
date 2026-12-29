// The file the Renpho app exports: one line per weigh-in, one column per measurement. Apple Health never sees most of these.
import { parseTimestamp } from './dates.mjs';
import { KG_PER_LB } from './units.mjs';

/** Everything the scale can say, in the order the page shows it. kind: mass (kg), pct, or a plain number. `good` is the way he wants it to go. */
export const SCALE = [
  ['weight', 'Weight', 'mass', /^(body )?weight$/, [30, 300], -1], ['fat', 'Body fat', 'pct', /^body fat( percentage| rate)?$/, [2, 70], -1], ['muscle', 'Muscle mass', 'mass', /^muscle mass$/, [10, 200], 1], ['age', 'Metabolic age', 'years', /^(metabolic|body) age$/, [5, 120], -1],
  ['bmi', 'BMI', 'num', /^(bmi|body mass index)$/, [10, 80], -1], ['visceral', 'Visceral fat', 'num', /^visceral fat( level)?$/, [0.5, 60], -1], ['skeletal', 'Skeletal muscle', 'pct', /^skeletal muscle$/, [10, 80], 1], ['subq', 'Fat under the skin', 'pct', /^subcutaneous fat$/, [1, 70], -1],
  ['lean', 'Everything but fat', 'mass', /^(fat[- ]free (body weight|mass|weight)|lean body mass)$/, [20, 250], 1], ['water', 'Body water', 'pct', /^body water$/, [20, 80], 1], ['protein', 'Protein', 'pct', /^protein$/, [2, 40], 1], ['bone', 'Bone mass', 'mass', /^bone mass$/, [0.5, 12], 1], ['bmr', 'Calories burned doing nothing', 'kcal', /^(bmr|basal metabolic rate)$/, [500, 5000], 1],
];
const split = (line, by) => { const out = []; let cell = ''; let quoted = false; for (const c of line) { if (c === '"') quoted = !quoted; else if (c === by && !quoted) { out.push(cell.trim()); cell = ''; } else cell += c; } out.push(cell.trim()); return out; };

export function parseRenpho(text) {
  const lines = String(text).replace(/^\ufeff/, '').split(/\r?\n/).filter((l) => l.trim()); const at = lines.slice(0, 10).findIndex((l) => /weight/i.test(l) && /date|time/i.test(l)); if (at < 0) throw new Error('That doesn’t look like a Renpho export. It should be the CSV file from the Renpho app.');
  const by = [',', ';', '\t'].reduce((a, b) => (lines[at].split(b).length > lines[at].split(a).length ? b : a)); const heads = split(lines[at], by).map((h) => { const m = /^(.*?)\s*(?:[(（](.*?)[)）])?$/.exec(h); return { name: m[1].toLowerCase().trim(), unit: (m[2] || '').toLowerCase() }; });
  const col = (re) => heads.findIndex((h) => re.test(h.name)); const [stamp, date, time] = [col(/^(time of measurement|date ?time|measurement time|date and time)$/), col(/^date$/), col(/^time$/)]; const fields = SCALE.map(([key, , kind, re, range]) => ({ key, kind, range, i: col(re) })).filter((f) => f.i >= 0);
  if ((stamp < 0 && date < 0) || !fields.some((f) => f.key === 'weight')) throw new Error('That file has no dates or no weights in it.');
  const days = {}; const first = {}; let skipped = 0;
  for (const line of lines.slice(at + 1)) {
    const c = split(line, by); const when = parseTimestamp(stamp >= 0 ? c[stamp] : `${c[date]} ${time >= 0 ? c[time] || '' : ''}`.trim()); if (!when) { skipped += 1; continue; }
    const got = {};
    for (const { key, kind, range, i } of fields) {
      const m = /^(-?\d+(?:[.,]\d+)?)\s*([a-z%]*)$/i.exec(c[i] || ''); if (!m) continue; let v = Number(m[1].replace(',', '.')); // dashes mean the scale did not say
      if (kind === 'mass') { const unit = (m[2] || heads[i].unit).toLowerCase(); if (/^(lb|lbs)$/.test(unit)) v *= KG_PER_LB; else if (unit !== 'kg') continue; }
      if (v >= range[0] && v <= range[1]) got[key] = Number(v.toFixed(2));
    }
    if (!got.weight) { skipped += 1; continue; }
    // One weigh-in a day, by the same rule as the phone: the first of the morning, or the first of the day.
    const t = when.time || '12:00:00'; const rank = `${t >= '03:00' && t < '12:00' ? 0 : 1}${t}`; if (!first[when.date] || rank < first[when.date]) { first[when.date] = rank; days[when.date] = got; }
  }
  return { days, skipped };
}
