import { useRef, useState } from 'react';
import { useReduced, useTicker } from './motion.js';

const COLORS = ['#ff713d', '#ffcf52', '#12a19d', '#fffaf0'];
/** One burst of the logo's slanted stripes. It never repeats and never takes a click. */
export function Confetti() {
  const reduced = useReduced(); const ref = useRef(null); const [done, setDone] = useState(false); const s = useRef(null);
  useTicker(ref, (dt) => {
    const c = ref.current; if (!c) return; const w = c.clientWidth; const h = c.clientHeight;
    if (!s.current) { const k = Math.min(2, window.devicePixelRatio || 1); c.width = w * k; c.height = h * k; c.getContext('2d').scale(k, k); s.current = { age: 0, bits: Array.from({ length: w < 600 ? 70 : 130 }, (_, i) => { const side = i % 2 ? 1 : -1; return { x: w / 2 - side * w * 0.42, y: h * 0.86, vx: side * (120 + Math.random() * w * 0.55), vy: -(h * 0.75 + Math.random() * h * 0.6), r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, f: Math.random() * 6, n: 7 + Math.random() * 8, c: COLORS[i % 4] }; }) }; }
    const g = c.getContext('2d'); s.current.age += dt; g.clearRect(0, 0, w, h); const fade = Math.min(1, Math.max(0, (3.2 - s.current.age) / 0.6));
    for (const b of s.current.bits) { b.vx *= 1 - dt * 0.9; b.vy = Math.min(230, b.vy * (1 - dt * 0.9) + h * 1.25 * dt); b.x += (b.vx + Math.sin(s.current.age * 4 + b.f) * 34) * dt; b.y += b.vy * dt; b.r += b.vr * dt; const flip = Math.cos(s.current.age * 7 + b.f); g.save(); g.globalAlpha = fade; g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, flip); g.fillStyle = b.c; g.beginPath(); g.moveTo(-b.n * 0.2, -b.n); g.lineTo(b.n * 0.6, -b.n); g.lineTo(b.n * 0.2, b.n); g.lineTo(-b.n * 0.6, b.n); g.fill(); g.restore(); }
    if (s.current.age > 3.2) setDone(true);
  }, !reduced && !done);
  return reduced || done ? null : <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
