import { useEffect, useMemo, useRef, useState } from 'react';
import { Pixels } from '../shared/pixels.mjs';
import * as T from '../shared/trev.mjs';
import { buildWorld, DAY, drawName, drawVerge, drawWorld, NIGHT, PLACE_LENGTH, SNACKS } from '../shared/world.mjs';
import { useApp } from './state.js';
import { useMedia, useReduced, useTicker } from './motion.js';
import { paint } from './Sprite.jsx';

const SPEED = 68; const JUMP = 0.74; const HIGH = 32; const LAND = 0.13; const REACH = 9; const THEIRS = 42;
export const usePalette = () => (useMedia('(prefers-color-scheme: dark)') ? NIGHT : DAY);

/** The side-scroller. Tap to jump; snacks go by at jumping height. `hit` counts the times Coach has landed one. */
export function World({ hit = 0, done = false }) {
  const { body } = useApp(); const reduced = useReduced(); const P = usePalette(); const world = useMemo(() => buildWorld(P), [P]); const { belly } = T.build(body.metrics, body.reference);
  const ref = useRef(null); const [eaten, setEaten] = useState(0); const s = useRef({ x: null, time: 0, run: 0, air: 0, land: 0, foot: -1, dust: [], friend: null, met: 0, meet: 2.5, happy: 0, sad: 0, hit, snack: null, next: 4, seen: 0, pop: null });
  const jump = () => { const c = s.current; if (!c.air) { c.air = 0.001; c.land = 0; c.kick = true; } };
  const step = (dt) => {
    const c = s.current; const el = ref.current; if (!el) return; if (c.x === null) c.x = Math.floor(Math.random() * 8) * PLACE_LENGTH + 40; const scale = el.clientWidth < 600 ? 3 : 4; const w = Math.ceil(el.clientWidth / scale); const h = Math.ceil(el.clientHeight / scale); const mid = Math.round(w * (w < 200 ? 0.36 : 0.5));
    if (hit !== c.hit) { c.hit = hit; c.sad = 2.4; } c.time += dt; c.sad = Math.max(0, c.sad - dt); c.happy = Math.max(0, c.happy - dt);
    const pace = done ? 0 : c.sad ? 0.62 : 1; c.x += dt * SPEED * pace; const puff = (n, wide) => { for (let i = 0; i < n; i += 1) c.dust.push({ x: mid - 5 + (n > 2 ? (i / (n - 1) - 0.5) * wide : i * 3), vx: (n > 2 ? (i / (n - 1) - 0.5) * 60 : -8 - i * 9), y: 0, vy: 9 + ((i * 7) % 5) * 3, age: 0, r: n > 2 ? 1.6 + (i % 2) * 0.8 : 1.7 }); };
    // The road moves his feet: one stride of drawings per stride of ground, so nothing slides.
    if (!c.air) c.run += (dt * SPEED * pace * T.FRAMES) / T.STRIDE; const frame = Math.floor(c.run) % T.FRAMES;
    if (c.kick) { c.kick = false; puff(3, 8); } if (c.air) { c.air += dt; if (c.air > JUMP) { c.air = 0; c.land = LAND; c.run = 0; puff(5, 30); } } c.land = Math.max(0, c.land - dt);
    const t = c.air / JUMP; const up = c.air ? Math.round(4 * t * (1 - t) * HIGH) : 0;
    if (pace && !c.air && frame !== c.foot && frame % 6 === 4) puff(2, 0); c.foot = frame;
    const p = new Pixels(w, h); const ground = drawWorld(p, world, c.x, c.time); const y = ground - T.FEET - 1;
    if (!reduced && !done && !c.snack && c.time > c.next) { c.snack = { x: w + 6, kind: SNACKS[c.seen % SNACKS.length] }; c.seen += 1; }
    if (c.snack) { c.snack.x -= dt * SPEED * pace; const sy = ground - 84 + Math.round(Math.sin(c.time * 5) * 2); if (up > 12 && Math.abs(c.snack.x + 4 - mid - REACH) < 13) { c.pop = { x: c.snack.x, y: sy, age: 0 }; c.snack = null; c.happy = 1.4; c.next = c.time + 3; setEaten((n) => n + 1); } else if (c.snack.x < -10) { c.snack = null; c.next = c.time + 4; } else { const q = new Pixels(10, 10); q.art(c.snack.kind[1], 1, 1, c.snack.kind[2]); p.stamp(q.edge('#1c1230'), c.snack.x - 1, sy - 1); const g = Math.floor(c.time * 6) % 8; if (g < 3) { const [gx, gy] = [c.snack.x + 9, sy - 2]; p.dot(gx, gy, '#ffffff'); if (g === 1) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.dot(gx + i, gy + j, '#ffffff'); } } }
    // Friends up the road, running the same way and slower. He always gets there.
    if (!reduced && !done && !c.friend && c.time > c.meet) { c.friend = { who: T.FRIENDS[c.met % T.FRIENDS.length], x: w + 30, run: 0 }; c.met += 1; }
    if (c.friend) { const v = c.friend; v.x -= (SPEED * pace - THEIRS) * dt; v.run += (dt * THEIRS * T.FRAMES) / T.STRIDE; if (v.x < -40) { c.friend = null; c.meet = c.time + 7; } else { p.rect(v.x - 10, ground - 6, 20, 2, '#1c1230'); p.stamp(T.drawRunner(v.who, { mode: 'run', frame: Math.floor(v.run), mood: Math.abs(v.x - mid) < 34 ? 'smile' : '' }), v.x - T.CX, y - 6); } }
    { const r = Math.max(5, 12 - up * 0.2); for (let j = 0; j < 3; j += 1) p.rect(mid - r + (j === 1 ? 0 : 2), ground - 1 + j, (r - (j === 1 ? 0 : 2)) * 2, 1, '#1c1230'); }
    c.dust = c.dust.filter((d) => { d.age += dt; d.x += (d.vx - SPEED * pace * 0.6) * dt; d.y += d.vy * dt; const k = d.age / 0.42; if (k < 1) p.oval(d.x, ground - d.y, d.r * (1 - k * 0.7), d.r * (1 - k * 0.7), k < 0.5 ? '#e9dff0' : '#a99fc0'); return k < 1; });
    p.stamp(T.drawTrev({ mode: done ? 'flex' : c.air ? 'jump' : 'run', frame: done ? Math.floor(c.time * 4) : frame, air: t, squash: c.land / LAND, belly, mood: c.happy ? 'happy' : c.sad ? 'sad' : '' }), mid - T.CX, y - up);
    if (c.friend) drawName(p, c.friend.who.name, Math.round(c.friend.x) + 3, y - 6 + 12 - (c.friend.who.leg + c.friend.who.back));
    if (c.sad && !c.air) for (let i = 0; i < 2; i += 1) { const k = (c.time * 1.6 + i * 0.5) % 1; p.rect(mid - 4 - k * 9, y + 14 + i * 4 - Math.sin(k * 3.1) * 6 + k * 5, 1, 2, '#9fdcff'); }
    if (c.pop) { c.pop.age += dt; const k = c.pop.age * 40; for (let i = 0; i < 8; i += 1) p.rect(c.pop.x + 4 + Math.cos(i * 0.785) * k, c.pop.y + 4 + Math.sin(i * 0.785) * k, 2, 2, i % 2 ? '#ffffff' : '#ffcf3f'); if (c.pop.age > 0.34) c.pop = null; }
    drawVerge(p, world, c.x);
    paint(el, p);
  };
  useTicker(ref, step, !reduced); useEffect(() => { step(0); });
  return <><canvas ref={ref} className="pix world" role="img" aria-label="Pixel-art Trev, with messy brown waves, a black headband, a mustache, a black cutoff and green shorts, running toward Ogden and passing friends named Lexi, Cody and Tyler" />
    {!reduced && !done && <button type="button" className="jump" aria-label="Jump" onClick={jump} />}
    {eaten > 0 && <p className="eaten" role="status"><b key={eaten}>{eaten}</b> {eaten === 1 ? 'snack' : 'snacks'} caught mid-run</p>}</>;
}
