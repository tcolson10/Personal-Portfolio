import test from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../shared/units.mjs';
import * as D from '../shared/dates.mjs';
import { buildSplits, keyCheckpoints, racePhase } from '../shared/plan.mjs';
import * as A from '../shared/analytics.mjs';
import { coachVerdict } from '../shared/coach.mjs';
import { allLines, linesFor, pickLine, situation, TONES } from '../shared/humor.mjs';
import { compareRuns } from '../shared/dedupe.mjs';
import * as V from '../shared/avatar.mjs';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);
const race = { date: '2027-05-15', distance: 42195 };
let id = 0;
const run = (date, km, extra = {}) => { const s = D.zonedToUtc(date, extra.time || '07:00:00'); return { id: String(id++), sportType: 'Run', date, start: s, distance: km * 1000, moving: km * 360, elapsed: km * 365, kind: null, ...extra }; };

test('units convert and round only for display', () => {
  near(U.MARATHON_M / U.M_PER_MI, 26.2188, 1e-4);
  near(U.lbToKg(200), 90.718474); near(U.kgToLb(U.lbToKg(151.3)), 151.3);
  assert.equal(U.fmtPace(14399 / 42195, 'imperial'), '9:09/mi');
  assert.equal(U.fmtPace(14399 / 42195, 'metric'), '5:41/km');
  assert.equal(U.fmtDuration(14399), '3:59:59'); assert.equal(U.fmtDuration(59.7), '1:00');
  assert.equal(U.fmtDist(null, 'imperial'), '–'); assert.equal(U.fmtSigned(-0.04), '0.0'); assert.equal(U.fmtSigned(-0.6), '−0.6');
  assert.equal(U.parseDuration('3:59:59'), 14399); assert.equal(U.parseDuration('52:10'), 3130); assert.equal(U.parseDuration('1:75:00'), null); assert.equal(U.parseDuration('abc'), null);
});

test('splits reconcile exactly with 3:59:59', () => {
  for (const step of [U.M_PER_MI, 1000, 5000]) for (const negativeSplit of [0, 0.02, -0.03]) {
    const rows = buildSplits({ goalSeconds: 14399, negativeSplit, step });
    assert.equal(rows.at(-1).cumulative, 14399);
    assert.equal(rows.reduce((s, r) => s + r.segment, 0), 14399);
    near(rows.reduce((s, r) => s + r.length, 0), 42195);
    assert.ok(rows.every((r) => r.segment > 0));
  }
  const miles = buildSplits({ goalSeconds: 14399, step: U.M_PER_MI });
  assert.equal(miles.length, 27); assert.ok(miles[26].partial); near(miles[26].length / U.M_PER_MI, 0.2188, 1e-4);
  const k = keyCheckpoints({ goalSeconds: 14399, negativeSplit: 0.02 });
  assert.equal(k.at(-1).cumulative, 14399);
  assert.equal(k.find((x) => x.label === 'Halfway').cumulative, Math.round(7199.5 * 1.02));
  assert.deepEqual(k.map((x) => x.label), ['5K', '10K', 'Halfway', '30K', '20 miles', 'Finish']);
});

test('calendar days ignore DST and race phases switch', () => {
  assert.equal(D.daysBetween('2027-03-13', '2027-03-15'), 2);
  assert.deepEqual(racePhase('2027-05-15', '2027-05-14'), { days: 1, phase: 'before' });
  assert.equal(racePhase('2027-05-15', '2027-05-15').phase, 'raceday'); assert.equal(racePhase('2027-05-15', '2027-05-16').phase, 'after');
  assert.equal(D.localDate('2027-05-15T05:59:00Z'), '2027-05-14'); assert.equal(D.localDate('2027-05-15T06:00:00Z'), '2027-05-15');
  assert.equal(D.zonedToUtc('2027-01-10', '06:00'), '2027-01-10T13:00:00.000Z'); assert.equal(D.zonedToUtc('2027-06-10', '06:00'), '2027-06-10T12:00:00.000Z');
  assert.equal(D.zonedToUtc('2027-03-14', '02:30'), '2027-03-14T09:30:00.000Z');
  assert.equal(D.localParts(D.zonedToUtc('2026-11-01', '01:30')).time, '01:30:00');
  assert.equal(D.weekStart('2026-12-27'), '2026-12-21'); assert.equal(D.weekStart('2026-12-28'), '2026-12-28');
});

test('timestamps parse from every export style', () => {
  assert.equal(D.parseTimestamp('2024-02-06 14:30:00 -0800').instant, '2024-02-06T22:30:00.000Z');
  assert.equal(D.parseTimestamp('2024-02-06 14:30:00 -0800').date, '2024-02-06');
  assert.equal(D.parseTimestamp('01/09/2026, 6:05:00 PM').time, '18:05:00'); assert.equal(D.parseTimestamp('12/01/2026 12:10 AM').time, '00:10:00');
  assert.equal(D.parseTimestamp('Dec 28, 2026, 1:35:12 AM', 'UTC').instant, '2026-12-28T01:35:12.000Z');
  assert.equal(D.parseTimestamp('2026-02-30'), null); assert.equal(D.parseTimestamp('nope'), null);
});

test('weeks run Monday to Sunday and unknown history is not zero', () => {
  const runs = [run('2026-12-20', 10), run('2026-12-21', 5), run('2026-12-27', 6), run('2026-12-27', 4, { time: '17:00:00' })];
  const w = A.weekly(runs, '2026-12-29', 5);
  assert.deepEqual(w.map((x) => x.distance), [0, 0, 10000, 15000, 0]); assert.deepEqual(w.map((x) => x.known), [false, false, true, true, true]);
  assert.equal(w[3].count, 3); assert.equal(A.rolling(runs, '2026-12-27', 7).distance, 15000); assert.equal(A.rolling([], '2026-12-27', 7).count, 0);
  assert.equal(A.monthly(runs, '2026-12-29', 2)[1].distance, 25000);
  assert.ok(!A.isRun({ sportType: 'Ride' }) && A.isRun({ sportType: 'TrailRun' }));
});

const m = (date, value, time = '07:00:00', type = 'weight') => ({ type, date, time, at: D.zonedToUtc(date, time), value, source: 'x' });
test('daily rule, averages and percentage points', () => {
  const s = A.dailySeries([m('2026-12-01', 81, '19:00:00'), m('2026-12-01', 80, '07:10:00'), m('2026-12-01', 80.5, '01:00:00'), m('2026-12-02', 82, '20:00:00')], 'weight');
  assert.deepEqual(s.map((x) => [x.value, x.readings]), [[80, 3], [82, 1]]);
  assert.equal(A.changeOver([{ date: '2026-12-29', value: 80 }], '2026-12-29').ok, false);
  const days = [0, 1, 2, 28, 29, 30].map((d) => ({ date: D.addDays('2026-12-29', -d), value: d < 7 ? 19 : 21 }));
  near(A.changeOver(days, '2026-12-29').delta, -2);
});

test('a run never pairs with a later weigh-in', () => {
  const r = run('2026-12-10', 8);
  assert.equal(A.weightVsPace([r], [m('2026-12-10', 80, '09:00:00')]).pairs.length, 0);
  assert.equal(A.weightVsPace([r], [m('2026-12-10', 80, '06:00:00')]).pairs.length, 1);
  assert.equal(A.weightVsPace([r], [m('2026-12-05', 80)]).pairs.length, 0);
  const runs = Array.from({ length: 14 }, (_, i) => run(D.addDays('2026-11-01', i), 8));
  const same = A.weightVsPace(runs, runs.map((x) => m(x.date, 80, '06:00:00')));
  assert.equal(same.enough, false, 'repeated values are suppressed'); assert.equal(same.stats, null);
  const sl = A.sleepVsPace([r], [{ wakeDate: '2026-12-10', asleepMin: 400, endAt: D.zonedToUtc('2026-12-10', '08:00') }]);
  assert.equal(sl.pairs.length, 0);
});

test('sleep sources never add up, and naps stay apart', () => {
  const n = A.nightly([{ wakeDate: '2026-12-01', asleepMin: 420, source: 'a' }, { wakeDate: '2026-12-01', asleepMin: 400, source: 'b' }, { wakeDate: '2026-12-01', asleepMin: 30, source: 'a', nap: true }], 'b');
  assert.equal(n[0].asleepMin, 400); assert.equal(n[0].napMin, 30); assert.equal(n[0].alternatives, 1);
});

const today = '2026-12-29'; const now = '2026-12-29T18:00:00Z';
const verdict = (runs, x = {}) => coachVerdict({ runs, race, goalSeconds: 14399, today, now, ...x });
const block = (weeks, perWeek, km, longKm, end = today) => Array.from({ length: weeks }, (_, w) => [...Array.from({ length: perWeek - 1 }, (_, i) => run(D.addDays(end, -(w * 7 + i * 2 + 1)), km)), run(D.addDays(end, -(w * 7 + 6)), longKm)]).flat();

test('coach: empty, thin, stale and no invented prediction', () => {
  assert.equal(verdict([]).status, 'empty'); assert.equal(verdict([run('2026-12-28', 5)]).status, 'thin');
  assert.equal(verdict(block(10, 4, 8, 20), { sync: { connected: true, lastSuccess: '2026-12-20T00:00:00Z' } }).status, 'stale');
  assert.equal(verdict(block(10, 4, 8, 20)).projection, null);
});
test('coach: a fast 5K does not buy endurance', () => {
  const v = verdict([...block(10, 2, 4, 6), run('2026-12-20', 5, { kind: 'race', moving: 1200, elapsed: 1200 })]);
  assert.equal(v.status, 'speed-only'); assert.equal(v.projection, null); assert.ok(v.missing.some((x) => /10K/.test(x)));
});
test('coach: easy pace is not read as a failed time trial', () => {
  const slow = block(10, 4, 9, 20).map((r) => ({ ...r, moving: r.distance * 0.5 }));
  assert.equal(verdict(slow).evidence.speed.state, 'missing'); assert.equal(verdict(slow).status, 'on-track');
});
test('coach: the taper is not punished, and full evidence projects a range', () => {
  const t = '2027-05-08';
  const runs = [...block(12, 5, 10, 29, '2027-04-24'), run('2027-04-10', 21.0975, { kind: 'race', moving: 6300, elapsed: 6300 })];
  const v = verdict(runs, { today: t, now: `${t}T18:00:00Z` });
  assert.ok(v.taper); assert.equal(v.evidence.volume.state, 'yes'); assert.equal(v.status, 'supported');
  assert.ok(v.projection.fast < v.projection.slow); near(v.projection.fast, 6300 * 2 ** 1.06, 1);
  assert.equal(verdict(runs, { today: '2027-05-15', now: '2027-05-15T12:00:00Z' }).status, 'raceday'); assert.equal(verdict(runs, { today: '2027-05-20', now: '2027-05-20T12:00:00Z' }).status, 'after');
});
test('humor fits the facts and stays off the body', () => {
  assert.equal(situation(verdict([]), {}), 'empty');
  assert.equal(situation(verdict(block(10, 4, 8, 20), { sync: { connected: true, lastSuccess: null } }), { daysSinceRun: 20 }), 'stale', 'an outage is never teased as laziness');
  for (const tone of TONES) { const l = linesFor('building', tone); assert.equal(new Set(l.map((_, i) => pickLine('building', tone, i))).size, l.length); }
  assert.ok(!allLines().some((l) => /\b(fat|weigh|skinny|heavy|belly|damn|hell|shit)/i.test(l)));
});

test('duplicates merge conservatively', () => {
  const a = run('2026-12-10', 10); const s = Date.parse(a.start); const at = (min) => new Date(s + min * 60000).toISOString();
  assert.equal(compareRuns(a, { ...a, start: at(1), distance: 10080 }), 'same');
  assert.equal(compareRuns(a, { ...a, start: at(600) }), null, 'two runs on one day both count');
  assert.equal(compareRuns(a, { ...a, start: at(10) }), 'review');
  assert.equal(compareRuns({ ...a, externalId: '9' }, { ...a, start: at(900), externalId: '9' }), 'same');
});

test('avatar stays connected and bounded at every extreme', () => {
  const ref = { weight: 80, bodyFat: 20, muscle: 60 };
  const n = V.bodyShape({}, ref); const heavy = V.bodyShape({ weight: 100 }, ref); const strong = V.bodyShape({ weight: 80, muscle: 70 }, ref); const lean = V.bodyShape({ weight: 80, bodyFat: 10 }, ref);
  assert.ok(heavy.waist > n.waist); assert.ok(heavy.waist / n.waist > heavy.upperArm / n.upperArm, 'weight alone is not muscle');
  assert.ok(strong.upperArm > n.upperArm * 1.1); assert.equal(strong.waist, n.waist); assert.ok(lean.waist < n.waist); assert.deepEqual(V.bodyShape({ weight: 90 }, {}), n);
  for (const b of [{ weight: 1 }, { weight: 9999, bodyFat: 90, muscle: 999 }, { bodyFat: 0, weight: 40, muscle: 5 }]) for (const v of Object.values(V.bodyShape(b, ref))) assert.ok(v > 0.4 && v < 45);
  for (let i = 0; i < 200; i += 1) {
    const p = V.pose('jog', i / 200);
    for (const l of [p.near, p.far]) {
      near(Math.hypot(l.knee[0] - p.hip[0], l.knee[1] - p.hip[1]), V.RIG.thigh, 0.01); near(Math.hypot(l.knee[0] - l.ankle[0], l.knee[1] - l.ankle[1]), V.RIG.shin, 0.01);
      if (l.planted) near(l.ankle[1] + V.RIG.ankle + Math.sin(Math.abs(l.tilt)) * (l.tilt > 0 ? V.TOE : V.HEEL), V.RIG.ground, 0.6);
    }
    assert.ok(!(p.near.planted && p.far.planted), 'running has no double support');
  }
  const x = [0, 0.1, 0.2].map((p) => V.footPath(p).x); near(x[0] - x[1], x[1] - x[2], 1e-9);
});
