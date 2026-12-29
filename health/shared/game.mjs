// The game at the top of the page: run, jump for snacks, punch your friends, get cheered on by Shelby.
// No browser parts in here, so tests can play it.
import { noise, Pixels } from './pixels.mjs';
import * as T from './trev.mjs';
import { drawName, drawVerge, drawWorld, finishAt, PLACE_LENGTH, SNACKS } from './world.mjs';
import { PLACES } from './places.mjs';

const SPEED = 68; const FAST = 1.8; const SLOW = 0.45; const THEIRS = 42; const JUMP = 0.74; const HIGH = 32; const LAND = 0.13; const REACH = 9; const PUNCH = 0.34; const FLY = 0.55; const DOWN = 3.4; const BURST = 0.9;
const EDGE = '#1c1230'; const PARTY = ['#ffcf3f', '#ff7bac', '#7ff0cf', '#ffffff', '#e8413c', '#3f8fc4'];

export function newGame(random = Math.random) { return { x: Math.floor(random() * PLACES.length) * PLACE_LENGTH + 40, time: 0, run: 0, pace: 1, air: 0, land: 0, foot: -1, punch: 0, hit: false, dust: [], friend: null, met: 0, meet: 2, snack: null, next: 4, seen: 0, pop: null, line: null, love: 0, party: [], happy: 0, sad: 0, held: {}, until: {}, played: false, events: [] }; }
export function jump(g) { g.played = true; if (!g.air) { g.air = 0.001; g.land = 0; g.kick = true; } }
export function punch(g) { g.played = true; if (!g.punch) { g.punch = 0.001; g.hit = false; } }
/** `way` is 'fast' or 'slow'. Letting go still finishes a short burst, so a tap does something. */
export function hold(g, way, on) { if (on) { g.played = true; g.until[way] = g.time + BURST; g.until[way === 'fast' ? 'slow' : 'fast'] = 0; } g.held[way] = on; }
export const letGo = (g) => { g.held = {}; };

const middle = (w) => Math.round(w * (w < 200 ? 0.36 : 0.5));
/** Moves everything on by `dt` seconds, on a screen `w` wide. What happened is added to `g.events`. */
export function tick(g, dt, w, { done = false, still = false } = {}) {
  const mid = middle(w); g.time += dt; g.sad = Math.max(0, g.sad - dt); g.happy = Math.max(0, g.happy - dt); g.love = Math.max(0, g.love - dt);
  const on = (way) => g.held[way] || g.until[way] > g.time; const want = done ? 0 : (g.sad ? 0.62 : 1) * (on('fast') ? FAST : on('slow') ? SLOW : 1); g.pace = done ? 0 : g.pace + (want - g.pace) * Math.min(1, dt * 7); const v = SPEED * g.pace; g.x += dt * v;
  const puff = (x, n, wide) => { for (let i = 0; i < n; i += 1) { const s = n > 2 ? i / (n - 1) - 0.5 : 0; g.dust.push({ x: x + (n > 2 ? s * wide : i * 3), vx: n > 2 ? s * 60 : -8 - i * 9, y: 0, vy: 9 + ((i * 7) % 5) * 3, age: 0, r: n > 2 ? 1.6 + (i % 2) * 0.8 : 1.7 }); } };
  // The road moves his feet: one stride of drawings per stride of ground, so nothing slides.
  if (!g.air) g.run += (dt * v * T.FRAMES) / T.STRIDE; const frame = Math.floor(g.run) % T.FRAMES;
  if (g.kick) { g.kick = false; puff(mid - 5, 3, 8); } if (g.air) { g.air += dt; if (g.air > JUMP) { g.air = 0; g.land = LAND; g.run = 0; puff(mid - 5, 5, 30); } } g.land = Math.max(0, g.land - dt); if (g.punch) { g.punch += dt; if (g.punch > PUNCH) g.punch = 0; }
  if (g.pace > 0.2 && !g.air && frame !== g.foot && frame % 6 === 4) puff(mid - 5, g.pace > 1.4 ? 3 : 2, 6); g.foot = frame;
  g.dust = g.dust.filter((d) => { d.age += dt; d.x += (d.vx - v * 0.6) * dt; d.y += d.vy * dt; return d.age < 0.42; });
  g.party = g.party.filter((c) => { c.age += dt; c.vy += 90 * dt; c.x += (c.vx - v * 0.25) * dt; c.y += Math.min(c.vy, 34) * dt; return c.age < 2.6; });
  if (g.pop) { g.pop.age += dt; if (g.pop.age > 0.34) g.pop = null; }
  if (still || done) return;
  const t = g.air / JUMP; const up = g.air ? 4 * t * (1 - t) * HIGH : 0;
  if (!g.snack && g.time > g.next) { g.snack = { x: w + 6, kind: SNACKS[g.seen % SNACKS.length] }; g.seen += 1; }
  if (g.snack) { g.snack.x -= dt * v; if (up > 12 && Math.abs(g.snack.x + 4 - mid - REACH) < 13) { g.pop = { x: g.snack.x, age: 0 }; g.snack = null; g.happy = 1.4; g.next = g.time + 3; g.events.push('snack'); } else if (g.snack.x < -10) { g.snack = null; g.next = g.time + 3; } }
  // Friends on the same road, going slower. Dawdle and they come past from behind.
  if (!g.friend && g.time > g.meet) { const ahead = v > THEIRS + 5; g.friend = { who: T.FRIENDS[g.met % T.FRIENDS.length], x: ahead ? w + 30 : -30, run: 0, fell: 0, ahead }; g.met += 1; }
  const f = g.friend; if (f) {
    if (f.fell) { const before = f.fell; f.fell += dt; f.x += ((f.fell < FLY ? 105 : 0) - v) * dt; if (before < FLY && f.fell >= FLY) puff(f.x, 6, 36); if (f.fell > DOWN) { f.fell = 0; f.cross = true; } } else { f.x += (THEIRS * (f.cross ? 1.3 : 1) - v) * dt; f.run += (dt * THEIRS * T.FRAMES) / T.STRIDE; if (f.ahead && f.x < mid) f.ahead = false; else if (!f.ahead && f.x > mid + 14) { f.ahead = true; if (g.played) g.events.push('passed'); } }
    if (g.punch && !g.hit && !f.fell && up < 20 && f.x - mid > -8 && f.x - mid < 42) { g.hit = true; f.fell = 0.001; f.ahead = false; g.happy = 1.1; g.pop = { x: f.x - 6, age: 0, low: true }; g.events.push('punch'); }
    if (f.x < -44 || f.x > w + 44) { g.friend = null; g.meet = g.time + 2.5; }
  }
  const line = finishAt(w, g.x); if (line !== null && g.line !== null && g.line > mid && line <= mid) { g.happy = 3; g.love = 4.5; const r = noise(Math.floor(g.x)); for (let i = 0; i < 90; i += 1) g.party.push({ x: mid - 20 + r() * 110, y: -12 - r() * 50, vx: (r() - 0.3) * 40, vy: r() * 20, age: -r() * 0.5, c: PARTY[i % PARTY.length] }); g.events.push('finish'); } g.line = line;
}

const HEART = ['.r.r.', 'rwrrr', 'rrrrr', '.rrr.', '..r..'];
function shelby(p, g, x, y, mid) { const n = Math.floor(g.time * 9); const hop = Math.abs(Math.sin(g.time * 6)) * 3; p.rect(x - 11, y + T.FEET, 22, 2, EDGE); p.stamp(T.drawRunner(T.SHELBY, { mode: 'cheer', frame: n, mood: n % 24 < 17 ? 'smile' : '', blink: n % 31 < 2 }), x - (x > mid ? T.W - T.CX : T.CX), y - hop, x > mid); for (let i = 0; i < 5; i += 1) { const k = (g.time * 0.55 + i / 5) % 1; if (g.love || i < 2) p.art(HEART, x - 2 + Math.sin(k * 6 + i * 2) * 9, y + 6 - k * 24, { r: '#ff4f7d', w: '#ffd0dc' }); } drawName(p, 'SHELBY', x, y + 7); }
/** Paints one frame. */
export function drawGame(g, world, w, h, { done = false, belly = 0 } = {}) {
  const p = new Pixels(w, h); const mid = middle(w); const ground = drawWorld(p, world, g.x, g.time); const y = ground - T.FEET - 1; const t = g.air / JUMP; const up = g.air ? Math.round(4 * t * (1 - t) * HIGH) : 0;
  const line = finishAt(w, g.x); if (done) shelby(p, g, mid + 38, y - 5, mid); else if (line !== null) shelby(p, g, line + 62, y - 7, mid);
  if (g.snack) { const sy = ground - 84 + Math.round(Math.sin(g.time * 5) * 2); const q = new Pixels(10, 10); q.art(g.snack.kind[1], 1, 1, g.snack.kind[2]); p.stamp(q.edge(EDGE), g.snack.x - 1, sy - 1); const n = Math.floor(g.time * 6) % 8; if (n < 3) { const [gx, gy] = [g.snack.x + 9, sy - 2]; p.dot(gx, gy, '#ffffff'); if (n === 1) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.dot(gx + i, gy + j, '#ffffff'); } }
  const f = g.friend; if (f && !f.fell) { p.rect(f.x - 10, ground - 6, 20, 2, EDGE); p.stamp(T.drawRunner(f.who, { mode: 'run', frame: Math.floor(f.run), mood: f.cross ? 'effort' : Math.abs(f.x - mid) < 34 ? 'smile' : '' }), f.x - T.CX, y - 6); }
  if (f?.fell) { const { p: q, floor } = T.drawFallen(f.who); const k = Math.min(1, f.fell / FLY); const high = 4 * k * (1 - k) * 26; p.rect(f.x - 20, ground - 6, 40, 2, EDGE); p.stamp(q, f.x - q.w / 2, ground - 5 - floor - high); if (k === 1) for (let i = 0; i < 4; i += 1) { const a = g.time * 5 + i * 1.57; p.art(['.y.', 'yyy', '.y.'], f.x - 23 + Math.cos(a) * 11, ground - 38 + Math.sin(a) * 3, { y: i % 2 ? '#ffffff' : '#ffcf3f' }); } }
  { const r = Math.max(5, 12 - up * 0.2); for (let j = 0; j < 3; j += 1) p.rect(mid - r + (j === 1 ? 0 : 2), ground - 1 + j, (r - (j === 1 ? 0 : 2)) * 2, 1, EDGE); }
  for (const d of g.dust) { const k = d.age / 0.42; p.oval(d.x, ground - d.y, d.r * (1 - k * 0.7), d.r * (1 - k * 0.7), k < 0.5 ? '#e9dff0' : '#a99fc0'); }
  if (g.pace > 1.35) for (let i = 0; i < 6; i += 1) { const k = (g.time * 3 + i * 0.37) % 1; p.rect(mid - 18 - k * 42, y + 10 + ((i * 11) % 46) - up, 9 - k * 5, 1, '#fff6e2'); }
  p.stamp(T.drawTrev({ mode: done ? 'flex' : g.air ? 'jump' : 'run', frame: done ? Math.floor(g.time * 4) : Math.floor(g.run) % T.FRAMES, air: t, squash: g.land / LAND, punch: g.punch / PUNCH, belly, mood: g.happy || done ? 'happy' : g.sad ? 'sad' : '' }), mid - T.CX, y - up);
  if (f) { if (f.fell) drawName(p, f.who.ouch, Math.round(f.x) + 4, ground - 44 - (f.fell < FLY ? 8 : 0)); else drawName(p, f.who.name, Math.round(f.x) + 3, y + 6 - (f.who.leg + f.who.back)); }
  if (g.sad && !g.air) for (let i = 0; i < 2; i += 1) { const k = (g.time * 1.6 + i * 0.5) % 1; p.rect(mid - 4 - k * 9, y + 14 + i * 4 - Math.sin(k * 3.1) * 6 + k * 5, 1, 2, '#9fdcff'); }
  if (g.pop) { const k = g.pop.age * 40; const at = g.pop.low ? y + 24 : ground - 84; for (let i = 0; i < 8; i += 1) p.rect(g.pop.x + 4 + Math.cos(i * 0.785) * k, at + 4 + Math.sin(i * 0.785) * k, 2, 2, i % 2 ? '#ffffff' : '#ffcf3f'); }
  for (const [i, c] of g.party.entries()) if (c.age > 0) { const flat = Math.floor(c.age * 9 + i) % 2; p.rect(c.x, c.y, flat ? 3 : 2, flat ? 1 : 2, c.c); }
  drawVerge(p, world, g.x); return p;
}
