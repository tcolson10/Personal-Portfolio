import { useEffect, useMemo, useRef, useState } from 'react';
import * as T from '../shared/trev.mjs';
import * as G from '../shared/game.mjs';
import { wolfNight } from '../shared/moon.mjs';
import { records } from '../shared/analytics.mjs';
import * as U from '../shared/units.mjs';
import { buildWorld, DAY, NIGHT } from '../shared/world.mjs';
import { store, stored, useApp } from './state.js';
import { useMedia, useReduced, useTicker } from './motion.js';
import { paint } from './Sprite.jsx';

const LEGEND = [['slow', 'Slower', '←'], ['fast', 'Faster', '→'], ['jump', 'Jump', '↑'], ['punch', 'Punch', 'Space']];
/** Who ended it. */
const OVER = { over: 'Don’t mess with Bigfoot.', moose: 'Never punch a moose.', aliens: 'You belong to science now.' };
const KEYS = { ArrowLeft: 'slow', ArrowRight: 'fast', ArrowUp: 'jump', ' ': 'punch' };
export const usePalette = () => (useMedia('(prefers-color-scheme: dark)') ? NIGHT : DAY);

/** Real full moon nights only. Adding ?fullmoon to the address is for people who can't wait. */
function useWolf() { const look = () => wolfNight(Date.now()) || new URLSearchParams(window.location.search).has('fullmoon'); const [on, setOn] = useState(look); useEffect(() => { const id = setInterval(() => setOn(look()), 60000); return () => clearInterval(id); }, []); return on; }

/** The game. Click it, then use the keys; or use the buttons under it. `hit` counts the times Coach has landed one. */
export function World({ hit = 0, done = false, onEvent, children }) {
  const { body, data, prefs } = useApp(); const reduced = useReduced(); const wolf = useWolf(); const own = usePalette(); const P = wolf ? NIGHT : own; const k5 = useMemo(() => records(data.runs).find((r) => r.key === 'k5'), [data.runs]); const world = useMemo(() => buildWorld(P), [P]); const { belly, muscle, cut } = T.build(body.metrics); const live = !reduced && !done;
  const ref = useRef(null); const field = useRef(null); const g = useRef(null); const hits = useRef(hit); const turn = useRef(null); if (!g.current) { g.current = G.newGame(); const was = stored('turn', null); if (was !== null) g.current.turn = Number(was) || 0; } const [score, setScore] = useState({ snack: 0, punch: 0 }); const [scene, setScene] = useState(null); const [playing, setPlaying] = useState(false);
  const step = (dt) => {
    const el = ref.current; if (!el) return; const c = g.current; const scale = el.clientHeight < 340 ? 2 : el.clientWidth < 600 ? 3 : 4; const w = Math.ceil(el.clientWidth / scale); const h = Math.ceil(el.clientHeight / scale); if (hit !== hits.current) { hits.current = hit; c.sad = 2.4; } c.wolf = wolf; c.ghost = k5?.run ? `${U.fmtPace(k5.seconds / k5.meters, prefs.units, false)} PACE` : data.guest ? 'FAST TREV' : null;
    G.tick(c, dt, w, { done, still: reduced }); for (const e of c.events.splice(0)) { if (e === 'snack' || e === 'punch') setScore((s) => ({ ...s, [e]: s[e] + 1 })); if (e === 'restart') setScore({ snack: 0, punch: 0 }); else if (c.played) onEvent?.(e); }
    if (c.turn !== turn.current) { turn.current = c.turn; store('turn', c.turn); }
    const now = c.scene?.by || c.scene?.kind || null; if (now !== scene) setScene(now); if (c.played !== playing) setPlaying(c.played); paint(el, G.drawGame(c, world, w, h, { done, belly, muscle, cut }));
  };
  useTicker(ref, step, !reduced); useEffect(() => { step(0); });
  useEffect(() => { const stop = () => G.letGo(g.current); window.addEventListener('blur', stop); return () => window.removeEventListener('blur', stop); }, []);
  const act = (what, on = true) => { const c = g.current; if (what === 'jump') { if (on) G.jump(c); } else if (what === 'punch') { if (on) G.punch(c); } else G.hold(c, what, on); };
  const key = (on) => (e) => { const what = KEYS[e.key]; if (!what || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); if (!e.repeat) act(what, on); };
  const press = (what) => ({
    // The mouse leaves the keyboard with the game, so the keys go on working after a button is clicked.
    onMouseDown: (e) => e.preventDefault(), onPointerDown: (e) => { if (e.button) return; field.current.focus({ preventScroll: true }); e.currentTarget.setPointerCapture?.(e.pointerId); act(what); }, onPointerUp: () => act(what, false), onPointerCancel: () => act(what, false), onLostPointerCapture: () => act(what, false), onContextMenu: (e) => e.preventDefault(),
    onClick: (e) => { if (!e.detail) { act(what); setTimeout(() => act(what, false), 700); } },
  });
  const { snack, punch } = score;
  return <div className="game">
    <section className={`poster${['space', 'lab', 'chop', 'cave', 'escape', 'contest'].includes(scene) || OVER[scene] ? ' elsewhere' : ''}${playing ? ' playing' : ''}`}><canvas ref={ref} className="pix world" role="img" aria-label="Pixel-art Trev, with messy brown waves, a black headband, a mustache, a black cutoff and green shorts, running toward Ogden past friends named Lexi, Cody and Colsbag. Now and then an alien, Bigfoot or Coach steps out of the woods." />
      {live && <div ref={field} className="arcade" tabIndex={0} role="application" aria-label="Running game. Left and right arrows change speed, up jumps, space punches." onPointerDown={(e) => { if (!e.button) act('jump'); }} onKeyDown={key(true)} onKeyUp={key(false)} onBlur={() => G.letGo(g.current)} />}
      {children}
      {OVER[scene] && <div className="over" role="alert"><b>Game over</b><p>{OVER[scene]}</p><small>Press space or tap to run again</small></div>}
      {snack + punch > 0 && <p className="eaten" role="status">{snack > 0 && <span className="snacked"><b key={`s${snack}`}>{snack}</b> {snack === 1 ? 'snack' : 'snacks'} caught</span>}{punch > 0 && <span className="punched"><b key={`p${punch}`}>{punch}</b> {punch === 1 ? 'friend' : 'friends'} flattened</span>}</p>}
    </section>
    {live && <div className="pad" role="group" aria-label="Game controls">{LEGEND.map(([what, name, k]) => <button type="button" key={what} className={what} aria-label={name} {...press(what)}><span>{name}</span><kbd aria-hidden="true">{k}</kbd></button>)}</div>}
  </div>;
}
