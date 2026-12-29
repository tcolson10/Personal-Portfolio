import { randomUUID } from 'node:crypto';
import { HttpError } from './http.mjs';
import { compareRuns, SOURCE_RANK } from '../shared/dedupe.mjs';
import { MEASURES } from '../shared/measures.mjs';
import { isIsoDate, isTimeZone, localParts, TZ, zonedToUtc } from '../shared/dates.mjs';
import { DEFAULT_PREFS, DEFAULT_RACE } from '../shared/defaults.mjs';
import { RUN_TYPES } from '../shared/analytics.mjs';

const iso = (v) => (v ? new Date(v).toISOString() : null);
const bad = (m) => { throw new HttpError(400, m); };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuid = (v) => (UUID.test(String(v)) ? String(v).toLowerCase() : bad('Unknown item.'));
const text = (v, max) => (v == null ? '' : typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : bad('Expected text.'));
const numIn = (v, min, max, label, optional = true) => {
  if (v == null || v === '') return optional ? null : bad(`${label} is required.`);
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) bad(`${label} is out of range.`);
  return v;
};
export const KINDS = ['easy', 'long', 'workout', 'race', 'time_trial'];
export const RUN_SOURCES = ['manual', 'gpx', 'tcx', 'garmin_csv', 'strava_export'];
const future = (t) => Date.parse(t) > Date.now() + 86400000;

const runKey = (r) => `${r.source}:${r.source_id}`;
const RUN_COLS = 'id, source, source_id, external_id, name, sport_type, indoor, start_at, local_date, local_time, timezone, distance_m, moving_s, elapsed_s, elev_gain_m, avg_hr, max_hr, avg_cadence, provider_kind, device, fetched_at, (track is not null) as has_track, (polyline is not null) as has_map';
export function shapeRun(r) {
  return {
    id: r.id, key: runKey(r), source: r.source, externalId: r.external_id, name: r.name, sportType: r.sport_type, indoor: r.indoor, start: iso(r.start_at), date: r.local_date, time: r.local_time,
    distance: r.distance_m, moving: r.moving_s, elapsed: r.elapsed_s, elevGain: r.elev_gain_m, avgHr: r.avg_hr, maxHr: r.max_hr, avgCadence: r.avg_cadence, kind: r.provider_kind, device: r.device, hasTrack: r.has_track, hasMap: r.has_map,
  };
}

/** One entry per real run. Copies from other sources attach to it and never count twice. */
export function mergeRuns(rows, notes, decisions) {
  const note = new Map(notes.map((n) => [n.run_key, n]));
  const decided = new Map(decisions.map((d) => [`${d.key_a}|${d.key_b}`, d.decision]));
  const runs = rows.map(shapeRun).sort((a, b) => (SOURCE_RANK[b.source] ?? 0) - (SOURCE_RANK[a.source] ?? 0) || (a.start < b.start ? -1 : 1));
  const kept = []; const review = [];
  const byDay = new Map();
  const DAY = 86400000;
  for (const r of runs) {
    const day = Math.floor(Date.parse(r.start) / DAY);
    const near = [day - 1, day, day + 1].flatMap((d) => byDay.get(d) || []);
    let home = null;
    for (const k of near) {
      const [a, b] = [k.key, r.key].sort();
      const choice = decided.get(`${a}|${b}`);
      const match = choice === 'different' ? null : choice === 'same' ? 'same' : compareRuns(k, r);
      if (match === 'same') { home = k; break; }
      if (match === 'review') review.push({ a: k.id, b: r.id });
    }
    if (home) { home.copies.push({ id: r.id, key: r.key, source: r.source, externalId: r.externalId }); continue; }
    r.copies = [];
    kept.push(r);
    byDay.set(day, [...(byDay.get(day) || []), r]);
  }
  const ids = new Set(kept.map((k) => k.id));
  for (const r of kept) {
    const own = [r.key, ...r.copies.map((c) => c.key)].map((k) => note.get(k)).filter(Boolean);
    r.note = own.find((n) => n.note)?.note || '';
    r.kind = own.find((n) => n.kind)?.kind || r.kind;
    r.stravaId = [r, ...r.copies].find((x) => (x.source === 'strava' || x.source === 'strava_export') && /^\d+$/.test(x.externalId || ''))?.externalId || null;
  }
  kept.sort((a, b) => (a.start < b.start ? 1 : -1));
  return { runs: kept, review: review.filter((p) => ids.has(p.a) && ids.has(p.b)) };
}

const shapeMeasure = (m) => ({ id: m.id, type: m.type, value: m.corrected_value ?? m.value, original: m.corrected_value == null ? null : m.value, at: iso(m.measured_at), date: m.local_date, time: m.local_time, source: m.source });
const shapeSleep = (s) => ({ id: s.id, wakeDate: s.wake_date, startAt: iso(s.start_at), endAt: iso(s.end_at), asleepMin: s.asleep_min, coreMin: s.core_min, deepMin: s.deep_min, remMin: s.rem_min, awakeMin: s.awake_min, inBedMin: s.in_bed_min, score: s.score, nap: s.nap, source: s.source });

const LIVE = "owner_id=$1 and deleted_at is null and (expires_at is null or expires_at > now())";
export async function dashboard(ctx, owner) {
  const q = (t) => ctx.db.query(t, [owner]);
  const [runs, notes, pairs, measures, sleep, goals, prefs, conn, job, tokens, celebrated, batches] = await Promise.all([
    q(`select ${RUN_COLS} from runs where ${LIVE} order by start_at desc limit 10000`), q('select * from run_notes where owner_id=$1'), q('select * from run_pairs where owner_id=$1'),
    q('select * from measurements where owner_id=$1 and deleted_at is null order by local_date, local_time limit 40000'), q('select * from sleep where owner_id=$1 and deleted_at is null order by wake_date limit 10000'),
    q('select kind, data, set_at, cleared_at from goals where owner_id=$1 order by set_at'), q('select data from preferences where owner_id=$1'),
    q("select status, scopes, last_success_at, last_error, retry_after, limits, updated_at from connections where owner_id=$1 and provider='strava'"), q("select state, seen, lease_until from sync_jobs where owner_id=$1 and provider='strava'"),
    q('select id, label, types, created_at, last_used_at, last_result from ingest_tokens where owner_id=$1 and revoked_at is null order by created_at'), q('select key from celebrated where owner_id=$1'),
    q('select id, kind, label, added, skipped, created_at from import_batches where owner_id=$1 and undone_at is null order by created_at desc limit 20'),
  ]);
  const active = goals.filter((g) => !g.cleared_at);
  const c = conn[0];
  return {
    now: new Date().toISOString(), timezone: TZ, sandbox: ctx.config.sandbox, ...mergeRuns(runs, notes, pairs),
    measurements: measures.map(shapeMeasure), sleep: sleep.map(shapeSleep),
    race: { ...DEFAULT_RACE, ...(active.find((g) => g.kind === 'race')?.data || {}) },
    goals: Object.fromEntries(active.filter((g) => g.kind !== 'race').map((g) => [g.kind, { ...g.data, setAt: iso(g.set_at) }])),
    goalHistory: goals.map((g) => ({ kind: g.kind, data: g.data, setAt: iso(g.set_at), clearedAt: iso(g.cleared_at) })),
    prefs: mergePrefs(prefs[0]?.data), celebrated: celebrated.map((x) => x.key),
    strava: { status: ctx.config.sandbox ? 'sandbox' : c?.status || 'disconnected', scopes: c?.scopes || '', lastSuccess: iso(c?.last_success_at), error: c?.last_error || null, retryAfter: c?.retry_after && new Date(c.retry_after) > new Date() ? iso(c.retry_after) : null, limits: c?.limits || null, importing: job[0]?.state === 'running', seen: job[0]?.seen || 0, webhook: Boolean(ctx.config.strava.subscriptionId) },
    devices: tokens.map((t) => ({ id: t.id, label: t.label, types: t.types, createdAt: iso(t.created_at), lastUsedAt: iso(t.last_used_at), lastResult: t.last_result })),
    imports: batches.map((b) => ({ id: b.id, kind: b.kind, label: b.label, added: b.added, skipped: b.skipped, at: iso(b.created_at) })),
  };
}
const mergePrefs = (p = {}) => ({ ...DEFAULT_PREFS, ...p, avatar: { ...DEFAULT_PREFS.avatar, ...p?.avatar }, reference: { ...DEFAULT_PREFS.reference, ...p?.reference }, sources: { ...DEFAULT_PREFS.sources, ...p?.sources } });

// ---- Validation ----------------------------------------------------------
export function cleanRun(b, { manual = false } = {}) {
  const source = manual ? 'manual' : RUN_SOURCES.includes(b.source) && b.source !== 'manual' ? b.source : bad('Unknown run source.');
  const tz = b.tz && isTimeZone(b.tz) ? b.tz : TZ;
  const t = Date.parse(b.start);
  if (Number.isNaN(t) || t < Date.parse('1980-01-01') || future(b.start)) bad('The run needs a valid start time.');
  const start = new Date(t).toISOString();
  const p = localParts(start, tz);
  const sport = RUN_TYPES.has(b.sportType) ? b.sportType : bad('Only runs can be saved here.');
  const distance = numIn(b.distance, 1, 999999, 'Distance', false);
  const moving = numIn(b.moving, 1, 864000, 'Moving time');
  const elapsed = numIn(b.elapsed, 1, 864000, 'Elapsed time');
  if (!moving && !elapsed) bad('The run needs a time.');
  const externalId = /^\d{1,20}$/.test(String(b.externalId ?? '')) ? String(b.externalId) : null;
  return {
    id: randomUUID(), source, source_id: manual ? randomUUID() : externalId || start, external_id: externalId, name: text(b.name, 200), sport_type: sport, indoor: Boolean(b.indoor) || sport === 'Treadmill',
    start_at: start, local_date: p.date, local_time: p.time, timezone: tz, distance_m: distance, moving_s: moving, elapsed_s: elapsed, elev_gain_m: numIn(b.elevGain, 0, 30000, 'Elevation'),
    avg_hr: numIn(b.avgHr, 25, 250, 'Heart rate'), max_hr: numIn(b.maxHr, 25, 260, 'Max heart rate'), avg_cadence: numIn(b.avgCadence, 20, 300, 'Cadence'), track: cleanTrack(b.track), kind: b.kind == null || b.kind === '' ? null : KINDS.includes(b.kind) ? b.kind : bad('Unknown run type.'), note: text(b.note, 4000),
  };
}
function cleanTrack(t) {
  if (t == null) return null;
  const n = t.t?.length;
  if (!Array.isArray(t.t) || !Array.isArray(t.d) || n < 2 || n > 2000) bad('The track data is not valid.');
  const out = {};
  for (const [k, lo, hi] of [['t', 0, 864000], ['d', 0, 1e6], ['lat', -90, 90], ['lng', -180, 180], ['ele', -500, 9000], ['hr', 0, 260], ['cad', 0, 300]]) {
    if (t[k] == null) continue;
    if (!Array.isArray(t[k]) || t[k].length !== n) bad('The track data is not valid.');
    out[k] = t[k].map((v) => (v === null && k !== 't' && k !== 'd' ? null : typeof v === 'number' && v >= lo && v <= hi ? v : bad('The track data is not valid.')));
  }
  if (out.t.some((v, i) => i && v < out.t[i - 1]) || out.d.some((v, i) => i && v < out.d[i - 1])) bad('The track data is not in order.');
  return out;
}
export function cleanMeasure(b, source = null) {
  const def = Object.hasOwn(MEASURES, b.type) ? MEASURES[b.type] : bad('Unknown measurement type.');
  const value = numIn(b.value, def.min, def.max, def.label, false);
  let at = null; let date = b.date; let time = null;
  if (b.at) {
    if (Number.isNaN(Date.parse(b.at)) || future(b.at)) bad('That date is not valid.');
    at = new Date(b.at).toISOString();
    // The source's own wall clock wins when supplied, so travel doesn't move a reading to another day.
    const p = localParts(at); date = isIsoDate(b.date) ? b.date : p.date; time = /^\d{2}:\d{2}:\d{2}$/.test(b.time || '') ? b.time : p.time;
    if (Math.abs(Date.parse(`${date}T${time}Z`) - Date.parse(at)) > 15 * 3600000) bad('The local date does not match the time.');
  }
  if (!isIsoDate(date) || date < '1980-01-01' || future(`${date}T00:00:00Z`)) bad('That date is not valid.');
  const src = source || text(b.source, 60) || 'file';
  return { id: randomUUID(), type: b.type, value, measured_at: at, local_date: date, local_time: time, source: src, dedupe_key: `${src}|${at || date}` };
}
export function cleanSleep(b, source = null) {
  if (!isIsoDate(b.wakeDate) || future(`${b.wakeDate}T00:00:00Z`)) bad('The wake date is not valid.');
  const time = (v) => (v == null ? null : Number.isNaN(Date.parse(v)) ? bad('Sleep times are not valid.') : new Date(v).toISOString());
  const start = time(b.startAt); const end = time(b.endAt);
  if (start && end && (end <= start || Date.parse(end) - Date.parse(start) > 86400000)) bad('Sleep must end after it starts.');
  const i = (v, l) => { const x = numIn(v, 0, 1440, l); return x === null ? null : Math.round(x); };
  const src = source || text(b.source, 60) || 'file'; const nap = Boolean(b.nap);
  const asleep = Math.round(numIn(b.asleepMin, 1, 1440, 'Sleep time', false));
  if (start && end && asleep > (Date.parse(end) - Date.parse(start)) / 60000 + 1) bad('Sleep time is longer than the night.');
  const score = numIn(b.score, 0, 100, 'Sleep score');
  return { id: randomUUID(), wake_date: b.wakeDate, start_at: start, end_at: end, asleep_min: asleep, core_min: i(b.coreMin, 'Core'), deep_min: i(b.deepMin, 'Deep'), rem_min: i(b.remMin, 'REM'), awake_min: i(b.awakeMin, 'Awake'), in_bed_min: i(b.inBedMin, 'In bed'), score: score === null ? null : Math.round(score), nap, source: src, dedupe_key: `${src}|${b.wakeDate}|${nap ? start || 'nap' : 'main'}` };
}

// ---- Writes --------------------------------------------------------------
/** `restore` brings back rows the owner deleted earlier. Only explicit imports do that, never a sync. */
export async function insertRuns(t, owner, list, batch, restore = true) {
  let added = 0;
  for (const r of list) {
    const rows = await t.query(`insert into runs(id, owner_id, source, source_id, external_id, name, sport_type, indoor, start_at, local_date, local_time, timezone, distance_m, moving_s, elapsed_s, elev_gain_m, avg_hr, max_hr, avg_cadence, track, batch_id)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
      on conflict (owner_id, source, source_id) do update set deleted_at=null, batch_id=excluded.batch_id where runs.deleted_at is not null and $22::boolean returning id`,
    [r.id, owner, r.source, r.source_id, r.external_id, r.name, r.sport_type, r.indoor, r.start_at, r.local_date, r.local_time, r.timezone, r.distance_m, r.moving_s, r.elapsed_s, r.elev_gain_m, r.avg_hr, r.max_hr, r.avg_cadence, r.track ? JSON.stringify(r.track) : null, batch, restore]);
    added += rows.length;
    if (rows.length && (r.note || r.kind)) await saveNote(t, owner, `${r.source}:${r.source_id}`, { note: r.note, kind: r.kind });
  }
  return added;
}
const saveNote = (t, owner, key, { note, kind }) => t.query('insert into run_notes(owner_id, run_key, note, kind) values ($1,$2,$3,$4) on conflict (owner_id, run_key) do update set note=excluded.note, kind=excluded.kind, updated_at=now()', [owner, key, note, kind]);

/** The same weigh-in often arrives twice, once from the scale app and once from Apple Health. */
const sameReading = (a, b) => a.type === b.type && a.measured_at && b.measured_at && Math.abs(Date.parse(a.measured_at) - Date.parse(b.measured_at)) <= 60000 && Math.abs(a.value - b.value) <= 0.1;
export async function insertMeasures(t, owner, list, batch, restore) {
  const last = new Map(); const unique = []; const keys = new Set();
  for (const m of [...list].sort((a, b) => ((a.measured_at || '') < (b.measured_at || '') ? -1 : 1))) {
    const prev = last.get(m.type);
    if (prev && sameReading(prev, m)) continue;
    // One insert can't touch the same row twice, so readings that share a key keep the first.
    const key = `${m.type}|${m.dedupe_key}`;
    if (keys.has(key)) continue;
    keys.add(key); last.set(m.type, m); unique.push(m);
  }
  return t.query(`insert into measurements(id, owner_id, type, value, measured_at, local_date, local_time, source, dedupe_key, batch_id)
    select x.id, $1, x.type, x.value, x.measured_at, x.local_date, x.local_time, x.source, x.dedupe_key, $3::uuid
    from jsonb_to_recordset($2::jsonb) as x(id uuid, type text, value double precision, measured_at timestamptz, local_date date, local_time text, source text, dedupe_key text)
    where not exists (select 1 from measurements m where m.owner_id=$1 and m.type=x.type and m.dedupe_key <> x.dedupe_key and (m.deleted_at is null or not $4::boolean)
      and m.measured_at between x.measured_at - interval '1 minute' and x.measured_at + interval '1 minute' and abs(m.value - x.value) <= 0.1)
    on conflict (owner_id, type, dedupe_key) do update set deleted_at=null, batch_id=excluded.batch_id where measurements.deleted_at is not null and $4::boolean returning id`,
  [owner, JSON.stringify(unique), batch, restore]);
}
export async function insertSleep(t, owner, list, batch, restore) {
  const by = new Map();
  for (const s of list) {
    const p = by.get(s.dedupe_key);
    if (!p) { by.set(s.dedupe_key, s); continue; }
    // One source, one night, two stretches of sleep. Identical repeats are dropped.
    if (p.start_at === s.start_at && p.asleep_min === s.asleep_min) continue;
    if (p.start_at && s.start_at && p.end_at && s.end_at && (s.start_at >= p.end_at || p.start_at >= s.end_at)) {
      const add = (k) => (p[k] == null && s[k] == null ? null : (p[k] || 0) + (s[k] || 0));
      by.set(s.dedupe_key, { ...p, start_at: p.start_at < s.start_at ? p.start_at : s.start_at, end_at: p.end_at > s.end_at ? p.end_at : s.end_at, asleep_min: Math.min(1440, p.asleep_min + s.asleep_min), core_min: add('core_min'), deep_min: add('deep_min'), rem_min: add('rem_min'), awake_min: add('awake_min'), in_bed_min: add('in_bed_min') });
    } else if (s.asleep_min > p.asleep_min) by.set(s.dedupe_key, s);
  }
  // Two uploads can each hold part of one night. Parts that don't overlap add up; otherwise the longer record wins.
  const live = "sleep.deleted_at is null and sleep.edited_at is null and sleep.source <> 'manual'";
  const apart = `(${live} and coalesce(excluded.start_at >= sleep.end_at or excluded.end_at <= sleep.start_at, false))`;
  const sum = (k) => `${k}=case when ${apart} then coalesce(sleep.${k} + excluded.${k}, sleep.${k}, excluded.${k}) else excluded.${k} end`;
  return t.query(`insert into sleep(id, owner_id, wake_date, start_at, end_at, asleep_min, core_min, deep_min, rem_min, awake_min, in_bed_min, score, nap, source, dedupe_key, batch_id)
    select x.id, $1, x.wake_date, x.start_at, x.end_at, x.asleep_min, x.core_min, x.deep_min, x.rem_min, x.awake_min, x.in_bed_min, x.score, x.nap, x.source, x.dedupe_key, $3::uuid
    from jsonb_to_recordset($2::jsonb) as x(id uuid, wake_date date, start_at timestamptz, end_at timestamptz, asleep_min int, core_min int, deep_min int, rem_min int, awake_min int, in_bed_min int, score int, nap boolean, source text, dedupe_key text)
    on conflict (owner_id, dedupe_key) do update set start_at=case when ${apart} then least(sleep.start_at, excluded.start_at) else excluded.start_at end, end_at=case when ${apart} then greatest(sleep.end_at, excluded.end_at) else excluded.end_at end,
      asleep_min=case when ${apart} then least(1440, sleep.asleep_min + excluded.asleep_min) else excluded.asleep_min end, ${['core_min', 'deep_min', 'rem_min', 'awake_min', 'in_bed_min'].map(sum).join(', ')}, score=coalesce(excluded.score, sleep.score), deleted_at=null,
      -- An import that only improves a night doesn't own it, so undoing that import leaves the night in place.
      batch_id=case when sleep.deleted_at is null and excluded.batch_id is not null then sleep.batch_id else excluded.batch_id end
      where (sleep.deleted_at is not null and $4::boolean) or (${live} and (excluded.asleep_min > sleep.asleep_min or ${apart})) returning id`,
  [owner, JSON.stringify([...by.values()]), batch, restore]);
}

export async function importBatch(ctx, owner, body) {
  const pick = (k, max) => { const v = body[k] ?? []; if (!Array.isArray(v) || v.length > max) bad(`Send at most ${max} ${k} at a time.`); return v; };
  // One bad row is left out and counted. It never blocks the rest of the file.
  let rejected = 0; let reason = null;
  const keep = (list, clean) => list.flatMap((x) => { try { return [clean(x || {})]; } catch (e) { if (!(e instanceof HttpError)) throw e; rejected += 1; reason ||= e.message; return []; } });
  const runs = keep(pick('runs', 1000), (r) => cleanRun(r));
  const measures = keep(pick('measurements', 20000), (m) => cleanMeasure(m));
  const sleep = keep(pick('sleep', 4000), (s) => cleanSleep(s));
  const total = runs.length + measures.length + sleep.length;
  if (!total && !rejected) bad('There is nothing to import.');
  if (!total) return { id: null, added: 0, skipped: 0, rejected, reason };
  const id = randomUUID();
  return ctx.db.tx(async (t) => {
    await t.query('insert into import_batches(id, owner_id, kind, label) values ($1,$2,$3,$4)', [id, owner, runs.length ? 'runs' : measures.length ? 'body' : 'sleep', text(body.label, 120) || 'File import']);
    const added = await insertRuns(t, owner, runs, id) + (await insertMeasures(t, owner, measures, id, true)).length + (await insertSleep(t, owner, sleep, id, true)).length;
    await t.query('update import_batches set added=$2, skipped=$3 where id=$1', [id, added, total - added]);
    return { id, added, skipped: total - added, rejected, reason };
  });
}
export async function undoImport(ctx, owner, id) {
  return ctx.db.tx(async (t) => {
    const b = await t.query('update import_batches set undone_at=now() where id=$1 and owner_id=$2 and undone_at is null returning id', [uuid(id), owner]);
    if (!b.length) throw new HttpError(404, 'That import was already undone.');
    for (const table of ['runs', 'measurements', 'sleep']) await t.query(`update ${table} set deleted_at=now() where owner_id=$1 and batch_id=$2 and deleted_at is null`, [owner, id]);
    return { ok: true };
  });
}

export async function findRun(ctx, owner, id) {
  const [r] = await ctx.db.query(`select ${RUN_COLS}, track, polyline, best_efforts, detail_at from runs where id=$2 and ${LIVE}`, [owner, uuid(id)]);
  if (!r) throw new HttpError(404, 'That run was not found.');
  return r;
}
export async function patchRun(ctx, owner, id, b) {
  const r = await findRun(ctx, owner, id);
  const keys = [runKey(r)];
  if (Array.isArray(b.copies)) for (const c of b.copies.slice(0, 10)) keys.push(runKey(await findRun(ctx, owner, c)));
  if (b.note !== undefined || b.kind !== undefined) {
    const kind = b.kind == null || b.kind === '' ? null : KINDS.includes(b.kind) ? b.kind : bad('Unknown run type.');
    // Written to every copy, so the note survives if one source later disappears.
    for (const k of keys) await saveNote(ctx.db, owner, k, { note: text(b.note, 4000), kind });
  }
  if (b.run) {
    if (r.source !== 'manual') bad('Only manual runs can be edited.');
    const c = cleanRun(b.run, { manual: true });
    await ctx.db.query('update runs set name=$3, sport_type=$4, indoor=$5, start_at=$6, local_date=$7, local_time=$8, distance_m=$9, moving_s=$10, elapsed_s=$11, elev_gain_m=$12, avg_hr=$13, updated_at=now() where owner_id=$1 and id=$2', [owner, r.id, c.name, c.sport_type, c.indoor, c.start_at, c.local_date, c.local_time, c.distance_m, c.moving_s, c.elapsed_s, c.elev_gain_m, c.avg_hr]);
  }
  return { ok: true };
}
export async function decidePair(ctx, owner, b) {
  if (!['same', 'different'].includes(b.decision)) bad('Choose same or different.');
  const [x, y] = [runKey(await findRun(ctx, owner, b.a)), runKey(await findRun(ctx, owner, b.b))].sort();
  if (x === y) bad('Those are the same run.');
  await ctx.db.query('insert into run_pairs(owner_id, key_a, key_b, decision) values ($1,$2,$3,$4) on conflict (owner_id, key_a, key_b) do update set decision=excluded.decision, decided_at=now()', [owner, x, y, b.decision]);
  return { ok: true };
}

const SOFT = { runs: 'runs', measurements: 'measurements', sleep: 'sleep' };
export async function softDelete(ctx, owner, kind, id, restore = false) {
  const table = SOFT[kind];
  const rows = await ctx.db.query(`update ${table} set deleted_at=${restore ? 'null' : 'now()'} where owner_id=$1 and id=$2 and deleted_at is ${restore ? 'not null' : 'null'}${table === 'runs' ? " and source <> 'strava'" : ''} returning id`, [owner, uuid(id)]);
  if (!rows.length) throw new HttpError(404, table === 'runs' ? 'That run was not found, or it lives on Strava and must be changed there.' : 'That entry was not found.');
  return { ok: true };
}
export async function correctMeasure(ctx, owner, id, b) {
  const [m] = await ctx.db.query('select type from measurements where owner_id=$1 and id=$2 and deleted_at is null', [owner, uuid(id)]);
  if (!m) throw new HttpError(404, 'That entry was not found.');
  const def = MEASURES[m.type];
  const v = b.value === null ? null : numIn(b.value, def.min, def.max, def.label, false);
  await ctx.db.query('update measurements set corrected_value=$3::double precision, corrected_at=case when $3::double precision is null then null else now() end where owner_id=$1 and id=$2', [owner, id, v]);
  return { ok: true };
}
export async function saveSleep(ctx, owner, id, b) {
  const s = cleanSleep(b, 'manual');
  const rows = await ctx.db.query('update sleep set wake_date=$3, start_at=$4, end_at=$5, asleep_min=$6, score=$7, nap=$8, edited_at=now() where owner_id=$1 and id=$2 and deleted_at is null returning id', [owner, uuid(id), s.wake_date, s.start_at, s.end_at, s.asleep_min, s.score, s.nap]);
  if (!rows.length) throw new HttpError(404, 'That entry was not found.');
  return { ok: true };
}

const GOALS = { weekly_distance: ['meters', 100, 500000], weight: ['kg', 30, 300], body_fat: ['pct', 2, 70], muscle_mass: ['kg', 10, 150], easy_pace: ['secPerM', 0.1, 1.5] };
export async function setGoal(ctx, owner, kind, b) {
  let data = null;
  if (kind === 'race') {
    if (!isIsoDate(b.date)) bad('The race date is not valid.');
    data = { name: text(b.name, 80).trim() || bad('The race needs a name.'), place: text(b.place, 80), date: b.date, distance: numIn(b.distance, 1000, 500000, 'Distance', false), goalSeconds: Math.round(numIn(b.goalSeconds, 60, 400000, 'Goal time', false)), negativeSplit: numIn(b.negativeSplit ?? 0, -0.1, 0.1, 'Split', false), startTime: b.startTime ? (/^([01]\d|2[0-3]):[0-5]\d$/.test(b.startTime) ? b.startTime : bad('The start time is not valid.')) : null };
  } else {
    const g = Object.hasOwn(GOALS, kind) ? GOALS[kind] : bad('Unknown goal.');
    if (b.value != null) data = { value: numIn(b.value, g[1], g[2], 'Goal', false), unit: g[0] };
  }
  await ctx.db.tx(async (t) => {
    await t.query('update goals set cleared_at=now() where owner_id=$1 and kind=$2 and cleared_at is null', [owner, kind]);
    if (data) await t.query('insert into goals(id, owner_id, kind, data) values ($1,$2,$3,$4)', [randomUUID(), owner, kind, JSON.stringify(data)]);
  });
  return { ok: true };
}
export async function savePrefs(ctx, owner, b) {
  const [cur] = await ctx.db.query('select data from preferences where owner_id=$1', [owner]);
  const p = mergePrefs(cur?.data); const out = structuredClone(p);
  const one = (k, allowed) => { if (b[k] !== undefined) out[k] = allowed.includes(b[k]) ? b[k] : bad(`Unknown ${k} setting.`); };
  one('units', ['imperial', 'metric']); one('tone', ['straightforward', 'playful', 'roast']); one('motion', ['auto', 'reduced']); one('theme', ['auto', 'light', 'dark']); one('includeStrava', [true, false]);
  for (const k of Object.keys(DEFAULT_PREFS.avatar)) if (b.avatar?.[k] !== undefined) out.avatar[k] = /^#[0-9a-f]{6}$/i.test(b.avatar[k]) ? b.avatar[k] : bad('That color is not valid.');
  for (const [k, lo, hi] of [['weight', 30, 300], ['bodyFat', 2, 70], ['muscle', 10, 150]]) if (b.reference?.[k] !== undefined) out.reference[k] = numIn(b.reference[k], lo, hi, 'Reference');
  for (const k of ['weight', 'sleep']) if (b.sources?.[k] !== undefined) out.sources[k] = b.sources[k] === null ? null : text(b.sources[k], 60);
  await ctx.db.query('insert into preferences(owner_id, data) values ($1,$2) on conflict (owner_id) do update set data=excluded.data, updated_at=now()', [owner, JSON.stringify(out)]);
  return out;
}

/** Owner-supplied records only. Strava rows are a temporary cache and Strava offers its own bulk export. */
export async function exportData(ctx, owner) {
  const q = (t) => ctx.db.query(t, [owner]);
  const [runs, notes, measurements, sleep, goals, prefs] = await Promise.all([
    q("select * from runs where owner_id=$1 and source <> 'strava' and deleted_at is null order by start_at"), q('select run_key, note, kind from run_notes where owner_id=$1'), q('select * from measurements where owner_id=$1 and deleted_at is null order by local_date'),
    q('select * from sleep where owner_id=$1 and deleted_at is null order by wake_date'), q('select kind, data, set_at, cleared_at from goals where owner_id=$1 order by set_at'), q('select data from preferences where owner_id=$1')]);
  const strip = (rows) => rows.map(({ owner_id: _o, batch_id: _b, dedupe_key: _d, ...r }) => r);
  return { app: 'trevs-health', version: 1, exportedAt: new Date().toISOString(), units: 'SI', note: 'Runs synced from Strava are not included. Use Strava’s bulk export for those.', runs: strip(runs), notes, measurements: strip(measurements), sleep: strip(sleep), goals, preferences: prefs[0]?.data || {} };
}
export async function eraseData(ctx, owner, scope) {
  const sets = { runs: ['runs', 'run_notes', 'run_pairs', 'celebrated'], body: ['measurements'], sleep: ['sleep'], all: ['runs', 'run_notes', 'run_pairs', 'celebrated', 'measurements', 'sleep', 'goals', 'preferences', 'ingest_tokens', 'import_batches'] };
  if (!Object.hasOwn(sets, scope)) bad('Choose what to delete.');
  await ctx.db.tx(async (t) => { for (const table of sets[scope]) await t.query(`delete from ${table} where owner_id=$1`, [owner]); });
  return { ok: true };
}
export { zonedToUtc };
