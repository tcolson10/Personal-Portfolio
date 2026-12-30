// The places Trev runs through: the side-scroller at the top of the page and the level map.
import { noise, Pixels } from './pixels.mjs';
import { dim, EDGE, SPAN, TALL, wordWidth, write } from './paintbox.mjs';
import { buildPlaces, PLACES } from './places.mjs';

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

/** What whips past between him and the screen: grass and flowers, or sagebrush. */
function verge(P, kind) {
  const p = new Pixels(WIDE, 22); const rnd = noise(41); const c = (v) => dim(v, P.tint); if (kind === 'walk') return p; const sand = kind === 'sand';
  for (let x = 4; x < WIDE - 14; x += 26 + Math.floor(rnd() * 40)) { for (let i = 0; i < 9; i += 1) { const h = 5 + Math.floor(rnd() * 8); p.line(x + i, 21, x + i + (i - 4) * (sand ? 0.9 : 0.4), 21 - h, 1, c(sand ? (i % 2 ? '#7f9580' : '#a9b897') : i % 2 ? '#3f8f4a' : '#7ccb55')); } if (rnd() > 0.35 && !sand) { const k = c(['#ff7bac', '#ffffff', '#ffcf3f'][Math.floor(rnd() * 3)]); for (const [i, j] of [[2, 7], [7, 10]]) { p.rect(x + i - 1, j, 3, 1, k); p.rect(x + i, j - 1, 1, 3, k); p.dot(x + i, j, c('#f0a020')); p.rect(x + i, j + 2, 1, 6, c('#3f8f4a')); } } }
  return p;
}
const EDGES = { grass: null, sand: ['#efb077', '#d98d57', '#c47a4c', '#a8623f'], walk: ['#d9d0de', '#b3a8c2', '#8f86a6', '#7a7194'] };
function sign(word) { const w = Math.max(28, wordWidth(word) + 11); const p = new Pixels(w + 2, 34); p.rect(7, 14, 2, 20, '#b9b3c9'); p.rect(w - 7, 14, 2, 20, '#b9b3c9'); p.rect(1, 1, w, 15, '#1f7d55'); p.rect(2, 2, w - 2, 13, '#ffffff'); p.rect(3, 3, w - 4, 11, '#1f7d55'); write(p, word, 1 + Math.floor((w - wordWidth(word)) / 2), 6, '#ffffff'); return p.edge(EDGE); }

/** Builds the repeating strips once per palette. */
export function buildWorld(P) {
  const H = 90; const far = new Pixels(WIDE, H); const mid = new Pixels(WIDE, H); const hill = new Pixels(WIDE, H); const clouds = new Pixels(WIDE, 40);
  const a = ridge(11, 62, 5, 52); a.forEach((y, x) => { const lit = (a[(x + 3) % WIDE] ?? y) < y; far.rect(x, y, 1, H - y, lit ? P.farLit : P.far); const cap = 33 + [0, 2, 5, 3, 1, 4, 7, 3][x % 8] - Math.abs((x % 40) - 20) * 0.2; if (y < cap) far.rect(x, y, 1, cap - y, P.snow); if (lit) for (let j = y; j < H; j += 1) if ((x + j) % 2 && j > y + 24) far.dot(x, j, P.far); });
  ridge(29, 66, 9, 26).forEach((y, x) => { mid.rect(x, y, 1, H - y, P.mid); });
  const rnd = noise(5); for (let x = 0; x < WIDE; x += 1) { const y = Math.round(72 + Math.sin((x / WIDE) * Math.PI * 4) * 4 + Math.sin((x / WIDE) * Math.PI * 10) * 2); hill.rect(x, y, 1, H - y, P.hill); hill.rect(x, y, 1, 2, P.hillLit); }
  for (let x = 6; x < WIDE - 12; x += 9 + Math.floor(rnd() * 34)) hill.art(PINE, x, 62 + Math.floor(rnd() * 5), { a: P.pineLit, b: P.pine, t: P.dirtLow });
  const roads = Object.fromEntries(Object.entries(EDGES).map(([kind, own]) => { const road = new Pixels(WIDE, 40); const rnd = noise(6); const [top, low, dirt, dirtLow] = own ? own.map((v) => dim(v, P.tint)) : [P.grass, P.grassLow, P.dirt, P.dirtLow];
    road.rect(0, 0, WIDE, 40, P.road); road.rect(0, 0, WIDE, 1, EDGE); road.rect(0, 1, WIDE, 2, P.roadLit); for (let x = 0; x < WIDE; x += 32) road.rect(x, 12, 16, 2, P.line); for (let i = 0; i < 90; i += 1) road.rect(rnd() * WIDE, 4 + rnd() * 16, 2, 1, P.roadLit);
    for (let x = 0; x < WIDE; x += 1) { const g = kind === 'walk' ? 21 : 22 - (((x * 13) % 7) > 4 ? (own ? 1 : 2) : (x * 5) % 3 === 0 ? 1 : 0); road.rect(x, g, 1, 27 - g, top); road.rect(x, 26, 1, 3, low); road.rect(x, 29, 1, 11, (kind === 'walk' ? x % 24 : (x + ((x * 7) % 11)) % 5) ? dirt : dirtLow); if (kind === 'walk' && x % 24 === 0) road.rect(x, 22, 1, 4, low); } return [kind, { road, verge: verge(P, kind) }]; }));
  for (const [x, y, k] of [[20, 18, 1], [140, 6, 0.7], [250, 22, 0.8], [370, 10, 1.1]]) { clouds.rect(x, y, 34 * k, 4, P.cloud); clouds.rect(x + 5 * k, y - 3, 20 * k, 3, P.cloud); clouds.rect(x + 10 * k, y - 6, 9 * k, 3, P.cloud); }
  return { P, far, mid, hill, clouds, roads, places: buildPlaces(P), signs: [...PLACES.map((v) => sign(v.sign)), sign('OGDEN')] };
}
/** The scenery slides slower than the road. A place's roadside is lined up to change in the middle of the screen. */
const SLOW = 0.72; export const PLACE_LENGTH = SPAN / SLOW; const wrap = (v, n) => ((v % n) + n) % n;
/** Runs `fn(place, from, to, start)` for each stretch of roadside in view, at a given speed past the screen. */
function stretches(p, x, speed, fn) { const mid = p.w / 2; const at = x + mid / SLOW; let k = Math.floor(at / PLACE_LENGTH) - 1; for (let n = 0; n < 4; n += 1, k += 1) { const from = mid + (k * PLACE_LENGTH - at) * speed; const to = from + PLACE_LENGTH * speed; if (to > 0 && from < p.w) fn(wrap(k, PLACES.length), Math.round(from), Math.round(to), from); } }
function strip(p, art, offset, y, from, to) { const q = new Pixels(Math.min(p.w, to) - Math.max(0, from), art.h); q.tile(art, offset + Math.max(0, from), 0); p.stamp(q, Math.max(0, from), y); }

/** Finds the middle of the nearest place that `fits`, on a screen `w` wide. Null when there isn't one near. */
function middleOf(w, x, fits) { const at = x + w / 2 / SLOW; const k0 = Math.floor(at / PLACE_LENGTH); for (let k = k0 - 1; k <= k0 + 1; k += 1) { const place = PLACES[wrap(k, PLACES.length)]; if (fits(place)) { const f = w / 2 + (k + 0.5) * PLACE_LENGTH - at; if (f > -150 && f < w + 90) return { at: Math.round(f), place }; } } return null; }
export const finishAt = (w, x) => middleOf(w, x, (v) => v.finish)?.at ?? null;
/** Whoever steps out onto the road around here. */
export const guestAt = (w, x) => middleOf(w, x, (v) => v.guest === 'coach');
/** The quiet stretches in between, where the surprises live. */
export const quietAt = (w, x) => middleOf(w, x, (v) => !v.guest && !v.finish)?.at ?? null;
/** The arch over the road and the checkered line across it. */
function finishLine(p, x, ground) {
  for (let j = 1; j < 21; j += 1) for (let i = 0; i < 12; i += 1) p.dot(x - 6 + i - Math.floor(j / 3), ground + j, (Math.floor(i / 3) + Math.floor(j / 3)) % 2 ? '#ffffff' : EDGE);
  const a = new Pixels(76, 74); for (const i of [3, 69]) { a.rect(i, 6, 4, 67, '#d5cbe0'); a.rect(i, 6, 1, 67, '#ffffff'); } a.rect(1, 1, 74, 19, '#e8413c'); for (let i = 0; i < 74; i += 1) for (const j of [0, 1, 16, 17]) a.dot(1 + i, 1 + j, (i >> 1) + j & 1 ? '#ffffff' : EDGE); const word = 'FINISH'; const big = new Pixels(24, 5); write(big, word, 0, 0, '#ffffff'); for (let j = 0; j < 5; j += 1) for (let i = 0; i < 24; i += 1) if (big.d[j * 24 + i]) a.rect(15 + i * 2, 5 + j * 2, 2, 2, '#ffffff'); p.stamp(a.edge(EDGE), x - 38, ground - 71);
}
/** `x` is how far he has run, `time` is in seconds. Returns the ground height for whoever stands on it. */
export function drawWorld(p, world, x, time) {
  const { P } = world; const ground = p.h - 34; const n = P.sky.length; const band = ground / n;
  for (let i = 0; i < n; i += 1) { const y = Math.round(i * band); p.rect(0, y, p.w, Math.ceil(band) + 1, P.sky[i]); if (i) for (let j = 0; j < 6; j += 1) for (let k = 0; k < p.w; k += 1) if (j < 2 ? (k + j) % 2 === 0 : j < 4 ? (k + (j % 2) * 2) % 4 === 0 : (k + (j % 2) * 4) % 8 === 0) p.dot(k, y + j, P.sky[i - 1]); }
  if (P.star) { const r = noise(3); for (let i = 0; i < 46; i += 1) { const [sx, sy, b] = [r() * p.w, r() * ground * 0.7, r()]; if (Math.sin(time * (1 + b * 2) + b * 9) > -0.6) p.dot(sx, sy, b > 0.4 ? P.star : P.sky[5]); } }
  const sx = Math.round(p.w * 0.74); const sy = ground - 58; const rad = P.star ? 14 : 27; p.oval(sx, sy, rad, rad, P.sun);
  if (!P.star) { for (let j = 0; j <= rad; j += 1) if (j > 2) for (let i = -rad; i <= rad; i += 1) if (i * i + j * j <= (rad + 0.25) ** 2 && (j > 12 || (i + j) % 2)) p.dot(sx + i, sy + j, P.sunLow); for (let k = 0; k < 4; k += 1) { const y = Math.round(sy + 6 + k * 6 + ((time * 2) % 6)); const t = 1 + k; if (y < sy + rad) for (let q = 0; q < Math.min(3, t); q += 1) for (let i = -rad; i <= rad; i += 1) p.dot(sx + i, y + q, P.sky[Math.min(n - 1, Math.floor((y + q) / band))]); } } else { p.oval(sx - 4, sy - 3, 3, 3, P.sunLow); p.oval(sx + 5, sy + 5, 2, 2, P.sunLow); }
  p.tile(world.clouds, x * 0.04 + time * 3, Math.max(4, ground - 118)); p.tile(world.far, x * 0.08, ground - 90); p.tile(world.mid, x * 0.2, ground - 90); p.tile(world.hill, x * 0.45, ground - 90); 
  const L = SPAN * PLACES.length; const r = Math.round(wrap(x * SLOW, L));
  world.places.forEach((place, i) => { for (const sx0 of [i * SPAN - r, i * SPAN - r + L]) if (sx0 < p.w && sx0 > -SPAN) { p.stamp(place.strip, sx0, ground - TALL); place.live(p, sx0, ground - TALL, time, place.c, place.night); } });
  if (!P.star) for (let i = 0; i < 4; i += 1) { const bx = ((time * 9 + i * 13 + (i % 2) * 5) % (p.w + 80)) - 40; const by = ground - 96 + (i % 3) * 5 + Math.sin(time + i) * 2; const up = Math.floor(time * 6 + i) % 3; p.dot(bx, by, EDGE); p.dot(bx - 1, by - (up === 0 ? 1 : 0), EDGE); p.dot(bx + 1, by - (up === 0 ? 1 : 0), EDGE); p.dot(bx - 2, by + (up === 2 ? 1 : up === 0 ? -1 : 0), EDGE); p.dot(bx + 2, by + (up === 2 ? 1 : up === 0 ? -1 : 0), EDGE); } else for (let i = 0; i < 9; i += 1) if (Math.sin(time * 2.4 + i * 2.1) > 0) p.dot(((i * 61 - x * 0.72 + Math.sin(time + i) * 6) % p.w + p.w) % p.w, ground - 8 - (i % 4) * 5 + Math.sin(time * 1.3 + i) * 3, '#d8f27a');
  stretches(p, x, 1, (k, from, to) => strip(p, world.roads[PLACES[k].edge].road, x, ground, from, to));
  stretches(p, x, 1, (k, from) => { p.stamp(world.signs[k], from + 70, ground - 32); if (k % 3 === 1) p.stamp(world.signs[PLACES.length], from + 460, ground - 32); });
  const f = finishAt(p.w, x); if (f !== null) finishLine(p, f, ground);
  return ground + 9;
}
/** A name on a dark tag, its pointer at x, y. */
export function drawName(p, name, x, y) { const w = wordWidth(name) + 6; let l = Math.round(x - w / 2); if (x >= 0 && x <= p.w) l = Math.max(0, Math.min(p.w - w, l)); p.rect(l + 1, y - 11, w - 2, 9, EDGE); p.rect(l, y - 10, w, 7, EDGE); p.rect(x - 1, y - 2, 3, 1, EDGE); p.dot(x, y - 1, EDGE); write(p, name, l + 3, y - 9, '#ffcf3f'); }
/** Drawn last, over him. */
export function drawVerge(p, world, x) { stretches(p, x, 1.35, (k, from, to) => strip(p, world.roads[PLACES[k].edge].verge, x * 1.35, p.h - 20, from, to)); }

// ---- The level map -------------------------------------------------------
/** Height of the road, 0 to 1, by share of the marathon. */
export const climb = (t) => 0.1 + 0.9 * t;
/** The road rises a little toward the finish. The space under it is for labels. */
export function mapPoint(w, h, t) { return [Math.round(26 + (w - 52) * t), Math.round(h - 24 - 10 * climb(t))]; }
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
  part(EDGE, (q) => { q.rect(4, 20 + b, 18, 9, '#25a07f'); q.rect(6, 20 + b, 14, 14 - b, '#25a07f'); q.rect(4, 20 + b, 3, 9, '#17705a'); q.rect(6, 29, 2, 5, '#17705a'); q.rect(9, 20 + b, 1, 13, '#ffffff'); q.rect(15, 22 + b, 1, 11, '#17705a'); q.rect(6, 33, 14, 1, '#17705a'); q.dot(16, 25 + b, '#ffcf3f'); q.rect(16, 26 + b, 2, 1, '#d5cbd2'); });
  part(EDGE, (q) => { q.oval(14, y + 9, 6.6, 6.4, '#6b3c29'); q.oval(14, y + 13, 6, 5, '#6b3c29'); q.oval(15, y + 9, 5.6, 6.4, '#8f5638'); q.oval(15, y + 13, 5, 5, '#8f5638'); q.rect(20, y + 11, 1, 3, '#ad7049'); q.rect(14, y + 4, 4, 2, '#ad7049'); q.rect(15, y + 4, 2, 1, '#ffffff'); q.rect(13, y + 9, 7, 3, '#2a2147'); q.rect(9, y + 9, 5, 1, '#ffcf3f'); q.dot(14, y + 10, '#6f62a8'); q.rect(13, y + 14, 8, 2, '#241a20'); q.rect(12, y + 15, 2, 2, '#241a20'); if (loud) q.rect(16, y + 16, 4, 1, '#ffffff'); });
  part(EDGE, (q) => { q.limb(10, 24 + b, 14, 29 + b, 3, 2.5, '#25a07f', '#17705a'); q.limb(14, 29 + b, 20, 21 + b, 2.5, 1.9, '#25a07f', '#17705a'); q.oval(21, 19 + b, 1.7, 1.7, '#8f5638'); for (let i = 0; i < 6; i += 1) { const h = 2 + Math.floor(i * 1.3); q.rect(21 + i, 15 + b - Math.floor(h / 2), 1, h, i > 4 ? '#fff0a8' : '#ffcf3f'); } });
  if (loud) for (const [r, n] of [[4, 0], [6, 1]]) if (f % 4 > n) for (const k of [-0.7, 0, 0.7]) p.dot(27 + Math.cos(k) * r, 15 + b + Math.sin(k) * r, '#ffffff');
  return p;
}
