// Trev, as a sprite. Curls, headband, mustache. Drawn fresh for each frame so his shape can follow the scale.
import { Pixels } from './pixels.mjs';

export const W = 52; export const H = 62; export const FEET = 59; export const FRAMES = 8;
const EDGE = '#1c1230';
const C = { H: '#7a4526', h: '#a9683a', D: '#54301f', S: '#f3b98a', s: '#d18f63', B: '#54301f', W: '#ffffff', w: '#fff3dc', R: '#e8413c', E: '#1c1230', M: '#54301f', m: '#7a4526', N: '#f7c79c', L: '#a83232', T: '#ffffff' };
// Curls: [x, y, radius] from the top left of the head. Overlapping, uneven, down to the nape.
const CURLS = [[4, 6, 4], [9, 3, 4], [15, 2, 4], [20, 5, 3], [1, 11, 4], [2, 16, 3.4], [5, 19, 3], [12, 5, 4], [7, 9, 4], [17, 5, 4]];
const FACE = [
  'SSSSSSSSSSSSSS..', 'SSSSSSSSSSSSSSS.', 'sSSSBBBBSSBBBSS.', 'SSSSSSSSSSSSSSS.', 'sSSSWWESSSWESSS.', 'ssSSWWESSSWESNN.', 'SsSSSSSSSSSSNNNN', 'sSSSSSSSSSSSNNNN', '.sSSSMMMMMMMMNN.', '.sSSMMMmMMMmMMM.', '.ssMMMSSSSSSMMM.', '..sMMSSLLLLSSMM.', '..ssSSSSSSSSSS..', '...ssssSSSSS....'];
const HAPPY = { 10: '.ssMMMTTTTTTMMM.', 11: '..sMMSLLLLLLSMM.' }; const SAD = { 2: 'sSSSSBBSSSBBSSS.', 3: 'SSSBBSSSSSSSBBS.', 11: '..sMMSSSLLLSSMM.', 10: '.ssMMMSSLLSSMMM.' }; const BLINK = { 4: 'sSSSSSSSSSSSSSS.', 5: 'ssSSEEESSSEESNN.' };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Extra pixels of belly, from weight and body fat against where he started. */
export function build({ weight, bodyFat } = {}, ref = {}) {
  const size = weight && ref.weight ? weight / ref.weight - 1 : 0; const fat = bodyFat != null && ref.bodyFat != null ? bodyFat - ref.bodyFat : 0;
  return { belly: clamp(Math.round(size * 28 + fat * 0.35), -2, 6) };
}
/** Bends a limb between two points. `side` picks which way the joint goes. */
function joint(a, b, l1, l2, side) {
  let dx = b[0] - a[0]; let dy = b[1] - a[1]; const d = clamp(Math.hypot(dx, dy), 0.01, l1 + l2 - 0.01); const k = d / (Math.hypot(dx, dy) || 1); dx *= k; dy *= k;
  const f = (l1 * l1 - l2 * l2 + d * d) / (2 * d); const h = Math.sqrt(Math.max(0, l1 * l1 - f * f)) * side;
  return { mid: [a[0] + (dx * f + dy * h) / d, a[1] + (dy * f - dx * h) / d], end: [a[0] + dx, a[1] + dy] };
}
// Eight drawings per stride: foot forward and up from under the hip, shoe angle, then the hand.
const RUN = [[9, 0, 0], [4, 0, 0], [-3, 0, 0], [-9, 1, 1], [-12, 6, 2], [-7, 9, 2], [3, 8, 1], [10, 4, 0]];
const ARM = [[-6, 3], [-3, 6], [2, 7], [6, 4], [8, 0], [6, 3], [1, 6], [-4, 6]];
const BOUNCE = [0, 1, 0, -2, 0, 1, 0, -2];

function shoe(p, x, y, tilt, far) {
  const c = far ? '#c98a1c' : '#ffc72e'; const sole = far ? '#c9bfae' : '#ffffff';
  if (tilt === 2) { p.rect(x - 2, y - 2, 3, 6, c); p.rect(x - 3, y - 2, 1, 6, sole); } else if (tilt === 1) { p.rect(x - 2, y - 2, 4, 3, c); p.rect(x, y + 1, 4, 2, c); p.line(x - 2, y + 1, x + 2, y + 3, 1, sole); } else { p.rect(x - 2, y - 2, 4, 2, c); p.rect(x - 2, y, 7, 2, c); p.rect(x - 2, y + 2, 7, 1, sole); }
}
/**
 * mode: run, stand, flex, jump. `frame` steps the drawing. mood: '', happy, sad.
 */
export function drawTrev({ mode = 'stand', frame = 0, belly = 0, mood = '', blink = false } = {}) {
  const p = new Pixels(W, H); const f = ((frame % FRAMES) + FRAMES) % FRAMES; const run = mode === 'run'; const jump = mode === 'jump'; const breathe = !run && !jump && f > 3 ? 1 : 0;
  const part = (fn) => { const q = new Pixels(W, H); fn(q); p.stamp(q.edge(EDGE), 0, 0); };
  const lift = run ? BOUNCE[f] : breathe; const lean = run ? 2 : jump ? 1 : 0; const hip = [22, 43 + lift]; const neck = [22 + lean, 30 + lift]; const wide = 5 + Math.max(0, belly) * 0.3;
  const leg = (far) => part((p) => {
    let x; let y; let tilt = 0;
    if (run) { const [a, b, c] = RUN[(f + (far ? 4 : 0)) % FRAMES]; x = hip[0] + a; y = FEET - 3 - b; tilt = c; } else if (jump) { x = hip[0] + (far ? -9 : 8); y = FEET - (far ? 9 : 7); tilt = far ? 2 : 0; } else { x = hip[0] + (far ? 4 : -4); y = FEET - 3; }
    const root = [hip[0] + (far ? 2 : -1), hip[1]]; const j = joint(root, [x, y - 2], 8, 8, 1); const skin = far ? C.s : C.S;
    p.line(...root, ...j.mid, 5, skin); p.line(...j.mid, ...j.end, 4, skin); const sock = [j.end[0] + (j.mid[0] - j.end[0]) * 0.3, j.end[1] + (j.mid[1] - j.end[1]) * 0.3]; p.line(...sock, ...j.end, 4, far ? '#d8cbb4' : '#ffffff'); p.line(...sock, sock[0], sock[1], 4, far ? '#a82f2c' : C.R);
    p.line(...root, root[0] + (j.mid[0] - root[0]) * 0.75, root[1] + (j.mid[1] - root[1]) * 0.75, 7, far ? '#20306b' : '#3450b4'); shoe(p, j.end[0], y, tilt, far);
  });
  const arm = (far) => part((p) => {
    const root = [neck[0] + (far ? 5 : -4), neck[1] + 3]; let to; let side = -1;
    if (mode === 'flex') { const pump = f % 4 < 2 ? 0 : 1; to = [root[0] + (far ? 9 : -10), root[1] - 9 - pump]; const el = [root[0] + (far ? 11 : -11), root[1] + 1 - pump]; const c = far ? C.s : C.S; p.line(...root, ...el, 5 + pump, c); p.line(...el, ...to, 4, c); p.oval(to[0], to[1], 2, 2, c); return; }
    if (run) { const [a, b] = ARM[(f + (far ? 0 : 4)) % FRAMES]; to = [root[0] + a, root[1] + b + 1]; } else if (jump) { to = [root[0] + (far ? 9 : -8), root[1] - 9]; side = far ? 1 : -1; } else { to = [root[0] + (far ? 3 : -3), root[1] + 12]; side = -1; }
    const j = joint(root, to, 7, 6, far && jump ? 1 : side === 1 ? 1 : 1); const c = far ? C.s : C.S; p.line(...root, ...j.mid, 4, c); p.line(...j.mid, ...j.end, 4, c); p.oval(j.end[0], j.end[1], 2, 2, c); const w = [(j.mid[0] + j.end[0] * 2) / 3, (j.mid[1] + j.end[1] * 2) / 3]; if (!far) p.line(...w, ...w, 4, '#ffffff');
  });
  arm(true); leg(true); leg(false);
  // Torso, one row at a time, so a belly can push the front out.
  const rows = hip[1] - neck[1] + 2;
  part((p) => {
  for (let i = 0; i <= rows; i += 1) { const k = i / rows; const cx = neck[0] + (hip[0] - neck[0]) * k; const gut = belly * Math.sin(Math.min(1, k * 1.05) * Math.PI) ** 1.5; const l = Math.round(cx - wide - 0.5); const r = Math.round(cx + wide + 0.5 + gut); const y = neck[1] + i; p.rect(l, y, r - l, 1, i > rows - 2 ? '#3450b4' : '#ff6b35'); if (i <= rows - 2) { p.dot(l, y, '#d94e1f'); p.dot(l + 1, y, '#d94e1f'); const sash = r - 2 - i; if (sash > l + 1) p.rect(sash - 1, y, 3, 1, '#fff3dc'); } }
  if (belly > 3) p.rect(hip[0] + wide - 3 + belly * 0.6, hip[1] - 1, 3, 1, C.S);
  }); if (mode !== 'flex') arm(false);
  // Head. The curls trail the head by one drawing.
  const hx = neck[0] - 10; const hy = neck[1] - 19 + (mood === 'sad' ? 2 : 0); const lag = run ? [0, 1, 1, -1, 0, 1, 1, -1][f] : 0; const swap = mood === 'happy' ? HAPPY : mood === 'sad' ? SAD : {};
  const face = FACE.map((r, i) => (blink && BLINK[i]) || swap[i] || r);
  const curls = (list, q) => { for (const [x, y, r] of list) { const lx = hx + x - (run && y > 14 ? Math.max(0, lag) : 0); const ly = hy + y + (y < 14 ? -Math.max(0, lag) : lag); q.oval(lx, ly, r, r, C.D); q.oval(lx - 0.6, ly - 0.6, r - 0.8, r - 0.8, C.H); q.dot(lx - 1, ly - r + 1, C.h); q.dot(lx - 2, ly - r + 2, C.h); q.dot(lx + 1, ly - r + 2, C.h); q.dot(lx, ly + 1, C.D); q.dot(lx + 1, ly, C.D); } };
  part((q) => { curls(CURLS, q); q.art(face, hx + 6, hy + 6, C); q.rect(hx + 1, hy + 6, 20, 3, C.R); q.rect(hx + 1, hy + 7, 20, 1, '#ffffff'); curls([[5, 12, 2.6], [10, 5, 3], [16, 4, 2.6]], q); });
  if (mode === 'flex') arm(false);
  return p;
}
