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

export const STANCE = 0.38; // share of the cycle each foot spends on the ground
export const STRIDE = 78; // distance a planted foot travels under the body

export const TOE = 17;
export const HEEL = 8;
/**
 * Foot path relative to the hip. During stance the contact point moves back at constant
 * speed, so it never slides. Tilt rolls over the heel, then the toe, and lifts the ankle to match.
 */
export function footPath(phase) {
  const p = ((phase % 1) + 1) % 1;
  if (p < STANCE) {
    const tilt = p < 0.06 ? -0.22 * (1 - p / 0.06) : p > STANCE - 0.12 ? 0.55 * ((p - STANCE + 0.12) / 0.12) : 0;
    return { x: STRIDE / 2 - (STRIDE * p) / STANCE, lift: Math.sin(Math.abs(tilt)) * (tilt > 0 ? TOE : HEEL), planted: true, tilt };
  }
  const s = (p - STANCE) / (1 - STANCE);
  const ease = s * s * (3 - 2 * s);
  const ends = Math.sin(0.55) * TOE * (1 - s) + Math.sin(0.22) * HEEL * s;
  return { x: lerp(-STRIDE / 2, STRIDE / 2, ease), lift: ends + Math.sin(Math.PI * s) ** 0.85 * lerp(56, 36, s), planted: false, tilt: s < 0.6 ? lerp(0.55, 0.95, Math.min(1, s * 3)) * (1 - s / 0.6) : -0.22 * ((s - 0.6) / 0.4) };
}

export function pose(mode, phase, time = 0) {
  const R = RIG;
  const breathe = Math.sin(time * 1.7);
  if (mode === 'jog') {
    const bounce = -4.5 * Math.abs(Math.sin(2 * Math.PI * (phase + 0.31))) ;
    const lean = 0.09;
    const hip = [0, R.hipY + 6 + bounce];
    const leg = (ph) => {
      const f = footPath(ph);
      return { ...solveLeg(hip, [f.x, R.ground - R.ankle - f.lift]), planted: f.planted, tilt: f.tilt };
    };
    const neck = [hip[0] + Math.sin(lean) * R.torso, hip[1] - Math.cos(lean) * R.torso];
    const shoulder = [neck[0] - 1, neck[1] + 11];
    const arm = (ph) => {
      const sw = Math.cos(2 * Math.PI * ph);
      const up = -0.12 + sw * 0.62;
      const elbow = polar(shoulder, up, R.upperArm);
      return { shoulder, elbow, hand: polar(elbow, up + 1.55 + sw * 0.18, R.foreArm) };
    };
    // Each arm swings with the opposite leg.
    return { hip, neck, shoulder, lean, near: leg(phase), far: leg(phase + 0.5), nearArm: arm(phase + 0.5), farArm: arm(phase), head: [neck[0] + 5, neck[1] - R.neck - R.head + 3] };
  }
  const hip = [0, R.hipY - 3.4];
  const neck = [1, hip[1] - R.torso - breathe * 0.9];
  const shoulder = [neck[0] - 1, neck[1] + 11];
  const leg = (x) => ({ ...solveLeg(hip, [x, R.ground - R.ankle]), planted: true, tilt: 0 });
  const flex = mode === 'flex';
  const arm = (side) => {
    if (flex) {
      const pump = Math.sin(time * 2.4) * 0.05;
      const elbow = polar(shoulder, side > 0 ? 1.5 + pump : -1.5 - pump, R.upperArm);
      return { shoulder, elbow, hand: polar(elbow, side > 0 ? 3.0 : -3.0, R.foreArm) };
    }
    const elbow = polar(shoulder, side > 0 ? -0.08 : 0.1, R.upperArm);
    return { shoulder, elbow, hand: polar(elbow, side > 0 ? 0.18 + breathe * 0.012 : 0.3, R.foreArm) };
  };
  return { hip, neck, shoulder, lean: 0, near: leg(-7), far: leg(9), nearArm: arm(1), farArm: arm(-1), head: [neck[0] + 3, neck[1] - R.neck - R.head + 3] };
}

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
export function torsoPath(p, s, extra = 0) {
  const at = (f, x) => { const c = along(p.hip, p.neck, f); return [c[0] + x * Math.cos(p.lean), c[1] + x * Math.sin(p.lean)]; };
  const pts = { ht: at(-0.06, s.hip + extra), wt: at(0.36, s.waist + extra + (s.waist - 23) * 0.35), ct: at(0.76, s.chest + extra), nt: at(1, s.neck + 1), nb: at(1, -s.neck - 3), cb: at(0.78, -s.chest * 0.92 - extra), wb: at(0.34, -s.waist * 0.86 - extra), hb: at(-0.06, -s.hip - extra) };
  const c = (a) => `${f1(a[0])} ${f1(a[1])}`;
  const mid = (a, b) => along(a, b, 0.5);
  return `M${c(pts.nt)}Q${c(pts.ct)} ${c(mid(pts.ct, pts.wt))}Q${c(pts.wt)} ${c(pts.ht)}L${c(pts.hb)}Q${c(pts.wb)} ${c(mid(pts.wb, pts.cb))}Q${c(pts.cb)} ${c(pts.nb)}Z`;
}
