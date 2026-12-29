import test from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../shared/units.mjs';
import * as D from '../shared/dates.mjs';
import * as A from '../shared/analytics.mjs';
import { bodyNow } from '../shared/facts.mjs';
import { LINES, pickRoast, roastFacts } from '../shared/roasts.mjs';
import { parsePhone } from '../shared/phone.mjs';
import * as V from '../shared/avatar.mjs';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);
let id = 0;
const run = (date, km, extra = {}) => { const s = D.zonedToUtc(date, extra.time || '07:00:00'); return { id: String(id++), name: 'Loop', time: '07:00', date, start: s, distance: km * 1000, moving: km * 360, elapsed: km * 365, kind: null, ...extra }; };

test('units convert and round only for display', () => {
  near(U.MARATHON_M / U.M_PER_MI, 26.2188, 1e-4);
  near(U.lbToKg(200), 90.718474); near(U.kgToLb(U.lbToKg(151.3)), 151.3);
  assert.equal(U.fmtPace(14399 / 42195, 'imperial'), '9:09/mi');
  assert.equal(U.fmtPace(14399 / 42195, 'metric'), '5:41/km');
  assert.equal(U.fmtDuration(14399), '3:59:59'); assert.equal(U.fmtDuration(59.7), '1:00');
  assert.equal(U.fmtDist(null, 'imperial'), '–'); assert.equal(U.fmtSigned(-0.04), '0.0'); assert.equal(U.fmtSigned(-0.6), '−0.6');
  assert.equal(U.parseDuration('3:59:59'), 14399); assert.equal(U.parseDuration('52:10'), 3130); assert.equal(U.parseDuration('1:75:00'), null); assert.equal(U.parseDuration('abc'), null);
});

test('calendar days ignore DST', () => {
  assert.equal(D.daysBetween('2027-03-13', '2027-03-15'), 2);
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
});

const DAYS = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [D.addDays('2026-12-29', -i), { weight: i < 7 ? 80 : 82, fat: 20, sleep: 420 }]));
test('body numbers: averages, change, start and stale readings', () => {
  const b = bodyNow(DAYS, '2026-12-29'); near(b.weight, 80); near(b.month, -2); near(b.start, 82); assert.equal(b.sleep.value, 420); assert.equal(b.fat, 20);
  const old = bodyNow(DAYS, '2027-02-01'); assert.equal(old.weight, null); assert.equal(old.month, null); assert.equal(old.sleep, null); assert.equal(old.weighed, '2026-12-29');
  assert.equal(A.changeOver([{ date: '2026-12-29', value: 80 }], '2026-12-29').ok, false); assert.equal(bodyNow({}, '2026-12-29').weight, null);
});

const RACE = { name: 'Ogden Marathon', date: '2027-05-15', distance: 42195, goalSeconds: 14399 };
const facts = (runs, days = {}, today = '2026-12-29') => roastFacts({ runs, days, race: RACE, today });
test('every roast can be told, reads cleanly and never guesses', () => {
  const all = [facts([]), facts([run('2026-12-28', 4, { moving: 4 * 420, elapsed: 4 * 420 + 400, hr: 160, climb: 150, time: '06:00:00' }), run('2026-12-20', 25)], DAYS), facts([run('2026-12-10', 12, { moving: 12 * 330, indoor: true, time: '21:00:00' })], Object.fromEntries(Object.entries(DAYS).map(([d, x]) => [d, { ...x, weight: 162 - x.weight, sleep: 300 }]))),
    facts([run('2026-12-28', 8), run('2026-12-20', 5)], Object.fromEntries(Object.entries(DAYS).map(([d, x]) => [d, { ...x, weight: 80, sleep: 500 }]))), facts([run('2026-12-28', 8), run('2026-12-17', 25)], DAYS, '2026-12-29'), facts([run('2026-12-28', 5), run('2026-12-20', 9)], { '2026-12-01': { weight: 80 } })];
  const told = new Set();
  for (const f of all) LINES.forEach(([needs, line], i) => { if (!needs.split(' ').filter(Boolean).every((k) => { assert.ok(k in f, `unknown fact ${k}`); return f[k] != null; })) return; const t = line(f); told.add(i); assert.ok(!/undefined|null|NaN|–|\[object/.test(t), t); assert.ok(t.length < 190, t); });
  assert.deepEqual(LINES.map((l, i) => (told.has(i) ? null : l[0])).filter((x) => x !== null), [], 'lines nothing can trigger');
  assert.ok(!LINES.some(([, l]) => /\bhips?\b|injur|starv|\bdiet|\bkill/i.test(l.toString())));
});
test('roasts do not repeat until all that fit are used up', () => {
  const f = facts([run('2026-12-28', 8)], DAYS); const fit = LINES.filter(([n]) => n.split(' ').filter(Boolean).every((k) => f[k] != null)).length; const told = [];
  for (let i = 0; i < fit; i += 1) told.push(pickRoast(f, told).id);
  assert.equal(new Set(told).size, fit); assert.ok(fit > 40, `${fit} fit an ordinary day`);
  const again = pickRoast(f, told).id; assert.ok(told.indexOf(again) < fit / 2, 'the oldest come back first');
});

test('phone: matching lists, one line per sample, and any date style', () => {
  const r = parsePhone(['[weight dates]', '2026-12-28T06:30:00-07:00', 'Dec 29, 2026 at 6:31\u202fAM', '[weight lb]', '180.4', '181 lb', '[fat dates]', '2026-12-28T06:30:00-07:00', '[fat]', '0.185', '[sleep starts]', '2026-12-28T22:30:00-07:00', '2026-12-29T01:00:00-07:00', '[sleep ends]', '2026-12-29T01:00:00-07:00', '2026-12-29T06:00:00-07:00', '[sleep stages]', 'Core', 'REM'].join('\r\n'));
  near(r.days['2026-12-28'].weight, 81.83); near(r.days['2026-12-29'].weight, 82.1, 0.01); near(r.days['2026-12-28'].fat, 18.5); assert.equal(r.days['2026-12-29'].sleep, 450); assert.equal(r.days['2026-12-29'].rem, 300); assert.equal(r.skipped, 0);
  const l = parsePhone('[weight]\n12/29/26, 6:30 AM | 80 kg\n12/29/26, 9:00 PM | 90 kg\n[weight]\n12/29/26, 1:00 AM | 85 kg\n'); assert.equal(l.days['2026-12-29'].weight, 80, 'the first morning reading wins');
});
test('phone: bad input is reported, never guessed', () => {
  const r = parsePhone('[weight dates]\n2026-12-28\n2026-12-29\n[weight lb]\n180\n[fat]\n2026-12-29 | 99\n2026-12-29 | x\nhello'); assert.deepEqual(r.days, {}); assert.equal(r.skipped, 4); assert.ok(r.problems.some((p) => /different lengths/.test(p)));
  assert.equal(parsePhone('[weight]\n2026-12-29 | 180').skipped, 1, 'no unit, no weight'); assert.deepEqual(parsePhone('').days, {});
});
test('phone: two devices on one night are merged, not added', () => {
  const line = (a, b, v) => `2026-12-${a}:00-07:00 | 2026-12-${b}:00-07:00 | ${v}`;
  const r = parsePhone(['[sleep]', line('28T22:00', '29T05:00', 'Asleep'), line('28T22:10', '29T05:10', 'Core'), line('28T21:30', '29T06:00', 'In Bed'), line('29T13:00', '29T13:30', 'Core')].join('\n')); assert.equal(r.days['2026-12-29'].sleep, 430);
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
      near(Math.hypot(l.knee[0] - l.hip[0], l.knee[1] - l.hip[1]), V.RIG.thigh, 0.01); near(Math.hypot(l.knee[0] - l.ankle[0], l.knee[1] - l.ankle[1]), V.RIG.shin, 0.01);
      if (l.planted) near(l.ankle[1] + V.RIG.ankle * Math.cos(l.tilt) + Math.sin(l.tilt) * (l.tilt > 0 ? V.TOE : V.HEEL), V.RIG.ground, 0.01, 'the shoe stays on the ground');
      else assert.ok(l.ankle[1] + V.RIG.ankle * Math.cos(l.tilt) + Math.max(V.TOE * Math.sin(l.tilt), V.HEEL * Math.sin(l.tilt)) <= V.RIG.ground + 0.5, `foot through the road at ${i}`);
    }
    assert.ok(!(p.near.planted && p.far.planted), 'running has no double support');
  }
  const x = [0, 0.1, 0.2].map((p) => V.footPath(p).x); near(x[0] - x[1], x[1] - x[2], 1e-9);
  let was = V.pose('jog', 0); for (let i = 1; i <= 400; i += 1) { const p = V.pose('jog', i / 400); for (const k of ['near', 'far']) assert.ok(Math.hypot(p[k].ankle[0] - was[k].ankle[0], p[k].ankle[1] - was[k].ankle[1]) < 2.2, `no jump at ${i}`); was = p; }
  const mid = V.solve(V.mix(V.controls('stand', 0, 0), V.controls('jog', 0.3, 0), 0.5)); near(Math.hypot(mid.near.knee[0] - mid.near.hip[0], mid.near.knee[1] - mid.near.hip[1]), V.RIG.thigh, 0.01); assert.ok(V.solve(V.cheer(V.controls('stand', 0, 0), 1, 0)).nearArm.hand[1] < V.pose('stand', 0, 0).head[1], 'hands go above the head');
});
