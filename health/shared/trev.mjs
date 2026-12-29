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
const BAND = ['#3d3b4f', '#292738', '#14101f'];
/** Clothes, hair and build. `leg` and `back` are extra pixels of height; `thick` widens every part. */
export const TREV = { TANK: BAND, SHOES: ['#ffcb35', '#d3932a', '#f0a020', '#b0741f', '#8a5018'], SHORTS: ['#37a565', '#26794d', '#144a35'], SHORTS2: ['#277a4e', '#1c5c3e', '#103a2b'], HAIR: BROWN, style: 'mop', stache: true, beard: true, leg: 0, back: 0, thick: 0 };
export const FRIENDS = [
  { name: 'LEXI', SHOES: ['#ff8fb8', '#cc6690', '#e86a9a', '#a84f76', '#7a3358'], TANK: ['#38b8b0', '#268a8c', '#17555f'], SHORTS: ['#4a4560', '#353147', '#1b1728'], SHORTS2: ['#353147', '#282438', '#15121f'], HAIR: BROWN, style: 'long', lashes: true, hem: 0.36, leg: -1, back: -1, thick: -0.8, ouch: 'RUDE!' },
  { name: 'CODY', SHOES: ['#f3eefa', '#c2b9d2', '#cfc6de', '#a197b5', '#655c80'], TANK: ['#4a8fe0', '#3369b0', '#1d3d78'], SHORTS: ['#8b8fa8', '#6a6e88', '#3c3f56'], SHORTS2: ['#6a6e88', '#53566e', '#2f3145'], HAIR: BROWN, style: 'crop', stache: true, leg: -1, back: 0, thick: 0, ouch: 'BRO!' },
  { name: 'COLSBAG', SHOES: ['#ff8a4a', '#cc6433', '#e56a2c', '#a54c24', '#7a3318'], TANK: ['#e0564a', '#b03a3c', '#6e2029'], SHORTS: ['#3f4568', '#2d3250', '#171a30'], SHORTS2: ['#2d3250', '#222640', '#121428'], HAIR: BLACK, style: 'spike', leg: 2, back: 2, thick: 1.6, ouch: 'DUDE!' },
];
/** Coach, out for a run. Do not punch Coach. */
export const COACH = { name: 'COACH', SHOES: ['#ffffff', '#c2b9d2', '#e6dfea', '#a197b5', '#655c80'], TANK: ['#25a07f', '#17705a', '#0f4a3c'], SHORTS: ['#33285c', '#241b45', '#171030'], SHORTS2: ['#241b45', '#1c1538', '#120c26'], HAIR: { d: '#1a1216', b: '#2a1f25', l: '#3a2c33', s: '#41313a', f: '#5c3527', line: '#43231c' }, style: 'bald', stache: true, shades: true, sleeves: true, pants: true, skin: ['#8f5638', '#6b3c29', '#43231c'], skin2: ['#6b3c29', '#54301f', '#361b16'], face: { S: '#8f5638', s: '#6b3c29', P: '#8f5638', N: '#ad7049', M: '#1a1216', m: '#33262c', L: '#5c2f2a', b: '#6b3c29' }, leg: 2, back: 2, thick: 2.4 };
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
const BLINK = { 4: 'sSSSSSSSSSSSSS.', 5: 'ssSSSEESSSEESN.' };
// The mop: everything above the headband, then the curls that fall over it.
const MOP = ['.........bb...bb........', '......bbllb.bllbb.bb....', '....bllbbblbbbbllbbllb..', '...blsllbdbbllbdbbblllb.', '...bssbbbdbblssbbdbbbslb', '..bbllbbdbbbllbbdbbbbblb', '..dbbbbddbbbbbbddbbbbdb.'];
const FRINGE = ['ddbbbdddbbddddbbbd', '..bb.....bl....bb.', '...b.....b......lb', '.........bb......b', '.........b........'];
// His hair at the back: behind the ear, in close to the neck, with a small flick at the ends.
const NAPE = ['...bdblb', '...dbbbb', '...bdblb', '...bbdbb', '....bbdb', '....dblb', '....bdbd', '.....bdb', '.....blb', '....bbd.', '....db..'];
// Regular short cuts: choppy on top, tight at the sides, faded at the neck.
const CUTS = {
  crop: ['..........b.bb..b....', '.......bblbbblbbb.b..', '.....blbbblbslbblbbb.', '....bbbbdblbbdblbbdb.', '...bbbdbblsdbblbdbblb', '...bdblbdbbbdblbdbbdb', '...bbbdbbddbdbbdbbbbd', '...dbdb.db..bd..db.d.', '...bdbd..b.......b...'],
  bald: ['', '', '', '.........SSSSSS......', '.......SSSSSSSSSS....', '......SSSHWWHHSSSS...', '.....SSSHWWWWHSSSSS..', '.....SSSSHHHHSSSSSS..', '....sSSSSSSSSSSSSSS..'],
  spike: ['', '......b..b..b..b.....', '.....bb.bbbbb.bb.b...', '....bblbbblbblbbblbb.', '...bbdblbdblbblbdbbb.', '...bdblbdbblbdblbbdb.', '...bddbbbddbbbddbbbd.', '...bdbd..............', '...dbdb..............'],
};
/** Behind the ear: hair, then stubble, then neck, following the curve of the skull. */
const FADE = ['...dbdbd', '...ddbdd', '....dddd', '....dddd', '.....ddd', '.....fdd', '......ff', '.......s'];
/** The same curve on a man with no hair. */
const SKULL = ['....sSSS', '....sSSS', '....sSSS', '....ssSS', '.....sSS', '.....sss', '......ss', '.......s'];
const EAR = ['.SSs.', 'SSLSs', 'SLsSs', 'SSLSs', '.SSs.', '..s..'];
const PARTED = ['........bbbbb........', '.....blllsllbbbb.....', '....bldbllsslbdbbbb..', '...bldbbldbllldbbdbb.', '...ldbblbdblldbblbdbb', '..bdbblbdbbldbbbblbdb', '..dbbldbbdddddbbbblbb', '..bbldbb.......dbbldb', '..bldbbd........dbbd.'];
// Hands: a closed fist with its fingers folded, and an open one.
const FIST = ['.aab.', 'aaaab', 'abcbc', 'aaaab', '.bbb.']; const OPEN = ['a.a.a', 'abaab', 'aaaab', 'aaaab', '.abb.'];
const GLOVE = ['..rrrrr..', '.rwwrrrr.', 'rrwrrrrrr', 'rrrrrrrrr', 'wrrrrrrrr', 'wrrrdddrr', 'wrrdrrrd.', '.rrddddd.', '..dddd...'];
// Shoes by angle: toe up, flat, heel up, toe down. The ankle sits on the second or third pixel of the top row.
const SHOE = { up: ['.YYY..Y.', '.YYYYYYW', 'YYyYYWW.', 'WWWWW...'], flat: ['.YYY....', '.YYYYY..', 'YYyyYYYY', 'WWWWWWWW'], heel: ['.YYY..', 'WYYYY.', '.WyYYY', '..WyYY', '...WWW'], down: ['.YYY', 'WYYY', 'WyYY', 'WyYY', 'WYYY', '.WW.'] };
// One stride of the foot, contact to contact: forward of the hip, off the ground, shoe.
const FOOT = [[9, 0, 'up'], [3, 0, 'flat'], [-3, 0, 'flat'], [-9, 0.5, 'heel'], [-13, 6, 'down'], [-8, 11, 'down'], [3, 9.5, 'heel'], [10.5, 4, 'up']];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)); const mix = (a, b, k) => a + (b - a) * k; const rad = (deg) => (deg * Math.PI) / 180;
/**
 * How he looks, from what he is made of and never from what he weighs. All of it is worked out from the scale's own numbers.
 * belly: extra pixels of gut. Starts to show past 16% body fat and is hard to miss by 30%.
 * cut: 0 to 1, how much muscle shows through. Nothing above 17% body fat, abs from 12% down, everything by 8%.
 * muscle: 0 to 1, how big the muscle is. Everything but fat, divided by height squared, so tall doesn't count as jacked.
 *   About 17 is slim, 20 is ordinary, and 25 is as big as people get by lifting. Weight over BMI is height squared.
 */
export function build({ weight, bodyFat, lean, bmi } = {}) {
  const fat = bodyFat ?? null; const solid = lean ?? (weight && fat !== null ? weight * (1 - fat / 100) : null); const size = solid && weight && bmi ? solid / (weight / bmi) : null;
  return { belly: fat === null ? 1 : clamp((fat - 16) * 0.55, 0, 12), cut: fat === null ? 0.2 : clamp((17 - fat) / 9, 0, 1), muscle: size === null ? 0.45 : clamp((size - 17) / 7.5, 0, 1), size };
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
 * mode: run, stand, flex, jump. `frame` steps the drawing. mood: '', happy, smile, sad, dizzy.
 * `lose` leaves parts off: n and f for the near and far arm, h for the head. Stuffing shows.
 * A jump is posed by `air`, 0 at take-off to 1 at landing. `squash` (0 to 1) is the landing.
 */
let him = { wolf: false, muscle: 0.45, cut: 0.2 };
/** Everything of him drawn inside `fn` has this build, and is a werewolf if `wolf` says so. */
export function asHim(how, fn) { const was = him; him = { ...him, ...how }; try { return fn(); } finally { him = was; } }
/** Abs start here, which is 12% body fat. */
const ABS = 5 / 9 - 0.001;
const FUR = ['#8a7566', '#65534a', '#35282a']; const FUR2 = ['#6b5a50', '#51433d', '#2c2124'];
export const drawTrev = (pose) => drawRunner(TREV, pose);
export function drawRunner(who, { mode = 'stand', frame = 0, belly = 0, mood = '', blink = false, air = 0.4, squash = 0, punch = 0, only = '', lose = '', bruised = false, shaved = false, ...own } = {}) {
  const { TANK, SHOES, SHORTS, SHORTS2, HAIR, style, thick } = who; const me = who === TREV; const fat = thick * 0.4 + Math.max(0, belly - 6) * 0.14; const big = clamp((belly - 2) / 14, 0, 1); const wolf = me && him.wolf; const muscle = me ? own.muscle ?? him.muscle : 0.4; const cut = me ? (own.cut ?? him.cut) * clamp(1 - (belly - 3) / 3, 0, 1) : 0; const SK = wolf ? FUR : who.skin || SKIN; const SK2 = wolf ? FUR2 : who.skin2 || SKIN2;
  const p = new Pixels(W, H); const lines = new Uint8Array(W * H); const f = ((frame % FRAMES) + FRAMES) % FRAMES; const phase = f / FRAMES; const run = mode === 'run'; const jump = mode === 'jump'; const flex = mode === 'flex'; const still = !run && !jump;
  // Each part gets a soft line in its own colour. Wherever that line ends up on the outside, it turns dark.
  const part = (line, fn) => { const q = new Pixels(W, H); fn(q); const own = q.d.slice(); q.edge(line); for (let i = 0; i < q.d.length; i += 1) if (q.d[i]) { p.d[i] = q.d[i]; lines[i] = own[i] ? 0 : 1; } };
  const hand = (q, a, b, skin, shape = FIST) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; q.art(shape, b[0] + ((b[0] - a[0]) / d) * 1.6 - 2, b[1] + ((b[1] - a[1]) / d) * 1.6 - 2, { a: skin[0], b: skin[1], c: skin[2] }); };
  const breath = still && phase >= 0.5 ? 1 : 0; const sad = mood === 'sad';
  const bob = run ? Math.round(1.2 * Math.cos(TAU * 2 * (phase - 0.17))) : 0; const down = Math.round(squash * 4);
  const hip = [CX, FEET - 17 - who.leg + bob + down]; const lean = run ? (sad ? 4 : 3) : jump ? 2 : 0; const neck = [CX + lean, hip[1] - 14 - who.back + breath + Math.round(squash * 1.5)]; const wide = 5 + thick + Math.min(6, Math.max(0, belly)) * 0.25 + Math.max(0, belly - 6) * 0.12 - cut * 0.5; const guns = me ? muscle * 1.3 - 0.45 : 0;

  const leg = (far) => {
    const cloth = far ? SHORTS2 : SHORTS; const skin = who.pants ? cloth : far ? SK2 : SK; const root = [hip[0] + (far ? 1.5 : -1), hip[1]]; let foot;
    if (run) { const s = footAt(phase + (far ? 0.5 : 0)); foot = { x: CX + s.x, y: FEET - 3 - s.up, shoe: s.shoe }; } else if (jump) { const tuck = Math.sin(clamp(air, 0, 1) * Math.PI); foot = far ? { x: CX - 10, y: FEET - 6 - tuck * 5, shoe: 'down' } : { x: CX + mix(5, 9, tuck), y: FEET - 4 - tuck * 4, shoe: air > 0.7 ? 'flat' : 'up' }; } else foot = { x: CX + (far ? 4 : -4), y: FEET - 3, shoe: 'flat' };
    const l = still ? Math.hypot(foot.x - root[0], foot.y - root[1]) / 2 + 0.12 + squash : 8 + who.leg * 0.5; const j = knee(root, [foot.x, foot.y], l); const [x, y] = j.end; const at = (k) => [mix(x, j.mid[0], k), mix(y, j.mid[1], k)];
    part(skin[2], (q) => { q.limb(...root, ...j.mid, 3.4 + fat + Math.max(0, guns) * 0.6, 2.7 + fat, skin[0], skin[1]); q.limb(...j.mid, x, y, 2.7 + fat, 1.9, skin[0], skin[1]); q.limb(...at(0.12), x, y, 2, 2, far ? '#d5cbd2' : '#ffffff', far ? '#b5a9ba' : '#ddd3e2'); });
    part(SHOES[4], (q) => q.art(SHOE[foot.shoe], Math.round(x) - 2, Math.round(y), { Y: SHOES[far ? 1 : 0], y: SHOES[far ? 3 : 2], W: far ? '#cfc5d3' : '#ffffff' }));
    const hem = [mix(root[0], j.mid[0], who.hem || 0.55), mix(root[1], j.mid[1], who.hem || 0.55)]; part(cloth[2], (q) => { q.limb(...root, ...hem, 4.2 + fat, 4 + fat, cloth[0], cloth[1]); });
  };
  const arm = (far) => {
    const skin = far ? SK2 : SK; const cover = who.sleeves ? (far ? [TANK[1], TANK[2], TANK[2]] : TANK) : skin; const root = [neck[0] + (far ? 4 : -3 - big * 2) + thick * (far ? 0.6 : -0.6), neck[1] + 4]; let j;
    if (punch && !far) { // The glove goes out fast and comes back slower.
      const k = punch < 0.3 ? punch / 0.3 : 1 - (punch - 0.3) / 0.7; const to = [root[0] + 4 + k * 13, root[1] - 1]; part(skin[2], (q) => q.limb(...root, ...to, 2.6, 1.8, skin[0], skin[1])); part('#6e1620', (q) => q.art(GLOVE, to[0] - 1, to[1] - 5, { r: '#f0413a', d: '#b3202b', w: '#ffffff' })); return;
    }
    if (run) { const c = Math.cos(TAU * (phase + (far ? 0.5 : 0))); j = reach(root, sad ? -8 - c * 24 : -14 - big * 24 - c * (46 - big * 16), sad ? 50 : 98 - big * 34 - c * 14); } else if (jump) j = far ? reach(root, mix(105, 140, Math.sin(clamp(air * 1.4, 0, 1) * Math.PI * 0.5)), 6, 9, 8) : reach(root, mix(-62, -30, air), 70); else j = reach(root, far ? 8 : -10 - squash * 20, far ? 12 : 22, 7, 6);
    part(cover[2], (q) => { q.limb(...root, ...j.mid, 2.6 + fat + guns, 2.2 + fat + guns * 0.6, cover[0], cover[1]); q.limb(...j.mid, ...j.end, 2.2 + fat + guns * 0.5, who.sleeves ? 2 : 1.2, cover[0], cover[1]); if (!far && me) { const w = [mix(j.mid[0], j.end[0], 0.7), mix(j.mid[1], j.end[1], 0.7)]; q.limb(...w, ...w, 1.7, 1.7, BAND[1]); q.dot(...w, '#7ff0cf'); } hand(q, j.mid, j.end, skin, jump && far ? OPEN : FIST); });
  };
  // The gut. It hangs low, swings a beat behind his feet, and wins its argument with the shirt.
  const paunch = () => {
    const beat = run ? Math.cos(TAU * 2 * (phase - 0.36)) : jump ? mix(-1, 1, air) : breath ? 0.4 : -0.2; const r = Math.min(5 + big * 7, 1.6 + belly * 1.25); const rx = r * (1.02 + 0.07 * beat * big + squash * 0.16); const ry = r * (0.94 - 0.07 * beat * big - squash * 0.14);
    const cx = flex ? hip[0] + 1 : hip[0] + lean * 0.4 + wide - r * 0.38; const cy = hip[1] - r * 0.42 + beat * big * 1.5 + squash * 2; const bare = me && belly > 5; const tuck = (dx) => cy + ry * (0.42 - big * 0.55) + (1 - dx * dx) * 1.6 - dx * 0.8;
    if (bare && big > 0.35) part(SK[2], (q) => { const s = 1.6 + big * 2.2; q.oval(hip[0] - wide + 1, hip[1] - 1.5 + beat * big, s, s * 0.8, SK[1]); q.oval(hip[0] - wide + 1.4, hip[1] - 2.2 + beat * big, s * 0.7, s * 0.5, SK[0]); });
    part(bare ? SK[2] : big < 0.25 ? TANK[1] : TANK[2], (q) => { // a small one is just the front of his shirt
      for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1) { const dy = (y - cy) / ry; const half = rx * (1 + 0.13 * dy) * Math.sqrt(Math.max(0, 1 - dy * dy)); for (let x = Math.round(cx - half); x <= Math.round(cx + half); x += 1) { const dx = (x - cx) / rx; const dark = dx * 0.5 + dy * 0.85; const line = tuck(dx); if (!bare || y < line - 0.5) q.dot(x, y, dark > 0.5 || (bare && y > line - 1.5) ? TANK[1] : TANK[0]); else if (y < line + 0.5) q.dot(x, y, TANK[2]); else q.dot(x, y, y < line + 1.5 || dark > 0.72 ? SK[1] : SK[0]); } }
      // A shine on the shirt where it is stretched, and the creases that go with it.
      q.line(cx + rx * 0.15, cy - ry * 0.78, cx + rx * 0.55, cy - ry * 0.5, 1, '#57546d'); if (big > 0.4) q.line(cx - rx * 0.5, cy - ry * 0.45, cx - rx * 0.1, cy - ry * 0.3, 1, TANK[1]);
      if (bare) { const nx = cx + rx * 0.52; const ny = tuck(0.52) + 2.4 + big * 1.4; q.rect(nx, ny, 1 + Math.round(big), 2, SK[2]); q.dot(nx - 1, ny + 2, '#ffe0c8'); if (big > 0.3) { q.rect(cx - rx * 0.2, ny - 1, 3 + big * 2, 1, '#ffe0c8'); q.dot(nx - 1, ny + 4, HAIR.l); } }
    });
  };
  // Arms up, facing the mirror. A V from shoulders to waist, and as many abs as he has earned.
  const shoulder = 7.5 + muscle * 3.2 + thick; const pump = f % 6 > 2 ? 1 : 0;
  const curl = (s) => {
    const [ax, ay] = [neck[0] + s * shoulder, neck[1] + 5]; const el = [ax + s * (10.5 - muscle), ay + 1 - pump]; const to = [el[0] + s * 0.5, el[1] - 11]; const soft = Math.min(2, Math.max(0, belly) * 0.16); const peak = 2.2 + muscle * 2.6 + pump * 0.7; const mid = ax + s * 4;
    part(SK[2], (q) => {
      q.limb(...el, ...to, 2 + muscle * 0.6 + soft * 0.5, 1.3, SK[0], SK[1]); q.oval(el[0] + s * 0.4, el[1] - 4, 1.8 + muscle * 0.9, 2.6, SK[0]); // forearm
      q.limb(ax, ay, ...el, 2.2 + soft, 2, SK[0], SK[1]); q.oval(mid, ay + 1.6, 3.6, 1.6 + muscle * 1.8 + soft, SK[1]); q.oval(mid, ay - 1.2 - pump, 2.6 + muscle * 0.7, peak, SK[0]); // triceps under, biceps over
      q.oval(ax - s * 0.5, ay, 2.8 + muscle * 1.3, 3 + muscle * 1.2, SK[0]);
    });
    if (cut > 0.25) { p.line(ax + s * 2.4, ay - 1.5, ax + s * 2, ay + 2.5, 1, SK[1]); p.line(mid - s * 2, ay + 0.6, mid + s * 3, ay + 0.4, 1, SK[1]); p.rect(mid - (s > 0 ? 1 : 0), ay - peak - pump + 0.6, 2, 1, '#ffe6d2'); p.dot(ax - s, ay - 2, '#ffe6d2'); }
    if (cut > 0.6) { p.dot(mid + s, ay - 1 - pump, SK[2]); p.dot(mid + s * 2, ay - 2 - pump, SK[2]); p.line(el[0], el[1] - 2, el[0] - s, el[1] - 6, 1, SK[1]); }
    if (s < 0) { p.rect(to[0] - 2, to[1] + 2, 4, 2, BAND[1]); p.dot(to[0] - 1, to[1] + 2, '#7ff0cf'); } part(SK[2], (q) => q.art(FIST, to[0] - 2, to[1] - 3, { a: SK[0], b: SK[1], c: SK[2] }));
  };
  const front = () => {
    const top = neck[1] + 1; const rows = hip[1] - top + 2; const waist = 4.6 + Math.max(0, belly) * 0.35 - cut * 0.4; const chest = shoulder - 0.5; const half = (k) => (k < 0.38 ? chest - k * 1.5 : mix(chest - 0.6, waist, ((k - 0.38) / 0.62) ** 0.8)); const cx = neck[0]; const hem = belly > 5 ? 0.62 : cut >= ABS ? 0.44 : 0.98; const at = (k) => top + Math.round(rows * k);
    part(SK[2], (q) => { q.limb(cx - 5, top + 1, cx + 5, top + 1, 2 + muscle, 2 + muscle, SK[1]); for (let i = 0; i <= rows; i += 1) { const w = half(i / rows); q.rect(cx - w, top + i, w * 2, 1, SK[0]); q.rect(cx - w, top + i, 1.5, 1, SK[1]); q.rect(cx + w - 1.5, top + i, 1.5, 1, SK[1]); } });
    if (cut >= ABS) { // six of them, in three rows, and the lines that point at them
      const line = cut > 0.65 ? SK[2] : SK[1]; const a = at(hem) + 1; const b = top + rows + 1; const h = (b - a) / 3; p.rect(cx, a, 1, b - a, line); for (let i = 0; i < 3; i += 1) { const y = Math.round(a + h * i); if (i) p.rect(cx - 3, y, 7, 1, line); p.rect(cx - 2, y + 1, 1, 1, '#ffe0c8'); p.rect(cx + 2, y + 1, 1, 1, '#ffe0c8'); } p.rect(cx - 4, a + 1, 1, b - a - 2, SK[1]); p.rect(cx + 4, a + 1, 1, b - a - 2, SK[1]); if (cut > 0.45) for (const s of [-1, 1]) for (let i = 0; i < 2; i += 1) p.rect(cx + s * (5 + (i ? 0 : 1)) - (s < 0 ? 1 : 0), a + i * 2, 2, 1, SK[1]);
    }
    part(TANK[2], (q) => { for (let y = top; y < at(hem); y += 1) { const k = (y - top) / rows; const w = Math.min(half(k) - 0.8, y - top < 3 ? 4.5 : 5.2 + muscle * 2 + k); q.rect(cx - w, y, w * 2, 1, TANK[0]); q.rect(cx + w - 2, y, 2, 1, TANK[1]); } q.rect(cx - 2, top - 1, 5, 3, SK[1]); });
    { const y = at(0.34); const w = 4 + muscle * 2; p.line(cx - w, y, cx - 1, y + 1, 1, TANK[2]); p.line(cx + 1, y + 1, cx + w, y, 1, TANK[2]); p.rect(cx, y - 3, 1, 4, TANK[2]); p.rect(cx - w + 1, y - 3, 2, 1, '#57546d'); p.rect(cx + 2, y - 3, 2, 1, '#57546d'); } // the shelf
    if (belly > 4.5) paunch();
  };
  const torso = () => {
    const rows = hip[1] - neck[1] + 2; const side = []; const skew = (k) => neck[0] + (hip[0] - neck[0]) * k;
    part(SK[2], (q) => q.rect(neck[0] - 2, neck[1] - 3, 5, 5, SK[1]));
    part(TANK[2], (q) => {
      for (let i = 0; i <= rows; i += 1) { const k = i / rows; const c = skew(k); const gut = Math.min(2, belly) * Math.sin(Math.min(1, k * 1.05) * Math.PI) ** 1.5; const slope = i === 0 ? 1.6 : i === 1 ? 0.6 : 0; const l = Math.round(c - wide - 0.5 + slope); const r = Math.round(c + wide + 0.5 + gut - slope); const y = neck[1] + i; const band = i > rows - 3; side.push([l, r, y]); q.rect(l, y, r - l, 1, band ? SHORTS[0] : TANK[0]); q.rect(l, y, 2, 1, band ? SHORTS[1] : TANK[1]); if (!band && i > 2) q.dot(r - 1, y, TANK[1]); if (i === rows - 3) q.rect(l, y, r - l, 1, TANK[1]); if (i < 3) q.rect(Math.round(c) - 1 + (i > 1 ? 1 : 0), y, i > 1 ? 2 : 4, 1, SK[1]); }
      if (me) for (let i = 2; i < 8; i += 1) { const [l, , y] = side[i]; q.rect(l, y, i < 6 ? 3 : 2, 1, SK[1]); } // the sides are cut out
    });
    { const [l, r, y] = side[rows]; for (let i = l; i < r; i += 1) if (p.d[(y + 1) * W + i] === ink(TANK[2])) { p.dot(i, y + 1, SHORTS[1]); lines[(y + 1) * W + i] = 0; } for (const [a, b, c] of side.slice(rows - 2)) for (const e of [a - 1, b]) if (p.d[c * W + e] === ink(TANK[2])) p.dot(e, c, SHORTS[2]); }
    if (belly > 2) paunch();
  };
  const head = () => {
    const nod = run ? Math.round(0.6 * Math.cos(TAU * 2 * (phase - 0.27))) : 0; const x = neck[0] - 9; const y = neck[1] - 19 + nod + (sad ? 2 : 0);
    // The curls at his neck trail the bounce. So does the mop on top, a little.
    const wind = run ? 1.6 + 0.9 * Math.sin(TAU * 2 * (phase - 0.32)) : jump ? mix(0, 2.4, air) : 0.35 * Math.sin(TAU * phase); const flop = run ? (Math.sin(TAU * 2 * (phase - 0.42)) > 0.5 ? 1 : 0) : jump ? (air > 0.5 ? 1 : 0) : 0; 
    if (style === 'long') part(HAIR.line, (q) => {
for (let i = 0; i <= 7; i += 1) { // one lock at a time, each its own length
        const tip = 30 + [-3, 0, -2, 1, -1, 1, -2, -5, -9][i + 1] - flop; for (let j = 6; j <= tip; j += 1) { const k = (j - 6) / 26; const sway = wind * 1.8 * k ** 1.4; const wave = Math.sin(j * 0.55 + i * 0.35 + (run ? phase * TAU * 2 : 0)) * 1.1 * k; const u = ((i % 3) + 3) % 3; q.rect(x + 2 + i * 0.8 - sway + wave, y + j, 2, 1, u === 0 ? (j > 9 ? HAIR.d : HAIR.b) : u === 1 ? (j % 9 < 3 ? HAIR.s : HAIR.l) : HAIR.b); }
      }
    });
    if (style === 'mop') part(HAIR.line, (q) => { const swing = run ? (Math.sin(TAU * 2 * (phase - 0.32)) > 0.3 ? 1 : 0) : jump && air > 0.4 ? 1 : 0; q.art(NAPE, x, y + 8, HAIR, (j) => (j > 7 ? -swing : 0)); });
    if (me && belly > 7) part(SK[2], (q) => { q.oval(x + 13, y + 18.5, 5 + big * 1.5, 1.8 + big * 1.4, SK[1]); q.oval(x + 13.5, y + 18, 4.5 + big * 1.5, 1.2 + big * 1.2, SK[0]); }); // chins, plural
    part(SK[2], (q) => { const set = { ...(run && !mood ? (f % 6 < 3 ? MOOD.effort : {}) : MOOD[mood] || {}), ...(blink ? BLINK : {}) }; if (who.lashes && !['sad', 'dizzy'].includes(mood)) { set[2] = 'sSSSSBBSSSBBSS.'; set[3] = 'sSSSSSSSSSSSSS.'; } const shave = (row) => { let t = row; if (!who.stache || shaved) t = t.replace(/[Mm]/g, 'S'); if (!who.beard) t = t.replace(/b/g, 's'); return t; }; q.art(FACE.map((r, i) => shave(set[i] || r)), x + 6, y + 7, { ...PAINT, ...who.face, B: HAIR.d, ...(wolf ? { S: FUR[0], s: FUR[1], P: FUR[0], N: FUR[0], b: FUR[1], W: '#ffe45c', I: '#ffb02e' } : {}) }); if (who.lashes && !blink && mood !== 'dizzy') for (const i of [11, 16]) q.dot(x + i - 1, y + 11, PAINT.E); });
    // The ear sits in the middle of the head, with a sideburn in front and hair behind.
    const ear = () => p.art(EAR, x + 5, y + 10, { S: style === 'bald' ? '#ad7049' : SK[0], s: SK[1], L: style === 'bald' ? SK[2] : '#b87558' });
    part(HAIR.line, (q) => { if (me) for (let j = 4; j < 9; j += 1) q.rect(x + 2, y + j, 19, 1, HAIR.b); if (style === 'mop') q.art(MOP, x - 1, y - 1 - flop, HAIR); else if (style === 'long') q.art(PARTED, x, y, HAIR); else if (style === 'bald') { const skin = { S: SK[0], s: SK[1], H: '#ad7049', W: '#ffe9d2' }; q.art(CUTS.bald, x, y, skin); q.art(SKULL, x, y + 9, skin); } else { q.art(CUTS[style], x, y, HAIR); q.art(FADE, x, y + 9, { ...HAIR, s: SK[1] }); } });
    if (style === 'long') for (let j = 9; j < 19; j += 1) p.rect(x + 4, y + j, [5, 4, 3, 2, 2, 2, 3, 3, 2, 1][j - 9], 1, j % 4 ? HAIR.b : HAIR.l);
    else if (style !== 'bald') p.art(['bbbd', '.bbd', '...d'], x + 5, y + 9, HAIR);
    if (style === 'crop' || style === 'spike') for (let j = 11; j < 18; j += 1) for (let i = 7; i < 10; i += 1) if (p.d[(y + j) * W + x + i] === ink(HAIR.line)) { p.dot(x + i, y + j, SK[1]); lines[(y + j) * W + x + i] = 0; } // no hairline on his jaw
    ear();
    // Long hair runs straight down from the crown, so take out the line across it.
    if (style === 'long') for (let j = 7; j < 11; j += 1) for (let i = 0; i < 7; i += 1) { const at = (y + j) * W + x + i; if (p.d[at] === ink(HAIR.line)) { p.dot(x + i, y + j, HAIR.b); lines[at] = 0; } }
    for (let i = 8; i < 20; i += 1) if (p.d[(y + 9) * W + x + i] === ink(HAIR.line)) p.dot(x + i, y + 9, SK[1]); // the band's shadow on his forehead
    if (who.shades) { p.rect(x + 8, y + 10, 13, 1, '#ffcf3f'); p.rect(x + 9, y + 11, 5, 3, '#2a2147'); p.rect(x + 15, y + 11, 5, 3, '#2a2147'); p.dot(x + 10, y + 11, '#6f62a8'); p.dot(x + 16, y + 11, '#6f62a8'); }
    if (bruised) { // Two black eyes, a fat lip and a plaster.
      for (const i of [9, 15]) { p.rect(x + i, y + 10, 5, 1, '#7a4a86'); p.rect(x + i, y + 13, 5, 2, '#5f3570'); p.dot(x + i, y + 11, '#7a4a86'); p.dot(x + i, y + 12, '#5f3570'); p.rect(x + i + 1, y + 11, 4, 1, '#8f5a96'); } p.rect(x + 7, y + 16, 4, 2, '#f3dfc0'); p.rect(x + 8, y + 16, 2, 2, '#d9b98f'); p.rect(x + 14, y + 18, 3, 1, '#d9364a'); p.rect(x + 17, y + 15, 2, 1, '#d9364a');
    }
    if (!me) return;
    if (wolf) { part(FUR[2], (q) => { q.oval(x + 20, y + 15, 5, 3, FUR[0]); q.oval(x + 19, y + 17, 4, 1.5, FUR[1]); q.rect(x + 23, y + 12, 3, 3, '#1c1230'); }); p.rect(x + 17, y + 18, 1, 2, '#ffffff'); p.rect(x + 22, y + 18, 1, 2, '#ffffff'); }
    p.rect(x + 2, y + 5, 19, 4, BAND[1]); p.rect(x + 2, y + 5, 19, 1, BAND[0]); p.rect(x + 12, y + 6, 6, 1, '#57546d'); p.rect(x + 2, y + 8, 19, 1, BAND[2]);
    p.art(FRINGE, x + 3, y + 5 - (flop < 0 ? 0 : flop), HAIR); p.art(['bbd', 'bb.', 'b..', 'bd.'], x + 2, y + 5, HAIR);
    if (wolf) for (const [i, k] of [[3, 0], [13, 1]]) part(FUR[2], (q) => { for (let j = 0; j < 7; j += 1) q.rect(x + i + 2 - j * 0.4, y - 4 + j, 1 + j * 0.8, 1, k ? FUR[0] : FUR[1]); q.rect(x + i + 2, y, 2, 3, '#c98a7a'); });
  };
  if (only === 'head') head(); else {
    const tuft = (x, y) => part('#b9a98a', (q) => { q.oval(x, y, 2, 2, '#fff6ea'); q.dot(x + 2, y - 2, '#ffffff'); q.dot(x - 2, y - 1, '#e9dfd0'); });
    if (flex) { leg(true); leg(false); curl(1); curl(-1); front(); head(); } else {
    if (!lose.includes('f')) arm(true); leg(true); leg(false); torso(); if (lose.includes('f')) tuft(neck[0] + 5, neck[1] + 4); if (lose.includes('h')) tuft(neck[0], neck[1] - 3); else head(); if (lose.includes('n')) tuft(neck[0] - 4, neck[1] + 4); else arm(false); }
  }
  const dark = ink(EDGE); const { d } = p; for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const i = y * W + x; if (lines[i] && (!x || !y || x === W - 1 || y === H - 1 || !d[i - 1] || !d[i + 1] || !d[i - W] || !d[i + W])) d[i] = dark; }
  return p;
}
/** Flat on their back, seeing stars. `floor` is the row that rests on the road. */
export function drawFallen(who, pose = {}) { const p = turned(drawRunner(who, { mode: 'jump', air: 0.5, mood: 'dizzy', ...pose })); let floor = 0; p.d.forEach((v, i) => { if (v) floor = Math.floor(i / p.w); }); return { p, floor }; }
/** One of his arms, by itself. */
export function drawArm(watch) { const p = new Pixels(20, 11); p.oval(2, 5, 1, 2, '#fff6ea'); p.limb(5, 5, 11, 6, 2.6, 2.2, SKIN[0], SKIN[1]); p.limb(11, 6, 15, 4, 2, 1.4, SKIN[0], SKIN[1]); if (watch) { p.rect(12, 3, 2, 4, BAND[1]); p.dot(12, 4, '#7ff0cf'); } p.art(FIST, 14, 2, { a: SKIN[0], b: SKIN[1], c: SKIN[2] }); return p.edge(EDGE); }
/** The logo: his head and nothing else. `tile` puts a plain colour behind it, for phones that fill see-through icons with black. */
export function drawLogo({ tile = null } = {}) {
  const head = drawRunner(TREV, { only: 'head' }); let [l, r, t, b] = [W, 0, H, 0]; head.d.forEach((v, i) => { if (!v) return; const x = i % W; const y = Math.floor(i / W); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); });
  const n = Math.max(r - l, b - t) + 1 + (tile ? 6 : 0); const p = new Pixels(n, n); if (tile) p.rect(0, 0, n, n, tile); p.stamp(head, Math.floor((n - (r - l + 1)) / 2) - l, Math.floor((n - (b - t + 1)) / 2) - t); return p;
}
