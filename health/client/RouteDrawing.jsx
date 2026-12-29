import { useMemo } from 'react';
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
export function RouteDrawing({ track, animate = true }) {
  const r = useRoute(track, 360, 220);
  if (!r) return null;
  return <svg viewBox="0 0 360 220" className="route" role="img" aria-label="Shape of the route"><path d={r.d} className="route-under" /><path d={r.d} pathLength="1" className={`route-line ${animate ? 'draw' : ''}`} /></svg>;
}
