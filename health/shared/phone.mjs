// What the iPhone Shortcut sends: plain text. Shortcuts writes a list as one item per line, so each kind of
// sample arrives as matching lists: [steps dates], [steps values], [steps unit] and [steps source].
// One sample per line also works, split by "|", under [weight] or [fat]. A kind the phone has nothing for is simply
// empty. The first Shortcuts also sent sleep, which is dropped unread.
import { parseTimestamp } from './dates.mjs';
import { KG_PER_LB } from './units.mjs';

// One number a day is cheap to send, so those go back twenty years. Steps come in hundreds a day, so they go back a month and add up from there.
const EVER = 7300;
/** [key, name in Apple Health's Shortcuts list, days to look back, how a day is made up, allowed range]. The Shortcut is built from this too. */
export const KINDS = [
  ['weight', 'Weight', EVER, 'mass', [30, 300]], ['fat', 'Body Fat Percentage', EVER, 'one', [2, 70]], ['bmi', 'Body Mass Index', EVER, 'one', [10, 80]], ['lean', 'Lean Body Mass', EVER, 'mass', [20, 250]],
  ['steps', 'Steps', 30, 'sum', [0, 100000]], ['active', 'Active Calories', 30, 'sum', [0, 20000]], ['flights', 'Flights Climbed', 30, 'sum', [0, 2000]], ['rhr', 'Resting Heart Rate', EVER, 'one', [25, 150]],
];
const BY_KEY = Object.fromEntries(KINDS.map(([key, , , how, range]) => [key, { how, range }]));
const LIMIT = 60000;
const HEAD = new RegExp(`^\\s*\\[(${Object.keys(BY_KEY).join('|')}|sleep)(?: ([a-z%]+))?\\]\\s*$`, 'i');
const COLS = [/^dates$/, /^(values|lb|kg|%)$/, /^unit$/, /^source$/];
/** Turns matching lists into one line per sample. Lists of different lengths can't be paired, so they are reported. */
function pairLists(text) {
  const out = []; const lists = {}; const problems = []; let into = out;
  for (const line of text.split(/\r?\n/)) {
    const m = HEAD.exec(line); if (!m) { if (line.trim()) into.push(line.trim()); continue; }
    const kind = m[1].toLowerCase(); if (kind === 'sleep') { into = []; continue; } let part = (m[2] || '').toLowerCase(); if (kind === 'fat' && !part && lists.fat) part = '%'; // the first version of the text left this one bare
    if (!part) { into = out; out.push(`[${kind}]`); continue; }
    lists[kind] ||= { cols: [] }; const at = COLS.findIndex((re) => re.test(part)); into = at < 0 ? [] : (lists[kind].cols[at] = []); if (/^(lb|kg)$/.test(part)) lists[kind].unit = part;
  }
  for (const [kind, { cols, unit }] of Object.entries(lists)) {
    const n = cols[0]?.length || 0; const full = [cols[0] || [], cols[1] || []];
    if (full.some((c) => c.length !== n)) { problems.push(`The ${kind} lists have different lengths`); continue; }
    // Units and sources only help. One unit for everything is fine; a source list that doesn't line up is left out.
    const units = cols[2] || []; const same = units.length && units.every((x) => x === units[0]) ? units[0] : ''; const from = cols[3]?.length === n ? cols[3] : [];
    out.push(`[${kind}]`); for (let i = 0; i < n; i += 1) out.push([...full.map((c) => c[i].replaceAll('|', ' ')), unit || (units.length === n ? units[i] : same), (from[i] || '').replaceAll('|', ' ')].join('|'));
  }
  return { lines: out, problems };
}
export function parsePhone(text) {
  const days = {}; const readings = {}; const totals = {}; const paired = pairLists(String(text)); const problems = new Set(paired.problems); let section = null; let count = 0; let skipped = paired.problems.length;
  const skip = (why) => { skipped += 1; problems.add(why); };
  for (const line of paired.lines) {
    const head = /^\[(\w+)\]$/.exec(line); if (head) { section = head[1].toLowerCase(); continue; }
    count += 1; if (count > LIMIT) throw new Error('That is too many samples for one upload.');
    const cells = line.split('|').map((c) => c.trim()); const kind = BY_KEY[section];
    if (kind) {
      let raw = cells[1] || ''; if (/^\d{1,3}(,\d{3})+(\.\d+)?\b/.test(raw) && kind.how === 'sum') raw = raw.replaceAll(',', '');
      const when = parseTimestamp(cells[0]); const m = /^(-?\d+(?:[.,]\d+)?)\s*([a-z%/]*)$/i.exec(raw); if (!when || !m) { skip(`A ${section} line was not understood`); continue; }
      let v = Number(m[1].replace(',', '.')); const unit = (m[2] || cells[2] || '').toLowerCase();
      if (kind.how === 'mass') { if (/^(lb|lbs|pounds?)$/.test(unit)) v *= KG_PER_LB; else if (!/^(kg|kilograms?)$/.test(unit)) { skip(`${section === 'weight' ? 'Weight' : 'Lean mass'} needs lb or kg`); continue; } }
      else if (section === 'fat' && v > 0 && v < 1) v *= 100; // nobody has under 1% body fat, so this is a fraction
      else if (section === 'active' && unit === 'kj') v /= 4.184;
      if (v < kind.range[0] || v > kind.range[1]) { skip(`A ${section} value was out of range`); continue; }
      if (kind.how === 'sum') { const by = ((totals[section] ||= {})[when.date] ||= {}); const from = cells[3] || ''; by[from] = (by[from] || 0) + v; } else (readings[section] ||= []).push({ date: when.date, time: when.time || '12:00:00', value: Number(v.toFixed(2)) });
    } else skip('Lines before the first heading');
  }
  const day = (d) => (days[d] ||= {});
  // One number a day: the first morning reading, or the first of the day.
  for (const [kind, list] of Object.entries(readings)) for (const r of list.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1))) {
    const morning = r.time >= '03:00' && r.time < '12:00'; const d = day(r.date); const had = d[`_${kind}`];
    if (had === undefined || (morning && !had)) { d[kind] = r.value; d[`_${kind}`] = morning; }
  }
  // A watch and a phone both count the same steps, so a day is the biggest single count, never the two added up.
  for (const [kind, dates] of Object.entries(totals)) for (const [date, by] of Object.entries(dates)) day(date)[kind] = Math.round(Math.max(...Object.values(by)));
  for (const d of Object.values(days)) for (const k of Object.keys(readings)) delete d[`_${k}`];
  return { days, skipped, problems: [...problems].slice(0, 5) };
}
