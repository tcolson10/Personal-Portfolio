import { useEffect, useMemo, useRef } from 'react';
import { useReduced, useTicker } from './motion.js';
import { projectRoute } from '../shared/track.mjs';
export function useRoute(track, w, h, pad = 22) {
  return useMemo(() => {
    if (!track?.lat) return null;
    const p = projectRoute(track.lat, track.lng, w, h, pad); if (!p) return null;
    let pen = false; let d = '';
    track.lat.forEach((a, i) => { if (a == null || track.lng[i] == null) { pen = false; return; } const [x, y] = p.at(a, track.lng[i]); d += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; pen = true; });
    return { ...p, d };
  }, [track, w, h, pad]);
}
const DRAW = 2.2; const LAP = 11; const STEPS = 240;
/** Draws itself once, then a dot keeps running the route. */
export function RouteDrawing({ track }) {
  const reduced = useReduced(); const r = useRoute(track, 360, 220); const svg = useRef(null); const line = useRef(null); const dot = useRef(null); const s = useRef({ time: 0, pts: null });
  useEffect(() => { s.current = { time: 0, pts: null }; }, [r]);
  useTicker(svg, (dt) => {
    const c = s.current; const e = line.current; if (!e || !dot.current) return;
    if (!c.pts) { const n = e.getTotalLength(); c.pts = Array.from({ length: STEPS + 1 }, (_, i) => e.getPointAtLength((n * i) / STEPS)); }
    c.time += dt; const k = Math.min(1, c.time / DRAW); const drawn = k * k * (3 - 2 * k); e.setAttribute('stroke-dashoffset', (1 - drawn).toFixed(4));
    const at = (k < 1 ? drawn : ((c.time - DRAW) / LAP) % 1) * STEPS; const i = Math.min(STEPS - 1, Math.floor(at)); const [a, b] = [c.pts[i], c.pts[i + 1]]; const f = at - i;
    dot.current.setAttribute('transform', `translate(${(a.x + (b.x - a.x) * f).toFixed(1)} ${(a.y + (b.y - a.y) * f).toFixed(1)})`);
  }, !reduced && Boolean(r));
  if (!r) return null;
  return <svg ref={svg} viewBox="0 0 360 220" className="route" role="img" aria-label="Shape of the route"><path d={r.d} className="route-under" /><path ref={line} d={r.d} pathLength="1" className="route-line" {...(reduced ? {} : { strokeDasharray: '1 1', strokeDashoffset: 1 })} />{!reduced && <g ref={dot} transform="translate(-50 -50)"><circle r="6" className="pulse" /><circle r="6" className="runner" /></g>}</svg>;
}
