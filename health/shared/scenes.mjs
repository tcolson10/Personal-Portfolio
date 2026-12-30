// What happens if you punch the wrong stranger. Aliens take him up for a minute, or for parts. Bigfoot waits, then takes him home. Coach doesn't wait.
import { ink, noise, Pixels, turned } from './pixels.mjs';
import * as T from './trev.mjs';
import { COW, cowInk, EDGE } from './paintbox.mjs';
import { drawName, SNACKS } from './world.mjs';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)); const ease = (t) => t * t * (3 - 2 * t); const span = (t, a, b) => clamp((t - a) / (b - a)); const mix = (a, b, k) => a + (b - a) * k;
/** Seconds each scene runs. Space is measured by distance instead: ten seconds at a jog, less if he hurries. */
export const LENGTH = { abduct: 5.4, lab: 16, chop: 15.4, space: 10, back: 3.6, grab: 4.4, beat: 6.4, cave: 12.6, escape: 6.4, moosed: 6.4, contest: 10.4, potty: 5.4 };

// ---- The strangers ---------------------------------------------------------
const BW = 92; const BH = 84;
/** Bigfoot's walk, worked out from the ground he covers, so a planted foot stays planted. */
export const BIG_STRIDE = 52; export const bigStep = (x) => (x / BIG_STRIDE) * Math.PI * 2;
/** Highest as his legs pass each other, lowest as a foot lands. */
const bigBob = (step) => (step === null ? 0 : Math.abs(Math.cos(step)) * 2.5);
function bigFoot(a) { const u = ((((a / (Math.PI * 2) + 0.25) % 1) + 1) % 1) * 2; const r = BIG_STRIDE / 4; return u < 1 ? { x: mix(-r, r, ease(u)), up: Math.sin(u * Math.PI) * 6 } : { x: mix(r, -r, u - 1), up: 0 }; }
/** Bigfoot, facing right, soles on the last row but two. `near` and `far` are where his hands are, from the middle of his feet. */
export function drawBigfoot({ step = null, near = null, far = null, mouth = 0, mad = false, blink = false } = {}) {
  const p = new Pixels(BW, BH); const [a, b, hi, skin] = ['#7a5138', '#59392a', '#976a4a', '#c99a78']; const X = 40; const Y = BH - 3; const part = (fn) => { const q = new Pixels(BW, BH); fn(q); p.stamp(q.edge('#2b1a18'), 0, 0); };
  const bob = bigBob(step); const leg = (s, k, hue) => part((q) => { const foot = step === null ? { x: 0, up: 0 } : bigFoot(step + k); const lift = foot.up; const fx = X + s + foot.x; q.limb(X + s * 0.6, Y - 26 - bob, (X + s + fx) / 2 + 2, Y - 13 - lift, 6, 5, hue, b); q.limb((X + s + fx) / 2 + 2, Y - 13 - lift, fx, Y - 3 - lift, 5, 4, hue, b); q.rect(fx - 4, Y - 3 - lift, 14, 4, hue); q.rect(fx + 7, Y - 3 - lift, 3, 3, skin); });
  const arm = ([hx, hy], s, hue) => part((q) => { const [sx, sy] = [X + s, Y - 50 - bob]; const [ex, ey] = [X + hx, Y + hy]; const [mx, my] = [(sx + ex) / 2 - 3, (sy + ey) / 2 + 6]; q.limb(sx, sy, mx, my, 5.5, 4.5, hue, b); q.limb(mx, my, ex, ey, 4.5, 3.5, hue, b); q.oval(ex, ey, 3, 3, skin); });
  // Left to themselves, his arms swing against his legs.
  const loose = (k, s) => { const w = step === null ? 0.25 : Math.sin(step + k); return [s + 3 + w * 13, -25 - bob - Math.abs(w) * 5]; }; near ||= loose(Math.PI, 0); far ||= loose(0, 6);
  arm(far, 6, b); leg(5, Math.PI, b);
  part((q) => { q.oval(X, Y - 40 - bob, 14, 17, a); q.oval(X + 5, Y - 36 - bob, 7, 10, hi); }); leg(-4, 0, a);
  part((q) => { const [x, y] = [X + 6, Y - 66 - bob]; q.oval(x, y, 10, 10, a); q.oval(x - 2, y - 8, 6, 4, a); q.oval(x + 5, y + 1, 6, 7, skin); q.rect(x - 1, y - 5, 12, 2, b); if (mad) { q.dot(x + 4, y - 3, b); q.dot(x + 7, y - 3, b); } for (const i of [2, 7]) if (blink) q.rect(x + i, y - 1, 2, 1, EDGE); else { q.rect(x + i, y - 2, 2, 3, '#ffffff'); q.rect(x + i + 1, y - 1, 1, 2, EDGE); } q.rect(x + 7, y + 2, 3, 1, '#9a6a4e'); if (mouth) { q.rect(x + 2, y + 4, 8, 1 + mouth * 2, '#4a1a26'); q.dot(x + 3, y + 4, '#ffffff'); q.dot(x + 8, y + 4, '#ffffff'); } else q.rect(x + 3, y + 5, 6, 1, '#6b3a2c'); });
  arm(near, -6, a);
  const fur = ink(a); for (let y = 0; y < BH; y += 1) for (let x = 0; x < BW; x += 1) if (p.d[y * BW + x] === fur) { const k = (x * 7 + y * 5) % 13; if (k === 0) p.dot(x, y, b); else if (k === 6) p.dot(x, y, hi); }
  return p;
}
export const stampBigfoot = (p, x, floor, pose, flip = false) => p.stamp(drawBigfoot(pose), x - (flip ? BW - 40 : 40), floor - BH + 2, flip);

/** An alien, about waist high. `gun` is for when he has stopped being friendly. */
export function drawAlien({ time = 0, walk = false, gun = false, down = false } = {}) {
  const p = new Pixels(34, 36); const g = '#8fdc6a'; const d = '#5fae48'; const s = walk ? Math.sin(time * 9) * 3 : 0; const w = Math.floor(time * 5) % 2;
  if (down) { p.oval(9, 27, 7, 6, g); p.line(15, 28, 26, 31, 6, g); p.line(24, 30, 30, 26, 2, g); for (const x of [6, 11]) { p.dot(x - 1, 25, EDGE); p.dot(x + 1, 25, EDGE); p.dot(x, 26, EDGE); p.dot(x - 1, 27, EDGE); p.dot(x + 1, 27, EDGE); } return p.edge('#16301f'); }
  p.line(15, 26, 15 + s, 32, 3, d); p.line(18, 26, 18 - s, 32, 3, g); p.rect(12, 17, 9, 10, g); p.rect(12, 17, 2, 10, d); p.oval(16, 9, 9, 7, g); p.oval(12, 9, 2, 3, EDGE); p.oval(19, 9, 2, 3, EDGE); p.dot(12, 7, '#ffffff'); p.dot(19, 7, '#ffffff'); p.line(13, 3, 11, 1, 1, d); p.line(19, 3, 21, 1, 1, d);
  if (gun) { p.rect(13, 14, 5, 1, EDGE); p.rect(11, 5, 4, 1, EDGE); p.rect(18, 5, 4, 1, EDGE); p.line(13, 20, 6, 19, 2, g); p.rect(1, 17, 6, 2, '#d5d3e2'); p.rect(4, 19, 2, 2, '#77708a'); } else { p.rect(14, 14, 5, 1, d); p.line(13, 20, 8, 17 - w * 5, 2, g); p.line(20, 20, 24, 23, 2, g); }
  return p.edge('#16301f');
}
export function drawShip(time) { const p = new Pixels(66, 27); p.oval(32, 9, 13, 8, '#9fe6ea'); p.oval(28, 5, 3, 2, '#ffffff'); p.oval(33, 10, 4, 4, '#8fdc6a'); p.dot(32, 9, EDGE); p.dot(35, 9, EDGE); p.oval(32, 17, 30, 5, '#a79db8'); p.oval(32, 20, 22, 4, '#6f62a8'); for (let i = 0; i < 7; i += 1) p.rect(6 + i * 8, 16, 3, 2, (Math.floor(time * 7) + i) % 3 ? '#ffcf3f' : '#ff5a5a'); return p.edge(EDGE); }

// ---- Shared bits -----------------------------------------------------------
/** Only the part of a picture below a row, so he can vanish into the ship. */
function below(p, q, x, y, row) { const cut = Math.max(0, Math.round(row - y)); if (cut >= q.h) return; const r = new Pixels(q.w, q.h - cut); r.d.set(q.d.subarray(cut * q.w)); p.stamp(r, x, y + cut); }
function beam(p, x, top, floor, time) { for (let j = 0; j < floor - top; j += 1) { const r = 9 + j * 0.16; for (let i = -Math.floor(r); i <= r; i += 1) if ((i + j + Math.floor(time * 14)) % 3 === 0) p.dot(x + i, top + j, '#d8f27a'); } }
const GRID = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Dissolves to black, a pixel at a time. `k` is how much of the picture is left. */
export function fade(p, k) { if (k >= 1) return; const v = ink('#07050f'); for (let y = 0; y < p.h; y += 1) for (let x = 0; x < p.w; x += 1) if (GRID[(y & 3) * 4 + (x & 3)] >= k * 16) p.d[y * p.w + x] = v; }
function burst(p, x, y, age) { if (age < 0 || age > 0.7) return; for (let i = 0; i < 12; i += 1) { const a = i * 0.524; const r = age * (24 + (i % 3) * 10); const [bx, by] = [x + Math.cos(a) * r, y + Math.sin(a) * r + age * age * 30]; p.rect(bx, by, 2, 2, i % 4 ? '#ffcf3f' : '#ffffff'); } }

/** Blood. Everything is worked out from its number, so a stain stays where it landed. */
export const RED = ['#d3122b', '#a80d22', '#ff3a45', '#7d0a1b']; export const luck = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
/** The moment something comes off: drops thrown every way, falling to the floor. */
export function gush(p, x, y, age, floor, seed) {
  if (age < 0 || age > 1.6) return;
  for (let i = 0; i < 70; i += 1) { const [a, b, c] = [luck(seed + i), luck(seed + i + 200), luck(seed + i + 400)]; const t = age - a * 0.25; if (t < 0) continue; const dx = x + (b - 0.5) * 150 * t; const dy = y - (20 + c * 75) * t + 110 * t * t; if (dy > floor + 3 + a * 14) continue; const r = i % 6 === 0 ? 3 : i % 2 ? 2 : 1; p.rect(dx, dy, r, r + (i % 3 === 0 ? 1 : 0), RED[i % 3]); }
}
/** What keeps coming out afterwards, in time with his heart, a little weaker every beat. */
export function spurt(p, x, y, age, way, floor) {
  if (age < 0.1 || age > 7) return; const left = 1 - age / 7;
  for (let i = 0; i < 34; i += 1) { const t = ((age * 1.5 + i / 34) % 1) * 0.8; const born = age - t; if (born < 0) continue; const push = left * (0.45 + 0.55 * Math.max(0, Math.sin(born * 8))); const dx = x + way * (6 + push * 42) * t; const dy = y - push * 62 * t + 130 * t * t; if (dy < floor + 8) p.rect(dx, dy, i % 3 ? 2 : 1, 2, RED[i % 3]); }
}
/** Splats on the back wall, with runs creeping down from the big ones. */
export function splats(p, x, y, age, floor, seed) {
  if (age < 0.12) return;
  for (let i = 0; i < 16; i += 1) { const [a, b, c] = [luck(seed + i), luck(seed + i + 50), luck(seed + i + 90)]; if (age < 0.12 + a * 0.4) continue; const sx = x + (a - 0.5) * 110; const sy = y - 26 + (b - 0.5) * 56; const r = i % 4 ? c * 1.6 : 2.5 + c * 2.5; if (sy > floor - 3) continue; p.oval(sx, sy, r, r * 0.8, RED[i % 2 ? 1 : 3]); if (r > 2) { p.dot(sx - r - 2, sy + 1, RED[1]); p.dot(sx + r + 2, sy - 2, RED[1]); p.rect(sx, sy, 1, Math.min(floor - sy, Math.min(age * 5, 8 + c * 18)), RED[3]); p.rect(sx + 2, sy, 1, Math.min(floor - sy, Math.min(age * 3, 4 + b * 10)), RED[3]); } }
}
/** The puddle, still spreading. */
export function puddle(p, x, y, size) { if (size <= 0) return; p.oval(x, y, size, size * 0.17 + 1, RED[3]); p.oval(x + size * 0.5, y + 2, size * 0.6, size * 0.13 + 1, RED[3]); p.oval(x - 1, y, size * 0.86, size * 0.13, RED[1]); p.oval(x + size * 0.5, y + 2, size * 0.45, size * 0.09, RED[1]); p.rect(x - size * 0.5, y - size * 0.06, size * 0.4, 1, RED[2]); }

// ---- On the road -----------------------------------------------------------
/** Draws the parts of a kidnapping that happen on the road. `y` is the top of his sprite, `ground` the row under his shoes. */
export function drawTaking(p, g, { mid, ground, y, belly }) {
  const s = g.scene; const { t } = s; const time = g.time; const top = Math.max(1, y - 44); const him = (o) => T.drawTrev({ belly, ...o });
  if (s.kind === 'grab') {
    const bx = t < 1.3 ? mix(-50, mid - 26, ease(t / 1.3)) : t < 2.1 ? mid - 26 : mix(mid - 26, p.w + 40, span(t, 2.1, LENGTH.grab) ** 1.5); const run = t < 1.3 || t > 2.1; const step = run ? bigStep(bx + g.x) : null; const bob = bigBob(step); const lift = ease(span(t, 1.35, 2)); const carry = () => { const { p: q } = T.drawFallen(T.TREV, { belly }); p.stamp(q, bx - q.w / 2 + mix(24, -13, lift), ground - mix(52, 86, lift) - bob); }; if (t < 1.35) p.stamp(him({ mode: 'run', frame: Math.floor(g.run) % T.FRAMES, mood: t > 0.8 ? 'happy' : '' }), mid - T.CX, y);
    p.rect(bx - 14, ground - 1, 30, 3, EDGE); if (lift > 0.6) carry(); // over the shoulder, so everybody can see everybody's face
    stampBigfoot(p, bx, ground + 2, { step, near: lift ? [mix(22, 10, lift), mix(-34, -57, lift) - bob] : [20, -46 - bob], far: lift ? [mix(26, 18, lift), mix(-34, -58, lift) - bob] : [28, -44 - bob], mouth: t < 1.6 || (t > 2.3 && t < 3) ? 2 : 0, mad: true });
    if (t >= 1.35) { if (lift <= 0.6) carry(); drawName(p, t < 3 ? 'HELP!' : 'NOT COOL!', bx, Math.max(12, ground - 82)); } else drawName(p, 'BIGFOOT', Math.max(20, bx), Math.max(12, ground - 74)); return;
  }
  if (s.kind === 'beat') {
    const run = (x, o = {}) => { p.rect(x - 12, ground - 1, 24, 3, EDGE); p.stamp(T.drawRunner(T.COACH, { mode: 'run', frame: Math.floor(time * 16), ...o }), x - T.CX, y + 1); }; const flat = t > 4;
    if (t < 1.1) { p.stamp(him({ mode: 'run', frame: Math.floor(g.run) % T.FRAMES, mood: t > 0.6 ? 'happy' : '' }), mid - T.CX, y); const x = mix(-34, mid - 18, t / 1.1); run(x); drawName(p, 'COME HERE!', Math.max(24, x), y + 6); return; }
    if (flat) { const { p: q, floor } = T.drawFallen(T.TREV, { belly, bruised: true }); p.stamp(q, mid - q.w / 2, ground - floor); for (let i = 0; i < 4; i += 1) { const a = time * 5 + i * 1.57; p.art(['.y.', 'yyy', '.y.'], mid - 23 + Math.cos(a) * 11, ground - 33 + Math.sin(a) * 3, { y: i % 2 ? '#ffffff' : '#ffcf3f' }); } const x = t < 5.2 ? mid + 34 : mid + 34 + (t - 5.2) * 110; run(x, t < 5.2 ? { mode: 'stand', frame: Math.floor(time * 6) } : {}); drawName(p, t < 5.2 ? 'GOOD TALK' : 'HYDRATE!', Math.min(p.w - 20, x), y + 6); }
    const k = flat ? 1 - span(t, 4, 4.5) : ease(span(t, 1.1, 1.4)); if (k <= 0) return; const r = noise(Math.floor(time * 12)); const cy = ground - 26; for (let i = 0; i < 16; i += 1) { const a = i * 0.393 + time * 2; const d = 20 * k; p.oval(mid + Math.cos(a) * d * 1.35, cy + Math.sin(a) * d, (7 + r() * 5) * k, (7 + r() * 4) * k, i % 3 ? '#e9dff0' : '#c9bfd8'); } p.oval(mid, cy, 24 * k, 18 * k, '#f6f0fa');
    if (!flat) { for (let i = 0; i < 4; i += 1) { const a = r() * 6.28; const [x, z] = [mid + Math.cos(a) * 32, cy + Math.sin(a) * 23]; const hue = i % 2 ? '#8f5638' : '#f8c6a4'; const q = new Pixels(16, 16); q.line(8, 8, 8 - Math.cos(a) * 7, 8 - Math.sin(a) * 7, 4, i % 2 ? '#25a07f' : hue); q.oval(8, 8, 3, 3, hue); p.stamp(q.edge(EDGE), x - 8, z - 8); } for (let i = 0; i < 5; i += 1) { const a = r() * 6.28; p.art(['..y..', '..y..', 'yyyyy', '..y..', '..y..'], mid + Math.cos(a) * 42, cy + Math.sin(a) * 28, { y: i % 2 ? '#ffcf3f' : '#ff5a4a' }); } if (Math.floor(time * 3) % 2) { const q = new Pixels(36, 36); q.stamp(him({ only: 'head', mood: 'dizzy' }), -14, -6); p.stamp(q, mid - 20, cy - 24); } const n = Math.floor(t * 2.2); drawName(p, ['POW!', 'BAM!', 'OOF!', 'MY FACE!'][n % 4], mid + (n % 2 ? 26 : -26), cy - 26 - (n % 3) * 6); } return;
  }
  const back = s.kind === 'back'; const down = back ? ease(span(t, 0, 0.8)) : ease(span(t, 1.1, 2)); const off = back ? span(t, 2.4, 3.5) : span(t, 4.1, 5.3); const sy = mix(-34, top, down) - off * off * 90; const sx = mid + off * off * 150 + Math.sin(time * 3) * 1.5; const bottom = sy + 23;
  const up = back ? 1 - ease(span(t, 0.8, 2.1)) : ease(span(t, 2.1, 3.7)); const lit = back ? t > 0.7 && t < 2.3 : t > 2 && t < 4; const at = y - up * (y - top + 24); if (lit) beam(p, mid, bottom, ground + 1, time);
  const zap = !back && t > 0.7 && t < 2; if (!back || t > 0.8) { const pose = { mode: up > 0.02 ? 'jump' : 'stand', air: 0.5, frame: Math.floor(time * 8), squash: zap && Math.floor(time * 16) % 2 ? 0.5 : 0, mood: 'dizzy' }; if (up < 1) below(p, him(pose), mid - T.CX + (zap ? Math.floor(time * 20) % 2 : 0), at, up > 0.02 ? bottom - 3 : -99); }
  if (!back) { const ax = s.ax; const lag = ease(span(t, 2.7, 3.9)); const ay = ground - 33; if (lag < 1) below(p, drawAlien({ time, down: t < 0.55, gun: t >= 0.55 }), mix(ax, mid, lag) - 16, mix(ay, top + 10, lag), lag > 0.02 ? bottom - 3 : -99); if (zap) for (let i = 0; i < ax - 16 - mid; i += 1) p.rect(mid + 2 + i, ay + 17 + Math.round(Math.sin(i * 0.9 + time * 40) * 2), 1, 2, i % 3 ? '#d8f27a' : '#ffffff'); if (t < 1.9) drawName(p, t < 0.55 ? 'OW!' : 'GET HIM!', ax, ay - 2); }
  p.stamp(drawShip(time), sx - 32, sy); if (back && t > 2.2) drawName(p, 'BYE!', Math.min(p.w - 12, sx + 26), Math.max(12, sy + 6));
}

// ---- The ship ---------------------------------------------------------------
/** The room they work in. Says where its floor is, and the table. */
export function ship(p, w, h, time) {
  const cx = Math.round(w / 2); const floor = h - Math.max(12, Math.round((h - 110) / 2)); const bed = floor - 21;
  // Walls that curve away, ribs, a strip of lights and two windows with home going by.
  const wall = ['#2c2450', '#352b5e', '#40346e']; for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = Math.abs(x - cx) / (w / 2); p.dot(x, y, y >= floor ? (y === floor ? '#8f86c4' : (x + (y - floor) * 2) % 18 === 0 ? '#3a3166' : '#4b4180') : wall[k < 0.4 ? 2 : k < 0.75 ? 1 : 0]); }
  for (let x = cx % 46; x < w; x += 46) p.rect(x, 0, 2, floor, '#241d44'); for (let x = 3; x < w; x += 9) p.rect(x, floor - 4, 4, 2, (Math.floor(time * 5) + x) % 4 ? '#5b4f96' : '#d8f27a');
  const side = Math.min(92, w / 2 - 20); for (const d of w > 200 ? [-1, 1] : []) { const [x, y] = [cx + d * side, bed - 38]; p.oval(x, y, 15, 15, '#8f86c4'); p.oval(x, y, 12, 12, '#080616'); const r = noise(d + 4); for (let i = 0; i < 9; i += 1) { const a = r() * 6.28; const m = r() * 11; p.dot(x + Math.cos(a) * m, y + Math.sin(a) * m, '#ffffff'); } if (d > 0) { p.oval(x + 2, y + 3, 6, 6, '#3f8fd4'); p.oval(x, y + 2, 3, 2, '#4fae5a'); p.oval(x + 4, y + 5, 2, 1, '#4fae5a'); } }
  return { floor, bed };
}
/** What they do to him in there, and when. */
const TESTS = [[0.4, 3.2, 'HUMAN?'], [3.2, 6.2, 'KNEE TEST'], [6.2, 9.4, 'TICKLE TEST'], [9.4, 12.4, 'STACHE TEST'], [12.4, 16, 'RESULTS']];
const STACHE = ['.mmm.mmm.', 'mmmmmmmmm', 'mm.....mm'];
export function drawLab(g, w, h, { belly }) {
  const s = g.scene; const { t } = s; const time = g.time; const p = new Pixels(w, h); const cx = Math.round(w / 2); const { floor, bed } = ship(p, w, h, time); const part = (fn, line = EDGE) => { const q = new Pixels(w, h); fn(q); p.stamp(q.edge(line), 0, 0); };
  const on = (a, b) => t >= a && t < b; const [, , title] = TESTS.find(([a, b]) => on(a, b)) || [0, 0, 'HUMAN?'];
  // The screen says what they are up to. On the last test it says what they think.
  const verdict = on(12.4, 16); const sx = cx - 35; const sy = bed - 72; part((q) => { q.rect(cx - 2, 0, 4, Math.max(1, sy), '#77708a'); q.rect(sx, sy, 70, 27, '#a79db8'); q.rect(sx + 2, sy + 2, 66, 23, verdict && t > 13.4 ? '#5a1626' : '#0d2a24'); });
  if (verdict && t > 13.4) { if (Math.floor(time * 4) % 4) drawName(p, 'SLOW', cx, sy + 21); } else { for (let i = 0; i < 62; i += 1) { const beat = (i + Math.floor(time * 40)) % 24; p.dot(sx + 4 + i, sy + 16 + (beat === 3 ? -8 : beat === 4 ? 5 : beat === 5 ? -3 : 0), '#7ff0a0'); } if (on(0.4, 3.2)) { p.oval(cx - 18, sy + 9, 3, 3, '#7ff0a0'); p.rect(cx - 19, sy + 12, 3, 7, '#7ff0a0'); } }
  // The table, and him strapped to it.
  const kick = on(4.3, 5.2) ? Math.sin(span(t, 4.3, 5.2) * Math.PI) : 0; const laugh = on(6.9, 9.2); const shake = (laugh ? Math.round(Math.sin(time * 34) * 1.6) : 0) + (s.wiggle > 0 ? Math.round(Math.sin(time * 50) * 2) : 0); const drop = ease(span(t, 14.9, 15.7)); const open = span(t, 14.5, 14.9);
  const { p: him, floor: low } = T.drawFallen(T.TREV, { shaved: t >= 10, mode: kick > 0.3 ? 'jump' : 'stand', air: 0.5, belly, frame: Math.floor(time * 8), mood: laugh ? 'happy' : on(9.4, 12.4) ? 'dizzy' : 'sad' }); const hx = cx - him.w / 2 + shake; const hy = bed - low - (laugh ? Math.abs(Math.sin(time * 17)) * 2 : 0);
  if (open) { const gap = 34 * open; p.rect(cx - gap, floor, gap * 2, h - floor, '#080616'); for (let i = 0; i < 12; i += 1) p.dot(cx - gap + ((i * 29) % (gap * 2 + 1)), floor + 2 + ((i * 7) % Math.max(1, h - floor - 2)), '#ffffff'); }
  const tilt = 14 * open; part((q) => { for (const d of [-1, 1]) { q.rect(d < 0 ? cx - 40 : cx + 1, bed + 1 + (open ? tilt : 0), 39, 4, '#c9c6d6'); if (!open) q.rect(cx + d * 24 - 2, bed + 5, 5, floor - bed - 5, '#8f86a8'); } });
  if (drop < 1) { if (drop) { const y = hy + drop * (h - hy + 20); p.stamp(him, hx, y); } else p.stamp(him, hx, hy); } if (!open) part((q) => { for (const x of [-9, 12]) { q.rect(cx + x, bed - 6, 3, 8, '#d8f27a'); } });
  // 1: a light runs over him, end to end and back.
  if (on(0.5, 3.1)) { const x = cx - 38 + (1 - Math.abs(1 - span(t, 0.5, 3.1) * 2)) * 76; for (let j = sy + 28; j < bed; j += 1) for (let i = -3; i <= 3; i += 1) if (!i || (i + j) % 2) p.dot(x + i, j, i ? '#7ff0a0' : '#e8ffe0'); }
  // 2: a rubber hammer on a stick. His leg has opinions.
  if (on(3.3, 6)) { const hit = t < 4.3 ? 1 - ease(span(t, 3.9, 4.3)) : ease(span(t, 4.5, 5)); const x = cx + 17; const y = bed - 24 - hit * 20; part((q) => { q.rect(x + 1, sy + 27, 2, y - sy - 27, '#77708a'); q.rect(x - 4, y, 12, 6, '#e8413c'); q.rect(x - 4, y, 3, 6, '#ff8a7a'); }); if (on(4.3, 4.9)) { burst(p, x + 2, bed - 18, t - 4.3); drawName(p, 'BOING', x + 14, bed - 28); } }
  // 3: two feathers.
  if (on(6.3, 9.3)) for (const [d, k] of [[-6, 0], [22, 1.6]]) { const x = cx + d + Math.sin(time * 15 + k) * 5; const y = mix(sy + 30, bed - 25, ease(span(t, 6.3, 6.9))); part((q) => { q.line(cx + d, sy + 27, x, y - 6, 1, '#77708a'); q.oval(x, y - 2, 2.5, 6, '#ff8fc0'); q.line(x, y - 7, x, y + 5, 1, '#ffffff'); }); }
  // 4: they are very taken with the mustache.
  const mine = { m: '#a8743f' }; const face = [hx + 13, bed - 22]; if (on(9.5, 11.2)) { const k = ease(span(t, 10, 11.1)); const x = mix(face[0], cx - Math.min(58, w / 2 - 15), k); const y = mix(face[1], bed - 13, k) - Math.sin(k * Math.PI) * 22; const q = new Pixels(11, 5); q.art(STACHE, 1, 1, mine); p.stamp(q.edge(EDGE), x - 5, y - 2); if (t < 10.6) drawName(p, 'YOINK', face[0] + 4, bed - 30); }
  // The staff. One takes notes. One ends up with a mustache.
  const out = Math.min(58, w / 2 - 15); for (const d of [-1, 1]) { const x = cx + d * out; const hop = verdict && t > 13.4 && t < 14.5 ? Math.abs(Math.sin(time * 9 + d)) * 3 : 0; const ow = d > 0 && on(4.6, 5.6); const y = floor - 33 - hop; p.rect(x - 7, floor - 1, 15, 2, '#241d44'); const a = drawAlien({ time: time + (d > 0 ? 0.4 : 0) }); p.stamp(a, x - (d > 0 ? 17 : 16), y, d > 0); if (d < 0 && t >= 11.2) { p.art(STACHE, x - 4, y + 12, mine); } if (d > 0) { part((q) => { q.rect(x - 13, y + 18, 9, 11, '#9a6434'); q.rect(x - 12, y + 20, 7, 8, '#fff8e8'); }); for (let i = 0; i < 3; i += 1) p.rect(x - 11, y + 21 + i * 2, 4 - (i % 2), 1, '#8d86a8'); } if (ow) drawName(p, 'NOTED', x, y - 1); }
  const say = [[1, 2.4, 'WHERE AM I?', 0], [7, 9.1, 'HA HA HA STOP', 0], [11.3, 12.4, 'FANCY', -1], [12.6, 13.4, 'HMM', 1], [13.6, 14.5, 'HEY!', 0], [14.6, 15.6, 'BYE!', -1]].find(([a, b]) => on(a, b)); if (say || s.wiggle > 0) { const [, , words, who] = say || [0, 0, 'LET ME GO!', 0]; const half = words.length * 2 + 4; drawName(p, words, clamp(who ? cx + who * out : cx - 6, half, w - half), who ? floor - 34 : bed - 29); }
  if (title !== 'HUMAN?' || on(0.4, 3.2)) { const half = title.length * 2 + 4; drawName(p, title, clamp(cx, half, w - half), Math.max(12, sy + 12)); }
  fade(p, Math.min(t / 0.5, (LENGTH.lab - t) / 0.4)); return p;
}

// ---- Space -----------------------------------------------------------------
export function newSpace() { return { kind: 'space', t: 0, far: 0, u: 0.5, vu: 0, things: [], next: 0.3, n: 0, rnd: noise(77) }; }
export function thrust(s) { s.vu = -0.85; s.puff = 0.35; }
/** `v` is his speed in pixels a second. Returns what he ran into. */
export function tickSpace(s, dt, v, w, mid, punching) {
  const seen = []; s.far += v * dt; s.puff = Math.max(0, (s.puff || 0) - dt); s.vu += ((0.55 - s.u) * 1.5 + 0.35 - s.vu * 0.7) * dt; s.u += s.vu * dt; if (s.u < 0 || s.u > 1) { s.u = clamp(s.u); s.vu *= -0.3; }
  if (s.t > s.next && s.t < LENGTH.space) { const r = s.rnd(); s.things.push({ kind: r < 0.5 ? 'snack' : r < 0.84 ? 'rock' : ['cow', 'probe', 'pal'][s.n % 3], art: SNACKS[s.n % SNACKS.length], x: w + 24, u: 0.08 + s.rnd() * 0.84, k: 0.85 + s.rnd() * 0.5, n: s.n }); s.n += 1; s.next = s.t + 0.55 + s.rnd() * 0.5; }
  s.things = s.things.filter((o) => { o.x -= v * o.k * dt; if (o.gone) { o.gone += dt; return o.gone < 0.5; } const dx = o.x - mid; const near = Math.abs(o.u - s.u) < 0.34; if (o.kind === 'snack' && near && Math.abs(dx - 4) < 16) { o.gone = 0.001; seen.push('snack'); } else if (o.kind === 'rock' && near && punching && dx > -10 && dx < 38) { o.gone = 0.001; seen.push('smash'); } else if (o.kind === 'rock' && near && !o.hit && Math.abs(dx) < 13) { o.hit = true; s.vu = o.u > s.u ? -0.5 : 0.6; seen.push('bonk'); } return o.x > -40; });
  return seen;
}
function planet(p, x, y, r, [a, b, c], ring) { if (x < -r * 2 || x > p.w + r * 2) return; if (ring) for (let i = -r * 1.9; i <= r * 1.9; i += 1) { const j = Math.sqrt(1 - (i / (r * 1.9)) ** 2) * r * 0.42; p.rect(x + i, y - j - i * 0.2, 1, 2, ring); } p.oval(x, y, r, r, b); p.oval(x - r * 0.22, y - r * 0.2, r * 0.74, r * 0.74, a); for (const [i, j, k] of [[-0.35, -0.4, 0.2], [0.25, 0.1, 0.26], [-0.2, 0.45, 0.16], [0.45, -0.45, 0.12]]) p.oval(x + i * r, y + j * r, k * r, k * r * 0.7, c); if (ring) for (let i = -r * 1.9; i <= r * 1.9; i += 1) { const j = Math.sqrt(1 - (i / (r * 1.9)) ** 2) * r * 0.42; p.rect(x + i, y + j - i * 0.2, 1, 2, ring); } }
export function drawSpace(g, w, h, { mid, belly, punch }) {
  const s = g.scene; const p = new Pixels(w, h); const sky = ['#05040f', '#080616', '#0c0a22', '#120e2e', '#19133c', '#231a4c']; for (let y = 0; y < h; y += 1) { const f = (y / h) * sky.length; for (let x = 0; x < w; x += 1) p.dot(x, y, sky[Math.min(5, Math.max(0, Math.floor(f + (GRID[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.6)))]); }
  const r = noise(5); for (let i = 0; i < 90; i += 1) { const k = 0.05 + r() * 0.35; const x = (((r() * 900 - s.far * k) % (w + 10)) + w + 10) % (w + 10); const y = r() * h; const b = r(); if (Math.sin(g.time * (1 + b * 2) + b * 9) > -0.7) { p.dot(x, y, b > 0.4 ? '#ffffff' : '#9aa0d9'); if (g.pace > 1.35) p.rect(x, y, 5, 1, '#9aa0d9'); } }
  const at = (k) => w * 0.7 + (k * s.goal - s.far) * 0.85; planet(p, at(0), h * 0.32, 17, ['#e4e2ec', '#a9a6bd', '#8f8ca3']); planet(p, at(0.24), h * 0.66, 24, ['#e8734a', '#b84a38', '#9c3a33']); planet(p, at(0.48), h * 0.36, 20, ['#f0c987', '#c98f4e', '#dba962'], '#f3e3c0'); planet(p, at(0.72), h * 0.6, 28, ['#8f7be0', '#5b4ab0', '#b9a8f5']); planet(p, at(0.97), h * 0.42, 24, ['#3f8fd4', '#2a62a8', '#4fae5a']);
  const row = (u) => 4 + u * (h - 72); for (const o of s.things) { const y = row(o.u) + 34; const x = o.x; if (o.gone) { burst(p, x, y, o.gone); continue; } const spin = Math.floor(g.time * 4 + o.n) % 2;
    if (o.kind === 'snack') { const q = new Pixels(10, 10); q.art(o.art[1], 1, 1, o.art[2]); p.stamp(q.edge(EDGE), x - 1, y - 5 + Math.sin(g.time * 3 + o.n) * 2); } else if (o.kind === 'rock') { const q = new Pixels(20, 18); q.oval(9, 8, 7, 6, '#8a7a88'); q.oval(7, 6, 4, 3, '#a99aa6'); q.oval(12, 10, 2, 2, '#625466'); q.rect(spin ? 6 : 11, spin ? 11 : 4, 2, 2, '#625466'); p.stamp(q.edge('#2a2036'), x - 9, y - 8); }
    else if (o.kind === 'cow') { p.art(COW, x - 8, y - 5, cowInk((v) => v)); for (let i = 0; i < 30; i += 1) p.dot(x + 6.5 + Math.cos(i * 0.21) * 6, y - 3 + Math.sin(i * 0.21) * 6, '#bfe8f5'); drawName(p, 'MOO', x + 2, y - 10); } else if (o.kind === 'probe') { const q = new Pixels(36, 14); q.rect(1, 3, 11, 7, '#3f6fc4'); q.rect(23, 3, 11, 7, '#3f6fc4'); for (const i of [4, 8, 26, 30]) q.rect(i, 3, 1, 7, '#8fb8f0'); q.rect(13, 2, 9, 9, '#e8b84a'); p.stamp(q.edge(EDGE), x - 17, y - 6); } else { p.stamp(drawAlien({ time: g.time }), x - 16, y - 18); p.art(STACHE, x - 4, y - 6, { m: '#a8743f' }); drawName(p, 'HI!', x, y - 18); } }
  const y = row(s.u); const pose = { shaved: true, mode: 'jump', air: 0.45 + Math.sin(g.time * 1.5) * 0.15, belly, punch, mood: g.happy ? 'happy' : g.sad ? 'dizzy' : s.t < 3 ? 'happy' : '' }; if (s.puff) for (let i = 0; i < 5; i += 1) p.oval(mid - 6 + Math.sin(i * 3 + g.time * 30) * 4, y + 64 + i * 3, 2.4 - i * 0.4, 2, i % 2 ? '#ffffff' : '#bfe8f5'); p.stamp(T.drawTrev(pose), mid - T.CX, y);
  for (let i = 0; i < 110; i += 1) { const a = i * 0.0572; p.dot(mid + 3 + Math.cos(a) * 14.5, y + 24 + Math.sin(a) * 14.5, a > 3.4 && a < 4.5 ? '#ffffff' : '#9fd6ea'); } p.rect(mid - 5, y + 14, 3, 2, '#ffffff'); p.rect(mid - 7, y + 17, 2, 3, '#ffffff');
  // How long until they get bored of him.
  const bar = Math.min(120, w - 24); const done = clamp(Math.max(s.far / s.goal, s.t / LENGTH.space)); const bx = Math.round((w - bar) / 2); p.rect(bx - 1, h - 8, bar + 2, 4, EDGE); p.rect(bx, h - 7, bar, 2, '#4a4286'); p.rect(bx, h - 7, bar * done, 2, '#d8f27a'); fade(p, Math.min(s.t / 0.5, (1 - done) * 20)); return p;
}

// ---- The cave --------------------------------------------------------------
/** His front room. */
function room(p, w, h, floor, time) {
  const wall = ['#2b2036', '#33263f', '#3c2d48'];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = Math.sin(x * 0.07 + Math.sin(y * 0.11) * 2) + Math.sin(y * 0.09 + x * 0.02); p.dot(x, y, y > floor ? (y === floor + 1 ? '#6b5560' : (x * 5 + y * 11) % 23 === 0 ? '#5a4652' : '#4a3946') : wall[k > 0.7 ? 2 : k > -0.5 ? 1 : 0]); }
  for (let x = 0; x < w; x += 1) { const d = 6 + Math.abs(Math.sin(x * 0.13)) * 6 + Math.max(0, Math.sin(x * 0.37)) * 9; p.rect(x, 0, 1, d, '#1a1322'); p.dot(x, d, '#4a3a58'); }
  const fx = Math.round(w * 0.14); const flick = Math.sin(time * 11) * 2; for (let y = floor - 50; y < floor + 12; y += 1) for (let x = 0; x < fx + 74; x += 1) { const d = Math.hypot(x - fx, (y - floor + 6) * 1.3); if (d < 58 + flick && GRID[(y & 3) * 4 + (x & 3)] > 6 + d * 0.15) p.dot(x, y, y > floor ? '#8a5a4a' : '#6e4048'); }
  // His own cave paintings: a runner, and what became of him.
  const paint = '#c98a63'; const dx = Math.round(w * 0.36); const dy = floor - 58; p.oval(dx, dy, 2, 2, paint); p.line(dx, dy + 3, dx - 1, dy + 9, 1, paint); p.line(dx - 1, dy + 9, dx - 5, dy + 13, 1, paint); p.line(dx - 1, dy + 9, dx + 4, dy + 12, 1, paint); p.line(dx, dy + 5, dx + 5, dy + 4, 1, paint); p.oval(dx - 17, dy - 2, 4, 4, paint); p.line(dx - 17, dy + 2, dx - 17, dy + 9, 5, paint); p.line(dx - 17, dy + 9, dx - 21, dy + 14, 2, paint); p.line(dx - 17, dy + 9, dx - 13, dy + 14, 2, paint); p.line(dx - 14, dy + 4, dx - 8, dy + 1, 2, paint);
  for (const [i, j] of [[0.05, 6], [0.9, 5], [0.95, 9], [0.86, 10]]) { const x = w * i; p.line(x - 5, floor + j, x + 5, floor + j - 2, 2, '#e9dfd0'); p.oval(x - 6, floor + j, 1, 1, '#ffffff'); p.oval(x + 6, floor + j - 2, 1, 1, '#ffffff'); }
  p.line(fx - 8, floor + 5, fx + 8, floor + 2, 3, '#6b4330'); p.line(fx - 8, floor + 2, fx + 8, floor + 5, 3, '#4a2f33'); for (const [r, n, k, hue] of [[7, 20, 0, '#e8413c'], [5, 15, 1.4, '#ff9a2e'], [3, 9, 2.8, '#fff0a8']]) { const m = n + Math.sin(time * 9 + k) * 3; for (let j = 0; j < m; j += 1) { const q = r * Math.sin(Math.min(1, (1 - j / m) * 1.15) * Math.PI * 0.5); p.rect(fx - q + Math.sin(time * 7 + j * 0.5 + k) * (j / m) * 2, floor + 2 - j, q * 2 + 1, 1, hue); } }
  // The other painting. Somebody got out once, and wrote down how.
  const [ax, ay] = [Math.round(w * 0.04) + 3, floor - 76]; const UP = ['..x..', '.xxx.', 'xxxxx', '..x..', '..x..']; const LEFT = ['..x..', '.xx..', 'xxxxx', '.xx..', '..x..']; const RIGHT = LEFT.map((r) => [...r].reverse().join('')); [UP, UP, LEFT, RIGHT, ['.xxx.', 'xxxxx', 'xxxxx', 'xxxxx', '.xxx.']].forEach((r, i) => p.art(r, ax + i * 8, ay, { x: paint }));
}
export function drawCave(g, w, h, { belly }) {
  const s = g.scene; const over = s.kind === 'over'; const t = over ? LENGTH.cave + s.t : s.t; const time = g.time; const p = new Pixels(w, h); const floor = h - 24; room(p, w, h, floor, time);
  // One arm, the other arm, then the rest of the conversation.
  const bx = Math.round(w * 0.7); const tx = bx - 38; const y = floor + 5 - T.FEET - 1; const RIP = [2, 4.8, 7.6]; const n = RIP.filter((r) => t >= r).length; const since = n ? t - RIP[n - 1] : 99; const head = n === 3; const held = head ? 1.7 : 0.5; const eat = n ? ease(span(since, held - 0.5, held)) : 0; const chew = n > 0 && since > held && since < held + 1.6; const tug = RIP.some((r) => t > r - 0.6 && t < r) ? Math.round(Math.sin(time * 45)) : 0;
  const cut = (i) => (i === 2 ? [tx + 2, y + 31] : [tx + (i ? 6 : -5), y + 37]);
  for (const [i, r] of RIP.entries()) splats(p, ...cut(i), t - r, floor, i * 31 + 5);
  puddle(p, tx - 2, floor + 7, n ? Math.min(46, 6 + (t - RIP[0]) * 4.4) : 0);
  const body = { mode: 'stand', frame: Math.floor(time * 8), belly, mood: n && since < 1.5 ? 'dizzy' : 'sad', lose: 'nfh'.slice(0, n) }; const flop = t > 9; if (!flop) p.stamp(T.drawTrev(body), tx - T.CX + tug, y); else { const { p: q, floor: f } = T.drawFallen(T.TREV, { lose: 'nfh', mode: 'stand', belly }); p.stamp(q, tx - q.w / 2 - 6, floor + 6 - f); }
  const mouthAt = [bx - 14, floor - 58]; const from = head ? [tx + 2, y + 8] : [tx + (n === 1 ? -6 : 8), y + 40]; const grip = head ? [mix(from[0], from[0] + 4, clamp(since * 3)), from[1] - 10 * clamp(since * 3)] : from; const item = [mix(grip[0], mouthAt[0], eat), mix(grip[1], mouthAt[1], eat)]; const busy = n > 0 && since < held + 1.2; const hand = busy ? [-(item[0] - bx), item[1] - floor - 5] : t > 11 ? [10, -32] : [30, -44];
  stampBigfoot(p, bx, floor + 6, { near: hand, far: t > 11 ? [14, -30] : [24, -36 + (chew ? Math.sin(time * 9) * 2 : 0)], mouth: chew ? Math.floor(time * 7) % 2 : eat > 0.4 && since < held ? 2 : t > 11.2 && t < 12.2 ? 2 : 0, mad: t < 2, blink: t > 9 && Math.floor(time * 2) % 5 === 0 }, true);
  if (n) { const mess = Math.min(26, 6 + n * 5 + (since > held ? 5 : 0)); for (let i = 0; i < mess; i += 1) { const [a, b] = [luck(i + 7), luck(i + 77)]; const r = i % 5 === 0 ? 2 : 1; p.rect(bx - 12 + a * 17, floor - 47 + b * 30, r, r + (i % 3), RED[i % 2]); } if (n > 1 || since > held) { const [mx, my] = [bx - 9, floor - 55]; p.rect(mx - 6, my, 11, 2, RED[1]); p.rect(mx - 5, my + 2, 9, 2, RED[0]); for (const [i, long] of [5, 9, 4, 11, 6].entries()) p.rect(mx - 5 + i * 2, my + 3, 1, long, RED[i % 2]); } p.oval(bx - hand[0], floor + 5 + hand[1], 2, 2, RED[1]); }
  if (n && since < held) for (let i = 0; i < 9; i += 1) { const k = (time * 1.7 + i / 9) % 1; const dy = item[1] + (head ? 10 : 3) + k * k * 46; if (dy < floor + 6) p.rect(item[0] + (head ? -3 + (i % 4) * 3 : -7 + (i % 3)), dy, i % 2 ? 2 : 1, 3, RED[i % 3]); }
  if (n && since < held) { if (head) { const q = T.drawTrev({ only: 'head', mood: since < 1 ? 'sad' : 'happy' }); p.stamp(q, item[0] - 30, item[1] - 22); } else p.stamp(T.drawArm(n === 1), item[0] - 9, item[1] - 5); }
  for (const [i, r] of RIP.entries()) { if (!flop) spurt(p, ...cut(i), t - r, [-1, 1, -0.3][i], floor); gush(p, ...cut(i), t - r, floor, i * 97 + 3); }
  if (chew) for (let i = 0; i < 16; i += 1) { const k = (time * 2 + i / 16) % 1; p.rect(mouthAt[0] + 3 - (i % 5) * 2 - k * (4 + (i % 4) * 5), mouthAt[1] + 3 - Math.sin(k * 3) * (i % 3) * 4 + k * k * 34, i % 4 ? 2 : 3, 2, i % 7 === 0 ? '#fff1dc' : RED[i % 3]); }
  if (t > 11.2) { const k = Math.min(1, (t - 11.2) / 0.9); const hx = mix(mouthAt[0], tx + 14, k); const hy = mix(mouthAt[1], floor + 8, k * k) - Math.sin(k * Math.PI) * 14; p.rect(hx - 6, hy - 1, 13, 4, EDGE); p.rect(hx - 5, hy, 11, 2, '#3d3b4f'); p.rect(hx, hy, 3, 1, '#57546d'); }
  const say = [[0.5, 1.8, 'SNACK', 'b'], [2.1, 3.7, 'MY WATCH!', 't'], [4.9, 6.5, 'SERIOUSLY?', 't'], [7.7, 8.9, 'WORTH IT', 'h'], [9.4, 10.8, 'CRUNCH', 'b'], [11.2, 12.4, 'BURP', 'b']].find(([a, b]) => t > a && t < b); if (say) { const x = say[3] === 'b' ? bx - 4 : say[3] === 'h' ? item[0] : tx; const half = say[2].length * 2 + 4; drawName(p, say[2], clamp(x, half, w - half), Math.max(12, say[3] === 'b' ? floor - 74 : say[3] === 'h' ? item[1] - 12 : y + 10)); }
  if (!over) fade(p, t / 0.5); return p;
}
/** The version he tells people. */
export function drawEscape(g, w, h, { belly }) {
  const { t } = g.scene; const time = g.time; const p = new Pixels(w, h); const floor = h - 24; room(p, w, h, floor, time); const bx = Math.round(w * 0.7); const y = floor + 5 - T.FEET - 1; const HITS = [1.3, 1.8, 2.3]; const n = HITS.filter((v) => t >= v).length; const since = n ? t - HITS[n - 1] : 9; const go = ease(span(t, 0.9, 1.3)); const run = t > 4.5; const tx = run ? bx - 30 + (t - 4.5) * 95 : mix(bx - 44, bx - 30, go); const fall = ease(span(t, 2.4, 2.9));
  if (fall < 0.5) stampBigfoot(p, bx + (n && since < 0.2 ? 3 : 0) + fall * 16, floor + 6, { near: n ? [-14, -52] : [10, -30], far: n ? [22, -56] : [14, -28], mouth: n ? 2 : 0, mad: !n }, true);
  else { const q = turned(drawBigfoot({ near: [-14, -50], far: [22, -54], mouth: 1, blink: true })); const f = new Pixels(q.w, q.h); f.stamp(q, 0, 0, true); let low = 0; f.d.forEach((v, i) => { if (v) low = Math.floor(i / f.w); }); p.stamp(f, bx - 34, floor + 7 - low); for (let i = 0; i < 4; i += 1) { const a = time * 5 + i * 1.57; p.art(['.y.', 'yyy', '.y.'], Math.min(w - 12, bx + 30) + Math.cos(a) * 11, floor - 32 + Math.sin(a) * 3, { y: i % 2 ? '#ffffff' : '#ffcf3f' }); } }
  p.rect(tx - 12, floor + 4, 24, 3, EDGE); const flex = t > 3 && !run; const hop = run ? Math.sin(span(t, 4.6, 5.3) * Math.PI) * 26 : 0; p.stamp(T.drawTrev({ mode: run ? (hop > 3 ? 'jump' : 'run') : flex ? 'flex' : 'stand', air: span(t, 4.6, 5.3), frame: Math.floor(time * (run ? 16 : 5)), belly, punch: n && since < 0.34 ? since / 0.34 + 0.01 : 0, mood: flex || run ? 'happy' : 'effort' }), tx - T.CX, y - hop); for (const v of HITS) burst(p, bx - 4, floor - 46, t - v);
  const say = [[0.1, 1.2, 'NOT TODAY', 0], [1.3, 1.75, 'POW', 1], [1.8, 2.25, 'BAM', 1], [2.3, 2.9, 'STACHE!', 1], [3.1, 4.4, 'WHO IS THE SNACK NOW', 0], [4.7, 6, 'BYE', 0]].find(([a, b]) => t > a && t < b); if (say) { const half = say[2].length * 2 + 4; drawName(p, say[2], clamp(say[3] ? bx - 2 : tx, half, w - half), Math.max(12, say[3] ? floor - 74 : y + 6 - hop)); }
  fade(p, Math.min(t / 0.3, (LENGTH.escape - t) / 0.5)); return p;
}
