// The game at the top of the page: run, jump for snacks, punch your friends, cross the finish line. Leave the strangers alone.
// No browser parts in here, so tests can play it.
import { noise, Pixels } from './pixels.mjs';
import * as T from './trev.mjs';
import { drawChop, drawGored } from './gore.mjs';
import { drawName, drawVerge, drawWorld, finishAt, guestAt, quietAt, SNACKS } from './world.mjs';
import { drawAlien, bigStep, drawCave, drawEscape, drawLab, drawSpace, drawTaking, LENGTH, newSpace, stampBigfoot, thrust, tickSpace } from './scenes.mjs';
import * as E from './eggs.mjs';

const SPEED = 68; const COMBO = 'jump jump slow fast punch'; const TACO = SNACKS.find(([name]) => name === 'taco'); const FAST = 1.8; const SLOW = 0.45; const THEIRS = 42; const JUMP = 0.74; const HIGH = 32; const LAND = 0.13; const REACH = 9; const PUNCH = 0.34; const FLY = 0.55; const DOWN = 3.4; const GRUDGE = 15; const PAYBACK = 3.2; const COACH = 0.5; const APART = 27; const BRUISED = 25;
const EDGE = '#1c1230'; const PARTY = ['#ffcf3f', '#ff7bac', '#7ff0cf', '#ffffff', '#e8413c', '#3f8fc4'];

/** Aliens and Bigfoot keep their own clocks: seconds to the first visit, seconds between visits, and how far off either can be. */
const VISITS = { alien: [17, 96, 10], bigfoot: [43, 74, 10] };
const visit = (random, first) => Object.fromEntries(Object.entries(VISITS).map(([k, v]) => [k, v[first] + random() * v[2]]));
/** Whoever is due, as long as the road is clear and the last one was a while ago. */
function caller(g) { if (g.time < g.rest || g.guest || g.egg || g.gotta || g.grudge || g.payback) return null; const kind = Object.keys(VISITS).filter((k) => g.time >= g.calls[k]).sort((a, b) => g.calls[a] - g.calls[b])[0]; if (!kind) return null; const [, every, slack] = VISITS[kind]; g.calls[kind] = Math.max(g.calls[kind] + every + (g.random() - 0.5) * slack * 2, g.time + every / 2); g.rest = g.time + APART; return kind; }

/** `random` decides who turns up. Most places, nobody does. */
export function newGame(x = 40, random = Math.random) { return { random, x, egg: null, quiet: null, turn: Math.floor(random() * 3), due: E.FIRST, stink: 0, tacos: 0, gotta: null, oops: 0, ghost: null, wolf: false, howl: 0, feared: false, keys: [], fat: 0, slim: 0, row: 0, warn: 0, shake: 0, payback: 0, bruised: 0, time: 0, run: 0, pace: 1, air: 0, land: 0, foot: -1, punch: 0, hit: false, dust: [], friend: null, met: 0, meet: 2, snack: null, next: 4, seen: 0, pop: null, line: null, party: [], happy: 0, sad: 0, guest: null, spot: null, owed: false, grudge: 0, rest: 0, calls: visit(random, 0), scene: null, held: {}, last: null, played: false, events: [] }; }
const again = (g) => { if (g.scene.kind === 'over' && g.scene.t > 0.8) { Object.assign(g, newGame(40, g.random), { played: true, ghost: g.ghost, wolf: g.wolf, turn: g.turn }); g.events.push('restart'); } };
/** Whatever he has him by, there is one way out of the cave. It's painted on the wall. */
function fight(g, what) { if (g.scene?.kind !== 'cave' || g.scene.t > 9) return; g.keys = [...g.keys, what].slice(-5); if (g.keys.join(' ') === COMBO) { g.keys = []; start(g, 'escape'); g.events.push('escaped'); } }
const busy = (g, what) => { const k = g.scene.kind; if (k === 'lab' || k === 'chop') g.scene.wiggle = 0.5; else if (k === 'contest') E.bite(g); else if (k === 'cave') fight(g, what); else again(g); };
export function jump(g) { g.played = true; if (g.scene) { if (g.scene.kind === 'space') thrust(g.scene); else busy(g, 'jump'); return; } if (!g.air) { g.air = 0.001; g.land = 0; g.kick = true; } }
export function punch(g) { g.played = true; if (g.scene && g.scene.kind !== 'space') { busy(g, 'punch'); return; } if (!g.punch) { g.punch = 0.001; g.hit = false; } }
/** `way` is 'fast' or 'slow', and lasts exactly as long as it is held. With both down, the newer one wins. */
export function hold(g, way, on) { if (on) { g.played = true; if (g.scene) fight(g, way); g.last = way; } g.held[way] = on; }
export const letGo = (g) => { g.held = {}; };

/** Two snacks without a miss and it starts to show. */
function eat(g, kind) { if (kind) { g.tacos = kind === TACO ? g.tacos + 1 : 0; if (g.tacos === 3) { g.tacos = 0; E.urge(g, SPEED); } } g.happy = 1.4; g.row += 1; g.events.push('snack'); if (g.row >= 2) { g.fat = Math.min(14, g.fat + 3.6); g.warn = 2.8; if (g.row === 3) g.events.push('fat'); } }
function start(g, kind, more = {}) { g.scene = kind === 'space' ? { ...newSpace(), goal: SPEED * LENGTH.space } : { kind, t: 0, ...more }; g.friend = null; g.guest = null; g.egg = null; g.snack = null; g.punch = 0; g.air = 0; g.land = 0; g.sad = 0; g.happy = 0; }
/** The road is behind him for these. Each one leads to the next. */
function tickScene(g, dt, w, mid, want) {
  const s = g.scene; s.t += dt; if (s.wiggle) s.wiggle = Math.max(0, s.wiggle - dt); const slow = s.kind === 'space' ? want : (s.kind === 'grab' || s.kind === 'beat') && s.t < 1 ? 1 : 0; g.pace += (slow - g.pace) * Math.min(1, dt * 7); const v = SPEED * g.pace;
  if (s.kind === 'space') { if (g.punch) { g.punch += dt; if (g.punch > PUNCH) g.punch = 0; } for (const e of tickSpace(s, dt, v, w, mid, g.punch > 0)) { if (e === 'bonk') g.sad = 0.8; else g.happy = 0.9; if (e === 'snack') eat(g); } if (s.far >= s.goal || s.t >= LENGTH.space) start(g, 'back'); return; }
  if (s.kind === 'over') return; g.x += v * dt; g.run += (dt * v * T.FRAMES) / T.STRIDE; if (s.t < LENGTH[s.kind]) return;
  if (s.kind === 'abduct') start(g, g.random() < 0.5 ? 'lab' : 'chop'); else if (s.kind === 'chop') { start(g, 'over', { by: 'aliens' }); g.events.push('chopped'); } else if (s.kind === 'lab') { g.events.push('tested'); start(g, 'space'); g.pace = 1; } else if (s.kind === 'grab') start(g, 'cave'); else if (s.kind === 'cave') { start(g, 'over'); g.events.push('eaten'); } else if (s.kind === 'moosed') { const { ax } = s; start(g, 'over', { by: 'moose', ax }); g.events.push('moosed'); } else { const said = { beat: 'beaten', back: 'back', potty: 'relief', contest: E.won(s) ? 'ate' : 'outate' }[s.kind]; if (said) g.events.push(said); if (s.kind === 'beat') g.bruised = BRUISED; if (s.kind === 'potty') g.fat = Math.max(0, g.fat - 6); if (s.kind === 'escape') { g.grudge = 0; g.feared = true; } g.scene = null; g.run = 0; g.meet = g.time + 3; g.next = g.time + 4; }
}
const height = (g) => HIGH * (1 - g.fat * 0.035);
const middle = (w) => Math.round(w * (w < 200 ? 0.36 : 0.5));
/** Running burns snacks off, and sprinting burns them faster. */
const burn = (g, dt) => { const was = g.fat; g.fat = Math.max(0, was - dt * 0.14 * (g.pace > 1.4 ? 2.5 : 1)); g.slim = was && !g.fat ? 2.4 : Math.max(0, g.slim - dt); };
/** Moves everything on by `dt` seconds, on a screen `w` wide. What happened is added to `g.events`. */
export function tick(g, dt, w, { done = false, still = false } = {}) {
  const mid = middle(w); g.time += dt; g.sad = Math.max(0, g.sad - dt); g.happy = Math.max(0, g.happy - dt); g.warn = Math.max(0, g.warn - dt); g.shake = Math.max(0, g.shake - dt); burn(g, dt); g.bruised = Math.max(0, g.bruised - dt); g.stink = Math.max(0, g.stink - dt); g.oops = Math.max(0, g.oops - dt); if (g.wolf) { g.howl += dt; if (g.howl > 14) { g.howl = 0; g.events.push('howl'); } }
  const on = (way) => g.held[way] && (g.last === way || !g.held[g.last]); const want = done || E.stuck(g) ? 0 : (g.scene ? 1 : (g.sad ? 0.62 : 1) * (g.bruised ? 0.85 : 1) * (1 - g.fat * 0.02)) * (on('fast') ? FAST : on('slow') ? SLOW : 1); if (g.scene) { tickScene(g, dt, w, mid, want); return; }
  g.pace = done ? 0 : g.pace + (want - g.pace) * Math.min(1, dt * 10); const v = SPEED * g.pace; g.x += dt * v;
  const puff = (x, n, wide) => { for (let i = 0; i < n; i += 1) { const s = n > 2 ? i / (n - 1) - 0.5 : 0; g.dust.push({ x: x + (n > 2 ? s * wide : i * 3), vx: n > 2 ? s * 60 : -8 - i * 9, y: 0, vy: 9 + ((i * 7) % 5) * 3, age: 0, r: n > 2 ? 1.6 + (i % 2) * 0.8 : 1.7 }); } };
  // The road moves his feet: one stride of drawings per stride of ground, so nothing slides.
  if (!g.air) g.run += (dt * v * T.FRAMES) / T.STRIDE; const frame = Math.floor(g.run) % T.FRAMES;
  if (g.kick) { g.kick = false; puff(mid - 5, 3, 8); } if (g.air) { g.air += dt; if (g.air > JUMP) { g.air = 0; g.land = LAND; g.run = 0; puff(mid - 5, 5, 30 + g.fat * 4); if (g.fat > 5) { g.shake = 0.35; const f = g.friend; if (f && !f.fell && Math.abs(f.x - mid) < 90) { f.fell = 0.001; f.ahead = false; g.events.push('punch'); } } } } g.land = Math.max(0, g.land - dt); if (g.punch) { g.punch += dt; if (g.punch > PUNCH) g.punch = 0; }
  if (g.pace > 0.2 && !g.air && frame !== g.foot && frame % 6 === 4) puff(mid - 5, g.pace > 1.4 ? 3 : 2, 6); g.foot = frame;
  g.dust = g.dust.filter((d) => { d.age += dt; d.x += (d.vx - v * 0.6) * dt; d.y += d.vy * dt; return d.age < 0.42; });
  g.party = g.party.filter((c) => { c.age += dt; c.vy += 90 * dt; c.x += (c.vx - v * 0.25) * dt; c.y += Math.min(c.vy, 34) * dt; return c.age < 2.6; });
  if (g.pop) { g.pop.age += dt; if (g.pop.age > 0.34) g.pop = null; }
  if (still || done) return;
  const t = g.air / JUMP; const up = g.air ? 4 * t * (1 - t) * height(g) : 0;
  // One taco leads to another. He can always let the third one go.
  if (!g.snack && !g.egg && !g.gotta && g.time > g.next) { g.snack = { x: w + 6, kind: g.tacos ? TACO : SNACKS[g.seen % SNACKS.length] }; g.seen += 1; }
  if (g.snack) { g.snack.x -= dt * v; if (up > 12 && Math.abs(g.snack.x + 4 - mid - REACH) < 13) { const { kind } = g.snack; g.pop = { x: g.snack.x, age: 0 }; g.snack = null; g.next = g.time + 0.8; eat(g, kind); } else if (g.snack.x < -10) { g.snack = null; g.row = 0; g.tacos = 0; g.next = g.time + 0.8; } }
  // Friends on the same road, going slower. Dawdle and they come past from behind. One is in sight about 40% of the time, on any width of screen.
  if (!g.friend && !g.guest && !g.egg && !g.gotta && g.time > g.meet) { const ahead = v > THEIRS + 5; g.friend = { who: T.FRIENDS[g.met % T.FRIENDS.length], x: ahead ? w + 30 : -30, run: 0, fell: 0, ahead }; g.met += 1; }
  const f = g.friend; if (f) {
    if (f.fell) { const before = f.fell; f.fell += dt; f.x += ((f.fell < FLY ? 105 : 0) - v) * dt; if (before < FLY && f.fell >= FLY) puff(f.x, 6, 36); if (f.fell > DOWN) { f.fell = 0; f.cross = true; } } else if (f.nope) f.x -= (v + 25) * dt; else if (f.flee) { f.x += (f.flee > 0 ? 150 : -95) * dt; f.run += (dt * 130 * T.FRAMES) / T.STRIDE; } else { f.x += (THEIRS * (f.cross ? 1.3 : 1) - v) * dt; f.run += (dt * THEIRS * T.FRAMES) / T.STRIDE; if (f.ahead && f.x < mid) f.ahead = false; else if (g.stink && Math.abs(f.x - mid) < 62) f.flee = f.x > mid ? 1 : -1; else if (!f.ahead && f.x > mid + 14) { f.ahead = true; if (g.played) g.events.push('passed'); } }
    if (g.punch && !g.hit && !f.fell && up < 20 && f.x - mid > -8 && f.x - mid < 42) { g.hit = true; f.fell = 0.001; f.ahead = false; g.happy = 1.1; g.pop = { x: f.x - 6, age: 0, low: true }; g.events.push('punch'); }
    if (f.x < -44 || f.x > w + 44) { g.friend = null; g.meet = g.time + 4; }
  }
  // Somebody steps out of the trees. Coach has his own places, and waits there if the road is busy. Being punched is not what they came for.
  const spot = guestAt(w, g.x); const at = spot?.at ?? null; if (at !== null && at < w + 28 && (g.spot === null || g.spot >= w + 28) && g.random() < COACH) g.owed = true; g.spot = at; const coach = g.owed && !g.guest && !g.egg && !g.gotta; if (coach) g.owed = false;
  const who = coach ? 'coach' : caller(g); if (who) { g.guest = { kind: who, x: w + 28, step: 0 }; if (f && !f.fell) { if (f.x > w || f.x < 0) { g.friend = null; g.meet = g.time + 16; } else f.nope = true; } } // friends know better than to stick around
  const o = g.guest; if (o) { const own = o.mad ? 0 : o.kind === 'coach' ? 36 : 20; o.x += (own - v) * dt; o.step += dt * (o.mad ? 0 : o.kind === 'coach' ? (36 * T.FRAMES) / T.STRIDE : bigStep(own)); if (o.x < -60) g.guest = null; else if (g.punch && !g.hit && !o.mad && up < 20 && o.x - mid > -8 && o.x - mid < 44) { g.hit = true; g.pop = { x: o.x - 6, age: 0, low: true }; if (o.kind === 'alien') { g.events.push('alien'); start(g, 'abduct', { ax: Math.max(mid + 40, o.x) }); return; } o.mad = true; g.happy = 1.1; if (o.kind === 'coach') g.payback = PAYBACK; else g.grudge = GRUDGE; g.events.push(o.kind); } }
  // On the quiet stretches, something else might. Never while somebody is already on his way to get him.
  const calm = quietAt(w, g.x); if (calm !== null && calm < w + 28 && (g.quiet === null || g.quiet >= w + 28) && !g.egg && !g.guest && !g.gotta && !g.grudge && !g.payback) { const kind = E.nextEgg(g); if (kind) { E.hatch(g, kind, w); if (g.friend && !g.friend.fell && kind !== 'ghost') g.friend.nope = true; } } g.quiet = calm;
  if (g.gotta) { E.tickUrge(g, dt, v, start); if (g.scene) return; }
  if (g.egg) { E.tickEgg(g, dt, w, { mid, v, up, jog: SPEED * (1 - g.fat * 0.02), start, eat }); if (g.scene) return; }
  if (g.payback) { g.payback -= dt; if (g.payback <= 0) { g.payback = 0; start(g, 'beat'); return; } }
  if (g.grudge) { g.grudge -= dt; if (g.grudge <= 0) { g.grudge = 0; start(g, 'grab'); return; } }
  const line = finishAt(w, g.x); if (line !== null && g.line !== null && g.line > mid && line <= mid) { g.happy = 3; const r = noise(Math.floor(g.x)); for (let i = 0; i < 90; i += 1) g.party.push({ x: mid - 20 + r() * 110, y: -12 - r() * 50, vx: (r() - 0.3) * 40, vy: r() * 20, age: -r() * 0.5, c: PARTY[i % PARTY.length] }); g.events.push('finish'); } g.line = line;
}

/** Paints one frame. Under a full moon, he isn't quite himself. */
export const drawGame = (g, world, w, h, o = {}) => T.asHim({ wolf: g.wolf, muscle: o.muscle ?? 0.45, cut: (o.cut ?? 0.2) * Math.max(0, 1 - g.fat / 5) }, () => paint(g, world, w, h, o));
function paint(g, world, w, h, { done = false, belly = 0 } = {}) {
  belly = Math.min(18, belly + g.fat); const mid = middle(w); const scene = g.scene?.kind; if (scene === 'space') return drawSpace(g, w, h, { mid, belly, punch: g.punch / PUNCH }); if (scene === 'lab') return drawLab(g, w, h, { belly }); if (scene === 'escape') return drawEscape(g, w, h, { belly }); if (scene === 'chop' || (scene === 'over' && g.scene.by === 'aliens')) return drawChop(g, w, h, { belly }); if (scene === 'cave' || (scene === 'over' && g.scene.by !== 'moose')) return drawCave(g, w, h, { belly });
  const p = new Pixels(w, h); const ground = drawWorld(p, world, g.x, g.time); const y = ground - T.FEET - 1; const t = g.air / JUMP; const up = g.air ? Math.round(4 * t * (1 - t) * height(g)) : 0;
  if (g.snack) { const sy = ground - 84 + Math.round(Math.sin(g.time * 5) * 2); const q = new Pixels(10, 10); q.art(g.snack.kind[1], 1, 1, g.snack.kind[2]); p.stamp(q.edge(EDGE), g.snack.x - 1, sy - 1); const n = Math.floor(g.time * 6) % 8; if (n < 3) { const [gx, gy] = [g.snack.x + 9, sy - 2]; p.dot(gx, gy, '#ffffff'); if (n === 1) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.dot(gx + i, gy + j, '#ffffff'); } }
  if (scene === 'moosed' || scene === 'over') { drawGored(p, g, { mid, ground, y, belly }); drawVerge(p, world, g.x); return p; }
  if (scene === 'contest' || scene === 'potty') { E.drawEggScene(p, g, { mid, ground, y, belly }); drawVerge(p, world, g.x); return p; }
  if (scene) { drawTaking(p, g, { mid, ground, y, belly }); drawVerge(p, world, g.x); return p; }
  const o = g.guest; if (o?.kind === 'coach') { p.rect(o.x - 12, ground - 6, 24, 2, EDGE); p.stamp(T.drawRunner(T.COACH, { mode: o.mad ? 'stand' : 'run', frame: Math.floor(o.step) }), o.x - T.CX, y - 6); drawName(p, o.mad ? 'EXCUSE ME?' : 'COACH', Math.round(o.x) + 3, y + 2); } else if (o?.kind === 'alien') { p.rect(o.x - 7, ground - 4, 15, 2, EDGE); p.stamp(drawAlien({ time: g.time, walk: true }), o.x - 16, ground - 37); drawName(p, 'HI!', Math.round(o.x), ground - 38); } else if (o) { p.rect(o.x - 13, ground - 6, 28, 3, EDGE); stampBigfoot(p, o.x, ground - 3, o.mad ? { mad: true, near: [12, -34], far: [16, -34], mouth: 1 } : { step: o.step }); drawName(p, o.mad ? 'GRRR' : g.feared ? 'SORRY SIR' : 'BIGFOOT', Math.round(o.x) + 4, Math.max(12, ground - 82)); }
  E.drawEgg(p, g, { mid, ground, y });
  if (g.grudge && g.grudge < 5 && Math.floor(g.grudge * 2.5) % 2) drawName(p, 'STOMP', 14, ground - 22 - (Math.floor(g.grudge) % 2) * 12);
  const f = g.friend; if (f && !f.fell) { p.rect(f.x - 10, ground - 6, 20, 2, EDGE); p.stamp(T.drawRunner(f.who, { mode: f.nope ? 'stand' : 'run', frame: Math.floor(f.run), mood: f.nope || f.flee ? 'sad' : f.cross ? 'effort' : Math.abs(f.x - mid) < 34 ? 'smile' : '' }), f.x - (f.flee < 0 ? T.W - 1 - T.CX : T.CX), y - 6, f.flee < 0); }
  if (f?.fell) { const { p: q, floor } = T.drawFallen(f.who); const k = Math.min(1, f.fell / FLY); const high = 4 * k * (1 - k) * 26; p.rect(f.x - 20, ground - 6, 40, 2, EDGE); p.stamp(q, f.x - q.w / 2, ground - 5 - floor - high); if (k === 1) for (let i = 0; i < 4; i += 1) { const a = g.time * 5 + i * 1.57; p.art(['.y.', 'yyy', '.y.'], f.x - 23 + Math.cos(a) * 11, ground - 38 + Math.sin(a) * 3, { y: i % 2 ? '#ffffff' : '#ffcf3f' }); } }
  { const r = Math.max(5, 12 - up * 0.2); for (let j = 0; j < 3; j += 1) p.rect(mid - r + (j === 1 ? 0 : 2), ground - 1 + j, (r - (j === 1 ? 0 : 2)) * 2, 1, EDGE); }
  for (const d of g.dust) { const k = d.age / 0.42; p.oval(d.x, ground - d.y, d.r * (1 - k * 0.7), d.r * (1 - k * 0.7), k < 0.5 ? '#e9dff0' : '#a99fc0'); }
  if (g.pace > 1.35) for (let i = 0; i < 6; i += 1) { const k = (g.time * 3 + i * 0.37) % 1; p.rect(mid - 18 - k * 42, y + 10 + ((i * 11) % 46) - up, 9 - k * 5, 1, '#fff6e2'); }
  p.stamp(T.drawTrev({ mode: done ? 'flex' : g.air ? 'jump' : E.stuck(g) && g.pace < 0.15 ? 'stand' : 'run', frame: done ? Math.floor(g.time * 4) : Math.floor(g.run) % T.FRAMES, air: t, squash: g.land / LAND, punch: g.punch / PUNCH, belly, bruised: g.bruised > 0, mood: g.happy || done ? 'happy' : g.sad ? 'sad' : '' }), mid - T.CX, y - up);
  if (f) { if (f.fell) drawName(p, f.who.ouch, Math.round(f.x) + 4, ground - 44 - (f.fell < FLY ? 8 : 0)); else drawName(p, f.flee ? 'EW! EW! EW!' : f.nope ? 'NOPE!' : f.who.name, Math.round(f.x) + 3, y + 6 - (f.who.leg + f.who.back)); }
  if (g.sad && !g.air) for (let i = 0; i < 2; i += 1) { const k = (g.time * 1.6 + i * 0.5) % 1; p.rect(mid - 4 - k * 9, y + 14 + i * 4 - Math.sin(k * 3.1) * 6 + k * 5, 1, 2, '#9fdcff'); }
  if (g.pop) { const k = g.pop.age * 40; const at = g.pop.low ? y + 24 : ground - 84; for (let i = 0; i < 8; i += 1) p.rect(g.pop.x + 4 + Math.cos(i * 0.785) * k, at + 4 + Math.sin(i * 0.785) * k, 2, 2, i % 2 ? '#ffffff' : '#ffcf3f'); }
  for (const [i, c] of g.party.entries()) if (c.age > 0) { const flat = Math.floor(c.age * 9 + i) % 2; p.rect(c.x, c.y, flat ? 3 : 2, flat ? 1 : 2, c.c); }
  E.drawOver(p, g, { mid, ground, y, up }); if (g.wolf && g.howl < 1.6 && g.time > 2 && !g.gotta) drawName(p, 'AWOOOOO', mid, y - up + 4);
  if (g.gotta || g.oops) { /* he has bigger problems */ } else if (g.warn && !g.pop) drawName(p, "DON'T EAT TOO MANY SNACKS", mid, y - up + 8); else if (g.slim && !g.pop) drawName(p, 'SKINNY AGAIN', mid, y - up + 8);
  drawVerge(p, world, g.x); if (g.shake) p.d.copyWithin(w * (Math.floor(g.time * 30) % 3), 0); return p;
}
