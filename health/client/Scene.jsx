import { useEffect, useMemo, useRef } from 'react';
import { bodyShape } from '../shared/avatar.mjs';
import { CADENCE, castShadow, CYCLE_DISTANCE, TrevRig } from './Trev.jsx';
import { useReduced, useTicker } from './motion.js';

const W = 1600;
// Ridge lines are fixed drawings; both ends share a height so each layer tiles.
const BACK = [[0, 232], [90, 190], [150, 208], [250, 128], [300, 150], [352, 104], [420, 168], [500, 146], [590, 206], [700, 156], [770, 176], [870, 92], [930, 134], [985, 112], [1080, 184], [1180, 148], [1260, 196], [1370, 138], [1450, 186], [1540, 204], [1600, 232]];
const MID = [[0, 286], [120, 244], [230, 272], [350, 214], [470, 262], [600, 236], [730, 280], [860, 222], [980, 268], [1120, 232], [1250, 276], [1390, 226], [1500, 266], [1600, 286]];
const poly = (p, base) => `M0 ${base}L${p.map((q) => q.join(' ')).join('L')}L${W} ${base}Z`;
const snow = BACK.filter(([, y], i) => i && i < BACK.length - 1 && y < 150 && BACK[i - 1][1] > y && BACK[i + 1][1] > y).map(([x, y]) => {
  const i = BACK.findIndex((q) => q[0] === x); const at = (q, h) => { const f = h / (q[1] - y); return [x + (q[0] - x) * Math.min(1, f), y + (q[1] - y) * Math.min(1, f)]; };
  const l = at(BACK[i - 1], 24); const r = at(BACK[i + 1], 27);
  return `M${x} ${y}L${r.join(' ')}L${x + 7} ${y + 17}L${x} ${y + 28}L${x - 8} ${y + 15}L${l.join(' ')}Z`;
}).join('');
const TREES = [70, 104, 330, 520, 556, 588, 905, 1130, 1164, 1420, 1500];
const Tile = ({ children, r, dark }) => <g ref={r} className={dark}><g>{children}</g><g transform={`translate(${W} 0)`}>{children}</g></g>;

const CLOUDS = [[120, 66, 1], [520, 112, 0.7], [930, 48, 0.85], [1330, 92, 1.1]];
const CLOUD = 'M-62 10C-62 -4 -44 -8 -38 -4C-34 -24 -4 -26 2 -10C12 -20 34 -14 34 -2C50 -6 62 2 62 10Z';
const TUFTS = [40, 210, 395, 610, 760, 985, 1150, 1340, 1510];
const PUFFS = 7; const SCALE = 0.72; const FEET = 380;
const SPEED = [0.03, 0.1, 0.36, 1, 1.5];

/** `cheers` and `burns` count events. A cheer throws his arms up; a burn makes him hang his head and slow down. */
export function Scene({ metrics, reference, look, running = true, cheers = 0, burns = 0, label }) {
  const reduced = useReduced(); const svg = useRef(null); const rig = useRef(null); const shadow = useRef(null); const sky = useRef(null); const rays = useRef(null); const birds = useRef([]); const puffs = useRef([]); const layers = useRef([]);
  const s = useRef({ x: 0, phase: 0.12, time: 0, go: 0, joy: 0, cheers, burn: 0, burns, down: [false, false], dust: Array.from({ length: PUFFS }, () => ({ age: 9 })), next: 0 }); const body = useMemo(() => bodyShape(metrics, reference), [metrics, reference]);
  const step = (dt) => {
    const c = s.current; c.time += dt;
    if (cheers !== c.cheers) { c.cheers = cheers; c.joy = 1.5; }
    if (burns !== c.burns) { c.burns = burns; c.burn = 2; }
    c.burn = Math.max(0, c.burn - dt); const hurt = Math.max(0, Math.sin(Math.min(1, c.burn / 0.6, (2 - c.burn) / 0.25) * (Math.PI / 2)));
    c.joy = Math.max(0, c.joy - dt); const joy = Math.sin(Math.min(1, c.joy / 0.35, (1.5 - c.joy) / 0.2) * (Math.PI / 2));
    // He starts from a standstill and settles into the run.
    c.go = reduced ? 1 : Math.min(1, c.go + dt / 1.3); const pace = running ? c.go * c.go * (3 - 2 * c.go) * (1 - 0.45 * hurt) : 0; const move = dt * CADENCE * (0.55 + 0.45 * pace) * (pace > 0 ? 1 : 0); const dx = move * CYCLE_DISTANCE * SCALE * pace;
    c.phase = (c.phase + move) % 1; c.x += dx;
    const p = rig.current?.apply(running ? 'jog' : 'flex', c.phase, c.time, { snap: reduced, effort: running ? pace : 1, joy: c.joy ? Math.max(0, joy) : 0, hurt });
    SPEED.forEach((f, i) => layers.current[i]?.setAttribute('transform', `translate(${(-(c.x * f) % W).toFixed(2)} 0)`));
    sky.current?.setAttribute('transform', `translate(${(-(c.time * 7 + c.x * 0.015) % W).toFixed(2)} 0)`); rays.current?.setAttribute('transform', `rotate(${(c.time * 2.2).toFixed(2)} 835 150)`);
    birds.current.forEach((b, i) => { const flap = Math.sin(c.time * 7.5 + i * 1.3) * (Math.sin(c.time * 0.8 + i) > -0.3 ? 1 : 0.15); b?.setAttribute('d', `M-11 ${(-flap * 6).toFixed(1)}Q-5 ${(-3 - flap * 2).toFixed(1)} 0 0Q5 ${(-3 - flap * 2).toFixed(1)} 11 ${(-flap * 6).toFixed(1)}`); b?.setAttribute('transform', `translate(${(1300 - ((c.time * 26 + i * 34) % 1500)).toFixed(1)} ${(96 + i * 15 * (i % 2 ? 1 : -1) + Math.sin(c.time * 0.9 + i) * 7).toFixed(1)})`); });
    if (!p) return;
    castShadow(shadow.current, p, 44);
    // A puff of dust as each foot leaves the ground.
    [p.near, p.far].forEach((l, i) => { if (c.down[i] && !l.planted && pace > 0.5 && !reduced) { c.dust[c.next] = { age: 0, x: 600 + (l.ankle[0] + 6) * SCALE }; c.next = (c.next + 1) % PUFFS; } c.down[i] = l.planted; });
    c.dust.forEach((q, i) => { q.age += dt; q.x -= dx * 0.8; const e = puffs.current[i]; const k = Math.min(1, q.age / 0.55); e?.setAttribute('opacity', q.age > 0.55 ? 0 : (0.5 * (1 - k)).toFixed(2)); if (q.age <= 0.6) { e?.setAttribute('cx', q.x.toFixed(1)); e?.setAttribute('cy', (FEET - 2 - k * 11).toFixed(1)); e?.setAttribute('r', (3 + k * 8).toFixed(1)); } });
  };
  useTicker(svg, step, !reduced);
  useEffect(() => { if (reduced) step(0); });
  const L = (i) => (e) => { layers.current[i] = e; };
  return <svg ref={svg} className="scene" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" role="img" aria-label={label}>
    <rect width="1200" height="420" className="sky" />
    <g className="sun"><g ref={rays} className="rays">{Array.from({ length: 16 }, (_, i) => <path key={i} d="M828 38L812 -190H858L842 38Z" transform={`rotate(${i * 22.5} 835 150)`} />)}</g><circle cx="835" cy="150" r="96" /><path d="M735 172h200M740 190h190M752 208h166M770 226h130" className="bands" /></g>
    <Tile r={sky} dark="clouds">{CLOUDS.map(([x, y, k]) => <path key={x} d={CLOUD} transform={`translate(${x} ${y}) scale(${k})`} />)}</Tile>
    {!reduced && <g className="birds">{[0, 1, 2].map((i) => <path key={i} ref={(e) => { birds.current[i] = e; }} />)}</g>}
    <Tile r={L(0)}><path d={poly(BACK, 330)} className="m1" /><path d={snow} className="snow" /></Tile>
    <Tile r={L(1)}><path d={poly(MID, 340)} className="m2" /></Tile>
    <Tile r={L(2)}><path d="M0 330C130 296 250 318 400 304S690 300 820 316S1100 292 1260 308S1500 318 1600 330V420H0Z" className="m3" />
      {TREES.map((x) => <path key={x} d={`M${x} 332l12 -40l12 40ZM${x + 3} 314l9 -30l9 30Z`} className="tree" />)}</Tile>
    <rect y="352" width="1200" height="68" className="road" />
    <Tile r={L(3)}><g className="sign"><path d="M1056 300v56M1100 300v56" /><rect x="1038" y="282" width="80" height="32" rx="3" /><text x="1078" y="304" textAnchor="middle">OGDEN</text></g>{Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${i * 160 + 20} 397h72l-7 7h-72Z`} className="lane" />)}</Tile>
    <ellipse ref={shadow} cx="604" cy="381" rx="44" ry="5" className="trev-shadow" />
    {Array.from({ length: PUFFS }, (_, i) => <circle key={i} ref={(e) => { puffs.current[i] = e; }} opacity="0" className="puff" />)}
    <g transform={`translate(600 ${FEET - 408 * SCALE}) scale(${SCALE})`}><TrevRig ref={rig} body={body} look={look} /></g>
    <Tile r={L(4)}>{TUFTS.map((x, i) => <path key={x} d={`M${x} 422q-3 -${12 + (i % 3) * 4} -9 -${15 + (i % 3) * 4}q8 4 11 12q1 -10 5 -${19 + (i % 2) * 5}q2 11 1 19q4 -8 11 -10q-6 6 -7 17Z`} className="tuft" />)}</Tile>
  </svg>;
}
