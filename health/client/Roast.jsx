import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { store, stored, useApp } from './state.js';
import { api } from './api.js';
import { pickRoast, roastFacts } from '../shared/roasts.mjs';
import { Button } from './ui.jsx';

/** Alternates between the app's own jokes and a batch written by Claude, so it never waits on the network. */
export function Roast({ onBurn }) {
  const { data, today, prefs } = useApp(); const facts = useMemo(() => roastFacts({ runs: data.runs, days: data.days, race: data.race, today, units: prefs.units }), [data, today, prefs.units]);
  const batch = useRef([]); const fetching = useRef(false); const quiet = useRef(false); const turn = useRef(0);
  const local = useCallback(() => { const told = stored('told', []); const r = pickRoast(facts, told); store('told', [...told, r.id].slice(-400)); return r.text; }, [facts]);
  const [line, setLine] = useState(() => ({ text: local(), n: 0 }));
  const refill = useCallback(async () => {
    if (!data.ai || fetching.current || quiet.current || batch.current.length > 2) return;
    fetching.current = true;
    try { batch.current.push(...(await api('roast', { method: 'POST' })).roasts); } catch { quiet.current = true; } finally { fetching.current = false; }
  }, [data.ai]);
  useEffect(() => { refill(); }, [refill]);
  const next = () => { turn.current += 1; const text = turn.current % 3 && batch.current.length ? batch.current.shift() : local(); setLine((l) => ({ text, n: l.n + 1 })); onBurn(); refill(); };
  return <section className="roast" aria-label="The roast"><p aria-live="polite" className={line.text.length > 130 ? 'long' : ''}><span key={line.n}>{line.text}</span></p><Button kind="primary" icon="fire" onClick={next}>Roast me again</Button></section>;
}
