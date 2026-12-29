// Articulated side-view runner. Everything is computed from joints, so limbs stay
// attached at every body shape. Units: 1 = 1 SVG unit, standing height about 380.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, f) => a + (b - a) * f;
export const RIG = { hipY: 232, ground: 408, thigh: 86, shin: 84, ankle: 10, torso: 104, upperArm: 58, foreArm: 52, neck: 11, head: 23 };

/**
 * Body scale factors. Each metric moves only its own part of the figure: weight alone
 * changes overall size and never adds muscle. Missing metrics stay neutral.
 */
export function bodyShape({ weight, bodyFat, muscle } = {}, ref = {}) {
  const ratio = weight && ref.weight ? clamp(weight / ref.weight, 0.72, 1.45) : 1;
  const fat = bodyFat != null && ref.bodyFat != null ? clamp((bodyFat - ref.bodyFat) / 15, -1, 1.4) : 0;
  const mus = muscle && ref.muscle ? clamp((muscle / ref.muscle - 1) / 0.2, -1, 1.2) : 0;
  const size = ratio - 1;
  return {
    chest: 27.5 * (1 + size * 0.45 + mus * 0.13 + fat * 0.05),
    waist: 23 * (1 + size * 0.7 + fat * 0.3),
    hip: 23 * (1 + size * 0.5 + fat * 0.16),
    upperArm: 9 * (1 + size * 0.25 + mus * 0.28 + fat * 0.06),
    foreArm: 6.6 * (1 + size * 0.15 + mus * 0.18),
    thigh: 14.5 * (1 + size * 0.35 + mus * 0.2 + fat * 0.12),
    calf: 9.6 * (1 + size * 0.2 + mus * 0.2 + fat * 0.04),
    neck: 8.4 * (1 + size * 0.2 + mus * 0.14),
    face: 1 + clamp(size * 0.12 + fat * 0.05, -0.06, 0.12),
  };
}

const polar = (o, a, r) => [o[0] + Math.sin(a) * r, o[1] + Math.cos(a) * r];

/** Two-bone IK. The knee always bends forward (toward +x). */
export function solveLeg(hip, ankle, a = RIG.thigh, b = RIG.shin) {
  let dx = ankle[0] - hip[0]; let dy = ankle[1] - hip[1];
  let d = Math.hypot(dx, dy) || 1e-6;
  const max = a + b - 0.5;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  const cos = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const base = Math.atan2(dx, dy);
  const knee = polar(hip, base + Math.acos(cos), a);
  return { knee, ankle: [hip[0] + dx, hip[1] + dy] };
}

export const STANCE = 0.34; // share of the cycle each foot spends on the ground
export const STRIDE = 102; // distance a planted foot travels under the body
export const TOE = 17;
export const HEEL = -8;
const FRONT = 34; // where the foot lands, just ahead of the hips
const TAU = Math.PI * 2;
const smooth = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };

/** Shoe angle through the cycle: heel first, flat, roll to the toe, heel up behind, then toe up to land. */
const TILT = [[0, -0.2], [0.06, 0], [0.17, 0], [STANCE, 0.75], [0.46, 1.25], [0.6, 1], [0.74, 0.42], [0.88, -0.1], [1, -0.2]];
function tiltAt(p) { const i = TILT.findIndex((k) => k[0] > p); const [a, b] = [TILT[i - 1], TILT[i]]; return lerp(a[1], b[1], smooth((p - a[0]) / (b[0] - a[0]))); }

/** A planted foot pivots on its heel or toe. That contact point moves back at constant speed, so it never slides. */
function planted(p) {
  const tilt = tiltAt(p); const c = tilt > 0 ? TOE : HEEL; const x = FRONT - (STRIDE * p) / STANCE;
  return { x, tilt, planted: true, ankleX: x + c - (c * Math.cos(tilt) - RIG.ankle * Math.sin(tilt)), lift: c * Math.sin(tilt) + RIG.ankle * (Math.cos(tilt) - 1) };
}
// Ankle path in the air: [share of swing, x, height]. It leaves and meets the ground at the ground's own speed.
const OFF = planted(STANCE - 1e-9); const ON = planted(0);
const SWING = [[0, OFF.ankleX, OFF.lift], [0.18, -76, 50], [0.38, -44, 86], [0.58, 8, 68], [0.77, 45, 35], [0.92, 46, 10], [1, ON.ankleX, ON.lift]];
const slope = (() => {
  const k = (1 - STANCE) / 1e-4; const o = planted(STANCE - 1e-4); const n = planted(1e-4);
  const inner = SWING.slice(1, -1).map((_, i) => [1, 2].map((c) => (SWING[i + 2][c] - SWING[i][c]) / (SWING[i + 2][0] - SWING[i][0])));
  return [[(OFF.ankleX - o.ankleX) * k, (OFF.lift - o.lift) * k], ...inner, [(n.ankleX - ON.ankleX) * k, 0]];
})();
function swingAt(s) {
  const i = Math.max(1, SWING.findIndex((k) => k[0] >= s)); const a = SWING[i - 1]; const b = SWING[i]; const h = b[0] - a[0]; const t = (s - a[0]) / h;
  return [1, 2].map((c) => (2 * t ** 3 - 3 * t * t + 1) * a[c] + (t ** 3 - 2 * t * t + t) * h * slope[i - 1][c - 1] + (3 * t * t - 2 * t ** 3) * b[c] + (t ** 3 - t * t) * h * slope[i][c - 1]);
}
export function footPath(phase) {
  const p = ((phase % 1) + 1) % 1;
  if (p < STANCE) return planted(p);
  const [x, lift] = swingAt((p - STANCE) / (1 - STANCE));
  return { x, ankleX: x, lift, tilt: tiltAt(p), planted: false };
}

/** Joint targets for one moment. Kept apart from the solved pose so two moods can be blended. */
export function controls(mode, phase, time = 0) {
  const breathe = Math.sin(time * 1.7);
  if (mode === 'jog') {
    // The body is lowest in the middle of each step and highest between steps.
    const rise = Math.cos(2 * TAU * (phase - STANCE / 2)); const twist = Math.cos(TAU * (phase - 0.92));
    const foot = (ph) => { const f = footPath(ph); return { x: f.ankleX, lift: f.lift, tilt: f.tilt, planted: f.planted }; };
    // Each arm swings with the opposite leg, a beat behind the shoulder.
    const arm = (ph) => { const sw = Math.cos(TAU * (ph - 0.94)); return { up: -0.26 + sw * 0.74, bend: 1.62 + Math.cos(TAU * (ph - 0.98)) * 0.32 }; };
    return { x: 0, y: 239 + rise * 9, lean: 0.135 + Math.cos(2 * TAU * (phase - 0.02)) * 0.022, twist: twist * 5.5, near: foot(phase), far: foot(phase + 0.5), nearArm: arm(phase + 0.5), farArm: arm(phase), nod: 0.02 - Math.cos(2 * TAU * (phase - 0.24)) * 0.035, sag: Math.cos(2 * TAU * (phase - 0.24)) * 1.6, pump: 0, flap: 1 };
  }
  const sway = Math.sin(time * 0.62); const leg = (x) => ({ x, lift: 0, tilt: 0, planted: true });
  const c = { x: sway * 3, y: RIG.hipY - 3.4 - breathe * 0.4, lean: sway * 0.012, twist: 0, near: leg(-9), far: leg(11), nearArm: { up: -0.1 + sway * 0.02, bend: 0.24 + breathe * 0.02 }, farArm: { up: 0.12 + sway * 0.02, bend: 0.2 }, nod: Math.sin(time * 0.43) * 0.04, sag: -breathe * 0.8, pump: 0, flap: 0 };
  if (mode === 'flex') {
    // Curl, squeeze, hold, release.
    const q = (time * 0.42) % 1; const pump = smooth(q / 0.28) * (1 - smooth((q - 0.74) / 0.26)); const beat = pump * Math.sin(time * 15) * 0.015;
    return { ...c, y: c.y + (1 - pump) * 5, nearArm: { up: lerp(1.15, 1.62, pump), bend: lerp(0.75, 1.72, pump) + beat }, farArm: { up: -lerp(1.15, 1.62, pump), bend: -lerp(0.75, 1.72, pump) - beat }, nod: pump * 0.09, pump };
  }
  return c;
}
/** Arms up and a hop, on top of whatever the legs are doing. `k` runs 0 to 1 and back. */
export function cheer(c, k, time) {
  const wave = Math.sin(time * 13) * 0.16;
  return { ...c, air: (c.air || 0) + k * 16, nod: lerp(c.nod, -0.12, k), nearArm: mix(c.nearArm, { up: 2.62 + wave, bend: 0.3 }, k), farArm: mix(c.farArm, { up: 3.45 - wave, bend: 0.3 }, k) };
}
export function mix(a, b, f) {
  if (typeof a === 'number' || typeof b === 'number') return lerp(a || 0, b || 0, f);
  if (typeof a === 'boolean') return f < 0.5 ? a : b;
  return Object.fromEntries(Object.keys(b).map((k) => [k, mix(a[k] ?? 0, b[k], f)]));
}
export function solve(c) {
  const R = RIG; const air = c.air || 0; const hip = [c.x, c.y - air];
  const leg = (f, side) => { const root = [hip[0] + side * c.twist, hip[1]]; return { hip: root, ...solveLeg(root, [f.x, R.ground - R.ankle - f.lift - air]), planted: f.planted && !air, tilt: f.tilt }; };
  const neck = [hip[0] + Math.sin(c.lean) * R.torso, hip[1] - Math.cos(c.lean) * R.torso + c.sag * 0.4];
  const arm = (a, side) => { const shoulder = [neck[0] - 1 - side * c.twist * 1.1, neck[1] + 11]; const elbow = polar(shoulder, a.up, R.upperArm); return { shoulder, elbow, hand: polar(elbow, a.up + a.bend, R.foreArm) }; };
  return { hip, neck, lean: c.lean, near: leg(c.near, 1), far: leg(c.far, -1), nearArm: arm(c.nearArm, 1), farArm: arm(c.farArm, -1), head: [neck[0] + 3 + c.lean * 18, neck[1] - R.neck - R.head + 3 + c.sag], nod: c.nod, pump: c.pump, flap: c.flap };
}
export const pose = (mode, phase, time = 0) => solve(controls(mode, phase, time));

const f1 = (n) => n.toFixed(1);
/** Tapered, round-jointed limb outline through any number of joints. */
export function limb(points, radii, hem = false) {
  const left = []; const right = [];
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)]; const b = points[Math.min(points.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len; const ny = (b[0] - a[0]) / len;
    left.push([p[0] + nx * radii[i], p[1] + ny * radii[i]]);
    right.push([p[0] - nx * radii[i], p[1] - ny * radii[i]]);
  });
  const side = (s) => s.slice(1).map((q, i) => (i < s.length - 2
    ? `Q${f1(q[0])} ${f1(q[1])} ${f1((q[0] + s[i + 2][0]) / 2)} ${f1((q[1] + s[i + 2][1]) / 2)}` : `L${f1(q[0])} ${f1(q[1])}`)).join('');
  const r = radii[radii.length - 1]; const r0 = radii[0];
  const back = [...right].reverse();
  return `M${f1(left[0][0])} ${f1(left[0][1])}${side(left)}${hem ? 'L' : `A${f1(r)} ${f1(r)} 0 0 0 `}${f1(back[0][0])} ${f1(back[0][1])}${side(back)}A${f1(r0)} ${f1(r0)} 0 0 0 ${f1(left[0][0])} ${f1(left[0][1])}Z`;
}
export const along = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
/** `flutter` moves only the loose back hem of the shirt. */
export function torsoPath(p, s, extra = 0, flutter = 0) {
  const at = (f, x) => { const c = along(p.hip, p.neck, f); return [c[0] + x * Math.cos(p.lean), c[1] + x * Math.sin(p.lean)]; };
  const pts = { ht: at(-0.06, s.hip + extra), wt: at(0.36, s.waist + extra + (s.waist - 23) * 0.35), ct: at(0.76, s.chest + extra), nt: at(1, s.neck + 1), nb: at(1, -s.neck - 3), cb: at(0.78, -s.chest * 0.92 - extra), wb: at(0.34, -s.waist * 0.86 - extra), hb: at(-0.06 + flutter * 0.008, -s.hip - extra - Math.max(0, flutter)) };
  const c = (a) => `${f1(a[0])} ${f1(a[1])}`;
  const mid = (a, b) => along(a, b, 0.5);
  return `M${c(pts.nt)}Q${c(pts.ct)} ${c(mid(pts.ct, pts.wt))}Q${c(pts.wt)} ${c(pts.ht)}L${c(pts.hb)}Q${c(pts.wb)} ${c(mid(pts.wb, pts.cb))}Q${c(pts.cb)} ${c(pts.nb)}Z`;
}
