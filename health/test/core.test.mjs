import test from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../shared/units.mjs';
import * as D from '../shared/dates.mjs';
import { bodyMonths, runMonths, sortRuns } from '../shared/history.mjs';
import { describe, fillIn } from '../shared/scale.mjs';
import { fullMoon, wolfNight } from '../shared/moon.mjs';
import * as E from '../shared/eggs.mjs';
import * as A from '../shared/analytics.mjs';
import { bodyNow } from '../shared/facts.mjs';
import { HECKLES, heckle, LINES, pickRoast, roastFacts } from '../shared/roasts.mjs';
import { parsePhone } from '../shared/phone.mjs';
import { build, COACH, drawFallen, drawLogo, drawRunner, drawTrev, FRIENDS } from '../shared/trev.mjs';
import { drawCoach } from '../shared/coach.mjs';
import * as G from '../shared/game.mjs';
import { bigStep, stampBigfoot } from '../shared/scenes.mjs';
import { PLACES } from '../shared/places.mjs';
import { buildWorld, climb, DAY, drawMap, drawName, drawWorld, finishAt, NIGHT, PLACE_LENGTH } from '../shared/world.mjs';
import { ink, Pixels } from '../shared/pixels.mjs';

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

const DAYS = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [D.addDays('2026-12-29', -i), { weight: i < 7 ? 80 : 82, fat: 20, age: 36, muscle: 60, steps: i % 2 ? 4000 : 9000 }]));
test('body numbers: averages, change, start and stale readings', () => {
  const b = bodyNow(DAYS, '2026-12-29'); near(b.weight, 80); near(b.month, -2); near(b.start, 82); assert.equal(b.fat, 20);
  const old = bodyNow(DAYS, '2027-02-01'); assert.equal(old.weight, null); assert.equal(old.month, null); assert.equal(old.weighed, '2026-12-29');
  assert.equal(A.changeOver([{ date: '2026-12-29', value: 80 }], '2026-12-29').ok, false); assert.equal(bodyNow({}, '2026-12-29').weight, null);
});

const RACE = { name: 'Ogden Marathon', date: '2027-05-15', distance: 42195, goalSeconds: 14399 };
const facts = (runs, days = {}, today = '2026-12-29') => roastFacts({ runs, days, race: RACE, today });
test('every roast can be told, reads cleanly and never guesses', () => {
  const all = [facts([]), facts([run('2026-12-28', 4, { moving: 4 * 420, elapsed: 4 * 420 + 400, hr: 160, climb: 150, time: '06:00:00' }), run('2026-12-20', 25)], DAYS), facts([run('2026-12-10', 12, { moving: 12 * 330, indoor: true, time: '21:00:00' })], Object.fromEntries(Object.entries(DAYS).map(([d, x]) => [d, { ...x, weight: 162 - x.weight }]))),
    facts([run('2026-12-28', 8), run('2026-12-20', 5)], Object.fromEntries(Object.entries(DAYS).map(([d, x]) => [d, { ...x, weight: 80 }]))), facts([run('2026-12-28', 8), run('2026-12-17', 25)], DAYS, '2026-12-29'), facts([run('2026-12-28', 5), run('2026-12-20', 9)], { '2026-12-01': { weight: 80 } }), facts([run('2026-12-28', 8)], Object.fromEntries(Object.entries(DAYS).map(([d, x]) => [d, { weight: 162 - x.weight }])))];
  const told = new Set();
  for (const f of all) LINES.forEach(([needs, line], i) => { if (!needs.split(' ').filter(Boolean).every((k) => { assert.ok(k in f, `unknown fact ${k}`); return f[k] != null; })) return; const t = line(f); told.add(i); assert.ok(!/undefined|null|NaN|–|\[object/.test(t), t); assert.ok(t.length <= 115, t); });
  assert.deepEqual(LINES.map((l, i) => (told.has(i) ? null : l[0])).filter((x) => x !== null), [], 'lines nothing can trigger');
  assert.ok(!LINES.some(([, l]) => /\bhips?\b|injur|starv|\bdiet|\bkill/i.test(l.toString())));
});
test('Coach swears rarely, and only damn or hell', () => {
  const said = [...LINES.map(([, line]) => line.toString()), ...Object.values(HECKLES).flat()]; assert.ok(!said.some((s) => /\b(shit\w*|ass|asses|asshole|bitch\w*|bastard\w*|crap\w*|piss\w*|f+u+c+k\w*)\b/i.test(s))); const n = said.filter((s) => /\b(damn|hell)\b/i.test(s)).length; assert.ok(n > 3 && n < LINES.length / 8, `${n} of ${LINES.length}`);
});
test('roasts do not repeat until all that fit are used up', () => {
  const f = facts([run('2026-12-28', 8)], DAYS); const fit = LINES.filter(([n]) => n.split(' ').filter(Boolean).every((k) => f[k] != null)).length; const told = [];
  for (let i = 0; i < fit; i += 1) told.push(pickRoast(f, told).id);
  assert.equal(new Set(told).size, fit); assert.ok(fit > 40, `${fit} fit an ordinary day`);
  const again = pickRoast(f, told).id; assert.ok(told.indexOf(again) < fit / 2, 'the oldest come back first');
});

test('phone: matching lists, one line per sample, and any date style', () => {
  const r = parsePhone(['[weight dates]', '2026-12-28T06:30:00-07:00', 'Dec 29, 2026 at 6:31\u202fAM', '[weight lb]', '180.4', '181 lb', '[fat dates]', '2026-12-28T06:30:00-07:00', '[fat]', '0.185', '[sleep starts]', '2026-12-28T22:30:00-07:00', '2026-12-29T01:00:00-07:00', '[sleep ends]', '2026-12-29T01:00:00-07:00', '2026-12-29T06:00:00-07:00', '[sleep stages]', 'Core', 'REM'].join('\r\n'));
  near(r.days['2026-12-28'].weight, 81.83); near(r.days['2026-12-29'].weight, 82.1, 0.01); near(r.days['2026-12-28'].fat, 18.5); assert.deepEqual(Object.keys(r.days['2026-12-29']), ['weight'], 'an old Shortcut still sends sleep, and it is dropped'); assert.equal(r.skipped, 0);
  const l = parsePhone('[weight]\n12/29/26, 6:30 AM | 80 kg\n12/29/26, 9:00 PM | 90 kg\n[weight]\n12/29/26, 1:00 AM | 85 kg\n'); assert.equal(l.days['2026-12-29'].weight, 80, 'the first morning reading wins');
});
test('phone: bad input is reported, never guessed', () => {
  const r = parsePhone('[weight dates]\n2026-12-28\n2026-12-29\n[weight lb]\n180\n[fat]\n2026-12-29 | 99\n2026-12-29 | x\nhello'); assert.deepEqual(r.days, {}); assert.equal(r.skipped, 4); assert.ok(r.problems.some((p) => /different lengths/.test(p)));
  assert.equal(parsePhone('[weight]\n2026-12-29 | 180').skipped, 1, 'no unit, no weight'); assert.deepEqual(parsePhone('').days, {});
});

test('the longest-run plan rises to 20 miles and stops', () => { near(A.plannedLongRun(300) / U.M_PER_MI, 6); near(A.plannedLongRun(21) / U.M_PER_MI, 20); near(A.plannedLongRun(-5) / U.M_PER_MI, 20); assert.ok(A.plannedLongRun(100) > A.plannedLongRun(101)); });
test('every sprite draws inside its frame, and the belly follows the numbers', () => {
  const at = (bodyFat, lean = 62) => build({ bodyFat, lean, weight: lean / (1 - bodyFat / 100), bmi: lean / (1 - bodyFat / 100) / 3.2 });
  assert.equal(at(12).belly, 0); assert.ok(at(30).belly > 6); assert.ok(at(12).cut >= 0.555 && at(12.5).cut < 0.554, 'abs at 12%, not before'); assert.equal(at(20).cut, 0); assert.ok(at(20, 80).muscle > at(20, 66).muscle + 0.3); assert.ok(at(90).belly <= 12); assert.equal(build().muscle, 0.2);
  assert.ok(Math.abs(build({ weight: 110, bodyFat: 12, lean: 96.8, bmi: 32 }).belly) < 0.01, 'heavy and lean is not fat'); assert.equal(describe({ bodyFat: 9, size: 23 }).fat, 'Shredded'); assert.deepEqual(describe({ bodyFat: null, size: null }), { fat: null, muscle: null });
  const inside = (p, sides) => { let n = 0; for (let i = 0; i < p.d.length; i += 1) if (p.d[i]) { n += 1; const x = i % p.w; if (sides) assert.ok(x > 0 && x < p.w - 1 && i >= p.w && i < p.d.length - p.w, `touches the frame at ${x}`); } assert.ok(n > 500); };
  for (const mode of ['run', 'stand', 'flex', 'jump']) for (const belly of [-2, 0, 6]) for (const mood of ['', 'happy', 'sad']) for (let frame = 0; frame < 12; frame += 1) inside(drawTrev({ mode, belly, mood, frame, air: frame / 11, squash: mode === 'stand' ? frame / 11 : 0, blink: frame === 3 }), true);
  for (const who of [...FRIENDS, COACH]) for (const mood of ['', 'smile']) for (let frame = 0; frame < 12; frame += 1) inside(drawRunner(who, { mode: 'run', mood, frame }), true);
  for (let k = 0.1; k < 1; k += 0.2) { inside(drawTrev({ mode: 'run', punch: k })); inside(drawTrev({ mode: 'jump', punch: k })); } for (const who of FRIENDS) { const { p, floor } = drawFallen(who); assert.ok(floor > 20 && floor < p.h); }
  const logo = drawLogo(); assert.equal(logo.d[0], 0, 'the logo has no background'); assert.ok(drawLogo({ tile: '#fdf0da' }).d.every(Boolean));
  for (const pose of ['rest', 'point', 'palm', 'peek', 'clip']) for (const mouth of [0, 1, 2]) inside(drawCoach({ pose, mouth, glint: 5 }));
  const p = new Pixels(97, 140); drawWorld(p, buildWorld(DAY), 12345, 3); assert.ok(p.d.every(Boolean), 'no holes in the scenery'); assert.ok(drawMap(90, 100, DAY, 0.4).d.every(Boolean)); assert.ok(climb(0) < climb(0.5) && climb(0.5) < climb(1) && climb(1) <= 1.01);
});
const play = (g, seconds, each = () => {}) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) { each(g); G.tick(g, 1 / 60, 280); seen.push(...g.events.splice(0)); } return seen; };
test('game: holding a key changes speed, and letting go returns to a jog', () => {
  const far = (way) => { const g = G.newGame(40, () => 0.99); if (way) G.hold(g, way, true); const from = g.x; play(g, 4); return g.x - from; }; const jog = far(); assert.ok(far('fast') > jog * 1.5); assert.ok(far('slow') < jog * 0.6);
  const g = G.newGame(40, () => 0.99); G.hold(g, 'fast', true); play(g, 2); assert.ok(g.pace > 1.6); G.hold(g, 'fast', false); play(g, 0.4); assert.ok(g.pace < 1.05, 'slows the moment he lets go'); const tap = G.newGame(40, () => 0.99); G.hold(tap, 'fast', true); play(tap, 0.05); G.hold(tap, 'fast', false); play(tap, 0.3); assert.ok(tap.pace < 1.05, 'a tap is only a tap'); G.hold(tap, 'slow', true); G.hold(tap, 'fast', true); play(tap, 1); assert.ok(tap.pace > 1.5); G.hold(tap, 'fast', false); play(tap, 1); assert.ok(tap.pace < 0.7);
});
test('game: a punch flattens a friend in reach and nobody else', () => {
  const g = G.newGame(40, () => 0.99); G.punch(g); assert.deepEqual(play(g, 1), [], 'nobody there'); const seen = play(g, 120, () => { if (g.friend && !g.friend.fell && !g.friend.cross && Math.abs(g.friend.x - 140 - 18) < 10) G.punch(g); }); assert.ok(seen.filter((e) => e === 'punch').length >= 2);
  const b = G.newGame(40, () => 0.99); play(b, 1); G.hold(b, 'slow', true); assert.ok(play(b, 45).includes('passed'), 'dawdling gets him passed');
});
test('game: there is one finish line, at the end, and jumping catches snacks', () => {
  const g = G.newGame(40, () => 0.99); const lap = (PLACE_LENGTH * PLACES.length) / 68; assert.equal(play(g, lap).filter((e) => e === 'finish').length, 1); assert.equal(PLACES.filter((v) => v.finish).length, 1); assert.ok(PLACES.at(-1).finish, 'and it is at the end'); assert.equal(finishAt(280, 2000), null);
  const j = G.newGame(40, () => 0.99); assert.ok(play(j, 30, () => { if (j.snack && j.snack.x < 160) G.jump(j); }).includes('snack'));
});
test('every place paints the whole screen, day and night, and every sign and name can be spelled', () => {
  for (const P of [DAY, NIGHT]) { const world = buildWorld(P); for (let i = 0; i < PLACES.length * 3; i += 1) for (const [w, h] of [[280, 125], [130, 171]]) { const g = G.newGame(40, () => 0.99); g.x = (i / 3) * PLACE_LENGTH; g.time = i * 1.7; assert.ok(G.drawGame(g, world, w, h).d.every(Boolean), `hole at ${i}`); } }
  for (const word of [...PLACES.map((v) => v.sign), 'FINISH', ...FRIENDS.flatMap((f) => [f.name, f.ouch])]) for (const l of word.replace(/ /g, '')) { const p = new Pixels(20, 20); drawName(p, l, 10, 15); assert.ok(p.d.includes(ink('#ffcf3f')), `no letter ${l}`); }
  for (const kind of Object.keys(HECKLES)) assert.notEqual(heckle(kind, HECKLES[kind][0], () => 0), HECKLES[kind][0]);
});
/** A new game where this one is due right away, and the other isn't coming. */
const due = (kind) => { const g = G.newGame(40, () => 0); g.calls = { alien: 999, bigfoot: 999, [kind]: 0 }; return g; };
const meet = (kind) => { const g = G.newGame(PLACES.findIndex((v) => v.guest === kind) * PLACE_LENGTH, () => 0); play(g, 20, () => { if (g.guest && g.guest.x < 172 && !g.scene && !g.guest.mad) G.punch(g); }); return g; };
const world = buildWorld(NIGHT); const film = (g, seconds) => play(g, seconds, () => { if (Math.floor(g.time * 60) % 6 === 0) for (const [w, h] of [[280, 123], [119, 171]]) assert.ok(G.drawGame(g, world, w, h).d.every(Boolean), `hole in ${g.scene?.kind}`); });
test('game: punching an alien means tests on the ship, ten seconds in space, then home', () => {
  const g = due('alien'); g.random = () => 0.2; let took = 0; for (let i = 0; i < 60 * 20 && !g.scene; i += 1) { if (g.guest && g.guest.x < 172) G.punch(g); G.tick(g, 1 / 60, 280); } assert.equal(g.scene.kind, 'abduct'); const from = g.x; film(g, 6); assert.equal(g.scene.kind, 'lab'); G.jump(g); G.punch(g); assert.equal(g.scene.kind, 'lab', 'no way off the table'); assert.ok(film(g, 16).includes('tested')); assert.equal(g.scene.kind, 'space');
  while (g.scene?.kind === 'space' && took < 100) { if (Math.floor(took * 60) % 50 === 0) G.jump(g); film(g, 1 / 60); took += 1 / 60; } assert.ok(took > 7 && took < 10.2, `${took}`); film(g, 5); assert.equal(g.scene, null); assert.ok(g.x - from < 400, 'put back where he was');
});
test('game: half the time the aliens keep him, in jars', () => {
  const ends = { lab: 0, chop: 0 }; for (let i = 0; i < 10; i += 1) { const g = due('alien'); while (!g.scene) { if (g.guest && g.guest.x < 172) G.punch(g); G.tick(g, 1 / 60, 280); } g.random = () => (i + 0.5) / 10; play(g, 6); ends[g.scene.kind] += 1; } assert.deepEqual(ends, { lab: 5, chop: 5 });
  const g = G.newGame(40, () => 0.99); g.scene = { kind: 'chop', t: 0 }; film(g, 3); G.jump(g); G.punch(g); assert.equal(g.scene.kind, 'chop', 'no way off this table either'); assert.ok(film(g, 13).includes('chopped')); assert.equal(g.scene.kind, 'over'); assert.equal(g.scene.by, 'aliens'); film(g, 3); G.jump(g); assert.equal(g.scene, null);
});
test('game: Bigfoot’s planted foot stays put, he comes about every seventy-five seconds and aliens every hundred, never on top of each other', () => {
  // Find the lowest foot pixels frame to frame while he walks: on the ground they must not slide.
  const feet = (x) => { const p = new Pixels(200, 110); stampBigfoot(p, x, 100, { step: bigStep(x) }); const row = 98 * 200; const xs = []; for (let i = 0; i < 200; i += 1) if (p.d[row + i]) xs.push(i); return xs; };
  for (let x = 60; x < 112; x += 1) { const next = new Set(feet(x + 1).flatMap((v) => [v - 1, v, v + 1])); const now = feet(x); assert.ok(now.length, `floating at ${x}`); assert.ok(now.filter((v) => next.has(v)).length >= Math.min(4, now.length), `sliding at ${x}`); }
  let n = 7; const roll = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; const seen = { alien: 0, bigfoot: 0 }; let minutes = 0; let first = 0;
  for (let i = 0; i < 6; i += 1) { const g = G.newGame(40, roll); let was = null; let last = -99; play(g, 1200, () => { const o = g.guest; if (o && o !== was && o.kind !== 'coach') { seen[o.kind] += 1; assert.ok(g.time - last >= 27, `only ${g.time - last}s apart`); last = g.time; } was = o; if (g.time < 60) first = Math.max(first, o?.kind === 'alien' ? 1 : 0); }); assert.ok(first, 'an alien in the first minute'); first = 0; minutes += 20; }
  const every = { alien: minutes / seen.alien, bigfoot: minutes / seen.bigfoot }; assert.ok(Math.abs(every.bigfoot - 1.27) < 0.25 && Math.abs(every.alien - 1.58) < 0.3, JSON.stringify(every));
});
test('game: Bigfoot comes back fifteen seconds later, and it ends the game', () => {
  let g = due('bigfoot'); let t = 0; while (!g.grudge && t < 30) { if (g.guest && g.guest.x < 172) G.punch(g); play(g, 0.05); t += 0.05; } assert.ok(g.grudge > 0 && !g.scene); const hit = g.time; while (!g.scene && g.time - hit < 40) play(g, 0.1); t = g.time - hit; assert.equal(g.scene.kind, 'grab'); assert.ok(Math.abs(t - 15) < 0.4, `he came back after ${t}`); const seen = film(g, 19); assert.ok(seen.includes('eaten')); assert.equal(g.scene.kind, 'over'); G.jump(g); assert.equal(g.scene, null); assert.equal(g.x, 40); assert.equal(g.grudge, 0);
  const calm = due('bigfoot'); play(calm, 60); assert.equal((calm.scene?.kind || '').replace('contest', ''), '', 'leave him alone and he leaves you alone');
});
test('game: punch Coach and he catches up, and the black eyes last a while', () => {
  const g = meet('coach'); assert.equal(g.scene?.kind || (g.bruised ? 'after' : g.payback ? 'soon' : ''), 'after'); const h = G.newGame(PLACES.findIndex((v) => v.guest === 'coach') * PLACE_LENGTH, () => 0); let t = 0; while (h.scene?.kind !== 'beat' && t < 30) { if (h.guest && h.guest.x < 172 && !h.guest.mad) G.punch(h); film(h, 0.05); t += 0.05; } assert.equal(h.scene.kind, 'beat'); assert.ok(film(h, 7).includes('beaten')); assert.ok(h.bruised > 20); play(h, 26); assert.equal(h.bruised, 0);
});
test('game: strangers never crowd the road, and snack after snack shows on him', () => {
  let n = 7; const roll = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; let met = 0; for (let i = 0; i < 6; i += 1) { const g = G.newGame(40, roll); let was = null; play(g, 134, () => { if (g.guest && g.guest !== was) met += 1; was = g.guest; }); } assert.ok(met >= 3 && met <= 32, `${met} in six trips`);
  const g = G.newGame(40, () => 0.99); film(g, 1); let top = 0; play(g, 60, () => { if (g.snack && g.snack.x < 158) G.jump(g); top = Math.max(top, g.fat); }); assert.ok(top > 5, `${top}`); film(g, 3); const caught = g.row; assert.ok(caught > 4); play(g, 20); assert.equal(g.row, 0, 'a miss breaks the run'); 
});
test('records: Strava’s best inside a run wins, a whole run of that length counts, and the rest stay empty', () => {
  const r = (id, distance, moving, best) => ({ id, date: '2026-12-01', distance, moving, best }); const [mile, k5, k10, half, full] = A.records([r('a', 16000, 6000, { k5: 1500, k10: 3300 }), r('b', 5020, 1600, {}), r('c', 10100, 3100), r('d', 30000, 9000, { k5: 1490, mile: 455 })]); assert.deepEqual([mile.label, mile.seconds, mile.run.id], ['1 mile', 455, 'd']);
  assert.deepEqual([k5.seconds, k5.run.id], [1490, 'd']); assert.equal(k10.run.id, 'c'); near(k10.seconds, 3100 / 1.01, 0.01); assert.equal(half.run, undefined); assert.equal(full.seconds, undefined);
});
test('the weekly average leaves out this week and weeks before the first run', () => { const r = (date, distance) => ({ date, distance, moving: 1 }); const x = A.weeklyAverage([r('2026-12-29', 9000), r('2026-12-22', 6000), r('2026-12-15', 2000)], '2026-12-29'); assert.equal(x.weeks, 2); near(x.distance, 4000); });
test('friends leave before a stranger shows up', () => { const g = G.newGame(40, () => 0); let both = 0; play(g, 60, () => { if (g.scene) return; if (g.guest && g.friend && !g.friend.fell && !g.friend.nope && Math.abs(g.guest.x - g.friend.x) < 20) both += 1; }); assert.equal(both, 0); });
test('game: he slims down again by running, and sprinting is quicker', () => { const time = (fast) => { const g = G.newGame(40, () => 0.99); g.fat = 6; if (fast) G.hold(g, 'fast', true); let t = 0; while (g.fat && t < 120) { play(g, 0.5); t += 0.5; } assert.ok(g.slim > 0); return t; }; const jog = time(false); assert.ok(jog < 60, `${jog}`); assert.ok(time(true) < jog * 0.6); });
test('a round belly at every size stays inside the frame', () => { for (let belly = 6; belly <= 18; belly += 1) for (const mode of ['run', 'jump', 'stand']) for (let frame = 0; frame < 12; frame += 3) { const p = drawTrev({ mode, belly, frame, air: frame / 11 }); for (let y = 0; y < p.h; y += 1) assert.ok(!p.d[y * p.w] && !p.d[y * p.w + p.w - 1]); } });
test('game: a few snacks are enough to show', () => { const g = G.newGame(40, () => 0.99); play(g, 60, () => { if (g.row < 4 && g.snack && g.snack.x < 158) G.jump(g); if (g.row === 4 && !g.peak) g.peak = g.fat; }); assert.ok(g.peak > 7, `${g.peak}`); });
test('phone: what the ready-made Shortcut sends', () => {
  const list = (k, rows) => ['dates', 'values', 'unit', 'source'].map((p, i) => `[${k} ${p}]\n${rows.map((r) => r[i]).join('\n')}`).join('\n'); const at = (h) => `2026-12-28T${h}:00:00-07:00`;
  const text = [list('weight', [[at('06'), '180.4', 'lb', 'Renpho Health']]), list('fat', [[at('06'), '20.1', '%', 'Renpho Health']]), list('bmi', []), list('lean', [[at('06'), '65', 'kg', 'Renpho Health']]), list('steps', [[at('08'), '3,000', 'count', 'Connect'], [at('12'), '4500', 'count', 'Connect'], [at('08'), '2900', 'count', 'iPhone'], [at('13'), '200', 'count', 'iPhone']]), list('active', [[at('08'), '418.4', 'kJ', 'Connect']]), list('flights', []), list('rhr', [[at('00'), '52', 'count/min', 'Connect']]), '[sleep starts]\n\n[sleep ends]\n\n[sleep stages]\n'].join('\n');
  const r = parsePhone(text); assert.deepEqual(r.problems, []); assert.deepEqual(r.days, { '2026-12-28': { weight: 81.83, fat: 20.1, lean: 65, rhr: 52, steps: 7500, active: 100 } });
  assert.deepEqual(parsePhone('[weight dates]\n2026-12-28\n2026-12-27\n[weight values]\n80\n81\n[weight unit]\nkg\nkg\n[weight source]\nA').days, { '2026-12-28': { weight: 80 }, '2026-12-27': { weight: 81 } }, 'a short source list is ignored');
});
test('history: every month from the first run, months averaged, and three ways to sort', () => {
  const r = (id, date, distance, moving) => ({ id, date, distance, moving }); const runs = [r('c', '2026-03-02', 5000, 1500), r('b', '2025-12-30', 800, 100), r('a', '2025-12-01', 9000, 3600)];
  assert.deepEqual(runMonths(runs, '2026-04-01').map((m) => [m.month, m.count]), [['2025-12', 2], ['2026-01', 0], ['2026-02', 0], ['2026-03', 1], ['2026-04', 0]]); assert.deepEqual(sortRuns(runs, 'far').map((x) => x.id), ['a', 'c', 'b']); assert.deepEqual(sortRuns(runs, 'fast').map((x) => x.id), ['c', 'a']);
  const days = fillIn({ '2026-01-01': { weight: 80, fat: 20 }, '2026-01-02': { weight: 82 }, '2026-02-01': { steps: 9 } }); assert.equal(days['2026-01-01'].fatMass, 16); assert.deepEqual(bodyMonths(days, ['weight', 'steps']), [{ month: '2026-02', steps: 9 }, { month: '2026-01', weight: 81 }]);
});
test('moon: real full moons, and only at night in Ogden', () => {
  for (const [iso] of [['2024-01-25T17:54:00Z'], ['2025-11-05T13:19:00Z'], ['2026-03-03T11:38:00Z'], ['2026-08-28T04:18:00Z']]) assert.ok(Math.abs(fullMoon(Date.parse(iso) - 5e8) - Date.parse(iso)) < 3600000, iso);
  assert.ok(wolfNight(Date.parse('2026-03-03T06:00:00Z'))); assert.ok(!wolfNight(Date.parse('2026-03-03T20:00:00Z')), 'daytime'); assert.ok(!wolfNight(Date.parse('2026-03-12T06:00:00Z')));
});
const egg = (kind, w = 280) => { const g = G.newGame(700, () => 0.99); Object.assign(g, { played: true, next: 99, meet: 99, ghost: '7:45 PACE' }); E.hatch(g, kind, w); return g; };
test('eggs: one every forty-five seconds or so, in turn, never the same twice', () => {
  let n = 11; const roll = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; const met = []; let turn = 0; let time = 0;
  for (let i = 0; i < 6; i += 1) { const g = G.newGame(40, roll); g.turn = turn; g.played = true; let was = null; play(g, 600, () => { if (g.egg && g.egg !== was && g.egg.kind !== 'ghost') met.push(g.egg.kind); was = g.egg; }); turn = g.turn; time += g.time; }
  met.forEach((k, i) => assert.equal(k, E.TURNS[i % 4])); const gap = time / met.length; assert.ok(gap > 35 && gap < 55, `one every ${gap} seconds`);
});
test('game: three minutes is enough to meet a good mix, and nobody is left out', () => {
  let n = 5; const roll = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; const met = {}; let kinds = 0; const games = 24;
  for (let i = 0; i < games; i += 1) { const g = G.newGame(40, roll); g.played = true; const seen = new Set(); play(g, 180, () => { if (g.scene?.kind === 'over') G.jump(g); if (g.guest) seen.add(g.guest.kind); if (g.egg) seen.add(g.egg.kind); }); kinds += seen.size; for (const k of seen) met[k] = (met[k] || 0) + 1; }
  for (const k of ['alien', 'bigfoot', 'coach', ...E.TURNS]) assert.ok(met[k] >= games / 4, `${k} in ${met[k] || 0} of ${games}`); assert.ok(kinds / games > 4.5, `${kinds / games} kinds a game`);
});
test('eggs: wait for the moose or lose, chase the raccoon, jump the skunk', () => {
  const calm = egg('moose'); assert.ok(film(calm, 14).includes('moose')); assert.equal(calm.egg, null); assert.equal(calm.scene, null);
  const rude = egg('moose'); const seen = []; for (let i = 0; i < 90; i += 1) { if (rude.egg?.halt) G.punch(rude); seen.push(...film(rude, 0.1)); } assert.ok(seen.includes('moosed')); assert.equal(rude.scene.kind, 'over'); assert.equal(rude.scene.by, 'moose'); G.jump(rude); assert.equal(rude.scene, null); assert.equal(rude.ghost, '7:45 PACE');
  assert.ok(film(egg('raccoon'), 20).includes('robbed')); const fast = egg('raccoon'); G.hold(fast, 'fast', true); const got = film(fast, 12); assert.ok(got.includes('raccoon') && got.includes('snack')); assert.ok(!got.includes('robbed'));
  const close = egg('skunk'); assert.ok(film(close, 6).includes('skunk')); assert.ok(close.stink > 10); const over = egg('skunk'); let hit = []; for (let i = 0; i < 400; i += 1) { if (over.egg && over.egg.x - 140 < 26 && over.egg.x > 140) G.jump(over); hit.push(...film(over, 1 / 60)); } assert.ok(!hit.includes('skunk'), 'jumped clean over');
});
test('eggs: hot dogs, tacos, the ghost, and the way out of the cave', () => {
  const eat = (every) => { const g = egg('contest'); const seen = []; for (let i = 0; i < 60 * 16; i += 1) { if (g.scene?.kind === 'contest' && every && i % every === 0) G.punch(g); seen.push(...film(g, 1 / 60)); } return { g, seen }; }; const win = eat(12); assert.ok(win.seen.includes('ate')); assert.ok(win.g.fat > 9); const lose = eat(0); assert.ok(lose.seen.includes('outate')); assert.equal(lose.g.fat, 0);
  const g = G.newGame(700, () => 0.99); const all = []; for (let i = 0; i < 60 * 60 && !g.gotta; i += 1) { if (g.snack && g.snack.x < 158) G.jump(g); all.push(...film(g, 1 / 60)); } assert.ok(all.includes('gotta'), 'three tacos in a row'); G.hold(g, 'fast', true); assert.ok(film(g, 22).includes('relief'));
  const late = G.newGame(700, () => 0.99); E.urge(late, 68); assert.ok(film(late, 16).includes('oops'));
  assert.ok(film(egg('ghost'), 14).includes('ghost')); const beat = egg('ghost'); film(beat, 1.2); G.hold(beat, 'fast', true); assert.ok(film(beat, 8).includes('outran')); const none = G.newGame(); none.played = true; for (let i = 0; i < 20; i += 1) assert.notEqual(E.nextEgg(none), 'ghost');
  const c = G.newGame(700, () => 0.99); c.scene = { kind: 'cave', t: 1 }; c.grudge = 0; G.jump(c); G.jump(c); G.hold(c, 'slow', true); G.hold(c, 'fast', true); G.punch(c); assert.equal(c.scene.kind, 'escape'); G.letGo(c); film(c, 7); assert.equal(c.scene, null); assert.ok(c.feared);
  const w = G.newGame(700, () => 0.99); w.wolf = true; assert.ok(film(w, 16).includes('howl'));
});
