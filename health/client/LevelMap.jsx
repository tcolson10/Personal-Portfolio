import { useEffect, useRef, useState } from 'react';
import * as U from '../shared/units.mjs';
import { daysBetween } from '../shared/dates.mjs';
import { plannedLongRun, rolling } from '../shared/analytics.mjs';
import * as T from '../shared/trev.mjs';
import { drawMap, drawMiniCoach, drawName, mapPoint, MH, MW } from '../shared/world.mjs';
import { useApp } from './state.js';
import { useReduced, useTicker } from './motion.js';
import { paint } from './Sprite.jsx';
import { usePalette } from './World.jsx';
import { Stat } from './ui.jsx';

const PACE = 62;
/** Where he is, where Coach wants him by now, and the finish. The trail is the marathon, start to end. */
export function LevelMap() {
  const { data, today, body, prefs } = useApp(); const u = prefs.units; const { race, runs } = data; const P = usePalette(); const reduced = useReduced(); const ref = useRef(null); const me = useRef(null); const left = daysBetween(today, race.date);
  const month = rolling(runs, today, 28); const long = rolling(runs, today, 56).longest; const want = plannedLongRun(left); const share = Math.min(1, long / race.distance); const ask = want / race.distance; const { belly } = T.build(body.metrics, body.reference);
  const s = useRef({ time: 0, at: 0, frame: -1 }); const [spots, setSpots] = useState(null);
  const put = (at, most = 88) => (e) => { if (e && at) { e.style.left = `${Math.min(most, Math.max(9, at[0]))}%`; e.style.top = `${at[1]}%`; } };
  const step = (dt) => {
    const c = s.current; const el = ref.current; if (!el) return; const scale = el.clientWidth < 600 ? 2 : 3; const w = Math.ceil(el.clientWidth / scale); const h = Math.ceil(el.clientHeight / scale); c.time += dt;
    // He runs up from the start line to where he has got to, then stops and looks at what is left.
    c.at = reduced ? share : Math.min(share, c.at + (dt * PACE) / (w - 52)); const n = Math.floor((c.time * PACE * T.FRAMES) / T.STRIDE); if (n === c.frame && dt) return; c.frame = n; const moving = c.at < share;
    const p = drawMap(w, h, P, c.at, c.time); const [cx, cy] = mapPoint(w, h, ask); p.stamp(drawMiniCoach(Math.floor(c.time * 8)), cx - (share < ask ? 20 : 14), cy - MH + 3, share < ask); const [fx] = mapPoint(w, h, 1); const [, sy] = mapPoint(w, h, 1 - 28 / (w - 52)); const beat = Math.floor(c.time * 8); p.stamp(T.drawRunner(T.SHELBY, { mode: 'cheer', frame: beat, mood: 'smile', blink: beat % 30 < 2 }), fx - 28 - (T.W - T.CX), sy - T.FEET, true); drawName(p, 'SHELBY', fx - 28, sy - T.FEET + 12);
    const [x, y] = mapPoint(w, h, c.at); p.stamp(T.drawTrev({ mode: moving ? 'run' : 'stand', frame: moving ? n : Math.floor(c.time * 5), belly, blink: !moving && n % 50 < 3 }), x - T.CX, y - T.FEET - 1); paint(el, p);
    put([(x / w) * 100, ((y - T.FEET - 8) / h) * 100])(me.current); // The label travels with him.
    const key = `${w}x${h}`; if (c.key !== key) { c.key = key; const pct = (t, dy) => { const [a, b] = mapPoint(w, h, t); return [(a / w) * 100, ((b + dy) / h) * 100]; }; setSpots({ coach: pct(ask, 12), end: pct(1, -40) }); }
  };
  useTicker(ref, step, !reduced); useEffect(() => { s.current.key = null; step(0); }, [share, ask, P, reduced, belly]); // eslint-disable-line
  if (!runs.length) return null; const pace = month.distance ? month.seconds / month.distance : null; const goal = race.goalSeconds / race.distance; const gap = pace ? (pace - goal) * U.metersPer(u) : null; const ahead = long >= want;
  return <section className="section" aria-labelledby="map-h"><h2 id="map-h">Where I am, where I’m going</h2>
    <div className="map"><canvas ref={ref} className="pix" role="img" aria-label={`A mountain trail as long as the marathon. Trev has reached ${U.fmtDist(long, u)}. Coach is waiting at ${U.fmtDist(want, u)}. Shelby is cheering at the finish, ${U.fmtDist(race.distance, u)}.`} />
      <p className="tag mine" ref={me}><b>{U.fmtDist(long, u)}</b> Me</p>{spots && <><p className="tag boss" ref={put(spots.coach)}><b>{U.fmtDist(want, u)}</b> Coach’s mark</p><p className="tag end" ref={put(spots.end, 94)}><b>{U.fmtDist(race.distance, u)}</b></p></>}</div>
    <dl className="stats"><Stat label="Longest run in 8 weeks" value={U.fmtDist(long, u)} note={ahead ? 'Past Coach’s mark, for now' : `${U.fmtDist(want - long, u)} short of Coach’s mark`} /><Stat label="Average pace, last 4 weeks" value={U.fmtPace(pace, u)} note={gap == null ? `Need ${U.fmtPace(goal, u)}` : gap > 0.5 ? `Need ${U.fmtPace(goal, u)}, so ${U.fmtDuration(gap)} to find` : `Need ${U.fmtPace(goal, u)}. Got it, at this distance`} /><Stat label="Still to climb" value={U.fmtDist(Math.max(0, race.distance - long), u)} note={left > 0 ? `In ${left} days` : null} /></dl>
    <p className="muted">Coach’s mark is the long run a typical first-marathon plan has you at by now.</p></section>;
}
