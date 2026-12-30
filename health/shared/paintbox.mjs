// Brushes shared by every place: letters, trees, lamps, ground.
import { noise, Pixels } from './pixels.mjs';

export const SPAN = 480; export const TALL = 96; export const G = TALL - 13; // where the ground starts
export const EDGE = '#1c1230';
/** Night turns every painted thing down toward blue. Lights are left alone. */
export const dim = (c, t) => { if (!t) return c; const n = parseInt(c.slice(1), 16); return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * t[i]).toString(16).padStart(2, '0')).join('')}`; };
const FONT = { A: '757 55', B: '656 56', C: '744 47', D: '655 56', E: '746 47', F: '746 44', G: '745 57', H: '557 55', I: '722 27', J: '111 57', K: '556 55', L: '444 47', M: '577 55', N: '755 55', O: '755 57', P: '757 44', R: '756 55', S: '747 17', T: '722 22', U: '555 57', V: '555 52', W: '557 75', X: '552 55', Y: '557 22', Z: '712 47', 0: '755 57', 1: '262 27', 2: '717 47', 3: '717 17', 4: '557 11', 5: '747 17', 6: '747 57', 7: '712 22', 8: '757 57', 9: '757 17', ':': '020 20', '?': '712 02', '!': '222 02', '\'': '220 00' };
export const wordWidth = (word) => word.length * 4 - 1;
/** Letters three pixels wide. */
export function write(p, word, x, y, c) { for (const l of word) { const rows = (FONT[l] || '').replace(' ', ''); for (let j = 0; j < rows.length; j += 1) for (let i = 0; i < 3; i += 1) if (rows[j] & (4 >> i)) p.dot(x + i, y + j, c); x += 4; } }
/** Draws something on its own small canvas, outlines it, and sets its bottom middle at x, y. */
export function put(p, x, y, w, h, line, fn) { const q = new Pixels(w + 2, h + 2); fn({ rect: (a, b, c, d, e) => q.rect(a + 1, b + 1, c, d, e), oval: (a, b, c, d, e) => q.oval(a + 1, b + 1, c, d, e), line: (a, b, c, d, t, e) => q.line(a + 1, b + 1, c + 1, d + 1, t, e), dot: (a, b, e) => q.dot(a + 1, b + 1, e), word: (t, a, b, e) => write(q, t, a + 1, b + 1, e) }); p.stamp(line ? q.edge(line) : q, x - Math.floor(w / 2) - 1, y - h - 1); }

// ---- Things that turn up in more than one place ----------------------------
export function oak(p, x, y, r, c, leaf = ['#3d8a4a', '#5fb050', '#1f4d4a']) { put(p, x, y + 1, r * 4, r * 3, c(leaf[2]), (q) => { const m = r * 2; const b = r * 3; q.rect(m - 1, b - 8, 3, 8, c('#6b4330')); for (const [a, d, k] of [[0, -14, 1], [-5, -11, 0.72], [5, -11, 0.72]]) q.oval(m + a, b + d, r * k, r * k * 0.85, c(leaf[0])); for (const [a, d, k] of [[-1, -16, 0.6], [-6, -12, 0.38], [4, -13, 0.38]]) q.oval(m + a, b + d, r * k, r * k * 0.7, c(leaf[1])); }); }
export function pine(p, x, y, h, c, far) { const w = Math.round(h * 0.56) | 1; const [a, b] = far ? ['#2a6553', '#1f5148'] : ['#3f8a55', '#276848']; put(p, x, y + 1, w, h, c('#173a3a'), (q) => { const m = (w - 1) / 2; q.rect(m - 1, h - 5, 3, 5, c('#6b4330')); const tiers = Math.max(3, Math.round(h / 9)); for (let j = 0; j < h - 4; j += 1) { const k = j / (h - 5); const saw = ((k * tiers) % 1) * 0.3; const r = Math.min(m, Math.round(m * (k * 0.78 + saw))); q.rect(m - r, j, r * 2 + 1, 1, c(b)); q.rect(m - r, j, Math.max(1, r), 1, c(a)); } }); }
export function lamp(p, x, y, c, night) { put(p, x, y, 9, 34, c(EDGE), (q) => { q.rect(4, 3, 1, 31, c('#8b86a6')); q.rect(4, 2, 4, 1, c('#8b86a6')); q.rect(3, 33, 3, 1, c('#8b86a6')); q.rect(6, 3, 3, 2, night ? '#fff0a8' : c('#f3e9d2')); }); if (night) for (let j = 0; j < 26; j += 1) for (let i = -Math.floor(j / 4) - 1; i <= Math.floor(j / 4) + 1; i += 1) if ((i + j) % 3 === 0) p.dot(x + 3 + i, y - 28 + j, '#8a7a4a'); }
export function field(p, c, top, base, low, seed) { const rnd = noise(seed); for (let x = 0; x < SPAN; x += 1) { const y = G + Math.round(Math.sin((x / SPAN) * Math.PI * 6) * 1.5); p.rect(x, y, 1, TALL - y, c(base)); p.rect(x, y, 1, 1, c(top)); p.rect(x, TALL - 6, 1, 6, c(low)); } for (let i = 0; i < 150; i += 1) p.rect(rnd() * SPAN, G + 2 + rnd() * 9, 2, 1, c(i % 3 ? low : top)); return rnd; }
export const GRASS = ['#93d267', '#69b552', '#4c9446'];
export function walk(p, c) { p.rect(0, TALL - 6, SPAN, 6, c('#c9bfd0')); p.rect(0, TALL - 6, SPAN, 1, c('#e4dbe6')); p.rect(0, TALL - 1, SPAN, 1, c('#8f86a6')); for (let x = 0; x < SPAN; x += 16) p.rect(x, TALL - 5, 1, 4, c('#a79db8')); }

export const COW = ['..............nn.', '.kkwwwwkkwwww.kwk', 'kkkkwwkkkkwwwwwwk', 'wkkwwwwkkkwwwwwpp', 'wwwwwwwwkwwwww.pp', 'wwwkkwwwwwwwww...', '.wwkkkwwwwwww....', '.wwuu.....ww.....', '.ww.......ww.....', '.hh.......hh.....'];
export const GRAZE = ['.................', '.kkwwwwkkwwww....', 'kkkkwwkkkkwwww...', 'wkkwwwwkkkwwwnn..', 'wwwwwwwwkwwwwkwk.', 'wwwkkwwwwwwwwwwwk', '.wwkkkwwwwwwwwwpp', '.wwuu.....ww..pp.', '.ww.......ww.....', '.hh.......hh.....'];
export const cowInk = (c) => ({ w: c('#fff6ea'), k: c('#4a3340'), p: c('#ef9fa8'), n: c('#d9c39a'), u: c('#ef9fa8'), h: c('#4a3340') });
