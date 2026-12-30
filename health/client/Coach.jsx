import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { store, stored, useApp } from './state.js';
import { api } from './api.js';
import { CH, CW, drawCoach } from '../shared/coach.mjs';
import { heckle, pickRoast, roastFacts } from '../shared/roasts.mjs';
import { useReduced, useTicker } from './motion.js';
import { Sprite } from './Sprite.jsx';
import { Button } from './ui.jsx';

const POSES = ['rest', 'point', 'peek', 'clip', 'rest', 'palm']; const SPEED = 46;
/** Coach talks: the app's own lines, mixed with batches written by Claude, so he never waits on the network. */
export function Coach({ event, onHit }) {
  const { data, today, prefs } = useApp(); const reduced = useReduced(); const facts = useMemo(() => roastFacts({ runs: data.runs, days: data.days, race: data.race, today, units: prefs.units, guest: data.guest }), [data, today, prefs.units]);
  const batch = useRef([]); const fetching = useRef(false); const quiet = useRef(false); const turn = useRef(0); const box = useRef(null); const said = useRef(0); const heckled = useRef(0);
  const local = useCallback(() => { const told = stored('coach', []); const r = pickRoast(facts, told); store('coach', [...told, r.id].slice(-400)); return r.text; }, [facts]);
  const [line, setLine] = useState(() => ({ text: local(), n: 0 })); const [shown, setShown] = useState(0); const talking = !reduced && shown < line.text.length;
  const refill = useCallback(async () => {
    if (!data.ai || fetching.current || quiet.current || batch.current.length > 2) return; fetching.current = true;
    try { batch.current.push(...(await api('roast', { method: 'POST' })).roasts); } catch { quiet.current = true; } finally { fetching.current = false; }
  }, [data.ai]);
  useEffect(() => { refill(); }, [refill]);
  useTicker(box, (dt) => { said.current += dt * SPEED; const n = Math.min(line.text.length, Math.floor(said.current)); if (n !== shown) setShown(n); if (n === line.text.length && !line.game) onHit(); }, talking);
  const next = () => { if (talking) { said.current = line.text.length; setShown(line.text.length); if (!line.game) onHit(); return; } turn.current += 1; const text = turn.current % 3 && batch.current.length ? batch.current.shift() : local(); said.current = 0; setShown(0); setLine((l) => ({ text, n: l.n + 1 })); if (reduced) onHit(); };
  useEffect(() => { refill(); }, [line, refill]);
  // He watches the game too. He leaves a gap between remarks and never talks over himself, unless it’s an emergency.
  useEffect(() => { if (!event || (!['alien', 'tested', 'chopped', 'bigfoot', 'coach', 'eaten', 'beaten', 'moose', 'moosed', 'raccoon', 'robbed', 'skunk', 'ate', 'outate', 'gotta', 'relief', 'oops', 'ghost', 'outran', 'escaped'].includes(event.kind) && (talking || Date.now() - heckled.current < 7000))) return; heckled.current = Date.now(); said.current = 0; setShown(0); setLine((l) => ({ text: heckle(event.kind, l.text), n: l.n + 1, game: true })); }, [event]); // eslint-disable-line
  const pose = POSES[line.n % POSES.length]; const now = line.text[shown] || '';
  // His mouth follows the letters: open wide on vowels, shut at the stops.
  const mouth = !talking || /[.,?”]/.test(now) ? 0 : /[aeiou]/i.test(now) ? 2 : 1;
  return <section className="coach" ref={box} aria-label="Coach">
    <div className="coach-face"><Sprite w={CW} h={CH} scale={3} fps={8} label="Coach, a big Black man with a thick mustache and aviators, not impressed" draw={(i) => drawCoach({ pose: talking || pose === 'peek' || pose === 'clip' ? pose : 'rest', mouth, frame: i, glint: i % 44 < 14 ? i % 44 : -1 })} /></div>
    <div className="coach-says"><h2>Coach</h2><p className="sr" aria-live="polite">{line.text}</p><p className="line" aria-hidden="true">{reduced ? line.text : <>{line.text.slice(0, shown)}<i>{line.text.slice(shown)}</i></>}</p>
      <Button kind="primary" onClick={next}>Wise words from Coach</Button></div></section>;
}
