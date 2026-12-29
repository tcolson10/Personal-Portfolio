import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { along, bodyShape, limb, pose, torsoPath, STANCE, STRIDE } from '../shared/avatar.mjs';
import { useReduced, useTicker } from './motion.js';

const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map((s) => Math.round(((n >> s) & 255) * f)).join(',')})`; };
const legPath = (l, hip, s) => limb([hip, along(hip, l.knee, 0.45), l.knee, along(l.knee, l.ankle, 0.32), l.ankle], [s.thigh, s.thigh * 0.95, s.calf * 0.95, s.calf, s.calf * 0.52]);
const armPath = (a, s) => limb([a.shoulder, along(a.shoulder, a.elbow, 0.5), a.elbow, along(a.elbow, a.hand, 0.3), a.hand], [s.upperArm, s.upperArm * 0.98, s.foreArm * 0.92, s.foreArm, s.foreArm * 0.62]);
const shorts = (l, hip, s) => limb([hip, along(hip, l.knee, 0.55)], [Math.max(s.thigh + 2, s.hip * 0.94), s.thigh + 5], true);
const sleeve = (a, s) => limb([a.shoulder, along(a.shoulder, a.elbow, 0.52)], [s.upperArm + 3, s.upperArm + 4], true);
const deg = (r) => (r * 180) / Math.PI;
const SHOE = 'M-9 -4C-9 -8 -3 -9 1 -7C6 -2 12 0 17 3C20 5 20 8 19 9L-9 9C-11 5 -10 0 -9 -4Z';
export const CYCLE_DISTANCE = STRIDE / STANCE;

/** The figure as a <g>, posed imperatively so 60 fps never re-renders React. */
export const TrevRig = forwardRef(function TrevRig({ body, look }, ref) {
  const els = useRef({}); const state = useRef({ mode: 'stand', phase: 0.1, time: 0 }); const shape = useRef(body); shape.current = body;
  const set = (k) => (e) => { els.current[k] = e; };
  const apply = (mode, phase, time) => {
    state.current = { mode, phase, time };
    const e = els.current; if (!e.torso) return;
    const s = shape.current; const p = pose(mode, phase, time); const hip = p.hip;
    const d = (k, v) => e[k].setAttribute('d', v); const tf = (k, v) => e[k].setAttribute('transform', v);
    d('farLeg', legPath(p.far, hip, s)); d('nearLeg', legPath(p.near, hip, s)); d('farShorts', shorts(p.far, hip, s)); d('nearShorts', shorts(p.near, hip, s));
    d('farArm', armPath(p.farArm, s)); d('nearArm', armPath(p.nearArm, s)); d('farSleeve', sleeve(p.farArm, s)); d('nearSleeve', sleeve(p.nearArm, s)); d('torso', torsoPath(p, s)); d('neck', limb([along(p.neck, p.hip, 0.04), [p.head[0] - 3, p.head[1] + 12]], [s.neck, s.neck * 0.94]));
    for (const [k, l] of [['farShoe', p.far], ['nearShoe', p.near]]) tf(k, `translate(${l.ankle[0].toFixed(1)} ${l.ankle[1].toFixed(1)}) rotate(${deg(l.tilt).toFixed(1)})`);
    for (const [k, a] of [['farHand', p.farArm], ['nearHand', p.nearArm]]) tf(k, `translate(${a.hand[0].toFixed(1)} ${a.hand[1].toFixed(1)})`);
    const c = along(p.hip, p.neck, 0.27); tf('bib', `translate(${(c[0] + 2).toFixed(1)} ${c[1].toFixed(1)}) rotate(${deg(p.lean).toFixed(1)})`);
    tf('head', `translate(${p.head[0].toFixed(1)} ${p.head[1].toFixed(1)}) rotate(${(deg(p.lean) * 0.4 + Math.sin(time * 0.9) * 0.8).toFixed(1)}) scale(${s.face.toFixed(3)} 1)`);
    e.eyes.setAttribute('transform', time % 4.3 > 4.15 ? 'translate(0 -2) scale(1 .12)' : 'translate(0 -2)');
  };
  useImperativeHandle(ref, () => ({ apply }));
  useEffect(() => { const s = state.current; apply(s.mode, s.phase, s.time); });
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
      <path d="M-18.6 0C-21 -17 -12 -28 3 -27.4C13 -27 19.6 -20 18.8 -12.5C13 -14.5 7 -18 1 -17.4C-3 -15 -7 -12 -8.4 -7.6L-9.6 -2.6C-11.6 -4.4 -14 -3.6 -14 -0.6L-14.4 4C-16.6 4 -18.2 2.6 -18.6 0Z" fill={look.hair} />
      <g ref={set('eyes')}><ellipse cx="4.4" rx="1.55" ry="2" fill="#23312f" /><ellipse cx="12.6" rx="1.45" ry="2" fill="#23312f" /></g>
      <path d="M1.4 -7.4Q4.4 -9.2 7 -7.8M10.8 -7.8Q13 -9 15.2 -7.6" fill="none" stroke={look.hair} strokeWidth="1.7" strokeLinecap="round" />
      <path d="M10 0.4Q12.6 4.6 9.4 5.4" fill="none" stroke={shade(skin, 0.7)} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M3.4 10Q8 14.4 13 9.6" fill="none" stroke="#8c3f2c" strokeWidth="1.8" strokeLinecap="round" />
    </g>
    <path ref={set('nearArm')} fill={skin} /><circle ref={set('nearHand')} r="6.6" fill={skin} /><path ref={set('nearSleeve')} fill={shade(look.shirt, 0.94)} />
  </g>;
});

export function Trev({ metrics, reference, look, mode = 'stand', className = '', label }) {
  const reduced = useReduced(); const svg = useRef(null); const rig = useRef(null); const t = useRef({ time: 0, phase: 0.12 });
  const target = bodyShape(metrics, reference); const shown = useRef(target); const goal = useRef(target); goal.current = target;
  const step = (dt) => {
    const s = shown.current; const k = reduced ? 1 : 1 - Math.exp(-dt * 7);
    for (const key of Object.keys(s)) s[key] += (goal.current[key] - s[key]) * k;
    if (!reduced) { t.current.time += dt; t.current.phase = (t.current.phase + dt * 1.35) % 1; }
    rig.current?.apply(mode, t.current.phase, t.current.time);
  };
  useTicker(svg, step, !reduced);
  useEffect(() => { if (reduced) step(1); });
  return <svg ref={svg} viewBox="-100 22 200 400" className={`trev-solo ${className}`} role="img" aria-label={label || 'Cartoon of Trev'}>
    <ellipse cx="2" cy="409" rx="54" ry="6" className="trev-shadow" /><TrevRig ref={rig} body={shown.current} look={look} />
  </svg>;
}
