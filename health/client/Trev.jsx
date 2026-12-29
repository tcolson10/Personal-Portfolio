import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { along, bodyShape, cheer, controls, limb, mix, solve, torsoPath, STANCE, STRIDE } from '../shared/avatar.mjs';
import { useReduced, useTicker } from './motion.js';

const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map((s) => Math.round(((n >> s) & 255) * f)).join(',')})`; };
// Thigh and shin are separate tapered shapes that share a knee, so the joint stays crisp however far it bends.
const legPath = (l, s) => { const c = along(l.knee, l.ankle, 0.34); return limb([l.hip, along(l.hip, l.knee, 0.45), l.knee], [s.thigh, s.thigh * 0.95, s.calf * 1.02]) + limb([l.knee, [c[0] - 1.6, c[1]], l.ankle], [s.calf * 1.02, s.calf * 1.06, s.calf * 0.52]); };
const armPath = (a, s, pump) => limb([a.shoulder, along(a.shoulder, a.elbow, 0.5), a.elbow], [s.upperArm, s.upperArm * (0.98 + pump * 0.42), s.foreArm * 0.94]) + limb([a.elbow, along(a.elbow, a.hand, 0.3), a.hand], [s.foreArm * 0.94, s.foreArm, s.foreArm * 0.62]);
const shorts = (l, s, flutter) => limb([l.hip, along(l.hip, l.knee, 0.56 + flutter * 0.012)], [Math.max(s.thigh + 2, s.hip * 0.94), s.thigh + 5 + flutter], true);
const sleeve = (a, s, flutter) => limb([a.shoulder, along(a.shoulder, a.elbow, 0.52)], [s.upperArm + 3, s.upperArm + 4 + flutter * 0.6], true);
const deg = (r) => (r * 180) / Math.PI;
const SHOE = 'M-9 -4C-9 -8 -3 -9 1 -7C6 -2 12 0 17 3C20 5 20 8 19 9L-9 9C-11 5 -10 0 -9 -4Z';
export const CYCLE_DISTANCE = STRIDE / STANCE;

/** The figure as a <g>, posed imperatively so 60 fps never re-renders React. */
export const TrevRig = forwardRef(function TrevRig({ body, look }, ref) {
  const els = useRef({}); const shape = useRef(body); shape.current = body; const last = useRef(['stand', 0.1, 0, {}]); const blend = useRef({ mode: null, from: null, at: 0, shown: null });
  const set = (k) => (e) => { els.current[k] = e; };
  /** Draws one moment. A change of mode eases over from whatever is on screen. Returns the solved pose. */
  const apply = (mode, phase, time, { snap = false, effort = 1, joy = 0, hurt = 0 } = {}) => {
    last.current = [mode, phase, time, { snap, effort, joy, hurt }];
    const e = els.current; if (!e.torso) return null;
    const m = blend.current; if (m.mode !== mode) { m.from = m.mode && !snap ? m.shown : null; m.mode = mode; m.at = time; }
    let c = controls(mode, phase, time);
    if (effort < 1) c = mix(controls('stand', phase, time), c, effort);
    if (m.from) { const k = Math.min(1, (time - m.at) / 0.45); if (k >= 1) m.from = null; else c = mix(m.from, c, 1 - (1 - k) ** 3); }
    m.shown = c; if (joy) c = cheer(c, joy, time); if (hurt) c = { ...c, lean: c.lean + hurt * 0.1, nod: c.nod + hurt * 0.42, sag: c.sag + hurt * 4 };
    const s = shape.current; const p = solve(c); const flutter = p.flap * (Math.sin(phase * Math.PI * 4 + 0.6) * 1.8 + Math.sin(time * 23) * 0.7);
    const d = (k, v) => e[k].setAttribute('d', v); const tf = (k, v) => e[k].setAttribute('transform', v);
    d('farLeg', legPath(p.far, s)); d('nearLeg', legPath(p.near, s)); d('farShorts', shorts(p.far, s, -flutter)); d('nearShorts', shorts(p.near, s, flutter));
    d('farArm', armPath(p.farArm, s, p.pump)); d('nearArm', armPath(p.nearArm, s, p.pump)); d('farSleeve', sleeve(p.farArm, s, -flutter)); d('nearSleeve', sleeve(p.nearArm, s, flutter)); d('torso', torsoPath(p, s, 0, p.flap * 2 + flutter)); d('neck', limb([along(p.neck, p.hip, 0.04), [p.head[0] - 3, p.head[1] + 12]], [s.neck, s.neck * 0.94]));
    for (const [k, l] of [['farShoe', p.far], ['nearShoe', p.near]]) tf(k, `translate(${l.ankle[0].toFixed(1)} ${l.ankle[1].toFixed(1)}) rotate(${deg(l.tilt).toFixed(1)})`);
    for (const [k, a] of [['farHand', p.farArm], ['nearHand', p.nearArm]]) tf(k, `translate(${a.hand[0].toFixed(1)} ${a.hand[1].toFixed(1)})`);
    const b = along(p.hip, p.neck, 0.27); tf('bib', `translate(${(b[0] + 2).toFixed(1)} ${b[1].toFixed(1)}) rotate(${(deg(p.lean) + flutter * 0.7).toFixed(1)})`);
    tf('head', `translate(${p.head[0].toFixed(1)} ${p.head[1].toFixed(1)}) rotate(${deg(p.lean * 0.45 + p.nod).toFixed(1)}) scale(${s.face.toFixed(3)} 1)`);
    tf('hair', `translate(0 ${(-p.flap * Math.sin(phase * Math.PI * 4 - 0.4) * 0.9).toFixed(2)})`);
    const happy = Math.max(joy, p.pump); const shut = time % 4.3 > 4.17 || (time % 13 > 12.7 && time % 13 < 12.82);
    tf('eyes', `translate(0 -2) scale(1 ${shut ? 0.12 : 1 - happy * 0.35})`); tf('brows', `translate(0 ${(-happy * 2.4 + hurt * 2).toFixed(1)})`); e.mouth.setAttribute('d', `M3.4 ${(10 + hurt * 3).toFixed(1)}Q8 ${(14.4 + happy * 5 - hurt * 7).toFixed(1)} 13 ${(9.6 + hurt * 3).toFixed(1)}Q8 ${(14.4 - happy * 3 - hurt * 7).toFixed(1)} 3.4 ${(10 + hurt * 3).toFixed(1)}Z`);
    return p;
  };
  useImperativeHandle(ref, () => ({ apply }));
  useEffect(() => { apply(...last.current); });
  const skin = look.skin; const far = shade(skin, 0.86);
  return <g className="trev">
    <path ref={set('farArm')} fill={far} /><circle ref={set('farHand')} r="6.4" fill={far} /><path ref={set('farSleeve')} fill={shade(look.shirt, 0.72)} />
    <path ref={set('farLeg')} fill={far} /><path ref={set('farShoe')} d={SHOE} fill="#d9a02f" /><path ref={set('farShorts')} fill={shade(look.shorts, 0.72)} />
    <path ref={set('neck')} fill={far} />
    <path ref={set('nearLeg')} fill={skin} /><g ref={set('nearShoe')}><path d={SHOE} fill="#ffc94a" /><path d="M-10 6H19.5L19 9.4H-9.5Z" fill="#fff8e6" /><path d="M1 -3l7 5M-2 0l6 4" stroke="#0c3540" strokeWidth="1.6" strokeLinecap="round" /></g>
    <path ref={set('nearShorts')} fill={look.shorts} /><path ref={set('torso')} fill={look.shirt} />
    <g ref={set('bib')}><rect x="-15" y="-11" width="30" height="21" rx="2" fill="#fffaf0" stroke="#0c3540" strokeWidth="1.2" /><text y="5.4" textAnchor="middle" className="bib-text">262</text></g>
    <g ref={set('head')}>
      <path d="M-18 -4C-19 -17 -9 -25 2 -24C14 -23 19 -14 18.4 -3C18.4 4 17 11 13 17C10 21.5 4 23.5 0 21.5C-8 18 -16 8 -18 -4Z" fill={skin} />
      <ellipse cx="-11.5" cy="1.5" rx="3.6" ry="5" fill={far} />
      <path d="M-18.6 0C-21 -17 -12 -28 3 -27.4C13 -27 19.6 -20 18.8 -12.5C13 -14.5 7 -18 1 -17.4C-3 -15 -7 -12 -8.4 -7.6L-9.6 -2.6C-11.6 -4.4 -14 -3.6 -14 -0.6L-14.4 4C-16.6 4 -18.2 2.6 -18.6 0Z" fill={look.hair} ref={set('hair')} />
      <g ref={set('eyes')}><ellipse cx="4.4" rx="1.55" ry="2" fill="#23312f" /><ellipse cx="12.6" rx="1.45" ry="2" fill="#23312f" /></g>
      <path ref={set('brows')} d="M1.4 -7.4Q4.4 -9.2 7 -7.8M10.8 -7.8Q13 -9 15.2 -7.6" fill="none" stroke={look.hair} strokeWidth="1.7" strokeLinecap="round" />
      <path d="M10 0.4Q12.6 4.6 9.4 5.4" fill="none" stroke={shade(skin, 0.7)} strokeWidth="1.4" strokeLinecap="round" />
      <path ref={set('mouth')} d="M3.4 10Q8 14.4 13 9.6" fill="#8c3f2c" strokeLinejoin="round" stroke="#8c3f2c" strokeWidth="1.8" strokeLinecap="round" />
    </g>
    <path ref={set('nearArm')} fill={skin} /><circle ref={set('nearHand')} r="6.6" fill={skin} /><path ref={set('nearSleeve')} fill={shade(look.shirt, 0.94)} />
  </g>;
});

export function Trev({ metrics, reference, look, mode = 'stand', className = '', label }) {
  const reduced = useReduced(); const svg = useRef(null); const rig = useRef(null); const shadow = useRef(null); const t = useRef({ time: 0, phase: 0.12 });
  const target = bodyShape(metrics, reference); const shown = useRef(target); const goal = useRef(target); goal.current = target;
  const step = (dt) => {
    const s = shown.current; const k = reduced ? 1 : 1 - Math.exp(-dt * 7);
    for (const key of Object.keys(s)) s[key] += (goal.current[key] - s[key]) * k;
    if (!reduced) { t.current.time += dt; t.current.phase = (t.current.phase + dt * CADENCE) % 1; }
    const p = rig.current?.apply(mode, t.current.phase, t.current.time, { snap: reduced }); if (p) castShadow(shadow.current, p, 54);
  };
  useTicker(svg, step, !reduced);
  useEffect(() => { if (reduced) step(1); });
  return <svg ref={svg} viewBox="-100 12 200 410" className={`trev-solo ${className}`} role="img" aria-label={label || 'Cartoon of Trev'}>
    <ellipse ref={shadow} cx="2" cy="409" rx="54" ry="6" className="trev-shadow" /><TrevRig ref={rig} body={shown.current} look={look} />
  </svg>;
}
/** Strides per second. */
export const CADENCE = 1.4;
/** The higher he is, the smaller and lighter his shadow. */
export function castShadow(el, p, rx) { const up = Math.max(0, Math.min(1, (252 - p.hip[1]) / 44)); el.setAttribute('rx', (rx * (1.08 - up * 0.34)).toFixed(1)); el.setAttribute('opacity', (1 - up * 0.45).toFixed(2)); }
