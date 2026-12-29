import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBodyCsv, parseActivitiesCsv, parseCsv } from '../shared/parse/csv.mjs';
import { parseGps } from '../shared/parse/gps.mjs';
import { parseHae } from '../shared/parse/hae.mjs';
import { normalizeMeasure } from '../shared/measures.mjs';
import { splitsFrom, halfSplit, projectRoute, decodePolyline, downsample } from '../shared/track.mjs';
import { makeTrack } from '../sandbox/seed.mjs';

test('csv: BOM, quotes, CRLF, semicolons', () => {
  assert.deepEqual(parseCsv('\uFEFFa,"b, ""c"""\r\n1,"2\n3"\r\n').rows, [['1', '2\n3']]);
  assert.equal(parseCsv('\uFEFFa,"b, ""c"""\n1,2').headers[1], 'b, "c"'); assert.deepEqual(parseCsv('a;b\n1,5;2').rows, [['1,5', '2']]);
  assert.throws(() => parseCsv('a,b\n"1,2'));
});
test('scale csv: lb, percent, blanks, unsupported columns', () => {
  const r = parseBodyCsv('Time of Measurement,Weight(lb),Body Fat(%),Muscle Mass(lb),Skeletal Muscle(%),Metabolic Age\n"01/05/2026, 06:30:00 AM",170.0,18.5,130.2,--,30\nbroken,1,2,3,4,5');
  assert.deepEqual(r.measurements.map((x) => x.type), ['weight', 'body_fat', 'muscle_mass']);
  assert.ok(Math.abs(r.measurements[0].value - 77.1107) < 1e-3); assert.equal(r.measurements[0].at, '2026-01-05T13:30:00.000Z'); assert.equal(r.measurements[1].value, 18.5);
  assert.equal(r.errors.length, 1); assert.deepEqual(r.unsupported, ['Metabolic Age']);
  assert.equal(parseBodyCsv('Date,Weight\n2026-01-05,77').needsUnit, true);
  assert.equal(parseBodyCsv('Date,Weight,Unit\n2026-01-05,77kg,x').measurements[0].value, 77);
});
test('a percent fraction is refused, not converted', () => {
  assert.ok(normalizeMeasure('body_fat', 0.21, '%').error); assert.equal(normalizeMeasure('body_fat', 21, '%').value, 21);
  assert.ok(normalizeMeasure('weight', 80, 'stone').error); assert.ok(normalizeMeasure('weight', '', 'kg').error); assert.ok(normalizeMeasure('weight', 9000, 'kg').error);
});
test('activity lists: Strava export in UTC metres, Garmin asks for units', () => {
  const s = parseActivitiesCsv('Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Elapsed Time,Moving Time,Distance,Elevation Gain\n11,"Dec 1, 2026, 2:00:00 PM",=cmd(),Run,3100,10.02,3100,3000,10021.5,50\n12,"Dec 2, 2026, 2:00:00 PM",Spin,Ride,3100,30,3100,3000,30000,50');
  assert.equal(s.runs.length, 1); assert.equal(s.skipped, 1); assert.equal(s.runs[0].distance, 10021.5); assert.equal(s.runs[0].start, '2026-12-01T14:00:00.000Z'); assert.equal(s.runs[0].avgHr, null);
  const g = 'Activity Type,Date,Title,Distance,Time,Avg HR,Avg Run Cadence,Total Ascent\nRunning,2026-12-01 06:00:00,Morning,6.2,00:55:00,--,168,120';
  assert.ok(parseActivitiesCsv(g).needsDistanceUnit);
  const r = parseActivitiesCsv(g, { distanceUnit: 'mi' }).runs[0]; assert.ok(Math.abs(r.distance - 9977.9) < 1); assert.equal(r.avgHr, null); assert.equal(r.start, '2026-12-01T13:00:00.000Z');
});
const pt = (i, x = '') => `<trkpt lat="${8 + i * 0.001}" lon="-150"><ele>${10 + i}</ele><time>2026-12-01T14:${String(i).padStart(2, '0')}:00Z</time>${x}</trkpt>`;
test('gpx: distance, rejects entities, rides and untimed files', () => {
  const gpx = (b, type = 'running') => `<?xml version="1.0"?><gpx><trk><name>&lt;b&gt;</name><type>${type}</type><trkseg>${b}</trkseg></trk></gpx>`;
  const r = parseGps(gpx([0, 1, 2, 3, 4, 5].map((i) => pt(i)).join('')), 'a.gpx');
  assert.ok(Math.abs(r.distance - 556) < 1.5); assert.equal(r.elapsed, 300); assert.equal(r.avgHr, null); assert.equal(r.track.hr, undefined);
  assert.throws(() => parseGps(`<!DOCTYPE x [<!ENTITY a "b">]>${gpx(pt(0))}`), /DOCTYPE/); assert.throws(() => parseGps(gpx(pt(0) + pt(1), 'cycling')), /not a run/);
  assert.throws(() => parseGps(gpx('<trkpt lat="1" lon="1"/><trkpt lat="1" lon="2"/>')), /no timed/); assert.throws(() => parseGps('<html/>'));
});
test('tcx: treadmill keeps device distance without GPS', () => {
  const tp = (m, d) => `<Trackpoint><Time>2026-12-01T14:0${m}:00Z</Time><DistanceMeters>${d}</DistanceMeters><HeartRateBpm><Value>150</Value></HeartRateBpm></Trackpoint>`;
  const r = parseGps(`<TrainingCenterDatabase><Activities><Activity Sport="Running"><Lap><DistanceMeters>400</DistanceMeters><Track>${tp(0, 0)}${tp(1, 200)}${tp(2, 400)}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`);
  assert.equal(r.distance, 400); assert.equal(r.indoor, true); assert.equal(r.avgHr, 150); assert.equal(r.elevGain, null);
});
test('splits come from the track and add up', () => {
  const t = makeTrack(10000, 3600, 5); const s = splitsFrom(t, 1000);
  assert.equal(s.length, 10); assert.ok(Math.abs(s.reduce((a, b) => a + b.seconds, 0) - 3600) < 1); assert.deepEqual(splitsFrom({ d: [0, 1000] }, 1000), []); assert.equal(halfSplit(null), null);
  assert.equal(downsample({ t: Array(5000).fill(0).map((_, i) => i), d: Array(5000).fill(0).map((_, i) => i) }, 100).t.at(-1), 4999);
  const p = projectRoute(t.lat, t.lng, 300, 200); t.lat.forEach((a, i) => { const [x, y] = p.at(a, t.lng[i]); assert.ok(x >= 15.9 && x <= 284.1 && y >= 15.9 && y <= 184.1); });
  assert.equal(projectRoute([null, 200], [1, 2], 10, 10), null); assert.equal(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@').lat.length, 3); assert.equal(decodePolyline('_'), null);
});
const hae = (metrics) => parseHae({ data: { metrics } });
test('health export: units, bad rows, unknown metrics', () => {
  const r = hae([{ name: 'weight_body_mass', units: 'lb', data: [{ qty: 170, date: '2026-12-01 06:30:00 -0700', source: '<b>Scale</b>' }, { qty: 'x', date: 'bad' }] }, { name: 'body_fat_percentage', units: '%', data: [{ qty: 0.2, date: '2026-12-01 06:30:00 -0700' }] }, { name: 'step_count', units: 'count', data: [] }]);
  assert.equal(r.measurements.length, 1); assert.equal(r.measurements[0].source, 'bScaleb'); assert.equal(r.errors.length, 2); assert.deepEqual(r.unsupported, ['step_count']); assert.throws(() => parseHae({}));
});
const seg = (a, b, value, source = 'Watch') => ({ startDate: a, endDate: b, value, qty: 1, source });
test('sleep: crosses midnight, merges overlaps, keeps naps apart', () => {
  const r = hae([{ name: 'sleep_analysis', units: 'hr', data: [seg('2026-12-01 23:00:00 -0700', '2026-12-02 03:00:00 -0700', 'Core'), seg('2026-12-02 02:00:00 -0700', '2026-12-02 06:00:00 -0700', 'Deep'), seg('2026-12-01 22:45:00 -0700', '2026-12-02 06:10:00 -0700', 'In Bed'), seg('2026-12-02 13:00:00 -0700', '2026-12-02 13:30:00 -0700', 'Asleep')] }]).sleep;
  assert.equal(r.length, 2); assert.equal(r[0].wakeDate, '2026-12-02'); assert.equal(r[0].asleepMin, 420); assert.equal(r[0].nap, false); assert.equal(r[1].nap, true);
  const d = hae([{ name: 'sleep_analysis', units: 'hr', data: [{ date: '2026-12-02 00:00:00 -0700', totalSleep: 7, asleep: 0, core: 4, deep: 1, rem: 2, sleepStart: '2026-12-01 22:50:00 -0700', sleepEnd: '2026-12-02 06:10:00 -0700', source: 'W' }] }]).sleep[0];
  assert.equal(d.asleepMin, 420); assert.equal(d.score, null, 'a missing score is never made up');
});
