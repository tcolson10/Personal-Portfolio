import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import './app.css';
import { api } from './api.js';
import { AppContext, useDerived } from './state.js';
import { MotionContext, useMedia } from './motion.js';
import { Journey, ago } from './Journey.jsx';
import { Runs } from './Runs.jsx';
import { RunDetail } from './RunDetail.jsx';
import { Plan } from './Plan.jsx';
import { Body } from './Body.jsx';
import { Settings } from './Settings.jsx';
import { AddDialog } from './Add.jsx';
import { Button, Icon } from './ui.jsx';

const NAV = [['/', 'journey', 'Journey'], ['/runs', 'runs', 'Runs'], ['/plan', 'plan', 'Race plan'], ['/body', 'body', 'Body'], ['/settings', 'settings', 'Settings']];
const here = () => window.location.pathname.replace(/^\/health/, '').replace(/\/$/, '') || '/';

function App() {
  const [data, setData] = useState(null); const [error, setError] = useState(''); const [path, setPath] = useState(here()); const [ui, setUiAll] = useState({}); const [add, setAdd] = useState(null); const [note, setNote] = useState(null); const [syncing, setSyncing] = useState(false); const [party, setParty] = useState(null); const scroll = useRef({}); const main = useRef(null);
  const d = useDerived(data); const osReduced = useMedia('(prefers-reduced-motion: reduce)'); const reduced = osReduced || data?.prefs.motion === 'reduced';
  const reload = useCallback(async () => { try { setData(await api('dashboard')); setError(''); } catch (e) { setError(e.message); } }, []);
  useEffect(() => { reload(); const back = () => setPath(here()); window.addEventListener('popstate', back); const wake = () => { if (!document.hidden) reload(); }; document.addEventListener('visibilitychange', wake); return () => { window.removeEventListener('popstate', back); document.removeEventListener('visibilitychange', wake); }; }, [reload]);
  const go = useCallback((to) => { scroll.current[here()] = window.scrollY; if (to !== here()) window.history.pushState(null, '', `/health${to === '/' ? '' : to}`); setPath(to); }, []);
  useEffect(() => { window.scrollTo(0, /^\/runs\/./.test(path) ? 0 : scroll.current[path] || 0); const n = NAV.find(([p]) => p !== '/' && path.startsWith(p)); document.title = n ? `${n[2]}, Trev’s Health` : 'Trev’s Health'; }, [path]);
  useEffect(() => { if (data) document.documentElement.dataset.theme = data.prefs.theme; }, [data?.prefs.theme]);
  useEffect(() => { document.documentElement.toggleAttribute('data-reduced', reduced); }, [reduced]);
  const toast = useCallback((text, undo) => setNote({ text, undo, id: Math.random() }), []);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(null), note.undo ? 9000 : 4500); return () => clearTimeout(t); }, [note]);
  const savePrefs = useCallback(async (p) => { const before = data; setData((x) => ({ ...x, prefs: { ...x.prefs, ...p, avatar: { ...x.prefs.avatar, ...p.avatar }, reference: { ...x.prefs.reference, ...p.reference }, sources: { ...x.prefs.sources, ...p.sources } } })); try { const prefs = await api('preferences', { method: 'PUT', body: p }); setData((x) => ({ ...x, prefs })); } catch (e) { setData(before); toast(e.message); } }, [data, toast]);
  const sync = useCallback(async () => { setSyncing(true); try { let r; let turns = 0; do { r = await api('strava/sync', { method: 'POST' }); turns += 1; await reload(); if (r.busy) await new Promise((ok) => setTimeout(ok, 3000)); } while (!r.done && !r.error && turns < 40); toast(r.error ? 'Sync paused. Settings has the details.' : 'Up to date.'); } catch (e) { toast(e.message); } finally { setSyncing(false); } }, [reload, toast]);
  // Milestones already in the history when the app is first opened are recorded quietly.
  useEffect(() => { if (!d || !d.runs.length || data.strava.importing) return; const fresh = d.milestones.filter((m) => !data.celebrated.includes(m.key)); if (!fresh.length) return; const recent = fresh.filter((m) => m.date >= new Date(Date.parse(data.now) - 7 * 864e5).toISOString().slice(0, 10)); if (recent.length && data.celebrated.length) setParty(recent[0]); setData((x) => ({ ...x, celebrated: [...x.celebrated, ...fresh.map((m) => m.key)] })); api('celebrated', { method: 'POST', body: { keys: fresh.map((m) => m.key) } }).catch(() => {}); }, [d, data]);
  const ctx = useMemo(() => ({ data, d, prefs: data?.prefs, go, reload, toast, savePrefs, sync, syncing, ui, setUi: (k, v) => setUiAll((x) => ({ ...x, [k]: v })), openAdd: (tab, item) => setAdd({ tab, item }) }), [data, d, go, reload, toast, savePrefs, sync, syncing, ui]);
  if (!data) return <div className="boot">{error ? <><p role="alert">{error}</p><Button onClick={reload}>Try again</Button></> : <p>Loading Trev’s Health…</p>}</div>;
  const s = data.strava; const run = /^\/runs\/([\w-]+)$/.exec(path); const on = (p) => (p === '/' ? path === '/' : path.startsWith(p)); const chip = { sandbox: 'Sample data', disconnected: 'Strava not connected', reconnect: 'Reconnect Strava' }[s.status] || (syncing || s.importing ? 'Syncing…' : s.error ? `Sync paused, last ${ago(s.lastSuccess, data.now)}` : `Synced ${ago(s.lastSuccess, data.now)}`);
  return <MotionContext.Provider value={reduced}><AppContext.Provider value={ctx}>
    <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current.focus(); }}>Skip to content</a>
    {data.sandbox && <p className="sandbox-bar">Sandbox. Everything here is made up, and changes aren’t kept.</p>}
    <header className="top"><button type="button" className="brand" onClick={() => go('/')} aria-label="Trev’s Health, home"><svg viewBox="0 0 60 32" aria-hidden="true"><path d="M14 0h12L11 32H-1zM31 0h12L28 32H16z" className="b1" /><path d="M48 0h12L45 32H33z" className="b2" /></svg><span>Trev’s Health</span></button>
      <nav aria-label="Main">{NAV.map(([p, icon, name]) => <a key={p} href={`/health${p === '/' ? '' : p}`} aria-current={on(p) ? 'page' : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(p); }}><Icon name={icon} /><span>{name}</span></a>)}</nav>
      <div className="top-end"><button type="button" className={`chip ${s.error || s.status === 'reconnect' ? 'warn' : ''}`} onClick={() => go('/settings')}>{chip}</button><button type="button" className="add-btn" aria-label="Add a run or reading" onClick={() => setAdd({ tab: 'file' })}><Icon name="plus" /></button></div></header>
    <main id="main" ref={main} tabIndex={-1} key={run ? 'run' : path}>{error && <p className="error" role="alert"><Icon name="warn" size={18} />{error} Showing what was loaded earlier.</p>}
      {run ? <RunDetail key={run[1]} id={run[1]} /> : path === '/runs' ? <Runs /> : path === '/plan' ? <Plan /> : path === '/body' ? <Body /> : path === '/settings' ? <Settings /> : <Journey />}</main>
    {add && <AddDialog {...add} onClose={() => setAdd(null)} />}
    {party && <div className="party" role="status"><Ribbons /><p>{party.label}!</p><Button onClick={() => { const id = party.runId; setParty(null); go(`/runs/${id}`); }}>See the run</Button><button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => setParty(null)}><Icon name="close" /></button></div>}
    <div className="toast-area" aria-live="polite">{note && <div className="toast" key={note.id}><span>{note.text}</span>{note.undo && <button type="button" onClick={() => { const f = note.undo; setNote(null); f().catch((e) => toast(e.message)); }}>Undo</button>}</div>}</div>
  </AppContext.Provider></MotionContext.Provider>;
}
const Ribbons = () => <svg className="ribbons" viewBox="0 0 120 40" aria-hidden="true">{[8, 28, 48, 68, 88, 108].map((x, i) => <path key={x} d={`M${x} 0h7l-14 40h-7z`} className={i % 3 === 2 ? 'b2' : 'b1'} />)}</svg>;
createRoot(document.getElementById('app')).render(<App />);
