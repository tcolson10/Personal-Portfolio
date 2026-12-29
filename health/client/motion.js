import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

export const MotionContext = createContext(false);
export const useReduced = () => useContext(MotionContext);
export function useMedia(query) {
  const [on, set] = useState(() => matchMedia(query).matches);
  useEffect(() => { const m = matchMedia(query); const f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [query]);
  return on;
}
/** Runs `tick(dt)` per frame, only while the element is on screen and the tab is visible. */
export function useTicker(ref, tick, active = true) {
  const fn = useRef(tick); fn.current = tick;
  useEffect(() => {
    if (!active || !ref.current) return undefined;
    let raf = 0; let last = 0; let seen = true;
    const loop = (t) => { const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t; fn.current(dt); raf = requestAnimationFrame(loop); };
    const sync = () => { const on = seen && !document.hidden; if (on && !raf) { last = 0; raf = requestAnimationFrame(loop); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); });
    io.observe(ref.current); document.addEventListener('visibilitychange', sync); sync();
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', sync); cancelAnimationFrame(raf); };
  }, [active, ref]);
}
export function useWidth(initial = 600) {
  const ref = useRef(null); const [w, set] = useState(initial);
  // Before the first paint, so a chart is never briefly wider than the phone.
  useLayoutEffect(() => { const fit = (n) => set(Math.max(240, Math.round(n))); fit(ref.current.clientWidth); const o = new ResizeObserver(([e]) => fit(e.contentRect.width)); o.observe(ref.current); return () => o.disconnect(); }, []);
  return [ref, w];
}
/** True from the first time the element is on screen, so an entrance plays when it can be seen. */
export function useSeen(ref) {
  const [seen, set] = useState(false);
  useEffect(() => { if (!ref.current) return undefined; const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); io.disconnect(); } }, { threshold: 0.15 }); io.observe(ref.current); return () => io.disconnect(); }, [ref]);
  return seen;
}
