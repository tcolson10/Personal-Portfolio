// The two worst ways to go: a moose who has had enough, and aliens who own power tools.
import { Pixels, turned } from './pixels.mjs';
import * as T from './trev.mjs';
import { EDGE, write } from './paintbox.mjs';
import { drawName } from './world.mjs';
import { drawMoose } from './eggs.mjs';
import { drawAlien, fade, gush, LENGTH, luck, puddle, RED, ship, splats, spurt } from './scenes.mjs';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)); const ease = (t) => t * t * (3 - 2 * t); const span = (t, a, b) => clamp((t - a) / (b - a)); const mix = (a, b, k) => a + (b - a) * k;

// ---- The moose --------------------------------------------------------------
/** Where the antler goes in, on his standing sprite. */
const HOLE = [33, 28]; const HIT = 1.2; const OFF = 3.2; const DOWN = 3.6;
/** A hole all the way through, with what comes out of one. */
function hole(q, x, y, along) { q.oval(x, y, 5, 4, RED[3]); q.oval(x, y, 4, 4, RED[0]); q.oval(x, y, 3, 2.5, '#22040b'); q.dot(x - 3, y - 2, '#fff1dc'); q.dot(x + 3, y + 1, '#fff1dc'); for (const [i, n] of [[-3, 5], [-1, 9], [1, 6], [3, 8]]) for (let j = 3; j < n; j += 1) { const [a, b] = along ? [x + j, y + i] : [x + i, y + j]; if (q.d[Math.round(b) * q.w + Math.round(a)]) q.dot(a, b, RED[i % 3 ? 0 : 1]); } }
/** The antler doing the work. */
function tine(p, x0, x1, y, bloody) { const q = new Pixels(p.w, p.h); for (let x = Math.round(x0); x <= x1; x += 1) { const k = x - x0; q.rect(x, y - (k > 5 ? 1 : 0), 1, k > 5 ? 3 : k > 2 ? 2 : 1, k < bloody ? RED[(x * 7) % 3] : '#d9b98a'); } p.stamp(q.edge(EDGE), 0, 0); }
/** `y` is the top of his sprite, `ground` the row under his shoes. The last frame is also the end of the game. */
export function drawGored(p, g, { mid, ground, y, belly }) {
  const s = g.scene; const over = s.kind === 'over'; const t = over ? LENGTH.moosed + s.t : s.t; const time = g.time; const shade = (x, r = 12) => p.rect(x - r, ground - 1, r * 2, 3, EDGE);
  const ax = s.ax ?? mid + 44; const stuck = mid + 47; const lift = t < HIT ? 0 : ease(span(t, 1.5, 1.9)) * 15 * (1 - ease(span(t, OFF - 0.1, OFF + 0.15))); const jerk = t > 1.9 && t < OFF - 0.1 ? Math.sin((t - 1.9) * 15) * 3.5 : 0;
  // A few steps back, then all of him at once.
  const x = t < 1 ? ax + ease(span(t, 0.4, 0.95)) * 22 : t < HIT ? mix(ax + 22, stuck, span(t, 1, HIT) ** 2) : t < OFF ? stuck + jerk : mix(stuck, mid + 62, ease(span(t, OFF, OFF + 0.5)));
  const ram = t > 0.6 && t < 4.3; const drop = ram ? Math.round(lift) : null; const [fx, fy] = [mid - T.CX + HOLE[0] + jerk, y + HOLE[1] - lift]; const lying = mid - 8; const wet = t >= HIT;
  puddle(p, lying - 16, ground + 2, t > DOWN ? Math.min(30, 5 + (t - DOWN) * 9) : 0); shade(x + 2, 26);
  const moose = () => p.stamp(drawMoose({ chew: Math.floor(time * 3) % 2, blink: !ram && Math.floor(time * 2) % 5 === 0, ram: drop, bloody: wet, walk: t < 0.95 && t > 0.4 ? time * 9 : t >= 1 && t < HIT ? time * 26 : null }), x - 42, ground - 76); const beam = y + HOLE[1] - lift;
  if (t < OFF) {
    shade(mid, wet ? 9 : 12); const q = T.drawTrev({ mode: wet ? 'jump' : 'stand', air: 0.5, frame: Math.floor(time * 8), belly, mood: wet ? 'dizzy' : t > 0.5 ? 'sad' : 'happy' });
    if (wet) { hole(q, ...HOLE); q.oval(20, 27, 2, 3, RED[1]); tine(p, fx - 23, fx, fy, 99); } // out through the back of his head
    p.stamp(q, mid - T.CX + jerk, y - lift); moose(); if (wet) tine(p, fx - 1, x - 34, fy, 8); else if (ram) tine(p, x - 64, x - 34, beam, 0);
  } else {
    const k = span(t, OFF, DOWN); const { p: q, floor } = T.drawFallen(T.TREV, { mode: 'stand', belly, mood: 'dizzy' }); hole(q, HOLE[1], T.W - 1 - HOLE[0], true); shade(lying, 28); p.stamp(q, lying - q.w / 2, ground - floor - 15 * (1 - k * k)); moose(); if (ram) tine(p, x - 64, x - 34, beam, 24);
    if (t > DOWN && !over) spurt(p, lying - 6, ground - 14, t - DOWN, -0.5, ground);
  }
  if (!over) { gush(p, fx - 14, fy, t - HIT, ground, 11); gush(p, fx, fy, t - HIT - 0.08, ground, 57); gush(p, fx, fy, t - 1.95, ground, 91); gush(p, fx, y + HOLE[1] - 15, t - OFF, ground, 133); if (wet && t < OFF) { spurt(p, fx - 16, fy, t - HIT, -1, ground); spurt(p, fx + 2, fy + 3, t - HIT, 0.4, ground); } }
  const say = over ? (Math.floor(time) % 4 < 2 ? 'CHOMP' : 'NEXT') : t < 0.95 ? 'OH REALLY?' : t < HIT ? '' : t < 2 ? 'CRUNCH' : t < OFF ? 'HOLD STILL' : t < 4.3 ? 'EW' : 'HMPH'; if (say) drawName(p, say, x - 18, ground - 78);
}

// ---- The other kind of science ----------------------------------------------
/** When each tool comes down, and which column of him it goes through. */
const CUTS = [[4.8, 59, 'saw'], [6.8, 50, 'chain'], [8.8, 39, 'blade']]; const THROUGH = 1.5; const JARS = 11.2; const PARTS = [[0, 39], [39, 50], [50, 59], [59, 68]];
const bloodied = (p, x, floor, n) => { for (let i = 0; i < n; i += 1) p.rect(x - 6 + ((i * 5) % 12), floor - 30 + ((i * 11) % 24), 1 + (i % 2), 1 + (i % 3 ? 0 : 1), RED[i % 3]); };
/** Part of him, with the wet ends showing. */
function slab(him, [a, b], left, right) {
  const q = new Pixels(b - a, him.h); for (let y = 0; y < him.h; y += 1) for (let x = a; x < b; x += 1) q.d[y * q.w + x - a] = him.d[y * him.w + x];
  for (const [open, x, d] of [[left, 0, 1], [right, q.w - 1, -1]]) if (open) { const rows = []; for (let y = 0; y < q.h; y += 1) if (q.d[y * q.w + x]) rows.push(y); for (const y of rows) { q.dot(x, y, RED[y % 3 ? 0 : 1]); if (y % 3) q.dot(x + d, y, RED[1]); } const m = rows[rows.length >> 1]; if (m) q.rect(x, m - 1, 1, 3, '#fff1dc'); } return q;
}
/** The tool, with its business end at `y`. */
function tool(p, kind, x, y, time, wet) {
  const q = new Pixels(p.w, p.h); const steel = wet ? '#c98a96' : '#d5d3e2'; q.rect(x - 1, 0, 3, Math.max(1, y - 22), '#77708a');
  if (kind === 'saw') { q.oval(x, y - 9, 8, 8, steel); for (let i = 0; i < 10; i += 1) { const a = i * 0.628 + time * 30; q.rect(x + Math.cos(a) * 9 - 0.5, y - 9 + Math.sin(a) * 9 - 0.5, 2, 2, wet && i % 2 ? RED[0] : '#ffffff'); } q.oval(x, y - 9, 2, 2, '#57546d'); q.rect(x - 7, y - 24, 15, 9, '#ffcf3f'); q.rect(x - 7, y - 18, 15, 2, '#c98f1e'); }
  else if (kind === 'chain') { q.rect(x - 2, y - 24, 5, 24, steel); for (let j = 0; j < 24; j += 1) if ((j + Math.floor(time * 40)) % 3 === 0) { q.dot(x - 3, y - j, wet ? RED[0] : '#57546d'); q.dot(x + 3, y - j, wet ? RED[2] : '#57546d'); } q.rect(x - 8, y - 35, 17, 11, '#e8622c'); q.rect(x - 8, y - 27, 17, 3, '#3d3b4f'); q.rect(x + 9, y - 33, 3, 6, '#3d3b4f'); }
  else if (kind === 'blade') { const j = Math.sin(time * 55) * 2; q.rect(x - 1, y - 22 + j, 3, 22, steel); for (let i = 0; i < 20; i += 2) q.dot(x - 2, y - i + j, wet ? RED[0] : '#ffffff'); q.rect(x - 5, y - 34, 11, 13, '#2f9e6b'); q.rect(x - 5, y - 25, 11, 3, '#1c5f45'); }
  else { q.rect(x, y - 12, 2, 12, steel); for (let i = 0; i < 12; i += 1) if ((i + Math.floor(time * 30)) % 3 === 0) q.dot(x + (i % 2), y - i, wet ? RED[0] : '#77708a'); q.rect(x - 4, y - 25, 10, 13, '#3f6fc4'); q.rect(x - 2, y - 14, 6, 3, '#3d3b4f'); }
  p.stamp(q.edge(EDGE), 0, 0);
}
/** Something of his, floating. */
function jar(p, x, base, w, content, label, time) {
  const h = 34; const q = new Pixels(w, h); q.rect(1, 5, w - 2, h - 6, '#2c6a58'); q.rect(1, 5, w - 2, 3, '#4b4180'); q.rect(1, 8, w - 2, 1, '#7ff0a0'); content(q, w / 2, 9); for (let i = 0; i < 4; i += 1) { const k = (time * 0.35 + i * 0.27) % 1; q.dot(3 + ((i * 7) % (w - 6)), h - 3 - k * 21, '#b8f5cc'); }
  q.rect(2, 10, 1, h - 16, '#cfeee0'); q.rect(1, 1, w - 2, 4, '#a79db8'); q.rect(1, 4, w - 2, 1, '#6f62a8'); for (let i = 0; i < 6; i += 1) q.rect(2 + ((i * 7) % (w - 5)), 3 + (i % 3) * 2, 2, 3 + (i % 4) * 2, RED[i % 3]); p.stamp(q.edge(EDGE), x, base - h); write(p, label, Math.round(x + (w - label.length * 4 + 1) / 2), base + 3, '#ffcf3f');
}
const crop = (from, x, y, w, h) => { const q = new Pixels(w, h); q.stamp(from, -x, -y); return q; };
const HEART = ['..aa.dd...', '.aa..dd.a.', '.rrrrrrrr.', 'rrhrrrrrrr', 'rhrrrrrrrr', 'rrrrrrrrrd', '.rrrrrrrd.', '..rrrrrd..', '...rrrd...', '....rd....'];
/** Nobody has mopped. */
function shelf(p, w, h, { t, time, cx, floor, belly }) {
  const base = floor - 44; const since = t - JARS; const out = Math.min(58, w / 2 - 15); for (const i of [-1, 0, 1]) splats(p, cx + i * 46, floor - 58, 9, floor, i * 37 + 60); puddle(p, cx + 4, floor + 5, 46); for (const d of [-1, 1]) { const x = cx + d * out; p.rect(x - 7, floor - 1, 15, 2, '#241d44'); p.stamp(drawAlien({ time: time + (d > 0 ? 0.4 : 0) }), x - (d > 0 ? 17 : 16), floor - 33 - Math.abs(Math.sin(time * 6 + d)) * (since > 2 && since < 3.4 ? 3 : 0), d > 0); bloodied(p, x, floor, 13); }
  const b = new Pixels(p.w, p.h); b.rect(cx - 54, base, 108, 11, '#8f86a8'); b.rect(cx - 54, base, 108, 1, '#c9c6d6'); b.rect(cx - 54, base + 2, 108, 7, '#352b5e'); p.stamp(b.edge(EDGE), 0, 0); for (let i = 0; i < 15; i += 1) { const n = 3 + luck(i + 3) * 15 * Math.min(1, since / 3); p.rect(cx - 52 + i * 7.4, base + 11, 1 + (i % 2), n, RED[i % 3]); } for (let i = 0; i < 4; i += 1) { const k = (time * 0.6 + i * 0.27) % 1; p.rect(cx - 37 + i * 24, base + 14 + k * k * 30, 1, 3, RED[0]); }
  const float = (i) => Math.round(Math.sin(time * 1.6 + i * 1.7)); const parts = [
    [20, 'ARM', (q, x, y) => q.stamp(turned(T.drawArm(true)), x - 5, y + 2 + float(0))],
    [32, 'SLOW', (q, x, y) => { const head = T.drawTrev({ only: 'head', belly, mood: since < 2.4 ? 'sad' : '', blink: Math.floor(time * 3) % 9 === 0 }); q.stamp(head, x - 31, y - 15 + float(1)); for (let i = 0; i < 6; i += 1) q.rect(x - 3 + i, y + 22 + float(1), 1, 1 + (i % 3), RED[i % 3]); }],
    [20, 'LEG', (q, x, y) => { const leg = crop(T.drawTrev({ mode: 'stand' }), 20, 53, 12, 14); q.stamp(leg, x - 6, y + 7 + float(2)); q.rect(x - 4, y + 6 + float(2), 6, 2, RED[0]); q.rect(x - 2, y + 5 + float(2), 2, 2, '#fff1dc'); }],
    [24, 'HEART', (q, x, y) => { const k = Math.sin(time * 7) > 0.6 ? 1 : 0; q.art(HEART, x - 5, y + 6 - k + float(3), { r: '#d3122b', h: '#ff8a90', d: '#7d0a1b', a: '#5f8fd4' }); }]];
  let x = cx - 51; for (const [i, [wide, label, draw]] of parts.entries()) { const k = span(since, 0.2 + i * 0.4, 0.45 + i * 0.4); if (k) jar(p, x, base - (1 - k * k) * 60, wide, draw, k === 1 ? label : '', time); x += wide + 2; }
  const say = [[2.3, 3.5, 'SCIENCE!', -1], [3.6, 99, Math.floor(since / 2.4) % 2 ? 'CALL MY COACH' : 'HELLO?', 0]].find(([a, c]) => since >= a && since < c); if (say) { const half = say[2].length * 2 + 4; drawName(p, say[2], clamp(say[3] ? cx - out : cx - 13, half, w - half), say[3] ? floor - 33 : base - 34); }
}
export function drawChop(g, w, h, { belly }) {
  const s = g.scene; const over = s.kind === 'over'; const t = over ? LENGTH.chop + s.t : s.t; const time = g.time; const p = new Pixels(w, h); const cx = Math.round(w / 2); const { floor, bed } = ship(p, w, h, time); const on = (a, b) => t >= a && t < b;
  if (t >= JARS) { shelf(p, w, h, { t, time, cx, floor, belly }); if (!over) fade(p, span(t, JARS, JARS + 0.3)); return p; }
  const n = CUTS.filter(([a]) => t >= a + THROUGH).length; const now = CUTS.find(([a]) => on(a, a + 2)); const biting = now && on(now[0] + 0.4, now[0] + THROUGH); const drill = on(3.4, 4.7); const drilling = on(3.8, 4.4); const hx = cx - 34;
  for (const [i, [a, c]] of CUTS.entries()) splats(p, hx + c, bed - 14, t - a - 0.4, floor, i * 41 + 9);
  // The screen, still taking his pulse.
  const sy = bed - 72; const q = new Pixels(w, h); q.rect(cx - 35, sy, 70, 27, '#a79db8'); q.rect(cx - 33, sy + 2, 66, 23, t > 3.2 ? '#5a1626' : '#0d2a24'); p.stamp(q.edge(EDGE), 0, 0); for (let i = 0; i < 62; i += 1) { const beat = (i + Math.floor(time * (t > 3.2 ? 80 : 40))) % 24; p.dot(cx - 31 + i, sy + 16 + (n === 3 ? 0 : beat === 3 ? -8 : beat === 4 ? 5 : beat === 5 ? -3 : 0), t > 3.2 ? '#ff5a5a' : '#7ff0a0'); }
  puddle(p, cx + 6, floor + 5, t > 5.4 ? Math.min(44, (t - 5.4) * 8) : 0); const b = new Pixels(w, h); b.rect(cx - 46, bed + 1, 93, 4, '#c9c6d6'); for (const d of [-1, 1]) b.rect(cx + d * 24 - 2, bed + 5, 5, floor - bed - 5, '#8f86a8'); p.stamp(b.edge(EDGE), 0, 0);
  // Him, in as many pieces as he is by now.
  const shake = biting || drilling || s.wiggle > 0 ? Math.round(Math.sin(time * 48) * 1.5) : 0; const { p: him, floor: low } = T.drawFallen(T.TREV, { mode: 'stand', belly, mood: biting || drilling || n > 1 ? 'dizzy' : 'sad' }); const cut = CUTS.map(([a]) => ease(span(t, a + THROUGH, a + THROUGH + 0.3))); const [c1, c2, c3] = cut; const move = [-c3 * 8, -c2 * 2, c2 * 2 + c1, c1 * 6 + c2 * 3];
  if (!n) p.stamp(him, hx + shake, bed - low); else PARTS.forEach((part, i) => p.stamp(slab(him, part, i > 0 && cut[3 - i] > 0, i < 3 && cut[2 - i] > 0), hx + part[0] + move[i] + (i <= 3 - n ? shake : 0), bed - low));
  if (t > 3.8) { const o = hx + 45; p.rect(o - 1, bed - 17, 3, 3, RED[3]); p.rect(o, bed - 15, 1, 6, RED[0]); }
  for (const [i, [a, c]] of CUTS.entries()) if (t > a + 0.5) { const x = hx + c + (i ? 0 : 2); p.rect(x - 6, bed + 1, 13, 2, RED[1]); for (let j = 0; j < 4; j += 1) { const k = (time * 1.3 + j * 0.27) % 1; p.rect(x - 5 + j * 3, bed + 4 + k * k * (floor - bed), 1, 3, RED[j % 3]); p.rect(x - 5 + j * 3, bed + 3, 1, 3 + ((j * 5) % 7), RED[j % 2]); } }
  if (on(0.5, 3.1)) { const x = cx - 38 + (1 - Math.abs(1 - span(t, 0.5, 3.1) * 2)) * 76; for (let j = sy + 28; j < bed; j += 1) for (let i = -3; i <= 3; i += 1) if (!i || (i + j) % 2) p.dot(x + i, j, i ? '#7ff0a0' : '#e8ffe0'); }
  if (drill) { const down = Math.min(span(t, 3.4, 3.8), 1 - span(t, 4.4, 4.7)); tool(p, 'drill', hx + 45, mix(sy + 22, bed - 13, ease(down)), time, t > 3.8); }
  if (now) { const [a, c, kind] = now; const k = t - a; const y = k < 0.4 ? mix(sy + 20, bed - 23, ease(k / 0.4)) : k < THROUGH ? mix(bed - 23, bed, (k - 0.4) / (THROUGH - 0.4)) : mix(bed, sy + 10, ease(span(k, THROUGH, 2))); tool(p, kind, hx + c + (biting ? shake : 0), y, time, k > 0.5); }
  if (drilling) gush(p, hx + 45, bed - 16, (t - 3.8) % 0.6, floor, 5);
  for (const [i, [a, c]] of CUTS.entries()) { const x = hx + c; for (let j = 0; j < 3; j += 1) gush(p, x, bed - 14, t - a - 0.45 - j * 0.35, floor, i * 100 + j * 31); spurt(p, x + (i ? -2 : 1), bed - 11, t - a - THROUGH, i === 2 ? 0.7 : i ? -0.6 : 0.8, floor); }
  const out = Math.min(58, w / 2 - 15); for (const d of [-1, 1]) { const x = cx + d * out; p.rect(x - 7, floor - 1, 15, 2, '#241d44'); p.stamp(drawAlien({ time: time + (d > 0 ? 0.4 : 0) }), x - (d > 0 ? 17 : 16), floor - 33 - (biting ? Math.abs(Math.sin(time * 9 + d)) * 2 : 0), d > 0); if (n) bloodied(p, x, floor, 4 + n * 3); }
  const say = [[0.4, 1.3, 'HUMAN?', 1], [1.4, 2.6, 'WHERE AM I?', 0], [2.7, 3.4, 'NEW PLAN', -1], [3.5, 4.6, 'IS THAT A DRILL?', 0], [4.8, 6.2, 'I NEED THOSE!', 0], [6.4, 7.2, 'OOPS', 1], [7.3, 8.6, 'NOT THE SHORTS!', 0], [8.8, 10.2, 'NOT THE FACE!', 0], [10.3, 11, 'GET THE JARS', -1]].find(([a, c]) => on(a, c)); if (say) { const half = say[2].length * 2 + 4; drawName(p, say[2], clamp(say[3] ? cx + say[3] * out : cx - 8, half, w - half), say[3] ? floor - 34 : bed - 27); }
  fade(p, Math.min(t / 0.5, (JARS - t) / 0.3)); return p;
}
