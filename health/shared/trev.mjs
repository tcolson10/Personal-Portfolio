// Trev, as a sprite: long hair, headband, mustache. Posed from joints and drawn fresh for each frame,
// so his stride can match the ground and his shape can follow the scale.
import { ink, Pixels } from './pixels.mjs';

/** Canvas size, the row his soles stand on, the column under his hips, and drawings per stride. */
export const W = 60; export const H = 68; export const FEET = 65; export const CX = 28; export const FRAMES = 12;
/** Ground covered in one full stride (two steps). Scroll the road by this much per stride and his feet don't slide. */
export const STRIDE = 48;
const EDGE = '#1c1230'; const TAU = Math.PI * 2;
const SKIN = ['#f6bf92', '#d9966a', '#8a4a33']; const SKIN2 = ['#d39468', '#b57750', '#6e3a2c']; // light, shade, inner line
const TOP = ['#ff7a3d', '#e2552a', '#96301f']; const SHORTS = ['#3f62cc', '#2b469c', '#1b2560']; const SHORTS2 = ['#2b4391', '#20336f', '#161c47'];
const HAIR = { base: '#7d4a28', dark: '#5a321f', light: '#a96a38', shine: '#cf9150', line: '#3a1e1a' };
const FACE = [
  'SSSSSSSSSSSSS..', 'SSSSSSSSSSSSSS.', 'sSSSSSSSSSSSSS.', 'sSSSSBBBSSBBBS.', 'sSSSSWESSSWESS.', 'ssSSSWESSSWESN.', 'ssSSSSSSSSSSNNN', 'ssSPPSSSSSSSNNN', '.sSPSSSMMMMMSS.', '.ssSSSSMMMMMMS.', '.ssSSSSSLLLSSS.', '..ssSSSSSSSSS..', '...sssSSSSS....'];
const PAINT = { S: SKIN[0], s: SKIN[1], P: '#ee9f7c', N: '#ffd0a6', B: '#4a281c', W: '#ffffff', E: '#241536', M: '#5a321f', L: '#a83a34', T: '#ffffff' };
const MOOD = {
  happy: { 2: 'sSSSSBBBSSBBBS.', 3: 'sSSSSSSSSSSSSS.', 9: '.ssSSSSMMMMMMS.', 10: '.ssSSSLTTTTTLS.', 11: '..ssSSSLLLLLS..' },
  sad: { 2: 'sSSSSSSBSBSSSS.', 3: 'sSSSSBBSSSBBSS.', 10: '.ssSSSSSSSSSSS.', 11: '..ssSSSSLLLSS..' },
  effort: { 10: '.ssSSSSLLLLSSS.' },
};
const BLINK = { 4: 'sSSSSSSSSSSSSS.', 5: 'ssSSSEESSSEESN.' };
// Shoes by angle: toe up, flat, heel up, toe down. The ankle sits on the second or third pixel of the top row.
const SHOE = { up: ['.YYY..Y.', '.YYYYYYW', 'YYyYYWW.', 'WWWWW...'], flat: ['.YYY....', '.YYYYY..', 'YYyyYYYY', 'WWWWWWWW'], heel: ['.YYY..', 'WYYYY.', '.WyYYY', '..WyYY', '...WWW'], down: ['.YYY', 'WYYY', 'WyYY', 'WyYY', 'WYYY', '.WW.'] };
// One stride of the foot, contact to contact: forward of the hip, off the ground, shoe.
const FOOT = [[9, 0, 'up'], [3, 0, 'flat'], [-3, 0, 'flat'], [-9, 0.5, 'heel'], [-13, 6, 'down'], [-8, 11, 'down'], [3, 9.5, 'heel'], [10.5, 4, 'up']];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)); const mix = (a, b, k) => a + (b - a) * k; const rad = (deg) => (deg * Math.PI) / 180;
/** Extra pixels of belly, from weight and body fat against where he started. */
export function build({ weight, bodyFat } = {}, ref = {}) {
  const size = weight && ref.weight ? weight / ref.weight - 1 : 0; const fat = bodyFat != null && ref.bodyFat != null ? bodyFat - ref.bodyFat : 0;
  return { belly: clamp(Math.round(size * 28 + fat * 0.35), -2, 6) };
}
/** Finds the knee between hip and ankle. Knees only go forward. */
function knee([ax, ay], [bx, by], l) {
  const d = clamp(Math.hypot(bx - ax, by - ay), 0.01, l * 2 - 0.05); const k = d / (Math.hypot(bx - ax, by - ay) || 1); const [dx, dy] = [(bx - ax) * k, (by - ay) * k]; const h = Math.sqrt(l * l - (d * d) / 4);
  return { mid: [ax + dx / 2 + (dy * h) / d, ay + dy / 2 - (dx * h) / d], end: [ax + dx, ay + dy] };
}
/** An arm from two angles: the swing at the shoulder, and the bend at the elbow, which only ever folds forward. */
function reach([x, y], swing, bend, a = 6.5, b = 6) { const mid = [x + Math.sin(rad(swing)) * a, y + Math.cos(rad(swing)) * a]; const t = rad(swing + bend); return { mid, end: [mid[0] + Math.sin(t) * b, mid[1] + Math.cos(t) * b] }; }
function footAt(phase) { const q = (((phase % 1) + 1) % 1) * 8; const i = Math.floor(q); const [a, b] = [FOOT[i], FOOT[(i + 1) % 8]]; const k = q - i; const shoe = (k < 0.5 ? a : b)[2]; return { x: mix(a[0], b[0], k), up: Math.max(mix(a[1], b[1], k), SHOE[shoe].length - 4), shoe }; } // toes never go through the road

/**
 * mode: run, stand, flex, jump. `frame` steps the drawing. mood: '', happy, sad.
 * A jump is posed by `air`, 0 at take-off to 1 at landing. `squash` (0 to 1) is the landing.
 */
export function drawTrev({ mode = 'stand', frame = 0, belly = 0, mood = '', blink = false, air = 0.4, squash = 0 } = {}) {
  const p = new Pixels(W, H); const lines = new Uint8Array(W * H); const f = ((frame % FRAMES) + FRAMES) % FRAMES; const phase = f / FRAMES; const run = mode === 'run'; const jump = mode === 'jump'; const flex = mode === 'flex'; const still = !run && !jump;
  // Each part gets a soft line in its own colour. Wherever that line ends up on the outside, it turns dark.
  const part = (line, fn) => { const q = new Pixels(W, H); fn(q); const own = q.d.slice(); q.edge(line); for (let i = 0; i < q.d.length; i += 1) if (q.d[i]) { p.d[i] = q.d[i]; lines[i] = own[i] ? 0 : 1; } };
  const breath = still && phase >= 0.5 ? 1 : 0; const sad = mood === 'sad';
  const bob = run ? Math.round(1.5 * Math.cos(TAU * 2 * (phase - 0.17))) : 0; const down = Math.round(squash * 4);
  const hip = [CX, FEET - 17 + bob + down]; const lean = run ? (sad ? 4 : 3) : jump ? 2 : 0; const neck = [CX + lean, hip[1] - 14 + breath + Math.round(squash * 1.5)]; const wide = 5 + Math.max(0, belly) * 0.25;

  const leg = (far) => {
    const skin = far ? SKIN2 : SKIN; const cloth = far ? SHORTS2 : SHORTS; const root = [hip[0] + (far ? 1.5 : -1), hip[1]]; let foot;
    if (run) { const s = footAt(phase + (far ? 0.5 : 0)); foot = { x: CX + s.x, y: FEET - 3 - s.up, shoe: s.shoe }; } else if (jump) { const tuck = Math.sin(clamp(air, 0, 1) * Math.PI); foot = far ? { x: CX - 10, y: FEET - 6 - tuck * 5, shoe: 'down' } : { x: CX + mix(5, 9, tuck), y: FEET - 4 - tuck * 4, shoe: air > 0.7 ? 'flat' : 'up' }; } else foot = { x: CX + (far ? 4 : -4), y: FEET - 3, shoe: 'flat' };
    const l = still ? Math.hypot(foot.x - root[0], foot.y - root[1]) / 2 + 0.12 + squash : 8; const j = knee(root, [foot.x, foot.y], l); const [x, y] = j.end; const at = (k) => [mix(x, j.mid[0], k), mix(y, j.mid[1], k)];
    part(skin[2], (q) => { q.limb(...root, ...j.mid, 3.4, 2.7, skin[0], skin[1]); q.limb(...j.mid, x, y, 2.7, 1.9, skin[0], skin[1]); q.limb(...at(0.42), x, y, 2.3, 2, far ? '#d5cbd2' : '#ffffff', far ? '#b5a9ba' : '#ddd3e2'); q.limb(...at(0.5), ...at(0.4), 2.3, 2.3, far ? '#a93440' : '#e8413c'); });
    part(far ? '#7d4a1c' : '#9a5a14', (q) => q.art(SHOE[foot.shoe], Math.round(x) - 2, Math.round(y), { Y: far ? '#d3932a' : '#ffcb35', y: far ? '#b0741f' : '#f0a020', W: far ? '#cfc5d3' : '#ffffff' }));
    const hem = [mix(root[0], j.mid[0], 0.72), mix(root[1], j.mid[1], 0.72)]; part(cloth[2], (q) => { q.limb(...root, ...hem, 4.2, 4, cloth[0], cloth[1]); });
  };
  const arm = (far) => {
    const skin = far ? SKIN2 : SKIN; const root = [neck[0] + (far ? 4 : -3), neck[1] + 4]; let j;
    if (flex) { const pump = f % 6 > 2 ? 1 : 0; const s = far ? 1 : -1; const at = [root[0] + (far ? 2 : -2), root[1] - 1]; const el = [at[0] + s * (far ? 10 : 9), at[1] + 1 - pump]; const to = [el[0] + s * (1 - pump), el[1] - 9]; part(skin[2], (q) => { q.limb(...at, ...el, 2.8, 2.6, skin[0], skin[1]); q.oval(at[0] + s * 5, at[1] - 1 - pump, 2.6, 1.6 + pump * 0.6, skin[0]); q.limb(...el, ...to, 2.5, 1.9, skin[0], skin[1]); q.limb(to[0], to[1] + 2, to[0], to[1] + 2, 1.9, 1.9, far ? '#cfc5d3' : '#ffffff'); q.oval(to[0] - s * 0.5, to[1] - 1, 2, 2, skin[0]); }); return; }
    if (run) { const c = Math.cos(TAU * (phase + (far ? 0.5 : 0))); j = reach(root, sad ? -8 - c * 24 : -14 - c * 46, sad ? 50 : 98 - c * 14); } else if (jump) j = far ? reach(root, mix(105, 140, Math.sin(clamp(air * 1.4, 0, 1) * Math.PI * 0.5)), 6, 9, 8) : reach(root, mix(-62, -30, air), 70); else j = reach(root, far ? 8 : -10 - squash * 20, far ? 12 : 22, 7, 6);
    part(skin[2], (q) => { q.limb(...root, ...j.mid, 2.6, 2.2, skin[0], skin[1]); q.limb(...j.mid, ...j.end, 2.2, 1.8, skin[0], skin[1]); if (!far) q.limb(mix(j.mid[0], j.end[0], 0.55), mix(j.mid[1], j.end[1], 0.55), mix(j.mid[0], j.end[0], 0.7), mix(j.mid[1], j.end[1], 0.7), 2.1, 2.1, '#ffffff', '#ddd3e2'); q.oval(j.end[0], j.end[1], 1.9, 1.9, skin[0]); q.dot(j.end[0] + 1, j.end[1] + 1, skin[1]); });
  };
  const torso = () => {
    const rows = hip[1] - neck[1] + 2; const side = []; const skew = (k) => neck[0] + (hip[0] - neck[0]) * k;
    part(SKIN[2], (q) => q.rect(neck[0] - 2, neck[1] - 3, 5, 5, SKIN[1]));
    part(TOP[2], (q) => {
      for (let i = 0; i <= rows; i += 1) { const k = i / rows; const c = skew(k); const gut = belly * Math.sin(Math.min(1, k * 1.05) * Math.PI) ** 1.5; const slope = i === 0 ? 1.6 : i === 1 ? 0.6 : 0; const l = Math.round(c - wide - 0.5 + slope); const r = Math.round(c + wide + 0.5 + gut - slope); const y = neck[1] + i; const band = i > rows - 3; side.push([l, r, y]); q.rect(l, y, r - l, 1, band ? SHORTS[0] : TOP[0]); q.rect(l, y, 2, 1, band ? SHORTS[1] : TOP[1]); if (!band && i > 2) q.dot(r - 1, y, TOP[1]); if (i === rows - 3) q.rect(l, y, r - l, 1, TOP[1]); if (i < 2) q.rect(Math.round(c) - 1, y, 4, 1, SKIN[1]); }
      const [, r, y] = side[4]; const bib = r - 7; q.rect(bib, y, 6, 5, '#fff8ea'); q.rect(bib, y + 4, 6, 1, '#d9cfe0'); q.rect(bib + 1, y + 1, 1, 2, '#e8413c'); q.rect(bib + 3, y + 1, 2, 2, '#e8413c');
    });
    { const [l, r, y] = side[rows]; for (let i = l; i < r; i += 1) if (p.d[(y + 1) * W + i] === ink(TOP[2])) { p.dot(i, y + 1, SHORTS[1]); lines[(y + 1) * W + i] = 0; } for (const [a, b, c] of side.slice(rows - 2)) for (const e of [a - 1, b]) if (p.d[c * W + e] === ink(TOP[2])) p.dot(e, c, SHORTS[2]); }
    if (belly > 3) { const [l, r, y] = side[rows - 3]; p.rect(Math.max(l, r - 5), y, 4, 1, SKIN[0]); }
  };
  const head = () => {
    const nod = run ? Math.round(0.6 * Math.cos(TAU * 2 * (phase - 0.27))) : 0; const x = neck[0] - 9; const y = neck[1] - 19 + nod + (sad ? 2 : 0);
    // Hair: a cap over the skull, then a curtain to the shoulder whose ends trail behind the bounce.
    const wind = run ? 3.4 + 1.3 * Math.sin(TAU * 2 * (phase - 0.32)) : jump ? mix(0.5, 3.5, air) : 0.35 * Math.sin(TAU * phase); const lift = run ? 0.8 + 0.9 * Math.sin(TAU * 2 * (phase - 0.4)) : jump ? mix(-1, 4, air) : 0;
    // Strands run down the curtain: mostly one brown, with a few dark partings and a lit edge beside each.
    const tone = (i, j, sway) => { const u = Math.round(i + sway * 0.9 + Math.sin(j * 0.45) * 0.8); const s = ((u % 5) + 5) % 5; return s === 0 && j > 11 ? HAIR.dark : s === 1 && j > 10 && j < 21 ? HAIR.light : HAIR.base; };
    const CAP = [[8, 14], [5, 17], [3, 19], [2, 20], [1, 20], [1, 20], [0, 20], [0, 20], [0, 20]]; const end = 25 - Math.round(lift);
    part(HAIR.line, (q) => {
      for (let j = 9; j <= end; j += 1) { const k = (j - 9) / 16; const sway = wind * k ** 1.4; const wave = Math.sin(j * 0.62 + (run ? phase * TAU * 2 : 0)) * 0.55 * k; const l = -0.9 - sway + wave * 1.5 - k * 0.8 + (j > end - 2 ? (j - end + 2) * 1.3 : 0); const r = (j < 12 ? 7.4 : mix(7.2, 5.6, k)) - sway * 0.8 + wave - (j > end - 3 ? (j - end + 3) * 1.4 : 0); for (let i = Math.round(l); i <= Math.round(r); i += 1) q.dot(x + i, y + j, i >= Math.round(r) - 1 && j > 10 ? HAIR.dark : tone(i, j, sway)); }
    });
    part(SKIN[2], (q) => { const set = { ...(run && !mood ? (f % 6 < 3 ? MOOD.effort : {}) : MOOD[mood] || {}), ...(blink ? BLINK : {}) }; q.art(FACE.map((r, i) => set[i] || r), x + 6, y + 7, PAINT); });
    part(HAIR.line, (q) => {
      CAP.forEach(([l, r], j) => { for (let i = l; i <= r; i += 1) q.dot(x + i, y + j, i < l + 2 && j > 2 ? HAIR.dark : HAIR.base); });
      // Swept back from the forehead: a lit band across the crown, and partings that follow it.
      for (let i = 4; i < 18; i += 1) { const j = 2 + Math.round(((i - 11) / 6) ** 2 * 1.6); q.dot(x + i, y + j, i % 5 === 2 ? HAIR.light : HAIR.shine); if (i % 5 !== 2) q.dot(x + i, y + j + 1, HAIR.light); }
      for (const i of [5, 10, 15]) { q.dot(x + i, y + 5, HAIR.dark); q.dot(x + i + 1, y + 4, HAIR.dark); }
      // The side of his hair, tucked over the ear.
      for (let j = 9; j < 18; j += 1) { const r = [8, 8, 8, 7, 7, 7, 6, 6, 5][j - 9]; for (let i = 1; i <= r; i += 1) q.dot(x + i, y + j, i === r ? HAIR.dark : tone(i, j, wind * ((j - 9) / 16) ** 1.4)); }
    });
    // The curtain and the side piece are one head of hair, so take out the line between them.
    for (let j = 9; j < 19; j += 1) for (let i = -2; i < 6; i += 1) { const at = (y + j) * W + x + i; if (p.d[at] === ink(HAIR.line) && p.d[at - 1] && p.d[at + 1] && p.d[at + W] && p.d[at - W]) { p.dot(x + i, y + j, tone(i, j, 0)); lines[at] = 0; } }
    for (let i = 9; i < 20; i += 1) if (p.d[(y + 9) * W + x + i] === ink(HAIR.line)) p.dot(x + i, y + 9, SKIN[1]); // the band's shadow on his forehead
    p.rect(x, y + 6, 21, 3, '#e8413c'); p.rect(x, y + 7, 21, 1, '#fff8ea'); p.rect(x, y + 8, 21, 1, '#c22f34');
    // Two loose strands over the band.
    for (const [i, j] of [[17, 5], [18, 6], [18, 7], [19, 8], [16, 5], [17, 6]]) p.dot(x + i, y + j, HAIR.base);
  };
  arm(true); leg(true); leg(false); torso(); head(); arm(false);
  const dark = ink(EDGE); const { d } = p; for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const i = y * W + x; if (lines[i] && (!x || !y || x === W - 1 || y === H - 1 || !d[i - 1] || !d[i + 1] || !d[i - W] || !d[i + W])) d[i] = dark; }
  return p;
}
