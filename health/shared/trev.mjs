// Trev, as a sprite: messy waves over a black headband, mustache, cutoff, green shorts. And the friends he passes.
// Posed from joints and drawn fresh for each frame, so his stride can match the ground and his shape can follow the scale.
import { ink, Pixels, turned } from './pixels.mjs';

/** Canvas size, the row his soles stand on, the column under his hips, and drawings per stride. */
export const W = 60; export const H = 68; export const FEET = 65; export const CX = 28; export const FRAMES = 12;
/** Ground covered in one full stride (two steps). Scroll the road by this much per stride and his feet don't slide. */
export const STRIDE = 48;
const EDGE = '#1c1230'; const TAU = Math.PI * 2;
const SKIN = ['#f8c6a4', '#dd9c7a', '#8e4d3b']; const SKIN2 = ['#d79a78', '#b97a5d', '#703d33']; // light, shade, inner line
const BROWN = { d: '#472c20', b: '#6e472e', l: '#8f6240', s: '#b0814f', f: '#a06a4e', line: '#2c1917' }; const BLACK = { d: '#17131f', b: '#2a2533', l: '#3f384c', s: '#5b5269', f: '#87604f', line: '#0f0b16' };
const BLONDE = { d: '#c08a35', b: '#ecbf55', l: '#ffdd86', s: '#fff1ba', line: '#855a25' };
const BAND = ['#3d3b4f', '#292738', '#14101f'];
/** Clothes, hair and build. `leg` and `back` are extra pixels of height; `thick` widens every part. */
const TREV = { TANK: BAND, SHOES: ['#ffcb35', '#d3932a', '#f0a020', '#b0741f', '#8a5018'], SHORTS: ['#37a565', '#26794d', '#144a35'], SHORTS2: ['#277a4e', '#1c5c3e', '#103a2b'], HAIR: BROWN, style: 'mop', stache: true, beard: true, leg: 0, back: 0, thick: 0 };
export const FRIENDS = [
  { name: 'LEXI', SHOES: ['#ff8fb8', '#cc6690', '#e86a9a', '#a84f76', '#7a3358'], TANK: ['#38b8b0', '#268a8c', '#17555f'], SHORTS: ['#4a4560', '#353147', '#1b1728'], SHORTS2: ['#353147', '#282438', '#15121f'], HAIR: BROWN, style: 'long', lashes: true, hem: 0.36, leg: -1, back: -1, thick: -0.8, ouch: 'RUDE!' },
  { name: 'CODY', SHOES: ['#f3eefa', '#c2b9d2', '#cfc6de', '#a197b5', '#655c80'], TANK: ['#4a8fe0', '#3369b0', '#1d3d78'], SHORTS: ['#8b8fa8', '#6a6e88', '#3c3f56'], SHORTS2: ['#6a6e88', '#53566e', '#2f3145'], HAIR: BROWN, style: 'crop', stache: true, leg: -1, back: 0, thick: 0, ouch: 'BRO!' },
  { name: 'COLSBAG', SHOES: ['#ff8a4a', '#cc6433', '#e56a2c', '#a54c24', '#7a3318'], TANK: ['#e0564a', '#b03a3c', '#6e2029'], SHORTS: ['#3f4568', '#2d3250', '#171a30'], SHORTS2: ['#2d3250', '#222640', '#121428'], HAIR: BLACK, style: 'spike', leg: 2, back: 2, thick: 1.6, ouch: 'DUDE!' },
];
/** She waits past the finish line. Nobody punches Shelby. */
export const SHELBY = { name: 'SHELBY', SHOES: ['#ffffff', '#d5cbd2', '#e6dfea', '#b5a9ba', '#8f86a6'], TANK: ['#ff7fa8', '#db5a88', '#8f2f58'], SHORTS: ['#fff6ea', '#dccfdc', '#93849f'], SHORTS2: ['#dccfdc', '#bfb0c4', '#7d6f8c'], HAIR: BLONDE, style: 'glam', hem: 0.45, leg: -1, back: -1, thick: -0.9 };
const FACE = [
  'SSSSSSSSSSSSS..', 'SSSSSSSSSSSSSS.', 'sSSSSSSSSSSSSS.', 'sSSSBBBBSBBBBS.', 'sSSSSWESSSWESS.', 'ssSSSWISSSWISN.', 'ssSSSSSSSSSSNNN', 'ssSPPSSSSSSPNNN', '.sSPPSmMMmMMSS.', '.sbSSmMMMMMMmS.', '.bbsSMSLLLSMbS.', '..bbbsbbbbbbb..', '...bbbbbbbb....'];
const PAINT = { S: SKIN[0], s: SKIN[1], P: '#f0977f', N: '#ffd6b8', W: '#ffffff', E: '#241536', I: '#5b84a0', M: '#7a4d2b', m: '#a8743f', L: '#c4544f', b: '#bd8260', K: '#4a1a26', T: '#f07f86', t: '#d65f6d' };
const MOOD = {
  // The selfie face.
  happy: { 2: 'sSSSBBBBSBBBBS.', 3: 'sSSSSSSSSSSSSS.', 10: '.bbsSMKKKKKMbS.', 11: '..bbbsKTTTKbb..', 12: '...bbbbTtTb....' },
  sad: { 2: 'sSSSSSBBSBBSSS.', 3: 'sSSSBBSSSSSBBS.', 10: '.bbsSMSSSSSMbS.', 11: '..bbbsbLLLbbb..' },
  smile: { 10: '.bbsSMWWWWWMbS.', 11: '..bbbsbLLLbbb..' },
  dizzy: { 3: 'sSSSESESSESESS.', 4: 'sSSSSESSSSESSS.', 5: 'ssSSESESSESESN.', 10: '.bbsSMKKKKKMbS.', 11: '..bbbsbKKKbbb..' },
  effort: { 10: '.bbsSMLKKLSMbS.' },
};
// Shelby's face: big blue eyes under long lashes, and red lipstick.
const GLAM = { rows: ['SSSSSSSSSSSSS..', 'SSSSSSSSSSSSSS.', 'sSSSbbSSSSbbSS.', 'sSSbSSSSSSSSbS.', 'sSSEEESSSSEEES.', 'sEEWIIESSEWIIE.', 'ssSWEISSSSWEIS.', 'ssSWIISSSSWIISN', 'sPPSSSSSSSSSPN.', '.sPSSSSSSSSPPS.', '.ssSSLLSLLSSS..', '..sSSLRRRLSS...', '...ssSLHLsss...'], smile: ['.ssSSLLLLLSSS..', '..sSSLWWWLSS...'], blink: ['sSSSSSSSSSSSSS.', 'sSSSSSSSSSSSSS.', 'sESSSESSESSSES.', 'ssEEESSSSEEESSN'], ink: { S: '#fbd0b0', s: '#e6a988', b: '#b98236', P: '#ffa09b', N: '#ffdcc0', E: '#241536', I: '#3f9be0', W: '#ffffff', L: '#e0244f', R: '#a8143a', H: '#ff86a2' } };
const BLINK = { 4: 'sSSSSSSSSSSSSS.', 5: 'ssSSSEESSSEESN.' };
// The mop: everything above the headband, then the curls that fall over it.
const MOP = ['........bb....bb........', '....bbbllbb.bllbb.bb....', '..bbllbbbblbbbbllbbllb..', '.bblsllbdbbllbdbbblllbb.', '.blssbbbdbblssbbdbbbslb.', 'bbllbbdbbbbllbbdbbbbblbb', 'dbbbbddbbbbbbbddbbbbdbb.'];
const FRINGE = ['ddbbbdddbbddddbbbd', '..bb.....bl....bb.', '...b.....b......lb', '.........bb......b', '.........b........'];
// His hair at the back: down from the ear, close to the neck, with a small curl at the ends.
const NAPE = ['bblbbbb..', 'bdblbbb..', 'bbdblbb..', 'dbbdblb..', '.blbdbb..', '.dbblbdb.', '..bdblbb.', '..blbdbb.', '..dbblbdb', '...bdbblb', '..bbldbb.', '..db.bb..'];
// Regular short cuts: choppy on top, tight at the sides, faded at the neck.
const CUTS = {
  crop: ['.........b..bb..b....', '....bb.bblbbblbbb.b..', '...bblbblbbslbblbbbb.', '..bblbbdblbbdblbbdbb.', '..blbbdbblsdbblbdbblb', '.bbbdblbdbbbdblbdbbdb', '.dbbbdbbddbdbbdbbbbdb', '.dddddb.db..bd..db.d.', '.ddddd...b.......b...'],
  spike: ['', '.....b..b..b..b......', '...b.bb.bbbbb.bb.b...', '..bbblbbblbblbbblbb..', '..bldbblbdblbblbdbbb.', '.bbdblbdbblbdblbbdbb.', '.dddbddbbddbbbddbbbd.', '.ddddd...............', '.ddddd...............'],
};
const FADE = ['.ddddd', '.ddddd', '.ddddd', '..dddd', '..fddd', '..fffd', '...fff', '...sss', '....ss'];
const PARTED = ['.......bbbbbb........', '....bblllsllbbbb.....', '..bblldbllsslbdbbbb..', '.bbldbbldbllldbbdbbb.', '.bldbblbdblldbblbdbbb', 'bbdbblbdbbldbbbblbdbb', 'bldbbldbbdddddbbbblbb', 'bdbbldbb.......dbbldb', 'bbldbbd.........dbbd.'];
// Hands: a closed fist with its fingers folded, and an open one.
const FIST = ['.aab.', 'aaaab', 'abcbc', 'aaaab', '.bbb.']; const OPEN = ['a.a.a', 'abaab', 'aaaab', 'aaaab', '.abb.'];
const GLOVE = ['..rrrrr..', '.rwwrrrr.', 'rrwrrrrrr', 'rrrrrrrrr', 'wrrrrrrrr', 'wrrrdddrr', 'wrrdrrrd.', '.rrddddd.', '..dddd...'];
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
 * mode: run, stand, flex, jump, cheer. `frame` steps the drawing. mood: '', happy, smile, sad, dizzy.
 * A jump is posed by `air`, 0 at take-off to 1 at landing. `squash` (0 to 1) is the landing.
 */
export const drawTrev = (pose) => drawRunner(TREV, pose);
export function drawRunner(who, { mode = 'stand', frame = 0, belly = 0, mood = '', blink = false, air = 0.4, squash = 0, punch = 0, only = '' } = {}) {
  const { TANK, SHOES, SHORTS, SHORTS2, HAIR, style, thick } = who; const me = who === TREV; const fat = thick * 0.4;
  const p = new Pixels(W, H); const lines = new Uint8Array(W * H); const f = ((frame % FRAMES) + FRAMES) % FRAMES; const phase = f / FRAMES; const run = mode === 'run'; const jump = mode === 'jump'; const flex = mode === 'flex'; const still = !run && !jump;
  // Each part gets a soft line in its own colour. Wherever that line ends up on the outside, it turns dark.
  const part = (line, fn) => { const q = new Pixels(W, H); fn(q); const own = q.d.slice(); q.edge(line); for (let i = 0; i < q.d.length; i += 1) if (q.d[i]) { p.d[i] = q.d[i]; lines[i] = own[i] ? 0 : 1; } };
  const hand = (q, a, b, skin, shape = FIST) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; q.art(shape, b[0] + ((b[0] - a[0]) / d) * 1.6 - 2, b[1] + ((b[1] - a[1]) / d) * 1.6 - 2, { a: skin[0], b: skin[1], c: skin[2] }); };
  const breath = still && phase >= 0.5 ? 1 : 0; const sad = mood === 'sad';
  const bob = run ? Math.round(1.2 * Math.cos(TAU * 2 * (phase - 0.17))) : 0; const down = Math.round(squash * 4);
  const hip = [CX, FEET - 17 - who.leg + bob + down]; const lean = run ? (sad ? 4 : 3) : jump ? 2 : 0; const neck = [CX + lean, hip[1] - 14 - who.back + breath + Math.round(squash * 1.5)]; const wide = 5 + thick + Math.max(0, belly) * 0.25;

  const leg = (far) => {
    const skin = far ? SKIN2 : SKIN; const cloth = far ? SHORTS2 : SHORTS; const root = [hip[0] + (far ? 1.5 : -1), hip[1]]; let foot;
    if (run) { const s = footAt(phase + (far ? 0.5 : 0)); foot = { x: CX + s.x, y: FEET - 3 - s.up, shoe: s.shoe }; } else if (jump) { const tuck = Math.sin(clamp(air, 0, 1) * Math.PI); foot = far ? { x: CX - 10, y: FEET - 6 - tuck * 5, shoe: 'down' } : { x: CX + mix(5, 9, tuck), y: FEET - 4 - tuck * 4, shoe: air > 0.7 ? 'flat' : 'up' }; } else foot = { x: CX + (far ? 4 : -4), y: FEET - 3, shoe: 'flat' };
    const l = still ? Math.hypot(foot.x - root[0], foot.y - root[1]) / 2 + 0.12 + squash : 8 + who.leg * 0.5; const j = knee(root, [foot.x, foot.y], l); const [x, y] = j.end; const at = (k) => [mix(x, j.mid[0], k), mix(y, j.mid[1], k)];
    part(skin[2], (q) => { q.limb(...root, ...j.mid, 3.4 + fat, 2.7 + fat, skin[0], skin[1]); q.limb(...j.mid, x, y, 2.7 + fat, 1.9, skin[0], skin[1]); q.limb(...at(0.12), x, y, 2, 2, far ? '#d5cbd2' : '#ffffff', far ? '#b5a9ba' : '#ddd3e2'); });
    part(SHOES[4], (q) => q.art(SHOE[foot.shoe], Math.round(x) - 2, Math.round(y), { Y: SHOES[far ? 1 : 0], y: SHOES[far ? 3 : 2], W: far ? '#cfc5d3' : '#ffffff' }));
    const hem = [mix(root[0], j.mid[0], who.hem || 0.55), mix(root[1], j.mid[1], who.hem || 0.55)]; part(cloth[2], (q) => { q.limb(...root, ...hem, 4.2 + fat, 4 + fat, cloth[0], cloth[1]); });
  };
  const arm = (far) => {
    const skin = far ? SKIN2 : SKIN; const root = [neck[0] + (far ? 4 : -3) + thick * (far ? 0.6 : -0.6), neck[1] + 4]; let j;
    if (flex) { const pump = f % 6 > 2 ? 1 : 0; const s = far ? 1 : -1; const at = [root[0] + (far ? 2 : -2), root[1] - 1]; const el = [at[0] + s * (far ? 10 : 9), at[1] + 1 - pump]; const to = [el[0] + s * (1 - pump), el[1] - 9]; part(skin[2], (q) => { q.limb(...at, ...el, 2.8, 2.6, skin[0], skin[1]); q.oval(at[0] + s * 5, at[1] - 1 - pump, 2.6, 1.6 + pump * 0.6, skin[0]); q.limb(...el, ...to, 2.5, 1.3, skin[0], skin[1]); if (!far) { q.rect(to[0] - 2, to[1] + 2, 4, 2, BAND[1]); q.dot(to[0] - 1, to[1] + 2, '#7ff0cf'); } hand(q, el, to, skin); }); return; }
    if (punch && !far) { // The glove goes out fast and comes back slower.
      const k = punch < 0.3 ? punch / 0.3 : 1 - (punch - 0.3) / 0.7; const to = [root[0] + 4 + k * 13, root[1] - 1]; part(skin[2], (q) => q.limb(...root, ...to, 2.6, 1.8, skin[0], skin[1])); part('#6e1620', (q) => q.art(GLOVE, to[0] - 1, to[1] - 5, { r: '#f0413a', d: '#b3202b', w: '#ffffff' })); return;
    }
    if (mode === 'cheer') { const v = Math.sin(TAU * (phase * 3 + (far ? 0.3 : 0))); j = reach(root, (far ? 138 : -150) + v * 12, far ? 22 : -14 - v * 10, 7.5, 7); } else if (run) { const c = Math.cos(TAU * (phase + (far ? 0.5 : 0))); j = reach(root, sad ? -8 - c * 24 : -14 - c * 46, sad ? 50 : 98 - c * 14); } else if (jump) j = far ? reach(root, mix(105, 140, Math.sin(clamp(air * 1.4, 0, 1) * Math.PI * 0.5)), 6, 9, 8) : reach(root, mix(-62, -30, air), 70); else j = reach(root, far ? 8 : -10 - squash * 20, far ? 12 : 22, 7, 6);
    part(skin[2], (q) => { q.limb(...root, ...j.mid, 2.6 + fat, 2.2 + fat, skin[0], skin[1]); q.limb(...j.mid, ...j.end, 2.2 + fat, 1.2, skin[0], skin[1]); if (!far && me) { const w = [mix(j.mid[0], j.end[0], 0.7), mix(j.mid[1], j.end[1], 0.7)]; q.limb(...w, ...w, 1.7, 1.7, BAND[1]); q.dot(...w, '#7ff0cf'); } hand(q, j.mid, j.end, skin, (jump && far) || mode === 'cheer' ? OPEN : FIST); });
  };
  const torso = () => {
    const rows = hip[1] - neck[1] + 2; const side = []; const skew = (k) => neck[0] + (hip[0] - neck[0]) * k;
    part(SKIN[2], (q) => q.rect(neck[0] - 2, neck[1] - 3, 5, 5, SKIN[1]));
    part(TANK[2], (q) => {
      for (let i = 0; i <= rows; i += 1) { const k = i / rows; const c = skew(k); const gut = belly * Math.sin(Math.min(1, k * 1.05) * Math.PI) ** 1.5; const slope = i === 0 ? 1.6 : i === 1 ? 0.6 : 0; const l = Math.round(c - wide - 0.5 + slope); const r = Math.round(c + wide + 0.5 + gut - slope); const y = neck[1] + i; const band = i > rows - 3; side.push([l, r, y]); q.rect(l, y, r - l, 1, band ? SHORTS[0] : TANK[0]); q.rect(l, y, 2, 1, band ? SHORTS[1] : TANK[1]); if (!band && i > 2) q.dot(r - 1, y, TANK[1]); if (i === rows - 3) q.rect(l, y, r - l, 1, TANK[1]); if (i < 3) q.rect(Math.round(c) - 1 + (i > 1 ? 1 : 0), y, i > 1 ? 2 : 4, 1, SKIN[1]); }
      if (me) for (let i = 2; i < 8; i += 1) { const [l, , y] = side[i]; q.rect(l, y, i < 6 ? 3 : 2, 1, SKIN[1]); } // the sides are cut out
    });
    { const [l, r, y] = side[rows]; for (let i = l; i < r; i += 1) if (p.d[(y + 1) * W + i] === ink(TANK[2])) { p.dot(i, y + 1, SHORTS[1]); lines[(y + 1) * W + i] = 0; } for (const [a, b, c] of side.slice(rows - 2)) for (const e of [a - 1, b]) if (p.d[c * W + e] === ink(TANK[2])) p.dot(e, c, SHORTS[2]); }
    if (belly > 3) { const [l, r, y] = side[rows - 3]; p.rect(Math.max(l, r - 5), y, 4, 1, SKIN[0]); }
  };
  const head = () => {
    const nod = run ? Math.round(0.6 * Math.cos(TAU * 2 * (phase - 0.27))) : 0; const x = neck[0] - 9; const y = neck[1] - 19 + nod + (sad ? 2 : 0);
    // The curls at his neck trail the bounce. So does the mop on top, a little.
    const wind = run ? 1.6 + 0.9 * Math.sin(TAU * 2 * (phase - 0.32)) : jump ? mix(0, 2.4, air) : 0.35 * Math.sin(TAU * phase); const flop = run ? (Math.sin(TAU * 2 * (phase - 0.42)) > 0.5 ? 1 : 0) : jump ? (air > 0.5 ? 1 : 0) : 0; 
    if (style === 'long') part(HAIR.line, (q) => {
for (let i = -1; i <= 7; i += 1) { // one lock at a time, each its own length
        const tip = 30 + [-3, 0, -2, 1, -1, 1, -2, -5, -9][i + 1] - flop; for (let j = 6; j <= tip; j += 1) { const k = (j - 6) / 26; const sway = wind * 1.8 * k ** 1.4; const wave = Math.sin(j * 0.55 + i * 0.35 + (run ? phase * TAU * 2 : 0)) * 1.1 * k; const u = ((i % 3) + 3) % 3; q.rect(x + i - sway + wave, y + j, 2, 1, u === 0 ? (j > 9 ? HAIR.d : HAIR.b) : u === 1 ? (j % 9 < 3 ? HAIR.s : HAIR.l) : HAIR.b); }
      }
    });
    if (style === 'glam') { // Long and smooth, with one soft wave near the ends.
      const lock = (q, i, top, tip) => { for (let j = top; j <= tip; j += 1) { const k = (j - top) / (tip - top); const wave = Math.sin(k * 5 + phase * TAU) * 1.2 * k; q.rect(x + i + wave - Math.sin(k * Math.PI) * 0.8, y + j, 2, 1, i < 1 ? HAIR.d : i === 3 || i === 4 ? (k > 0.25 && k < 0.6 ? HAIR.s : HAIR.l) : HAIR.b); } };
      part(HAIR.line, (q) => { for (let i = 17; i <= 19; i += 1) lock(q, i, 8, 21 - (i - 17) * 2); for (let i = -1; i <= 7; i += 1) lock(q, i, 6, 31 - Math.round(Math.abs(i - 3) ** 1.5 * 0.5)); });
    }
    if (style === 'mop') part(HAIR.line, (q) => { const swing = run ? (Math.sin(TAU * 2 * (phase - 0.32)) > 0.3 ? 1 : 0) : jump && air > 0.4 ? 1 : 0; q.art(NAPE, x, y + 8, HAIR, (j) => (j > 8 ? -swing : 0)); });
    if (style === 'glam') {
      const rows = [...GLAM.rows]; if (mood === 'smile') rows.splice(10, 2, ...GLAM.smile); if (blink) rows.splice(4, 4, ...GLAM.blink); part(SKIN[2], (q) => q.art(rows, x + 6, y + 7, GLAM.ink));
      // Combed back from a side parting, with one band of shine.
      part(HAIR.line, (q) => { for (let i = 0; i <= 20; i += 1) { const u = (i - 10) / 11; const top = 8 - 9.5 * Math.sqrt(Math.max(0, 1 - u * u)); const low = i < 6 || i > 19 ? 11 : 4.4 + (i < 14 ? (14 - i) * 0.5 : (i - 14) * 1.1); for (let j = Math.ceil(top); j <= low; j += 1) { const deep = j - top; q.dot(x + i, y + j, i < 2 || j > low - 1 ? HAIR.d : deep > 1.5 && deep < 3.5 && i > 4 && i < 17 ? HAIR.s : (i * 2 + j) % 9 < 2 ? HAIR.l : HAIR.b); } } });
      part(HAIR.line, (q) => { for (let j = 9; j < 23; j += 1) { const w = Math.sin(j * 0.25 + phase * TAU) * 0.6; q.rect(x + 3 + w, y + j, 3, 1, HAIR.b); q.dot(x + 4 + w, y + j, HAIR.l); } });
      for (let j = 8; j < 13; j += 1) for (let i = -3; i < 7; i += 1) { const at = (y + j) * W + x + i; if (p.d[at] === ink(HAIR.line)) { p.dot(x + i, y + j, HAIR.b); lines[at] = 0; } } return;
    }
    part(SKIN[2], (q) => { const set = { ...(run && !mood ? (f % 6 < 3 ? MOOD.effort : {}) : MOOD[mood] || {}), ...(blink ? BLINK : {}) }; if (who.lashes && !['sad', 'dizzy'].includes(mood)) { set[2] = 'sSSSSBBSSSBBSS.'; set[3] = 'sSSSSSSSSSSSSS.'; } const shave = (row) => { let t = row; if (!who.stache) t = t.replace(/[Mm]/g, 'S'); if (!who.beard) t = t.replace(/b/g, 's'); return t; }; q.art(FACE.map((r, i) => shave(set[i] || r)), x + 6, y + 7, { ...PAINT, B: HAIR.d, }); if (who.lashes && !blink && mood !== 'dizzy') for (const i of [11, 16]) q.dot(x + i - 1, y + 11, PAINT.E); });
    // Ear, with a sideburn in front.
    const ear = () => p.art(['.SS.', 'SsSS', 'SssS', '.sS.'], x + 4, y + 11, { S: SKIN[0], s: SKIN[1] }); if (style === 'long') for (let j = 9; j < 19; j += 1) p.rect(x + 4, y + j, [4, 4, 4, 3, 3, 3, 2, 2, 2, 1][j - 9], 1, j % 4 ? HAIR.b : HAIR.l);
    else ear(); if (style !== 'long') p.art(['bbbd', '.bbd', '..bd', '..bb', '...d'], x + 5, y + 9, HAIR);
    part(HAIR.line, (q) => { if (me) for (let j = 4; j < 9; j += 1) q.rect(x, y + j, 21, 1, HAIR.b); if (style === 'mop') q.art(MOP, x - 1, y - 1 - flop, HAIR); else if (style === 'long') q.art(PARTED, x, y, HAIR); else { q.art(CUTS[style], x, y, HAIR); q.art(FADE, x, y + 9, { ...HAIR, s: SKIN[1] }); } });
    if (!me && style !== 'long') { ear(); p.art(['.bbd', '..bd', '...d'], x + 4, y + 9, HAIR); }
    // Long hair runs straight down from the crown, so take out the line across it.
    if (style === 'long') for (let j = 7; j < 11; j += 1) for (let i = 0; i < 6; i += 1) { const at = (y + j) * W + x + i; if (p.d[at] === ink(HAIR.line)) { p.dot(x + i, y + j, HAIR.b); lines[at] = 0; } }
    for (let i = 8; i < 20; i += 1) if (p.d[(y + 9) * W + x + i] === ink(HAIR.line)) p.dot(x + i, y + 9, SKIN[1]); // the band's shadow on his forehead
    if (!me) return;
    p.rect(x, y + 5, 21, 4, BAND[1]); p.rect(x, y + 5, 21, 1, BAND[0]); p.rect(x + 12, y + 6, 6, 1, '#57546d'); p.rect(x, y + 8, 21, 1, BAND[2]);
    p.art(FRINGE, x + 3, y + 5 - (flop < 0 ? 0 : flop), HAIR); p.art(['bbd', 'bb.', 'bl.', 'bbd'], x, y + 5, HAIR);
  };
  if (only === 'head') head(); else { arm(true); leg(true); leg(false); torso(); head(); arm(false); }
  const dark = ink(EDGE); const { d } = p; for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const i = y * W + x; if (lines[i] && (!x || !y || x === W - 1 || y === H - 1 || !d[i - 1] || !d[i + 1] || !d[i - W] || !d[i + W])) d[i] = dark; }
  return p;
}
/** Flat on their back, seeing stars. `floor` is the row that rests on the road. */
export function drawFallen(who) { const p = turned(drawRunner(who, { mode: 'jump', air: 0.5, mood: 'dizzy' })); let floor = 0; p.d.forEach((v, i) => { if (v) floor = Math.floor(i / p.w); }); return { p, floor }; }
/** The logo: his head and nothing else. `tile` puts a plain colour behind it, for phones that fill see-through icons with black. */
export function drawLogo({ tile = null } = {}) {
  const head = drawRunner(TREV, { only: 'head' }); let [l, r, t, b] = [W, 0, H, 0]; head.d.forEach((v, i) => { if (!v) return; const x = i % W; const y = Math.floor(i / W); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); });
  const n = Math.max(r - l, b - t) + 1 + (tile ? 6 : 0); const p = new Pixels(n, n); if (tile) p.rect(0, 0, n, n, tile); p.stamp(head, Math.floor((n - (r - l + 1)) / 2) - l, Math.floor((n - (b - t + 1)) / 2) - t); return p;
}
