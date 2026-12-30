// The surprises on the quiet stretches of road: a moose, a raccoon, a skunk, a hot dog contest, a ghost, and a blue box he'll be glad to see.
import { ink, Pixels, turned } from './pixels.mjs';
import * as T from './trev.mjs';
import { EDGE, write } from './paintbox.mjs';
import { drawName, SNACKS } from './world.mjs';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)); const ease = (t) => t * t * (3 - 2 * t); const span = (t, a, b) => clamp((t - a) / (b - a)); const mix = (a, b, k) => a + (b - a) * k;
const COLSBAG = T.FRIENDS.find((f) => f.name === 'COLSBAG'); /** They take turns, two minutes apart, so nobody ever comes twice in a row. */
export const TURNS = ['moose', 'skunk', 'raccoon', 'contest']; export const EVERY = 120;
const BLOCK = 60; const WAIT = 5; const BITE = [1.8, 7.8]; const HIS = 16; export const STINK = 20; const HOLD = 15;

// ---- The cast ---------------------------------------------------------------
/** A moose, facing left, feet on the bottom row. Nobody has ever won an argument with one. */
export function drawMoose({ chew = 0, blink = false, walk = null } = {}) {
  const p = new Pixels(84, 78); const [a, b, d, tan, horn] = ['#6b4a38', '#523628', '#33211c', '#9a765c', '#d9b98a']; const part = (fn) => { const q = new Pixels(84, 78); fn(q); p.stamp(q.edge(EDGE), 0, 0); };
  const leg = (x, hue, k) => part((q) => { const s = walk === null ? 0 : Math.sin(walk + k) * 6; const up = walk === null ? 0 : Math.max(0, Math.cos(walk + k)) * 3; q.limb(x, 46, x + s * 0.4, 60, 4, 2.5, hue); q.limb(x + s * 0.4, 60, x + s, 72 - up, 2.5, 1.8, tan); q.rect(x + s - 3, 73 - up, 6, 3, d); });
  leg(38, b, Math.PI); leg(64, b, 0);
  part((q) => { q.oval(52, 38, 20, 12, a); q.oval(40, 32, 11, 12, a); q.oval(54, 45, 15, 4, b); q.oval(39, 24, 6, 4, b); q.oval(72, 34, 2, 4, b); });
  leg(33, a, 0); leg(68, a, Math.PI);
  part((q) => { for (const s of [0, 1]) { const x = 26 + s * 7; const w = s ? 1 : -1; q.line(x, 17, x + w * 6, 12, 2, s ? '#b8956a' : horn); q.oval(x + w * 10, 8, 8, 5, s ? '#b8956a' : horn); for (let i = -1; i < 3; i += 1) q.line(x + w * (6 + i * 4), 5, x + w * (7 + i * 5), 0, 2, s ? '#b8956a' : horn); } });
  part((q) => { q.limb(36, 30, 26, 22, 7, 6, a, b); q.oval(23, 21, 7, 6, a); q.limb(20, 23, 11, 29 + chew, 5, 5, a, b); q.oval(9, 30 + chew, 5, 5, tan); q.oval(30, 17, 4, 2, b); q.limb(24, 32, 24, 39, 2, 1, b); if (blink) q.rect(19, 20, 3, 1, EDGE); else { q.rect(19, 19, 3, 3, '#ffffff'); q.rect(19, 20, 2, 2, EDGE); } q.dot(6, 28 + chew, EDGE); q.dot(7, 28 + chew, EDGE); q.rect(6, 33 + chew, 6, 1, d); });
  return p;
}
/** A raccoon at full tilt, facing right. `loot` is what it has in its mouth. */
export function drawRaccoon({ run = 0, loot = null, back = false } = {}) {
  const p = new Pixels(44, 24); const s = Math.sin(run) * 4; const g = '#8f8a9e'; const d = '#5d586e';
  for (let i = 0; i < 5; i += 1) p.oval(11 - i * 2, 12 - i * 1.4 + Math.sin(run - i * 0.6), 2.6, 2.8, i % 2 ? '#2a2533' : g);
  p.line(14, 17, 14 - s, 21, 2, d); p.line(24, 17, 24 + s, 21, 2, d); p.oval(19, 14, 8, 5, g); p.oval(19, 16, 6, 3, '#b5b0c2'); p.line(16, 17, 16 + s, 21, 2, '#2a2533'); p.line(26, 17, 26 - s, 21, 2, '#2a2533');
  const hx = back ? 27 : 29; p.oval(hx, 9, 5, 4.5, g); p.oval(hx - 3, 4, 1.5, 1.5, d); p.oval(hx + 3, 4, 1.5, 1.5, d); p.rect(hx - 4, 8, 9, 3, '#2a2533'); p.dot(hx - 1, 9, '#ffffff'); p.dot(hx + 3, 9, '#ffffff'); p.oval(back ? hx - 4 : hx + 4, 11, 2, 1.5, '#e9e4ee'); p.dot(back ? hx - 6 : hx + 6, 10, EDGE);
  p.edge(EDGE); if (loot) { const q = new Pixels(10, 10); q.art(loot[1], 1, 1, loot[2]); p.stamp(q.edge(EDGE), 33, 7); } return p;
}
/** A skunk, facing right. `up` is the tail, from resting to a decision you will regret. */
export function drawSkunk({ step = 0, up = 0 } = {}) {
  const p = new Pixels(34, 30); const k = '#241f30'; const s = Math.sin(step) * 2; p.line(13, 22, 13 + s, 26, 2, k); p.line(22, 22, 22 - s, 26, 2, k); p.oval(17, 19, 8, 5, k); p.line(11, 15, 23, 15, 2, '#ffffff'); const [tx, ty] = [mix(5, 9, up), mix(9, 5, up)]; p.limb(10, 17, tx, ty, 3, 5, k); p.limb(9, 15, tx, ty, 1, 2.6, '#ffffff'); p.oval(27, 17, 4, 3.5, k); p.rect(25, 14, 4, 1, '#ffffff'); p.dot(28, 16, '#ffffff'); p.dot(31, 18, '#ff9fb8'); return p.edge('#6f6a86');
}
/** The blue box. `open` shows how dark it is in there. */
export function drawBooth({ open = false } = {}) {
  const p = new Pixels(42, 76); p.rect(3, 9, 36, 64, '#2f78c4'); p.rect(3, 9, 5, 64, '#4a95dc'); p.rect(34, 9, 5, 64, '#215a98'); p.rect(1, 4, 40, 6, '#e9eef6'); p.rect(6, 1, 30, 3, '#cfd8e6'); p.rect(30, 0, 3, 3, '#8f97a8'); p.rect(3, 71, 36, 3, '#5a6172');
  p.rect(9, 20, 24, 51, open ? '#0f0c1c' : '#3f8ad4'); if (!open) { p.rect(9, 20, 24, 1, '#215a98'); p.rect(9, 20, 1, 51, '#215a98'); p.rect(32, 20, 1, 51, '#215a98'); p.oval(21, 30, 4, 4, '#fff0a8'); p.oval(23, 29, 3, 3, '#3f8ad4'); p.rect(28, 45, 3, 4, '#e8413c'); for (let i = 0; i < 3; i += 1) p.rect(14, 60 + i * 3, 14, 1, '#215a98'); }
  write(p, 'POTTY', 12, 12, '#ffffff'); return p.edge(EDGE);
}
const DOG = ['..rrrrrr..', '.brrrrrrb.', 'bbyyryyrbb', '.bbbbbbbb.']; const DOGS = { r: '#c94a3a', b: '#e8b36a', y: '#ffcf3f' };
/** His fastest self, see-through and very pleased about it. */
export function haunt(p, q, x, y, time) { const pale = ['#33478c', '#6f8fd6', '#a9c8ff', '#eaf3ff'].map(ink); const dark = ink(EDGE); for (let j = 0; j < q.h; j += 1) for (let i = 0; i < q.w; i += 1) { const v = q.d[j * q.w + i]; if (!v || (j > 30 && (i + j * 2 + Math.floor(time * 6)) % (j > 46 ? 3 : 5) === 0)) continue; const lum = (v & 255) * 0.3 + ((v >> 8) & 255) * 0.6 + ((v >> 16) & 255) * 0.1; const [a, b] = [Math.round(x + i + Math.sin(time * 5 + j * 0.2) * (j > 46 ? 1.4 : 0)), Math.round(y + j)]; if (a >= 0 && a < p.w && b >= 0 && b < p.h) p.d[b * p.w + a] = v === dark ? pale[0] : pale[lum > 180 ? 3 : lum > 110 ? 2 : lum > 60 ? 1 : 0]; } }

// ---- What they do -----------------------------------------------------------
/** Whoever is due on this quiet stretch, if anybody. The ghost comes and goes as he likes. */
export function nextEgg(g) {
  const kind = TURNS[g.turn % TURNS.length];
  if (g.time >= g.due && (kind !== 'contest' || g.played)) { g.turn += 1; g.due = Math.max(g.due + EVERY, g.time + EVERY * 0.75); return kind; }
  return g.ghost && g.random() < 0.14 ? 'ghost' : null;
}
export function hatch(g, kind, w) { g.egg = { kind, t: 0, step: 0, x: kind === 'ghost' ? -30 : kind === 'raccoon' ? -20 : w + 44 }; if (kind === 'raccoon') { g.snack = null; g.egg.loot = SNACKS[g.seen % SNACKS.length]; g.egg.bait = w + 6; g.seen += 1; } }
/** True while the moose is making its point. */
export const stuck = (g) => g.egg?.kind === 'moose' && g.egg.halt > 0 && !g.egg.off;
/** `v` is how fast the road is going by. `start` begins a scene; `eat` feeds him. */
export function tickEgg(g, dt, w, { mid, v, up, jog, start, eat }) {
  const e = g.egg; e.t += dt; const swing = g.punch && !g.hit; const done = () => { g.egg = null; g.next = Math.max(g.next, g.time + 2); g.meet = Math.max(g.meet, g.time + 2); };
  if (e.kind === 'moose') {
    if (e.off) { e.x += (90 - v) * dt; e.step += dt * 9; if (e.x > w + 50 || e.x < -60) done(); return; }
    e.x -= v * dt; if (e.x - mid <= BLOCK) { if (!e.halt) { e.halt = 0.001; g.events.push('moose'); } e.x = Math.max(e.x, mid + 40); }
    if (e.halt) e.halt += dt; if (swing && e.x - mid < BLOCK + 6) { g.hit = true; start(g, 'moosed', { ax: e.x }); return; } if (e.halt > WAIT) e.off = true; return;
  }
  if (e.kind === 'raccoon') {
    e.step += dt * 20; if (!e.has) { e.bait -= v * dt; e.x += (Math.max(280, v + 150) - v) * dt; if (e.x + 12 >= e.bait) { e.has = true; e.since = 0; e.x = e.bait - 12; } return; }
    e.since += dt; if (e.drop) { e.drop += dt; e.x += (190 - v) * dt; if (e.x > w + 40) done(); return; }
    // It keeps looking back from the edge of the screen for a while. Then it gets bored.
    e.x += (jog * 1.35 - v) * dt; if (e.since < 9) e.x = Math.min(e.x, w - 14); if (e.since > 0.7 && e.x - mid < 30) { e.drop = 0.001; g.pop = { x: e.x + 10, age: 0, low: true }; g.events.push('raccoon'); eat(g); } else if (e.x > w + 30) { g.events.push('robbed'); done(); } return;
  }
  if (e.kind === 'skunk') {
    e.x += ((e.hit ? 60 : 9) - v) * dt; e.step += dt * (e.hit ? 14 : 5); const d = e.x - mid; if (!e.hit && ((Math.abs(d) < 10 && up < 13) || (swing && d > 0 && d < 40))) { if (swing) g.hit = true; e.hit = 0.001; g.stink = STINK; g.events.push('skunk'); } if (e.hit) e.hit += dt; if (e.x < -40 || e.x > w + 60) done(); return;
  }
  if (e.kind === 'contest') { e.x -= v * dt; if (e.x <= seat(w, mid)) start(g, 'contest', { dogs: 0, was: g.fat }); return; }
  e.x += (jog * 1.45 - v) * dt; e.step += (dt * jog * 1.45 * T.FRAMES) / T.STRIDE; if (!e.past && e.x > mid + 10) { e.past = true; g.events.push('ghost'); } if (e.x < -44) { if (e.t > 1) g.events.push('outran'); done(); } else if (e.x > w + 44) done();
}
const seat = (w, mid) => Math.min(mid + 60, w - 15);
/** One mash of a button is one hot dog. */
export function bite(g) { const s = g.scene; if (s.t < BITE[0] || s.t > BITE[1]) return; s.dogs += 1; s.gulp = g.time; g.fat = Math.max(g.fat, Math.min(14, s.was + s.dogs * 0.9)); }
const his = (t) => Math.floor(HIS * span(t, ...BITE)); export const won = (s) => s.dogs > HIS;

/** Three tacos in a row. Now it is a race. */
export function urge(g, jog) { g.gotta = { left: HOLD, far: jog * 1.32 * HOLD }; g.events.push('gotta'); }
export function tickUrge(g, dt, v, start) { const u = g.gotta; u.left -= dt; u.far -= v * dt; if (u.far <= 0) { g.gotta = null; start(g, 'potty'); } else if (u.left <= 0) { g.gotta = null; g.stink = STINK * 0.7; g.events.push('oops'); g.oops = 2.4; } }

// ---- How they look ----------------------------------------------------------
const table = (p, x0, x1, ground, left) => { const w = x1 - x0; const q = new Pixels(p.w, p.h); q.rect(x0, ground - 25, w, 3, '#fff6e2'); for (let i = 0; i < w; i += 1) q.rect(x0 + i, ground - 22, 1, 7, Math.floor(i / 4) % 2 ? '#e8413c' : '#fff6e2'); q.rect(x0 + 3, ground - 15, 2, 14, '#8a5a3c'); q.rect(x1 - 5, ground - 15, 2, 14, '#8a5a3c'); p.stamp(q.edge(EDGE), 0, 0); const rows = Math.max(0, Math.ceil(left / 2)); for (let i = 0; i < rows; i += 1) { const d = new Pixels(12, 6); d.art(DOG, 1, 1, DOGS); p.stamp(d.edge(EDGE), x0 + w / 2 - 6 + (i % 2 ? 4 : -4), ground - 31 - Math.floor(i / 2) * 4); } };
const rival = (p, x, y, o = {}) => p.stamp(T.drawRunner(COLSBAG, { mode: 'stand', ...o }), x - (T.W - 1 - T.CX), y, true);
/** Behind Trev on the road, all but the ghost's opinions. */
export function drawEgg(p, g, { mid, ground, y }) {
  const u = g.gotta; if (u && u.far < p.w) { p.rect(mid + u.far - 20, ground - 6, 42, 2, EDGE); p.stamp(drawBooth(), mid + u.far - 21, ground - 80); }
  const e = g.egg; if (!e) return; const x = Math.round(e.x);
  if (e.kind === 'moose') { p.rect(x - 24, ground - 1, 52, 3, EDGE); p.stamp(drawMoose({ chew: Math.floor(g.time * 3) % 2, blink: Math.floor(g.time * 2) % 7 === 0, walk: e.off ? e.step : null }), x - (e.off ? 40 : 42), ground - 76, Boolean(e.off)); const h = e.halt || 0; drawName(p, e.off ? 'FINE' : h > 3.4 ? 'NO' : h > 2.2 ? 'MOVE PLEASE' : h > 0.6 ? 'NO' : 'MOOSE', h > 2.2 && h <= 3.4 ? mid : x - 18, h > 2.2 && h <= 3.4 ? y + 8 : ground - 78); }
  if (e.kind === 'raccoon') { if (!e.has) { const q = new Pixels(10, 10); q.art(e.loot[1], 1, 1, e.loot[2]); p.stamp(q.edge(EDGE), e.bait - 1, ground - 18); } p.rect(x - 9, ground, 20, 2, EDGE); p.stamp(drawRaccoon({ run: e.step, loot: e.has && !e.drop ? e.loot : null, back: e.has && !e.drop && Math.floor(e.since * 1.2) % 2 === 1 }), x - 20, ground - 21); if (e.has) drawName(p, e.drop ? 'FINE!' : e.since < 1.3 ? 'YOINK' : e.since < 3.4 ? 'CATCH ME' : 'HEHEHE', x, ground - 22); }
  if (e.kind === 'skunk') { const k = e.hit ? Math.min(1, e.hit * 6) : clamp(1 - Math.abs(e.x - mid - 40) / 90); p.rect(x - 9, ground, 20, 2, EDGE); p.stamp(drawSkunk({ step: e.step, up: k }), x - 17, ground - 26); if (!(e.hit > 1.3)) drawName(p, e.hit ? 'PSSSHT' : 'SKUNK', x, ground - 27); }
  if (e.kind === 'contest') { const t0 = x - 44; p.rect(x - 12, ground - 1, 24, 3, EDGE); rival(p, x, y); table(p, t0, x - 13, ground, HIS); drawName(p, 'HOT DOGS?', x, y + 6); }
  if (e.kind === 'ghost') { haunt(p, T.drawTrev({ mode: 'run', frame: Math.floor(e.step), mood: 'smile' }), x - T.CX, y - 7 + Math.sin(g.time * 4) * 1.5, g.time); }
}
/** Smells, urges and trash talk, over everything. */
export function drawOver(p, g, { mid, ground, y, up }) {
  if (g.stink) { const n = g.stink > 4 ? 5 : 3; for (let i = 0; i < n; i += 1) { const k = (g.time * 0.7 + i / n) % 1; const x = mid - 16 + i * 8; for (let j = 0; j < 9; j += 1) p.dot(x + Math.sin(g.time * 5 + j * 0.8 + i) * 2, y + 30 - up - k * 34 - j, k > 0.75 && j % 2 ? '#5f8a3a' : '#a8d84a'); } for (let i = 0; i < 2; i += 1) { const a = g.time * (5 + i) + i * 3; p.rect(mid + Math.cos(a) * 17, y + 14 - up + Math.sin(a * 1.7) * 8, 2, 1, EDGE); } }
  const e = g.egg; if (e?.kind === 'skunk' && e.hit < 0.9) for (let i = 0; i < 9; i += 1) { const a = i * 0.7; const r = 6 + e.hit * 34; p.oval(e.x - 8 + Math.cos(a) * r * 1.2, ground - 18 + Math.sin(a) * r * 0.7, 5 - e.hit * 4, 4 - e.hit * 3, i % 2 ? '#a8d84a' : '#cdf07a'); }
  if (e?.kind === 'ghost') { const talk = e.past ? ['REMEMBER ME?', 'I WAS YOU', 'TRY RUNNING'][Math.min(2, Math.floor((e.x - mid) / Math.max(28, (p.w - mid) / 3)))] : e.t > 1 && g.pace > 1.45 ? 'HEY! WAIT!' : g.ghost; drawName(p, talk, e.x, y - 2); }
  if (g.oops) drawName(p, 'TOO LATE', mid, y + 8 - up); const u = g.gotta; if (u) { const l = Math.round(mid - 20); const hot = u.left < 5 && Math.floor(g.time * 6) % 2; p.rect(l - 1, y - up - 5, 42, 5, EDGE); p.rect(l, y - up - 4, 40 * clamp(u.left / HOLD), 3, hot ? '#ffffff' : u.left < 5 ? '#e8413c' : '#ffcf3f'); drawName(p, u.left > HOLD - 2 ? 'UH OH! TACOS!' : 'GOTTA GO!', mid, y - up - 5); }
}
/** Drawn instead of Trev when one of these has him busy. Also the end, if the end was a moose. */
export function drawEggScene(p, g, { mid, ground, y, belly }) {
  const s = g.scene; const { t } = s; const time = g.time; const shade = (x, r = 12) => p.rect(x - r, ground - 1, r * 2, 3, EDGE);
  if (s.kind === 'moosed' || s.kind === 'over') {
    const over = s.kind === 'over'; const x = s.ax ?? mid + 44; const k = over ? 0 : t < 0.9 ? 0 : t < 1.15 ? ease(span(t, 0.9, 1)) : 1 - ease(span(t, 1.15, 1.5)); const back = over ? 0 : ease(span(t, 0.5, 0.85)) * (1 - ease(span(t, 0.88, 1))) * 9; // a step back, for the run-up
    shade(x + 2, 26); p.stamp(drawMoose({ chew: Math.floor(time * 3) % 2, blink: Math.floor(time * 2) % 5 === 0 }), x - 42 + back - k * 17, ground - 76 + k * 2);
    if (!over && t < 1) { shade(mid); p.stamp(T.drawTrev({ mode: 'stand', frame: Math.floor(time * 8), belly, mood: t > 0.4 ? 'sad' : 'happy' }), mid - T.CX, y); }
    const f = t - 1; if (!over && f >= 0 && f < 1) { let q = T.drawTrev({ mode: 'jump', air: 0.5, belly, mood: 'dizzy' }); for (let i = 0; i < Math.floor(f * 14) % 4; i += 1) q = turned(q); p.stamp(q, mid - q.w / 2 - f * 26, y - f * 190); }
    if (!over && f >= 0 && f < 0.35) for (let i = 0; i < 12; i += 1) { const a = i * 0.524; const r = 4 + f * 70; p.rect(mid + 8 + Math.cos(a) * r, ground - 32 + Math.sin(a) * r, 2, 2, i % 2 ? '#ffffff' : '#ffcf3f'); }
    if (!over && t > 2.1 && t < 2.7) { const r = Math.round(Math.sin(span(t, 2.1, 2.7) * Math.PI) * 6); const [a, b] = [Math.max(14, mid - 28), 18]; p.rect(a - r, b, r * 2 + 1, 1, '#ffffff'); p.rect(a, b - r, 1, r * 2 + 1, '#ffffff'); p.rect(a - 1, b - 1, 3, 3, '#fff0a8'); drawName(p, 'TING', a, b + 22); }
    // All that ever came back down.
    if (over || t > 2.9) { const d = over ? 1 : span(t, 2.9, 3.5); const h = (1 - d * d) * 110; const q = new Pixels(10, 6); q.art(['.YYY....', '.YYYYY..', 'YYyyYYYY', 'WWWWWWWW'], 1, 1, { Y: '#ffcb35', y: '#f0a020', W: '#ffffff' }); p.stamp(q.edge(EDGE), mid - 12, ground - 5 - h); }
    drawName(p, over ? (Math.floor(time) % 4 < 2 ? 'CHOMP' : 'NEXT') : t < 0.65 ? 'OH REALLY?' : t < 2 ? 'BONK' : 'HMPH', x - 18, ground - 78); return;
  }
  if (s.kind === 'contest') {
    const x = seat(p.w, mid); const n = his(t); const mash = t >= BITE[0] && t < BITE[1]; const end = t >= BITE[1]; const win = won(s); const x0 = mid + 14; const x1 = Math.max(x0 + 14, x - 13); shade(mid); shade(x);
    const gulp = s.gulp && time - s.gulp < 0.1; const munch = mash && Math.floor(time * 9) % 2; rival(p, x, y - (end && !win ? Math.abs(Math.sin(time * 9)) * 5 : 0), { belly: Math.min(12, n * 0.7), frame: Math.floor(time * 6), mood: end ? (win ? 'dizzy' : 'happy') : munch ? 'happy' : 'effort' });
    p.stamp(T.drawTrev({ mode: end && win ? 'flex' : 'stand', belly, frame: Math.floor(time * (end ? 5 : 8)), squash: gulp ? 0.35 : 0, mood: end ? (win ? 'happy' : 'sad') : gulp ? 'happy' : '' }), mid - T.CX, y); table(p, x0, x1, ground, Math.max(end ? 0 : 1, HIS - Math.max(n, s.dogs)));
    const dog = (a, b) => { const q = new Pixels(12, 6); q.art(DOG, 1, 1, DOGS); p.stamp(q.edge(EDGE), a, b); }; if (mash && gulp) dog(mid + 12, y + 28); if (munch) dog(x - 24, y + 26);
    if (t < 0.9) drawName(p, 'HOT DOGS?', x, y + 4); else if (t < BITE[0]) drawName(p, 'MASH A BUTTON!', mid, y + 4); else if (mash) { drawName(p, `${s.dogs}`, mid, y + 4); drawName(p, `${n}`, x, y + 2); } else { drawName(p, win ? 'CHAMP!' : s.dogs < 3 ? 'NOT HUNGRY' : 'TOO FULL', mid, y + 4); drawName(p, win ? 'URP' : 'WINNER!', x, y - 6); } return;
  }
  // The blue box.
  const busy = t > 0.5 && t < 3.7; const j = busy ? Math.round(Math.sin(time * 38) * (Math.sin(t * 5) > -0.2 ? 1.6 : 0)) : 0; shade(mid + 1, 21); p.stamp(drawBooth({ open: !busy && t < 4.1 }), mid - 21 + j, ground - 74 - (busy && Math.sin(t * 5) > 0.6 ? 1 : 0));
  if (t <= 0.5) p.stamp(T.drawTrev({ mode: 'run', frame: Math.floor(time * 20), belly, mood: 'sad' }), mid - T.CX, y); if (busy) for (let i = 0; i < 4; i += 1) { const k = (time * 0.9 + i / 4) % 1; p.oval(mid + 11 + Math.sin(time * 3 + i) * 2, ground - 76 - k * 22, 1 + k * 3, 1 + k * 2, k > 0.6 ? '#5f8a3a' : '#a8d84a'); }
  if (t >= 3.7) { shade(mid); p.stamp(T.drawTrev({ mode: 'stand', frame: Math.floor(time * 6), belly, mood: 'happy' }), mid - T.CX, y); } drawName(p, t < 0.5 ? 'MOVE!' : t < 1.6 ? 'OCCUPIED' : t < 2.6 ? 'OH NO' : t < 3.7 ? 'WHY TACOS' : 'NEW MAN', mid, Math.max(12, ground - 78));
}
