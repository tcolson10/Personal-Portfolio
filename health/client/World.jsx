import { useEffect, useMemo, useRef, useState } from 'react';
import { Pixels } from '../shared/pixels.mjs';
import * as T from '../shared/trev.mjs';
import { buildWorld, DAY, drawWorld, NIGHT, SNACKS } from '../shared/world.mjs';
import { useApp } from './state.js';
import { useMedia, useReduced, useTicker } from './motion.js';
import { paint } from './Sprite.jsx';

const FPS = 11; const SPEED = 66; const JUMP = 0.72; const HIGH = 30;
export const usePalette = () => (useMedia('(prefers-color-scheme: dark)') ? NIGHT : DAY);

/** The side-scroller. Tap to jump; snacks go by at jumping height. `hit` counts the times Coach has landed one. */
export function World({ hit = 0, done = false }) {
  const { body } = useApp(); const reduced = useReduced(); const P = usePalette(); const world = useMemo(() => buildWorld(P), [P]); const { belly } = T.build(body.metrics, body.reference);
  const ref = useRef(null); const [eaten, setEaten] = useState(0); const s = useRef({ x: 40, time: 0, run: 0, air: 0, happy: 0, sad: 0, hit, snack: null, next: 4, seen: 0, pop: null });
  const jump = () => { if (!s.current.air) s.current.air = 0.001; };
  const step = (dt) => {
    const c = s.current; const el = ref.current; if (!el) return; const scale = el.clientWidth < 600 ? 3 : 4; const w = Math.ceil(el.clientWidth / scale); const h = Math.ceil(el.clientHeight / scale); const mid = Math.round(w * (w < 200 ? 0.36 : 0.5));
    if (hit !== c.hit) { c.hit = hit; c.sad = 2.4; } c.time += dt; c.sad = Math.max(0, c.sad - dt); c.happy = Math.max(0, c.happy - dt);
    const pace = done ? 0 : c.sad ? 0.55 : 1; c.x += dt * SPEED * pace; c.run += dt * FPS * pace; if (c.air) { c.air += dt; if (c.air > JUMP) c.air = 0; } const up = c.air ? Math.round(Math.sin((c.air / JUMP) * Math.PI) * HIGH) : 0;
    const p = new Pixels(w, h); const ground = drawWorld(p, world, c.x, c.time); const y = ground - T.FEET - 1;
    if (!reduced && !done && !c.snack && c.time > c.next) { c.snack = { x: w + 6, kind: SNACKS[c.seen % SNACKS.length] }; c.seen += 1; }
    if (c.snack) { c.snack.x -= dt * SPEED * pace; const sy = ground - 82 + Math.round(Math.sin(c.time * 5) * 2); if (up > 10 && Math.abs(c.snack.x + 4 - mid) < 14) { c.pop = { x: c.snack.x, y: sy, age: 0 }; c.snack = null; c.happy = 1.4; c.next = c.time + 3; setEaten((n) => n + 1); } else if (c.snack.x < -10) { c.snack = null; c.next = c.time + 4; } else p.art(c.snack.kind[1], c.snack.x, sy, c.snack.kind[2]); }
    p.oval(mid - 3, ground, Math.max(5, 11 - up * 0.2), 1, P.sky[0]);
    p.stamp(T.drawTrev({ mode: done ? 'flex' : up ? 'jump' : 'run', frame: Math.floor(done ? c.time * 4 : c.run), belly, mood: c.happy ? 'happy' : c.sad ? 'sad' : '' }), mid - 25, y - up);
    if (c.pop) { c.pop.age += dt; const k = c.pop.age * 40; for (let i = 0; i < 8; i += 1) p.rect(c.pop.x + 4 + Math.cos(i * 0.785) * k, c.pop.y + 4 + Math.sin(i * 0.785) * k, 2, 2, i % 2 ? '#ffffff' : '#ffcf3f'); if (c.pop.age > 0.4) c.pop = null; }
    paint(el, p);
  };
  useTicker(ref, step, !reduced); useEffect(() => { step(0); });
  return <><canvas ref={ref} className="pix world" role="img" aria-label="Pixel-art Trev, with curly hair, a headband and a mustache, running toward Ogden" />
    {!reduced && !done && <button type="button" className="jump" aria-label="Jump" onClick={jump} />}
    {eaten > 0 && <p className="eaten" role="status"><b key={eaten}>{eaten}</b> {eaten === 1 ? 'snack' : 'snacks'} caught mid-run</p>}</>;
}
