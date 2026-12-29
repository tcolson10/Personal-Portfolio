import { normalizeMeasure } from '../measures.mjs';
import { parseTimestamp } from '../dates.mjs';
import { M_PER_MI, M_PER_FT, parseDuration } from '../units.mjs';

export function parseCsv(text) {
  const s = String(text).replace(/^\uFEFF/, '');
  const first = s.slice(0, s.search(/\r?\n|$/));
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i += 1; } else q = false; } else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (q) throw new Error('The file has an unclosed quote.');
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  const headers = (rows.shift() || []).map((h) => h.trim());
  return { headers, rows };
}
const number = (v) => {
  const s = String(v ?? '').trim().replace(/(\d),(?=\d{3}(\D|$))/g, '$1').replace(/^(-?\d+),(\d+)$/, '$1.$2');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
};

const BODY = [
  [/^(body )?weight/i, 'weight'], [/^body ?fat/i, 'body_fat'], [/^skeletal muscle/i, 'skeletal_muscle'],
  [/^muscle mass/i, 'muscle_mass'], [/^(fat[- ]free (body )?(weight|mass)|lean (body )?mass)/i, 'lean_mass'],
  [/^body water/i, 'body_water'], [/^bone mass/i, 'bone_mass'],
];
const unitIn = (h) => (/\((lb|lbs|kg|%)\)/i.exec(h) || /\b(lb|lbs|kg)\b/i.exec(h) || [])[1]?.toLowerCase();

/** Renpho and similar scale exports. `massUnit` is only used when a header names no unit. */
export function parseBodyCsv(text, { tz, massUnit = null } = {}) {
  const { headers, rows } = parseCsv(text);
  const dateCol = headers.findIndex((h) => /^(time of measurement|date( ?\/? ?time)?|measured at|timestamp)/i.test(h));
  const timeCol = headers.findIndex((h, i) => i !== dateCol && /^time$/i.test(h));
  if (dateCol < 0) throw new Error('No date column found. Expected “Time of Measurement” or “Date”.');
  const cols = headers.map((h, i) => {
    const hit = i === dateCol || i === timeCol ? null : BODY.find(([re]) => re.test(h));
    return hit ? { i, header: h, type: hit[1], unit: unitIn(h) || (/%/.test(h) || ['body_fat', 'skeletal_muscle', 'body_water'].includes(hit[1]) ? '%' : null) } : null;
  }).filter(Boolean);
  if (!cols.length) throw new Error('No body measurement columns were recognized.');
  const needsUnit = cols.some((c) => !c.unit) && !massUnit;
  const items = []; const errors = [];
  rows.forEach((r, n) => {
    const when = parseTimestamp(timeCol >= 0 ? `${r[dateCol]} ${r[timeCol]}` : r[dateCol], tz);
    if (!when) { errors.push({ row: n + 2, message: 'Date not understood' }); return; }
    for (const c of cols) {
      const raw = String(r[c.i] ?? '').trim();
      if (raw === '' || raw === '--' || raw === '-') continue;
      const cellUnit = (/([a-z%]+)$/i.exec(raw) || [])[1];
      const v = number(raw.replace(/\s*(lbs?|kg|%)$/i, ''));
      const res = v === null ? { error: `${c.header}: not a number` } : normalizeMeasure(c.type, v, cellUnit || c.unit || massUnit || '');
      if (res.error) errors.push({ row: n + 2, message: res.error });
      else items.push({ type: c.type, value: res.value, at: when.instant, date: when.date, time: when.time, source: 'renpho_csv' });
    }
  });
  const used = new Set([dateCol, timeCol, ...cols.map((c) => c.i)]);
  return { kind: 'measurements', measurements: items, errors, needsUnit, mapping: cols.map((c) => ({ column: c.header, to: c.type, unit: c.unit || massUnit })), unsupported: headers.filter((h, i) => h && !used.has(i)) };
}

const RUNS = { run: 'Run', running: 'Run', 'trail run': 'TrailRun', 'trail running': 'TrailRun', 'virtual run': 'VirtualRun', 'virtual running': 'VirtualRun', 'treadmill running': 'Treadmill', 'street running': 'Run', 'track running': 'Run', 'indoor running': 'Treadmill' };

/** Strava bulk export (activities.csv) or Garmin Connect activity list. */
export function parseActivitiesCsv(text, { tz, distanceUnit = null } = {}) {
  const { headers, rows } = parseCsv(text);
  const col = (name, nth = 0) => headers.map((h, i) => [h.toLowerCase(), i]).filter(([h]) => h === name)[nth]?.[1] ?? -1;
  const strava = col('activity id') >= 0 && col('activity date') >= 0;
  const garmin = !strava && col('activity type') >= 0 && col('date') >= 0 && col('time') >= 0;
  if (!strava && !garmin) throw new Error('Not a Strava or Garmin activity list.');
  const runs = []; const errors = []; let skipped = 0;
  const get = (r, i) => (i >= 0 ? String(r[i] ?? '').trim() : '');
  rows.forEach((r, n) => {
    const type = RUNS[get(r, col('activity type')).toLowerCase()];
    if (!type) { skipped += 1; return; }
    const fail = (message) => errors.push({ row: n + 2, message });
    // Strava exports write the start in UTC; Garmin writes local time.
    const when = strava ? parseTimestamp(get(r, col('activity date')), 'UTC') : parseTimestamp(get(r, col('date')), tz);
    if (!when?.instant) { fail('Date not understood'); return; }
    let distance; let elapsed; let moving; let gain;
    if (strava) {
      // The export repeats some headers: the second copy is in metres and seconds.
      const precise = number(get(r, col('distance', 1)));
      const km = number(get(r, col('distance')));
      distance = precise ?? (km === null ? null : km * 1000);
      elapsed = number(get(r, col('elapsed time', 1))) ?? number(get(r, col('elapsed time')));
      moving = number(get(r, col('moving time')));
      gain = number(get(r, col('elevation gain')));
    } else {
      const v = number(get(r, col('distance')));
      distance = v === null || !distanceUnit ? null : v * (distanceUnit === 'km' ? 1000 : M_PER_MI);
      moving = parseDuration(get(r, col('moving time'))) ?? parseDuration(get(r, col('time')));
      elapsed = parseDuration(get(r, col('elapsed time')));
      const g = number(get(r, col('total ascent')));
      gain = g === null || !distanceUnit ? null : g * (distanceUnit === 'km' ? 1 : M_PER_FT);
    }
    if (!(distance > 0) || !(moving > 0 || elapsed > 0)) { if (!(garmin && !distanceUnit)) fail('Missing distance or time'); return; }
    const hr = (names) => names.map((x) => number(get(r, col(x)))).find((v) => v > 0) ?? null;
    runs.push({
      source: strava ? 'strava_export' : 'garmin_csv', externalId: strava ? get(r, col('activity id')) : null,
      name: get(r, strava ? col('activity name') : col('title')).slice(0, 200), sportType: type, start: when.instant,
      distance, moving, elapsed, elevGain: gain, avgHr: hr(['average heart rate', 'avg hr']), maxHr: hr(['max heart rate', 'max hr']),
      avgCadence: garmin ? hr(['avg run cadence']) : null, indoor: type === 'Treadmill',
    });
  });
  return { kind: 'runs', runs, errors, skipped, needsDistanceUnit: garmin && !distanceUnit, unsupported: [] };
}
