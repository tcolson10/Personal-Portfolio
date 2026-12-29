import { useCallback, useEffect, useRef } from 'react';
import * as T from '../shared/trev.mjs';
import { useApp } from './state.js';
import { useReduced, useTicker } from './motion.js';

/** Copies a drawing to a canvas of the same size. CSS does the scaling, with hard edges. */
export function paint(canvas, p) {
  if (!canvas || !p.w || !p.h) return; if (canvas.width !== p.w || canvas.height !== p.h) { canvas.width = p.w; canvas.height = p.h; }
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.d.buffer), p.w, p.h), 0, 0);
}
/** A looping sprite. `draw(step)` returns the picture for that step. */
export function Sprite({ draw, w, h, scale = 4, fps = 6, className = '', label }) {
  const ref = useRef(null); const reduced = useReduced(); const s = useRef({ time: 0, step: -1 }); const fn = useRef(draw); fn.current = draw;
  const show = useCallback(() => paint(ref.current, fn.current(reduced ? 0 : Math.max(0, s.current.step))), [reduced]);
  useTicker(ref, (dt) => { const c = s.current; c.time += dt; const n = Math.floor(c.time * fps); if (n !== c.step) { c.step = n; show(); } }, !reduced);
  useEffect(show);
  return <canvas ref={(e) => { ref.current = e; if (e) { e.style.width = `${w * scale}px`; e.style.height = `${h * scale}px`; } }} className={`pix ${className}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />;
}
/** `then` draws him as he was on day one. */
export function TrevSprite({ mode = 'stand', then = false, mood, ...p }) {
  const { body } = useApp(); const { belly, muscle, cut } = T.build(then ? body.start : body.metrics);
  return <Sprite w={T.W} h={T.H} fps={mode === 'run' ? 17 : 5} {...p} draw={(i) => T.drawTrev({ mode, frame: i, belly, muscle, cut, mood, blink: mode !== 'run' && i % 13 === 11 })} />;
}
