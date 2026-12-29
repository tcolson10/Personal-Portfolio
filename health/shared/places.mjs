// The places along the road. Each is a strip of scenery, plus whatever lives there and moves.
import { noise, Pixels } from './pixels.mjs';

export const SPAN = 480; export const TALL = 96; const G = TALL - 13; // where the ground starts
const EDGE = '#1c1230';
/** Night turns every painted thing down toward blue. Lights are left alone. */
export const dim = (c, t) => { if (!t) return c; const n = parseInt(c.slice(1), 16); return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * t[i]).toString(16).padStart(2, '0')).join('')}`; };
const FONT = { A: '757 55', B: '656 56', C: '744 47', D: '655 56', E: '746 47', F: '746 44', G: '745 57', H: '557 55', I: '722 27', K: '556 55', L: '444 47', M: '577 55', N: '755 55', O: '755 57', P: '757 44', R: '756 55', S: '747 17', T: '722 22', U: '555 57', V: '555 52', W: '557 75', X: '552 55', Y: '557 22', Z: '712 47', '?': '712 02', '!': '222 02' };
export const wordWidth = (word) => word.length * 4 - 1;
/** Letters three pixels wide. */
export function write(p, word, x, y, c) { for (const l of word) { const rows = (FONT[l] || '').replace(' ', ''); for (let j = 0; j < rows.length; j += 1) for (let i = 0; i < 3; i += 1) if (rows[j] & (4 >> i)) p.dot(x + i, y + j, c); x += 4; } }
/** Draws something on its own small canvas, outlines it, and sets its bottom middle at x, y. */
function put(p, x, y, w, h, line, fn) { const q = new Pixels(w + 2, h + 2); fn({ rect: (a, b, c, d, e) => q.rect(a + 1, b + 1, c, d, e), oval: (a, b, c, d, e) => q.oval(a + 1, b + 1, c, d, e), line: (a, b, c, d, t, e) => q.line(a + 1, b + 1, c + 1, d + 1, t, e), dot: (a, b, e) => q.dot(a + 1, b + 1, e), word: (t, a, b, e) => write(q, t, a + 1, b + 1, e) }); p.stamp(line ? q.edge(line) : q, x - Math.floor(w / 2) - 1, y - h - 1); }

// ---- Things that turn up in more than one place ----------------------------
function oak(p, x, y, r, c, leaf = ['#3d8a4a', '#5fb050', '#1f4d4a']) { put(p, x, y + 1, r * 4, r * 3, c(leaf[2]), (q) => { const m = r * 2; const b = r * 3; q.rect(m - 1, b - 8, 3, 8, c('#6b4330')); for (const [a, d, k] of [[0, -14, 1], [-5, -11, 0.72], [5, -11, 0.72]]) q.oval(m + a, b + d, r * k, r * k * 0.85, c(leaf[0])); for (const [a, d, k] of [[-1, -16, 0.6], [-6, -12, 0.38], [4, -13, 0.38]]) q.oval(m + a, b + d, r * k, r * k * 0.7, c(leaf[1])); }); }
function pine(p, x, y, h, c, far) { const w = Math.round(h * 0.56) | 1; const [a, b] = far ? ['#2a6553', '#1f5148'] : ['#3f8a55', '#276848']; put(p, x, y + 1, w, h, c('#173a3a'), (q) => { const m = (w - 1) / 2; q.rect(m - 1, h - 5, 3, 5, c('#6b4330')); const tiers = Math.max(3, Math.round(h / 9)); for (let j = 0; j < h - 4; j += 1) { const k = j / (h - 5); const saw = ((k * tiers) % 1) * 0.3; const r = Math.min(m, Math.round(m * (k * 0.78 + saw))); q.rect(m - r, j, r * 2 + 1, 1, c(b)); q.rect(m - r, j, Math.max(1, r), 1, c(a)); } }); }
function lamp(p, x, y, c, night) { put(p, x, y, 9, 34, c(EDGE), (q) => { q.rect(4, 3, 1, 31, c('#8b86a6')); q.rect(4, 2, 4, 1, c('#8b86a6')); q.rect(3, 33, 3, 1, c('#8b86a6')); q.rect(6, 3, 3, 2, night ? '#fff0a8' : c('#f3e9d2')); }); if (night) for (let j = 0; j < 26; j += 1) for (let i = -Math.floor(j / 4) - 1; i <= Math.floor(j / 4) + 1; i += 1) if ((i + j) % 3 === 0) p.dot(x + 3 + i, y - 28 + j, '#8a7a4a'); }
function field(p, c, top, base, low, seed) { const rnd = noise(seed); for (let x = 0; x < SPAN; x += 1) { const y = G + Math.round(Math.sin((x / SPAN) * Math.PI * 6) * 1.5); p.rect(x, y, 1, TALL - y, c(base)); p.rect(x, y, 1, 1, c(top)); p.rect(x, TALL - 6, 1, 6, c(low)); } for (let i = 0; i < 150; i += 1) p.rect(rnd() * SPAN, G + 2 + rnd() * 9, 2, 1, c(i % 3 ? low : top)); return rnd; }
const GRASS = ['#93d267', '#69b552', '#4c9446'];
function walk(p, c) { p.rect(0, TALL - 6, SPAN, 6, c('#c9bfd0')); p.rect(0, TALL - 6, SPAN, 1, c('#e4dbe6')); p.rect(0, TALL - 1, SPAN, 1, c('#8f86a6')); for (let x = 0; x < SPAN; x += 16) p.rect(x, TALL - 5, 1, 4, c('#a79db8')); }

const COW = ['..............nn.', '.kkwwwwkkwwww.kwk', 'kkkkwwkkkkwwwwwwk', 'wkkwwwwkkkwwwwwpp', 'wwwwwwwwkwwwww.pp', 'wwwkkwwwwwwwww...', '.wwkkkwwwwwww....', '.wwuu.....ww.....', '.ww.......ww.....', '.hh.......hh.....'];
const GRAZE = ['.................', '.kkwwwwkkwwww....', 'kkkkwwkkkkwwww...', 'wkkwwwwkkkwwwnn..', 'wwwwwwwwkwwwwkwk.', 'wwwkkwwwwwwwwwwwk', '.wwkkkwwwwwwwwwpp', '.wwuu.....ww..pp.', '.ww.......ww.....', '.hh.......hh.....'];
const cowInk = (c) => ({ w: c('#fff6ea'), k: c('#4a3340'), p: c('#ef9fa8'), n: c('#d9c39a'), u: c('#ef9fa8'), h: c('#4a3340') });
const DEER = ['.........a.a.a', '.........aaaaa', '..........bb..', '.........bbebb', '.........bbbbn', '.........bb...', '.bbbbbbbbbb...', 'wbsbbsbbbbb...', 'wbbbbbbsbb....', '.bwwwwwwbb....', '.b.b....b.b...', '.b.b....b.b...', '.b.b....b.b...', '.k.k....k.k...'];
const SNIFF = ['..............', '..............', '..............', '..............', '..............', '..............', '.bbbbbbbbb....', 'wbsbbsbbbbb.a.', 'wbbbbbbsbbbaaa', '.bwwwwwwbbbbb.', '.b.b....b.bebb', '.b.b....b.bbbn', '.b.b....b.b...', '.k.k....k.k...'];
const RAM = ['.........hhh..', '........hhkhb.', '........hkhbeb', '........hhhbbn', '.bbbbbbbbhbb..', 'wbbbbbbbbbb...', 'wbbbbbbbbb....', '.bbbbbbbbb....', '.b.b...b.b....', '.b.b...b.b....', '.k.k...k.k....'];
const DOG = [['........bb..', 'b.......bebn', '.b.bbbbbbbb.', '.bbbbbbbb...', '.bwwwbbbb...', 'b..b...b..b.'], ['........bb..', '........bebn', 'bb.bbbbbbbb.', '.bbbbbbbb...', '.bwwwbbbb...', '..bb...bb...']];
const DUCK = ['....gg.', '....gey', 'b..ww..', 'bbbbbb.', '.bbbb..'];

// ---- The places --------------------------------------------------------------
function barn(p, x, y, c) {
  put(p, x + 21, y, 44, 36, c('#3a1a33'), (q) => { const o = 36; const [red, low, white, roof] = [c('#c8403a'), c('#9c2c33'), c('#fff1dc'), c('#6b5a86')];
    q.rect(34, o - 30, 9, 30, c('#cfc6d6')); q.rect(40, o - 30, 3, 30, c('#a79db8')); q.oval(38, o - 30, 4, 4, c('#8b7fa6')); for (let j = 6; j < 30; j += 7) q.rect(34, o - j, 9, 1, c('#a79db8'));
    q.rect(0, o - 17, 32, 17, red); for (let i = 0; i < 32; i += 4) q.rect(i, o - 17, 1, 17, low); for (let j = 0; j < 11; j += 1) { const i = j < 6 ? 10 - j * 1.4 : Math.max(0, 3 - (j - 6)); q.rect(i, o - 28 + j, 32 - i * 2, 1, red); q.rect(Math.max(0, i - 2), o - 28 + j, 3, 1, roof); q.rect(31 - i, o - 28 + j, 3, 1, roof); } q.rect(9, o - 30, 14, 2, roof);
    q.rect(13, o - 23, 6, 5, c('#4a2233')); q.rect(12, o - 24, 8, 1, white); q.rect(10, o - 13, 12, 13, white); q.rect(11, o - 12, 10, 12, low); q.line(11, o - 12, 20, o - 1, 1, white); q.line(20, o - 12, 11, o - 1, 1, white); });
}
const farm = { sign: 'COWS', edge: 'grass', build(p, c) {
  for (const [x, r] of [[34, 8], [176, 9], [196, 7], [300, 8], [440, 9]]) oak(p, x, G - 1, r, c); barn(p, 214, G + 1, c); field(p, c, ...GRASS, 77);
  for (const x of [150, 280, 396]) put(p, x, G + 6, 11, 11, c('#8a5a24'), (q) => { q.oval(5, 5, 5, 5, c('#e8b84a')); q.oval(4, 4, 3, 3, c('#f7d675')); q.oval(4, 4, 1, 1, c('#c98f2e')); });
  for (let x = 408; x < 432; x += 5) { p.rect(x, G - 2, 1, 8, c('#3f8f4a')); p.oval(x, G - 4 - (x % 2), 2, 2, c('#ffcf3f')); p.dot(x, G - 4 - (x % 2), c('#7d4a28')); }
  for (let x = 0; x < SPAN; x += 20) { p.rect(x, TALL - 11, 3, 11, c('#e9d5b8')); p.rect(x + 2, TALL - 10, 1, 10, c('#b08f78')); } for (const y of [TALL - 8, TALL - 4]) for (let x = 0; x < SPAN; x += 1) if (x % 20 > 2) { p.dot(x, y, c('#e9d5b8')); p.dot(x, y + 1, c('#b08f78')); }
}, live(p, x, y, time, c) { [[64, 0], [96, 3], [122, 1], [330, 2], [362, 0]].forEach(([at, k]) => p.art(Math.sin(time * 0.6 + k * 2) > -0.2 ? GRAZE : COW, x + at, y + G - 8 + (k % 3), cowInk(c))); } };

function house(p, x, y, c, night, [wall, roof, door], k) {
  const w = 38 + (k % 3) * 5; const h = 18 + (k % 2) * 9; const glass = (i) => (night ? ((i + k) % 3 ? '#ffd76a' : '#33305e') : c('#a8dcec'));
  put(p, x, y, w + 6, h + 18, c('#33203f'), (q) => { const b = h + 18; q.rect(w - 6, 2, 5, 12, c('#a5553f')); q.rect(3, b - h, w, h, c(wall)); q.rect(3, b - h, w, 2, c(roof)); q.rect(3, b - h, 3, h, c('#e8dccb')); for (let j = 0; j < 14; j += 1) { const r = Math.round((w / 2 + 3) * ((j + 3) / 16)); q.rect(3 + w / 2 - r, b - h - 13 + j, r * 2, 1, c(roof)); if (j % 4 === 3) q.rect(3 + w / 2 - r, b - h - 13 + j, r * 2, 1, c('#4b3a5c')); }
    const pane = (a, d, i) => { q.rect(a - 1, d - 1, 8, 8, c('#fff6ea')); q.rect(a, d, 6, 6, glass(i)); q.rect(a + 3, d, 1, 6, c('#fff6ea')); }; const m = 3 + Math.round(w / 2); q.rect(m - 4, b - 12, 8, 12, c('#fff6ea')); q.rect(m - 3, b - 11, 6, 11, c(door)); q.dot(m + 1, b - 5, '#ffcf3f'); pane(8, b - 12, 0); pane(w - 9, b - 12, 1); if (h > 20) { pane(8, b - 23, 2); pane(m - 3, b - 23, 3); pane(w - 9, b - 23, 4); } });
}
const homes = { sign: 'SLOW', edge: 'walk', build(p, c, night) {
  for (const x of [20, 128, 250, 366, 460]) oak(p, x, G, 8, c); field(p, c, ...GRASS, 13);
  [[64, ['#f2d9b0', '#7b5a8c', '#c8403a']], [168, ['#9cc7d8', '#4f5a86', '#ffcf3f']], [214, ['#f0a58c', '#6b4a5e', '#2f6b8a']], [306, ['#c9dca0', '#8a4a44', '#5b3a8c']], [412, ['#f5efe0', '#3f6b74', '#d9623a']]].forEach(([x, look], k) => house(p, x, G + 4, c, night, look, k)); walk(p, c);
  for (let x = 90; x < 142; x += 4) { p.rect(x, G + 1, 2, 6, c('#fff6ea')); p.rect(x, G + 3, 4, 1, c('#fff6ea')); }
  put(p, 354, G + 6, 34, 14, c(EDGE), (q) => { q.rect(8, 0, 16, 6, c('#3f8fc4')); q.rect(10, 1, 6, 4, c('#cdeef5')); q.rect(17, 1, 6, 4, c('#cdeef5')); q.rect(0, 5, 34, 6, c('#3f8fc4')); q.rect(0, 9, 34, 2, c('#2c6a9c')); q.rect(32, 6, 2, 2, night ? '#fff0a8' : c('#ffe9a0')); q.oval(7, 11, 2, 2, c('#241b45')); q.oval(26, 11, 2, 2, c('#241b45')); });
  put(p, 270, G + 7, 7, 11, c(EDGE), (q) => { q.rect(3, 4, 1, 7, c('#a5784f')); q.rect(0, 0, 7, 5, c('#5b6fc4')); q.rect(6, 0, 1, 3, c('#e8413c')); }); for (const x of [108, 238, 444]) lamp(p, x, TALL - 3, c, night);
}, live(p, x, y, time, c, night) { const at = 100 + ((time * 22) % 260); p.art(DOG[Math.floor(time * 9) % 2], x + at, y + TALL - 10, { b: c('#c98a4b'), w: c('#fff1dc'), e: c(EDGE), n: c(EDGE) }); for (let i = 0; i < 4; i += 1) { const k = (time * 0.4 + i / 4) % 1; p.oval(x + 80 + Math.sin(k * 5 + i) * 2 + k * 5, y + G - 38 - k * 16, 1 + k * 2, 1 + k * 2, night ? '#4a4a86' : '#f3dfe6'); } } };

const wild = { sign: 'BEARS', edge: 'grass', build(p, c) {
  const rnd = noise(91); for (let x = 8; x < SPAN; x += 13) pine(p, x, G + 1, 30 + rnd() * 16, c, true); field(p, c, '#6fae5a', '#4a8a4c', '#38734a', 21);
  for (const [x, h] of [[24, 44], [52, 34], [118, 50], [146, 38], [212, 46], [286, 52], [308, 36], [372, 48], [430, 40], [456, 50]]) pine(p, x, G + 5, h, c);
  for (const x of [84, 250, 346]) put(p, x, G + 8, 18, 7, c('#3a2438'), (q) => { q.rect(1, 1, 16, 5, c('#8a5a3c')); q.rect(1, 1, 16, 1, c('#a9764e')); q.oval(16, 3, 1, 2, c('#e0b787')); });
  for (const x of [68, 180, 330, 404]) { p.rect(x, G + 6, 2, 3, c('#fff1dc')); p.rect(x - 2, G + 4, 6, 2, c('#e8413c')); p.dot(x - 1, G + 4, c('#ffffff')); }
}, live(p, x, y, time, c) {
  const ink = { b: c('#b9784a'), w: c('#fff1dc'), s: c('#e6bd8d'), a: c('#e9d5b8'), e: c(EDGE), n: c(EDGE), k: c('#4a2f33') }; [[92, 0], [186, 2.4], [394, 4]].forEach(([at, k]) => p.art(Math.sin(time * 0.7 + k) > 0.1 ? DEER : SNIFF, x + at, y + G - 7, ink));
  // The bear waves. Somebody large crosses behind the trees.
  const up = Math.floor(time * 4) % 2; put(p, x + 262, y + G + 6, 18, 20, c(EDGE), (q) => { const b = c('#7a4a30'); q.oval(8, 5, 5, 4, b); q.rect(3, 0, 3, 3, b); q.rect(10, 0, 3, 3, b); q.oval(9, 6, 2, 1, c('#d9a877')); q.dot(9, 5, c(EDGE)); q.dot(6, 4, c(EDGE)); q.dot(11, 4, c(EDGE)); q.oval(8, 13, 6, 5, b); q.oval(8, 13, 3, 3, c('#a9764e')); q.rect(3, 17, 4, 3, b); q.rect(9, 17, 4, 3, b); q.line(13, 10, 16, 5 - up * 2, 3, b); });
  const step = time * 5; const at = 420 - ((time * 10) % 100); put(p, x + at, y + G + 3, 20, 26, c('#1a1024'), (q) => { const b = c('#5a3b2c'); const s = Math.sin(step) * 4; q.oval(9, 4, 3, 4, b); q.line(9, 9, 10, 16, 8, b); q.line(9, 17, 9 + s, 24, 4, b); q.line(10, 17, 10 - s, 24, 4, b); q.line(8, 9, 8 - s, 17, 3, b); q.dot(7, 4, '#ffe9a0'); });
} };

const canyon = { sign: 'HOT', edge: 'sand', build(p, c) {
  const R = ['#d9633f', '#b84a38', '#f08a58', '#8f3636']; const slab = (x, w, h, top) => { for (let i = 0; i < w; i += 1) { const e = Math.min(i, w - 1 - i); const y = G + 2 - Math.min(h, h - Math.max(0, top - e) * 1.6); p.rect(x + i, y, 1, G + 3 - y, c(i > w * 0.62 ? R[1] : R[0])); for (let j = y + 4; j < G; j += 7) p.rect(x + i, j + (i % 9 > 5 ? 1 : 0), 1, 2, c(i > w * 0.62 ? R[3] : R[2])); p.rect(x + i, y, 1, 1, c(R[2])); } };
  slab(0, 90, 24, 12); slab(70, 84, 48, 6); slab(196, 40, 36, 3); slab(330, 110, 54, 8); slab(420, 60, 26, 10);
  put(p, 278, G + 2, 62, 46, c('#6b2a33'), (q) => { for (let a = 0; a <= 180; a += 2) { const t = (a * Math.PI) / 180; const [ax, ay] = [30 + Math.cos(t) * 21, 28 - Math.sin(t) * 21]; q.rect(ax - 4, ay - 3, 9, 8, c(a < 80 ? R[1] : R[0])); } for (let j = 26; j < 46; j += 1) { q.rect(4 - (j - 26) * 0.1, j, 10 + (j - 26) * 0.2, 1, c(j % 6 === 0 ? R[2] : R[0])); q.rect(47, j, 10 + (j - 26) * 0.2, 1, c(j % 6 === 0 ? R[0] : R[1])); } });
  for (const [x, h] of [[166, 32], [178, 24], [246, 20]]) put(p, x, G + 3, 11, h, c('#6b2a33'), (q) => { for (let j = 0; j < h; j += 1) { const r = 3 + (j < 5 ? 2 : Math.sin(j * 0.9) * 1.2); q.rect(5 - r, j, r * 2, 1, c(j % 5 === 0 ? R[2] : R[0])); q.rect(6, j, r - 1, 1, c(R[1])); } });
  field(p, c, '#f6b679', '#e59a62', '#cf7f52', 31); for (const x of [30, 108, 150, 236, 318, 384, 452]) put(p, x, G + 8, 13, 7, null, (q) => { for (let i = 0; i < 13; i += 2) q.line(6, 7, i, Math.abs(i - 6) * 0.5, 1, c(i % 4 ? '#8fa386' : '#6f8a78')); });
}, live(p, x, y, time, c) { const ink = { b: c('#c9a07a'), w: c('#fff1dc'), h: c('#8a6a55'), k: c('#5a4048'), e: c(EDGE), n: c('#5a4048') }; [[206, -34], [100, -45], [372, 2], [402, 0]].forEach(([at, d], i) => p.art(RAM, x + at, y + G - 9 + d + (Math.sin(time * 1.5 + i * 2) > 0.8 ? -1 : 0), ink)); const k = (time * 0.12) % 1; const tx = x + 40 + k * 380; const roll = Math.floor(time * 8) % 2; p.oval(tx, y + TALL - 6 - Math.abs(Math.sin(time * 4)) * 5, 4, 4, c('#b08a5a')); for (let i = -2; i < 3; i += 2) p.dot(tx + i + roll, y + TALL - 6 - Math.abs(Math.sin(time * 4)) * 5 + i, c('#7a5a3f')); } };

const SHOPS = [['TACOS', '#e8413c'], ['DONUTS', '#ff7bac'], ['GYM', '#3f8fc4'], ['PIZZA', '#37a565'], ['NAPS', '#7b5ac4']];
const town = { sign: 'NO CARS', edge: 'walk', build(p, c, night) {
  const rnd = noise(63); const lit = (k) => (night ? (k > 0.45 ? '#ffd76a' : '#26244e') : c(k > 0.5 ? '#bfe3ee' : '#8fb9d4')); const tower = (x, w, h, wall, side) => { p.rect(x, G - h, w, h + 8, c(wall)); p.rect(x + w - 4, G - h, 4, h + 8, c(side)); p.rect(x, G - h, w, 1, c('#fff1dc')); for (let j = G - h + 4; j < G - 24; j += 6) for (let i = 3; i < w - 6; i += 5) p.rect(x + i, j, 3, 3, lit(rnd())); };
  for (let x = 6, i = 0; x < SPAN - 26; i += 1) { const w = 26 + Math.floor(rnd() * 14); tower(x, Math.min(w, SPAN - 8 - x), 44 + Math.floor(rnd() * 34), ['#7d6aa8', '#6a5c96', '#8d74a8'][i % 3], '#54477e'); x += w + Math.floor(rnd() * 5); }
  [[52, 0], [136, 1], [226, 2], [318, 3], [410, 4]].forEach(([x, k]) => put(p, x, G + 8, 66, 32, c('#33203f'), (q) => { const [name, hue] = SHOPS[k]; q.rect(0, 0, 66, 32, c(['#d9a07a', '#e9d5b8', '#a8b8cf', '#c98f7a', '#c9bfe0'][k])); q.rect(0, 0, 66, 2, c('#fff1dc')); q.rect(8, 3, 50, 8, night ? '#1c1230' : c('#33203f')); q.word(name, 33 - Math.floor(wordWidth(name) / 2), 5, night ? hue : '#fff6ea'); for (let i = 4; i < 62; i += 1) q.rect(i, 13, 1, 5 + (i % 8 < 4 ? 1 : 0), i % 8 < 4 ? c(hue) : c('#fff6ea')); q.rect(6, 19, 22, 9, night ? '#ffd76a' : c('#bfe3ee')); q.rect(40, 19, 9, 13, c(hue)); q.rect(42, 21, 5, 6, night ? '#ffd76a' : c('#bfe3ee')); q.rect(8, 24, 6, 4, c('#8a5a3c')); q.rect(18, 23, 7, 5, c('#b5764e')); })); p.rect(0, G + 4, SPAN, 4, c('#a79db8')); walk(p, c);
  [[52, 0], [136, 1], [226, 2], [318, 3], [410, 4]].forEach(([x], i) => { if (i < 4) lamp(p, x + 43, TALL - 3, c, night); });
}, live(p, x, y, time, c) { // Pigeons, and one person walking a coffee.
  for (let i = 0; i < 5; i += 1) { const peck = Math.sin(time * 6 + i * 2) > 0.3 ? 1 : 0; const at = x + 160 + i * 9 + (i % 2) * 3; p.rect(at, y + TALL - 6, 4, 2, c('#8f95b8')); p.dot(at + 4, y + TALL - 7 + peck * 2, c('#5b6fa0')); p.dot(at + 1, y + TALL - 4, c('#e8735a')); }
  const at = 390 - ((time * 9) % 200); const s = Math.sin(time * 6) * 2; put(p, x + at, y + TALL - 3, 12, 22, c(EDGE), (q) => { q.line(6, 14, 6 + s, 21, 2, c('#33285c')); q.line(6, 14, 6 - s, 21, 2, c('#33285c')); q.rect(3, 7, 7, 8, c('#e6a23c')); q.oval(6, 3, 3, 3, c('#c98a63')); q.rect(3, 0, 7, 3, c('#3a2438')); q.rect(0, 9, 4, 2, c('#e6a23c')); q.rect(0, 6, 2, 3, c('#ffffff')); }); } };

const lake = { sign: 'NO SWIM', edge: 'grass', build(p, c) {
  const rnd = noise(47); for (let x = 6; x < SPAN; x += 11) pine(p, x, G - 13, 14 + rnd() * 9, c, true); p.rect(0, G - 14, SPAN, 20, c('#3f8fc4')); p.rect(0, G - 14, SPAN, 1, c('#a8dcec')); p.rect(0, G - 13, SPAN, 5, c('#5fabd4')); for (let i = 0; i < 90; i += 1) p.rect(rnd() * SPAN, G - 12 + rnd() * 13, 3 + rnd() * 6, 1, c(i % 3 ? '#7cc4e0' : '#33789f'));
  put(p, 86, G - 11, 40, 26, c('#33203f'), (q) => { q.rect(4, 12, 32, 14, c('#a5694a')); for (let j = 14; j < 26; j += 3) q.rect(4, j, 32, 1, c('#8a5038')); for (let j = 0; j < 12; j += 1) q.rect(18 - j * 1.6, j, 4 + j * 3.2, 1, c(j % 4 === 3 ? '#2a5a4a' : '#37785a')); q.rect(16, 17, 7, 9, c('#5a3540')); q.rect(8, 16, 5, 5, '#ffd76a'); q.rect(27, 16, 5, 5, '#ffd76a'); });
  for (let x = 0; x < SPAN; x += 1) { const y = G + 4 + Math.round(Math.sin(x * 0.05) * 1.4); p.rect(x, y, 1, 2, c('#f3d9a0')); p.rect(x, y + 2, 1, TALL - y, c(GRASS[1])); p.rect(x, TALL - 4, 1, 4, c(GRASS[2])); }
  put(p, 330, G + 7, 52, 14, c('#4a2f33'), (q) => { q.rect(0, 5, 52, 3, c('#b5835a')); for (let i = 0; i < 52; i += 5) q.rect(i, 5, 1, 3, c('#8a5a3c')); for (const i of [2, 24, 46]) q.rect(i, 2, 3, 12, c('#8a5a3c')); }); for (const x of [24, 34, 204, 214, 222, 430, 440]) { for (let i = 0; i < 3; i += 1) p.rect(x + i * 3, G - 6 + i, 1, 13, c('#4c9446')); p.rect(x + 3, G - 8, 1, 4, c('#8a5a3c')); }
}, live(p, x, y, time, c) {
  const sail = 150 + Math.sin(time * 0.12) * 60; const bob = Math.round(Math.sin(time * 1.6)); put(p, x + sail, y + G - 5 + bob, 26, 28, c(EDGE), (q) => { q.rect(12, 0, 1, 24, c('#8a5a3c')); for (let j = 0; j < 19; j += 1) { q.rect(14, j + 1, j * 0.55 + 1, 1, c('#fff6ea')); q.rect(11 - j * 0.45, j + 2, j * 0.45 + 1, 1, c('#e8735a')); } q.rect(2, 23, 22, 2, c('#c8403a')); q.rect(4, 25, 18, 2, c('#9c2c33')); });
  [[236, 0], [248, 1], [257, 2], [266, 3]].forEach(([at, i]) => p.art(DUCK, x + at + Math.sin(time * 0.3) * 12, y + G - 4 + (Math.sin(time * 3 + i) > 0 ? 1 : 0), { g: c('#2f7a50'), e: '#ffffff', y: c('#ffb02e'), w: c('#ffffff'), b: c('#a5784f') })); for (let i = 0; i < 26; i += 1) if (Math.sin(time * 3 + i * 1.7) > 0.35) p.rect(x + ((i * 53) % 470), y + G - 11 + ((i * 7) % 12), 3, 1, c('#e3f6fb'));
  const k = (time * 0.35) % 1; if (k < 0.3) { const a = (k / 0.3) * Math.PI; p.rect(x + 390 - Math.cos(a) * 9, y + G - 5 - Math.sin(a) * 13, 5, 3, c('#ff9a5a')); }
} };

const odd = { sign: '???', edge: 'grass', build(p, c) {
  for (const x of [40, 150, 170, 442]) pine(p, x, G + 1, 34, c, true); field(p, c, '#8fd0a0', '#4f9f86', '#3b8378', 57);
  for (const [x, r] of [[110, 7], [214, 5], [404, 6]]) put(p, x, G + 7, r * 3, r * 3, c('#3a1a55'), (q) => { q.rect(r * 1.5 - 2, r, 4, r * 2, c('#f3dfe6')); q.oval(r * 1.5, r, r * 1.3, r * 0.8, c('#b05ac4')); q.oval(r, r - 1, 1, 1, c('#ffe0f5')); q.oval(r * 2, r - 2, 1, 1, c('#ffe0f5')); });
}, live(p, x, y, time, c) {
  // A long neck, chewing.
  const n = Math.sin(time * 0.8) * 3; put(p, x + 78, y + G + 5, 74, 62, c('#1f3a3a'), (q) => { const [a, b] = [c('#5fb08a'), c('#3f8a70')]; for (const i of [22, 42]) q.rect(i, 48, 7, 14, b); q.oval(34, 42, 19, 11, a); q.oval(34, 47, 15, 5, b); q.line(18, 42, 3, 52, 5, a); for (let k = 0; k <= 1; k += 0.05) q.oval(48 + Math.sin(k * 1.6) * 12 + n * k, 38 - k * 28, 5 - k * 2, 5 - k * 2, a); q.oval(63 + n, 9, 6, 4, a); q.dot(64 + n, 7, c(EDGE)); q.rect(65 + n, 11, 5, 1 + (Math.floor(time * 3) % 2), b); for (const i of [26, 33, 40]) q.oval(i, 36, 2, 1, b); }); 
  // The beam only takes cows.
  const hover = Math.sin(time * 1.4) * 3; const ux = x + 296; const uy = y + 22 + hover; for (let j = 0; j < G - 24; j += 1) { const r = 7 + j * 0.24; for (let i = -Math.floor(r); i <= r; i += 1) if ((i + j + Math.floor(time * 12)) % 3 === 0) p.dot(ux + i, uy + 7 + j, '#d8f27a'); } p.art(COW, ux - 8, uy + 40 - ((time * 5) % 26), cowInk(c)); put(p, ux, uy + 8, 44, 17, EDGE, (q) => { q.oval(22, 5, 9, 5, '#9fe6ea'); q.oval(19, 3, 2, 1, '#ffffff'); q.oval(22, 10, 21, 4, '#a79db8'); q.oval(22, 12, 15, 3, '#6f62a8'); for (let i = 0; i < 5; i += 1) q.rect(6 + i * 8, 10, 2, 2, (Math.floor(time * 6) + i) % 3 ? '#ffcf3f' : '#ff5a5a'); });
  // A fan.
  const up = Math.floor(time * 4) % 2; put(p, x + 362, y + TALL - 5, 26, 28, EDGE, (q) => { const g = c('#8fdc6a'); q.oval(8, 13 - up, 6, 5, g); q.oval(6, 13 - up, 1, 2, EDGE); q.oval(11, 13 - up, 1, 2, EDGE); q.rect(6, 18 - up, 5, 6, g); q.rect(6, 23, 2, 5, g); q.rect(10, 23, 2, 5, g); q.line(11, 20 - up, 18, 14 - up, 2, g); q.rect(18, 9 - up, 1, 8, c('#8a5a3c')); q.rect(12, 0, 14, 9 - up, '#fff6ea'); q.word('GO', 15, 2, '#e8413c'); });
} };

const PEOPLE = ['#e8413c', '#3f8fc4', '#ffcf3f', '#37a565', '#ff7bac', '#f98d4c', '#7b5ac4']; const SKINS = ['#f3b98a', '#c98a63', '#8a5a42', '#f6cda6', '#6b4230'];
const race = { sign: 'RACE DAY', edge: 'walk', build(p, c, night) {
  for (const x of [20, 132, 244, 356, 460]) oak(p, x, G, 9, c, ['#d9823a', '#f0a94a', '#7a3f33']); field(p, c, ...GRASS, 71); walk(p, c);
  for (let x = 8; x < SPAN - 60; x += 56) { for (let i = 0; i <= 56; i += 1) { const y = G - 27 + Math.round(Math.sin((i / 56) * Math.PI) * 6); p.dot(x + i, y, c('#fff6ea')); if (i % 7 === 3) for (let j = 0; j < 4; j += 1) p.rect(x + i - 2 + Math.ceil(j / 2), y + 1 + j, 5 - Math.ceil(j / 2) * 2, 1, night ? PEOPLE[(i + x) % 7] : c(PEOPLE[(i + x) % 7])); } p.rect(x, G - 28, 2, 34, c('#8b86a6')); }
}, live(p, x, y, time, c) {
  const rnd = noise(17); const signs = { 5: 'RUN', 14: 'WHY?', 23: 'YUM', 32: 'MOM!' };
  for (let i = 0; i < 38; i += 1) { const at = 24 + i * 11.4 + rnd() * 4; const [a, b, t] = [rnd(), rnd(), rnd()]; const hop = Math.max(0, Math.sin(time * (5 + a * 3) + i * 1.9)) * 3; if (x + at < -20 || x + at > p.w + 20) continue; const arms = Math.sin(time * 6 + i) > 0 || signs[i]; const kid = b > 0.8 ? 4 : 0;
    put(p, x + at, y + G + 9 - hop, 30, 32, c(EDGE), (q) => { const s = c(SKINS[Math.floor(a * 5)]); const m = 15; q.rect(m - 3, 26, 2, 6, c('#33285c')); q.rect(m + 1, 26, 2, 6, c('#33285c')); q.rect(m - 4, 18 + kid, 8, 9 - kid, c(PEOPLE[Math.floor(t * 7)])); q.oval(m, 14 + kid, 3, 3, s); q.rect(m - 3, 10 + kid, 7, 3, c(['#3a2438', '#a9683a', '#e9c46a', '#5a3b2c'][Math.floor(b * 4)])); q.dot(m - 1, 14 + kid, c(EDGE)); q.dot(m + 2, 14 + kid, c(EDGE)); if (arms) { q.line(m - 5, 19 + kid, m - 7, 13 + kid, 2, s); q.line(m + 5, 19 + kid, m + 7, 13 + kid, 2, s); } else { q.rect(m - 6, 19 + kid, 2, 6, s); q.rect(m + 5, 19 + kid, 2, 6, s); } if (signs[i]) { q.rect(4, 0, 22, 9, '#fff6ea'); q.word(signs[i], 15 - Math.floor(wordWidth(signs[i]) / 2), 2, '#c22f34'); } }); }
  for (let x0 = 0; x0 < SPAN; x0 += 24) { p.rect(x + x0, y + TALL - 9, 23, 2, c('#d5cbe0')); p.rect(x + x0, y + TALL - 3, 23, 1, c('#d5cbe0')); for (let i = 1; i < 23; i += 4) p.rect(x + x0 + i, y + TALL - 7, 1, 4, c('#a79db8')); }
  for (let i = 0; i < 30; i += 1) { const k = (time * (0.16 + (i % 5) * 0.03) + i * 0.137) % 1; p.rect(x + ((i * 47) % SPAN) + Math.sin(time * 2 + i) * 4, y + k * (TALL - 4), 1 + (i % 2), 2, PEOPLE[i % 7]); }
} };

export const PLACES = [farm, homes, wild, canyon, town, lake, odd, race];
/** Paints every place once, then hides each border behind a clump of trees that belongs to both sides. */
export function buildPlaces(P) {
  const c = (v) => dim(v, P.tint); const night = Boolean(P.tint); const strips = PLACES.map((place) => { const p = new Pixels(SPAN, TALL); place.build(p, c, night); return p; });
  strips.forEach((here, i) => { const next = strips[(i + 1) % strips.length]; const rnd = noise(i + 100); for (let x = 0; x < 26; x += 1) for (let y = G + 2; y < TALL; y += 1) if (rnd() > 0.5 + x / 52) next.d[y * SPAN + x] = here.d[y * SPAN + SPAN - 1 - x] || next.d[y * SPAN + x]; const seam = new Pixels(80, TALL); oak(seam, 30, G + 3, 10, c); oak(seam, 50, G + 4, 9, c); pine(seam, 40, G + 5, 44, c); for (const x of [22, 34, 46, 58]) put(seam, x, G + 7, 15, 8, c('#1f4d4a'), (q) => { q.oval(7, 5, 6, 4, c('#3d8a4a')); q.oval(6, 3, 4, 2, c('#5fb050')); }); here.stamp(seam, SPAN - 40, 0); next.stamp(seam, -40, 0); });
  return strips.map((strip, i) => ({ ...PLACES[i], strip, c, night }));
}
