// The places Trev runs through: the side-scroller at the top of the page and the level map.
import { noise, Pixels } from './pixels.mjs';

const EDGE = '#1c1230';
export const DAY = { sky: ['#5b3a8c', '#a3467f', '#e8615c', '#f98d4c', '#fcb653', '#fdd87a'], sun: '#fff0a8', sunLow: '#ffb545', far: '#7b4a94', farLit: '#a666a5', snow: '#ffe3cf', mid: '#55387f', hill: '#2f6b5e', hillLit: '#41907a', pine: '#1f4d4a', pineLit: '#2f6b5e', road: '#3a2f55', roadLit: '#4b3e6b', line: '#ffcf3f', grass: '#6fc04f', grassLow: '#3f8f4a', dirt: '#8a5a3c', dirtLow: '#6b4330', cloud: '#ffd9b8', star: null, tint: null };
export const NIGHT = { sky: ['#0d0b26', '#14123a', '#1c1b52', '#28286b', '#373a85', '#4a529c'], sun: '#fdf6d8', sunLow: '#d9d3b8', far: '#2c2c66', farLit: '#42458a', snow: '#c3cbf2', mid: '#21204f', hill: '#173f4a', hillLit: '#1f5660', pine: '#0f2b38', pineLit: '#1b4450', road: '#1b1733', roadLit: '#2a2447', line: '#d9a530', grass: '#33805a', grassLow: '#1f5a4a', dirt: '#4f3a4a', dirtLow: '#3a2b3b', cloud: '#3f4285', star: '#fdf6d8', tint: [0.42, 0.42, 0.72] };
const WIDE = 480;

/** A ridge that ends at the height it began, so the strip repeats without a seam. */
function ridge(seed, base, peaks, rough) {
  const rnd = noise(seed); const pts = [[0, base]]; const step = WIDE / peaks; for (let i = 0; i < peaks; i += 1) { pts.push([step * (i + 0.35 + rnd() * 0.3), base - rough * (0.55 + rnd() * 0.45)]); if (i < peaks - 1) pts.push([step * (i + 1), base - rough * rnd() * 0.25]); } pts.push([WIDE, base]);
  return Array.from({ length: WIDE }, (_, x) => { const i = pts.findIndex((q) => q[0] > x); const [a, b] = [pts[i - 1], pts[i]]; return Math.round(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) + (rnd() - 0.5) * 2); });
}
const PINE = ['....a....', '...aab...', '...aab...', '..aaabb..', '...aab...', '..aaabb..', '.aaaabbb.', '..aaabb..', '.aaaabbb.', 'aaaaabbbb', '....t....', '....t....'];
export const SNACKS = [
  ['donut', ['..pppp..', '.pwpppp.', 'pppoopyp', 'ppo..opp', 'pyo..oww', 'oppoopp.', '.obbbbo.', '..oooo..'], { p: '#ff7bac', w: '#ffffff', y: '#ffe14d', o: '#c9803e', b: '#a8622c' }],
  ['pizza', ['cccccccc', 'cyyyyyyc', '.yrryyy.', '.yrryry.', '..yyyy..', '..yrry..', '...yy...', '...y....'], { c: '#b8722e', y: '#ffd04a', r: '#d93a2f' }],
  ['taco', ['..grgrg.', '.gggrggg', '.yyyyyyr', 'yYyyyyyg', 'yyyyYyyy', 'yyyyyyyy', '.yyyyyy.'], { g: '#5fbf4a', r: '#e34b3a', y: '#f6bd4f', Y: '#ffe08a' }],
  ['burger', ['..bbbb..', '.bsbbsb.', 'bbbsbbbb', 'gggggggg', 'rrkkkkrr', 'kkkkkkkk', 'yyykyyyy', '.bbbbbb.'], { b: '#e09a45', s: '#fff1c9', g: '#6cc24a', r: '#e34b3a', k: '#6b3a26', y: '#ffcf3f' }],
  ['cone', ['...pp...', '..pwpp..', '.pppppp.', '.pppppp.', 'cCcCcCcC', '.CcCcCc.', '..cCcC..', '...cC...'], { p: '#ff9ec4', w: '#ffffff', c: '#d9953f', C: '#b8722e' }],
];

/** Night turns every painted thing down toward blue. */
const dim = (c, t) => { if (!t) return c; const n = parseInt(c.slice(1), 16); return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * t[i]).toString(16).padStart(2, '0')).join('')}`; };
const HERD = [[60, 0], [96, 3], [118, 1], [330, 2], [362, 0]];
const COW = ['..............nn.', '.kkwwwwkkwwww.kwk', 'kkkkwwkkkkwwwwwwk', 'wkkwwwwkkkwwwwwpp', 'wwwwwwwwkwwwww.pp', 'wwwkkwwwwwwwww...', '.wwkkkwwwwwww....', '.wwuu.....ww.....', '.ww.......ww.....', '.hh.......hh.....'];
const GRAZE = ['.................', '.kkwwwwkkwwww....', 'kkkkwwkkkkwwww...', 'wkkwwwwkkkwwwnn..', 'wwwwwwwwkwwwwkwk.', 'wwwkkwwwwwwwwwwwk', '.wwkkkwwwwwwwwwpp', '.wwuu.....ww..pp.', '.ww.......ww.....', '.hh.......hh.....'];
const cowColors = (t) => ({ w: dim('#fff6ea', t), k: dim('#4a3340', t), p: dim('#ef9fa8', t), n: dim('#d9c39a', t), u: dim('#ef9fa8', t), h: dim('#4a3340', t) });

function oak(p, x, y, r, c) { p.rect(x - 1, y - 7, 3, 8, c('#6b4330')); const q = new Pixels(p.w, p.h); for (const [a, b, k] of [[0, -14, 1], [-5, -11, 0.72], [5, -11, 0.72]]) q.oval(x + a, y + b, r * k, r * k * 0.85, c('#3d8a4a')); for (const [a, b, k] of [[-1, -16, 0.6], [-6, -12, 0.38], [4, -13, 0.38]]) q.oval(x + a, y + b, r * k, r * k * 0.7, c('#5fb050')); q.edge(c('#1f4d4a')); p.stamp(q, 0, 0); }
function barn(p, x, y, c) {
  const q = new Pixels(p.w, p.h); const [red, low, white] = [c('#c8403a'), c('#9c2c33'), c('#fff1dc')];
  q.rect(x + 34, y - 30, 9, 30, c('#cfc6d6')); q.rect(x + 40, y - 30, 3, 30, c('#a79db8')); q.oval(x + 38, y - 30, 4, 4, c('#8b7fa6')); for (let j = 6; j < 30; j += 7) q.rect(x + 34, y - j, 9, 1, c('#a79db8'));
  q.rect(x, y - 17, 32, 17, red); for (let i = 0; i < 32; i += 4) q.rect(x + i, y - 17, 1, 17, low); for (let j = 0; j < 11; j += 1) { const i = j < 6 ? 10 - j * 1.4 : Math.max(0, 3 - (j - 6)); q.rect(x + i, y - 28 + j, 32 - i * 2, 1, red); q.rect(x + i - 2, y - 28 + j, 3, 1, c('#6b5a86')); q.rect(x + 31 - i, y - 28 + j, 3, 1, c('#6b5a86')); } q.rect(x + 9, y - 30, 14, 2, c('#6b5a86'));
  q.rect(x + 13, y - 23, 6, 5, c('#4a2233')); q.rect(x + 12, y - 24, 8, 1, white); q.rect(x + 10, y - 13, 12, 13, white); q.rect(x + 11, y - 12, 10, 12, low); q.line(x + 11, y - 12, x + 20, y - 1, 1, white); q.line(x + 20, y - 12, x + 11, y - 1, 1, white); q.edge(c('#3a1a33')); p.stamp(q, 0, 0);
}
/** The pasture beside the road: barn, oaks, hay, a fence that never ends. */
function farmland(P) {
  const p = new Pixels(WIDE, 60); const c = (v) => dim(v, P.tint); const base = 60; const rnd = noise(77);
  oak(p, 24, 46, 8, c); oak(p, 176, 45, 9, c); oak(p, 194, 47, 7, c); oak(p, 300, 46, 8, c); oak(p, 440, 45, 9, c); barn(p, 214, 48, c);
  for (let x = 0; x < WIDE; x += 1) { const y = 47 + Math.round(Math.sin((x / WIDE) * Math.PI * 6) * 1.5); p.rect(x, y, 1, base - y, c('#69b552')); p.rect(x, y, 1, 1, c('#93d267')); p.rect(x, 54, 1, 6, c('#5aa54b')); }
  for (let i = 0; i < 150; i += 1) p.rect(rnd() * WIDE, 49 + rnd() * 9, 2, 1, c(i % 3 ? '#4c9446' : '#93d267'));
  for (const x of [150, 280, 396]) { const q = new Pixels(WIDE, 60); q.oval(x, 48, 5, 5, c('#e8b84a')); q.oval(x - 1, 47, 3, 3, c('#f7d675')); q.oval(x - 1, 47, 1, 1, c('#c98f2e')); q.edge(c('#8a5a24')); p.stamp(q, 0, 0); p.rect(x - 4, 53, 9, 2, c('#4c9446')); }
  for (let x = 408; x < 432; x += 5) { p.rect(x, 45, 1, 8, c('#3f8f4a')); p.oval(x, 43 - (x % 2), 2, 2, c('#ffcf3f')); p.dot(x, 43 - (x % 2), c('#7d4a28')); }
  for (let x = 0; x < WIDE; x += 20) { p.rect(x, 50, 3, 10, c('#e9d5b8')); p.rect(x + 2, 50, 1, 10, c('#b08f78')); p.rect(x, 49, 3, 1, c('#fff1dc')); } for (const y of [52, 56]) for (let x = 0; x < WIDE; x += 1) if (x % 20 > 2) { p.dot(x, y, c('#e9d5b8')); p.dot(x, y + 1, c('#b08f78')); }
  return p;
}
/** Tall grass and flowers that whip past between him and the screen. */
function verge(P) {
  const p = new Pixels(WIDE, 22); const rnd = noise(41); const c = (v) => dim(v, P.tint);
  for (let x = 4; x < WIDE - 14; x += 26 + Math.floor(rnd() * 40)) { for (let i = 0; i < 9; i += 1) { const h = 5 + Math.floor(rnd() * 8); p.line(x + i, 21, x + i + (i - 4) * 0.4, 21 - h, 1, c(i % 2 ? '#3f8f4a' : '#7ccb55')); } if (rnd() > 0.35) { const k = c(['#ff7bac', '#ffffff', '#ffcf3f'][Math.floor(rnd() * 3)]); for (const [i, j] of [[2, 7], [7, 10]]) { p.rect(x + i - 1, j, 3, 1, k); p.rect(x + i, j - 1, 1, 3, k); p.dot(x + i, j, c('#f0a020')); p.rect(x + i, j + 2, 1, 6, c('#3f8f4a')); } } }
  return p;
}

/** Builds the repeating strips once per palette. */
export function buildWorld(P) {
  const H = 90; const far = new Pixels(WIDE, H); const mid = new Pixels(WIDE, H); const hill = new Pixels(WIDE, H); const road = new Pixels(WIDE, 40); const clouds = new Pixels(WIDE, 40);
  const a = ridge(11, 62, 5, 52); a.forEach((y, x) => { const lit = (a[(x + 3) % WIDE] ?? y) < y; far.rect(x, y, 1, H - y, lit ? P.farLit : P.far); const cap = 33 + [0, 2, 5, 3, 1, 4, 7, 3][x % 8] - Math.abs((x % 40) - 20) * 0.2; if (y < cap) far.rect(x, y, 1, cap - y, P.snow); if (lit) for (let j = y; j < H; j += 1) if ((x + j) % 2 && j > y + 24) far.dot(x, j, P.far); });
  ridge(29, 66, 9, 26).forEach((y, x) => { mid.rect(x, y, 1, H - y, P.mid); });
  const rnd = noise(5); for (let x = 0; x < WIDE; x += 1) { const y = Math.round(72 + Math.sin((x / WIDE) * Math.PI * 4) * 4 + Math.sin((x / WIDE) * Math.PI * 10) * 2); hill.rect(x, y, 1, H - y, P.hill); hill.rect(x, y, 1, 2, P.hillLit); }
  for (let x = 6; x < WIDE - 12; x += 9 + Math.floor(rnd() * 34)) hill.art(PINE, x, 62 + Math.floor(rnd() * 5), { a: P.pineLit, b: P.pine, t: P.dirtLow });
  road.rect(0, 0, WIDE, 40, P.road); road.rect(0, 0, WIDE, 1, EDGE); road.rect(0, 1, WIDE, 2, P.roadLit); for (let x = 0; x < WIDE; x += 32) road.rect(x, 12, 16, 2, P.line); for (let i = 0; i < 90; i += 1) road.rect(rnd() * WIDE, 4 + rnd() * 16, 2, 1, P.roadLit);
  for (let x = 0; x < WIDE; x += 1) { const g = 22 - (((x * 13) % 7) > 4 ? 2 : (x * 5) % 3 === 0 ? 1 : 0); road.rect(x, g, 1, 27 - g, P.grass); road.rect(x, 26, 1, 3, P.grassLow); road.rect(x, 29, 1, 11, (x + ((x * 7) % 11)) % 5 ? P.dirt : P.dirtLow); }
  const sign = new Pixels(40, 34); sign.rect(8, 14, 2, 20, '#b9b3c9'); sign.rect(30, 14, 2, 20, '#b9b3c9'); sign.rect(1, 1, 38, 15, '#1f7d55'); sign.rect(2, 2, 36, 1, '#ffffff'); sign.rect(2, 14, 36, 1, '#ffffff'); sign.rect(2, 2, 1, 13, '#ffffff'); sign.rect(37, 2, 1, 13, '#ffffff'); letters(sign, 'OGDEN', 6, 6, '#ffffff'); sign.edge(EDGE);
  for (const [x, y, k] of [[20, 18, 1], [140, 6, 0.7], [250, 22, 0.8], [370, 10, 1.1]]) { clouds.rect(x, y, 34 * k, 4, P.cloud); clouds.rect(x + 5 * k, y - 3, 20 * k, 3, P.cloud); clouds.rect(x + 10 * k, y - 6, 9 * k, 3, P.cloud); }
  return { P, far, mid, hill, road, sign, clouds, farm: farmland(P), verge: verge(P), cow: cowColors(P.tint) };
}
const GLYPH = { O: ['111', '101', '101', '101', '111'], G: ['111', '100', '101', '101', '111'], D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'], N: ['1001', '1101', '1011', '1001', '1001'] };
function letters(p, word, x, y, c) { for (const l of word) { p.art(GLYPH[l], x, y, { 1: c }); x += GLYPH[l][0].length + 3; } }

/** `x` is how far he has run, `time` is in seconds. Returns the ground height for whoever stands on it. */
export function drawWorld(p, world, x, time) {
  const { P } = world; const ground = p.h - 34; const n = P.sky.length; const band = ground / n;
  for (let i = 0; i < n; i += 1) { const y = Math.round(i * band); p.rect(0, y, p.w, Math.ceil(band) + 1, P.sky[i]); if (i) for (let j = 0; j < 6; j += 1) for (let k = 0; k < p.w; k += 1) if (j < 2 ? (k + j) % 2 === 0 : j < 4 ? (k + (j % 2) * 2) % 4 === 0 : (k + (j % 2) * 4) % 8 === 0) p.dot(k, y + j, P.sky[i - 1]); }
  if (P.star) { const r = noise(3); for (let i = 0; i < 46; i += 1) { const [sx, sy, b] = [r() * p.w, r() * ground * 0.7, r()]; if (Math.sin(time * (1 + b * 2) + b * 9) > -0.6) p.dot(sx, sy, b > 0.4 ? P.star : P.sky[5]); } }
  const sx = Math.round(p.w * 0.74); const sy = ground - 58; const rad = P.star ? 14 : 27; p.oval(sx, sy, rad, rad, P.sun);
  if (!P.star) { for (let j = 0; j <= rad; j += 1) if (j > 2) for (let i = -rad; i <= rad; i += 1) if (i * i + j * j <= (rad + 0.25) ** 2 && (j > 12 || (i + j) % 2)) p.dot(sx + i, sy + j, P.sunLow); for (let k = 0; k < 4; k += 1) { const y = Math.round(sy + 6 + k * 6 + ((time * 2) % 6)); const t = 1 + k; if (y < sy + rad) for (let q = 0; q < Math.min(3, t); q += 1) for (let i = -rad; i <= rad; i += 1) p.dot(sx + i, y + q, P.sky[Math.min(n - 1, Math.floor((y + q) / band))]); } } else { p.oval(sx - 4, sy - 3, 3, 3, P.sunLow); p.oval(sx + 5, sy + 5, 2, 2, P.sunLow); }
  p.tile(world.clouds, x * 0.04 + time * 3, Math.max(4, ground - 118)); p.tile(world.far, x * 0.08, ground - 90); p.tile(world.mid, x * 0.2, ground - 90); p.tile(world.hill, x * 0.45, ground - 90); p.tile(world.farm, x * 0.72, ground - 59);
  for (const [cx, k] of HERD) { const at = ((((cx - x * 0.72) % WIDE) + WIDE) % WIDE); const eat = Math.sin(time * 0.6 + k * 2) > -0.2; for (const q of [at, at - WIDE]) if (q < p.w && q > -20) p.art(eat ? GRAZE : COW, q, ground - 20 + (k % 3), world.cow); }
  if (!P.star) for (let i = 0; i < 4; i += 1) { const bx = ((time * 9 + i * 13 + (i % 2) * 5) % (p.w + 80)) - 40; const by = ground - 96 + (i % 3) * 5 + Math.sin(time + i) * 2; const up = Math.floor(time * 6 + i) % 3; p.dot(bx, by, EDGE); p.dot(bx - 1, by - (up === 0 ? 1 : 0), EDGE); p.dot(bx + 1, by - (up === 0 ? 1 : 0), EDGE); p.dot(bx - 2, by + (up === 2 ? 1 : up === 0 ? -1 : 0), EDGE); p.dot(bx + 2, by + (up === 2 ? 1 : up === 0 ? -1 : 0), EDGE); } else for (let i = 0; i < 9; i += 1) if (Math.sin(time * 2.4 + i * 2.1) > 0) p.dot(((i * 61 - x * 0.72 + Math.sin(time + i) * 6) % p.w + p.w) % p.w, ground - 8 - (i % 4) * 5 + Math.sin(time * 1.3 + i) * 3, '#d8f27a');
  p.tile(world.road, x, ground);
  const at = WIDE - 60 - (((Math.round(x) % (WIDE * 1.5)) + WIDE * 1.5) % (WIDE * 1.5)); p.stamp(world.sign, at + (at < -40 ? WIDE * 1.5 : 0), ground - 32);
  return ground + 9;
}
/** Drawn last, over him. */
export function drawVerge(p, world, x) { p.tile(world.verge, x * 1.35, p.h - 20); }

// ---- The level map -------------------------------------------------------
/** Height of the trail, 0 to 1, by share of the marathon. Bumps on the way, the wall near mile 20, then the top. */
export const climb = (t) => 0.1 + 0.62 * t ** 1.25 + 0.05 * Math.sin(t * 17) * (1 - t) + 0.22 * (1 / (1 + Math.exp(-(t - 0.77) * 26)));
export function mapPoint(w, h, t) { return [Math.round(26 + (w - 52) * t), Math.round(h - 8 - (h - 76) * climb(t))]; }
/** `done` is the longest recent run as a share of the race. Land past it is still in the dark. */
export function drawMap(w, h, P, done, time = 0) {
  const p = new Pixels(w, h); for (let i = 0; i < 4; i += 1) { const y = Math.round((h * i) / 4); p.rect(0, y, w, h, P.sky[i]); if (i) for (let j = 0; j < 4; j += 1) for (let k = 0; k < w; k += 1) if (j < 2 ? (k + j) % 2 === 0 : (k + (j % 2) * 2) % 4 === 0) p.dot(k, y + j, P.sky[i - 1]); }
  const r = noise(8); for (let i = 0; i < w / 6; i += 1) { const s = [r() * w, r() * h * 0.6, r()]; if (Math.sin(time * 2 + s[2] * 9) > -0.5) p.dot(s[0], s[1], '#fff3dc'); }
  const edge = mapPoint(w, h, done)[0];
  for (let x = 0; x < w; x += 1) { const t = Math.min(1, Math.max(0, (x - 26) / (w - 52))); const y = mapPoint(w, h, t)[1]; const lit = x <= edge; p.rect(x, y, 1, 3, lit ? P.grass : P.hillLit); p.rect(x, y + 3, 1, 3, lit ? P.grassLow : P.hill); p.rect(x, y + 6, 1, h - y, lit ? P.dirt : P.road); for (let j = y + 7; j < h; j += 1) if ((x * 3 + j * 5) % 11 === 0) p.dot(x, j, lit ? P.dirtLow : P.roadLit); if (x > 25 && x < w - 26) { if (lit) p.rect(x, y - 1, 1, 2, P.line); else if (x % 6 < 3) p.rect(x, y - 1, 1, 1, P.cloud); } }
  for (const [t, k] of [[0.03, 0], [0.1, 0], [0.36, 1], [0.52, 0], [0.58, 1], [0.7, 0], [0.75, 0], [0.86, 1]]) { const [tx, ty] = mapPoint(w, h, t); const lit = tx <= edge; const y = ty - 11 + k; if (w > 260 || k) p.art(PINE, tx - 4, y, lit ? { a: '#4fa35a', b: '#2f7a50', t: '#6b4330' } : { a: P.hill, b: P.pine, t: P.pine }); }
  const [fx, fy] = mapPoint(w, h, 1); const wave = Math.floor(time * 5) % 2; const flag = new Pixels(w, h); flag.rect(fx, fy - 30, 2, 30, '#ffffff'); for (let j = 0; j < 3; j += 1) for (let i = 0; i < 5; i += 1) flag.rect(fx + 2 + i * 3, fy - 30 + j * 3 + ((i + wave) % 2), 3, 3, (i + j) % 2 ? '#ffffff' : EDGE); p.stamp(flag.edge(EDGE), 0, 0);
  return p;
}
export const MW = 34; export const MH = 46;
/** Coach at full height, small, with a megaphone pointed up the trail. */
export function drawMiniCoach(frame = 0) {
  const p = new Pixels(MW, MH); const f = ((frame % 12) + 12) % 12; const loud = f < 8; const b = loud && f % 4 < 2 ? 1 : 0; const y = 2 + b; const part = (line, fn) => { const q = new Pixels(MW, MH); fn(q); p.stamp(q.edge(line), 0, 0); };
  part(EDGE, (q) => { for (const x of [8, 14]) { q.rect(x, 33, 5, 8, '#33285c'); q.rect(x, 33, 2, 8, '#241b45'); q.rect(x, 41, 7, 2, '#ffffff'); q.rect(x, 40, 5, 1, '#d5cbd2'); } });
  part(EDGE, (q) => { q.rect(7, 20 + b, 13, 14 - b, '#25a07f'); q.rect(7, 20 + b, 3, 14 - b, '#17705a'); q.rect(10, 20 + b, 1, 13, '#ffffff'); q.rect(15, 22 + b, 1, 11, '#17705a'); q.rect(7, 33, 13, 1, '#17705a'); q.dot(16, 25 + b, '#ffcf3f'); q.rect(16, 26 + b, 2, 1, '#d5cbd2'); });
  part(EDGE, (q) => { q.rect(8, y + 7, 12, 11, '#d98d5f'); q.rect(8, y + 7, 3, 11, '#b46a45'); q.rect(11, y + 14, 9, 4, '#b46a45'); q.rect(20, y + 11, 1, 3, '#eba877'); if (loud) q.rect(17, y + 14, 3, 2, EDGE); q.rect(13, y + 9, 7, 3, '#2a2147'); q.rect(9, y + 9, 5, 1, '#ffcf3f'); q.dot(14, y + 10, '#6f62a8'); q.rect(8, y, 12, 5, '#e9e1cf'); q.rect(8, y, 3, 5, '#c4b89d'); q.rect(8, y + 4, 12, 2, '#e8413c'); q.rect(5, y + 6, 18, 2, '#e9e1cf'); q.rect(5, y + 7, 18, 1, '#c4b89d'); });
  part(EDGE, (q) => { q.limb(11, 24 + b, 14, 29 + b, 2.4, 2.2, '#25a07f', '#17705a'); q.limb(14, 29 + b, 20, 21 + b, 2.2, 1.8, '#25a07f', '#17705a'); q.oval(21, 19 + b, 1.7, 1.7, '#d98d5f'); for (let i = 0; i < 6; i += 1) { const h = 2 + Math.floor(i * 1.3); q.rect(21 + i, 15 + b - Math.floor(h / 2), 1, h, i > 4 ? '#fff0a8' : '#ffcf3f'); } });
  if (loud) for (const [r, n] of [[4, 0], [6, 1]]) if (f % 4 > n) for (const k of [-0.7, 0, 0.7]) p.dot(27 + Math.cos(k) * r, 15 + b + Math.sin(k) * r, '#ffffff');
  return p;
}
