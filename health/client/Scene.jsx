import { useEffect, useMemo, useRef } from 'react';
import { bodyShape } from '../shared/avatar.mjs';
import { CYCLE_DISTANCE, TrevRig } from './Trev.jsx';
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

export function Scene({ metrics, reference, look, running = true, stride = 1, label }) {
  const reduced = useReduced(); const svg = useRef(null); const rig = useRef(null); const layers = [useRef(null), useRef(null), useRef(null), useRef(null)];
  const s = useRef({ x: 0, phase: 0.12, time: 0 }); const body = useMemo(() => bodyShape(metrics, reference), [metrics, reference]);
  const SCALE = 0.72;
  const step = (dt) => {
    const c = s.current; c.time += dt;
    if (running) { const dp = dt * 1.38 * stride; c.phase = (c.phase + dp) % 1; c.x += dp * CYCLE_DISTANCE * SCALE; }
    rig.current?.apply(running ? 'jog' : 'flex', c.phase, c.time);
    [0.03, 0.1, 0.36, 1].forEach((f, i) => layers[i].current?.setAttribute('transform', `translate(${(-(c.x * f) % W).toFixed(2)} 0)`));
  };
  useTicker(svg, step, !reduced);
  useEffect(() => { if (reduced) step(0); });
  return <svg ref={svg} className="scene" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" role="img" aria-label={label}>
    <rect width="1200" height="420" className="sky" />
    <g className="sun"><circle cx="835" cy="150" r="96" /><path d="M735 172h200M740 190h190M752 208h166M770 226h130" /></g>
    <Tile r={layers[0]}><path d={poly(BACK, 330)} className="m1" /><path d={snow} className="snow" /></Tile>
    <Tile r={layers[1]}><path d={poly(MID, 340)} className="m2" /></Tile>
    <Tile r={layers[2]}><path d="M0 330C130 296 250 318 400 304S690 300 820 316S1100 292 1260 308S1500 318 1600 330V420H0Z" className="m3" />
      {TREES.map((x) => <path key={x} d={`M${x} 332l12 -40l12 40ZM${x + 3} 314l9 -30l9 30Z`} className="tree" />)}</Tile>
    <rect y="352" width="1200" height="68" className="road" />
    <Tile r={layers[3]}>{Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${i * 160 + 20} 397h72l-7 7h-72Z`} className="lane" />)}</Tile>
    <ellipse cx="604" cy="381" rx="44" ry="5" className="trev-shadow" />
    <g transform={`translate(600 ${380 - 408 * SCALE}) scale(${SCALE})`}><TrevRig ref={rig} body={body} look={look} /></g>
  </svg>;
}
