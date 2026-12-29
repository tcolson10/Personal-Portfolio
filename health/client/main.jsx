import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/jersey-10/latin-400.css';
import './app.css';
import { api } from './api.js';
import { AppContext, cartoon, store, stored } from './state.js';
import { MotionContext, useMedia } from './motion.js';
import { localDate } from '../shared/dates.mjs';
import { DEFAULT_RACE } from '../shared/defaults.mjs';
import { Home } from './Home.jsx';
import { Runs } from './Runs.jsx';
import { RunDetail } from './RunDetail.jsx';
import { Body } from './Body.jsx';
import { Settings } from './Settings.jsx';
import { Button, ErrorNote, Icon, Link } from './ui.jsx';
import { Confetti } from './Confetti.jsx';

const GUEST = Boolean(document.querySelector('meta[name="trev-guest"]'));
/** If the numbers can't be reached, visitors still get the game. */
const guestData = () => ({ guest: true, now: new Date().toISOString(), sandbox: false, race: DEFAULT_RACE, ai: false, strava: { status: 'guest' }, phone: {}, runs: [], outline: null, days: {} });
const here = () => window.location.pathname.replace(/^\/health/, '').replace(/\/$/, '') || '/';
const TITLES = { '/runs': 'Runs', '/body': 'Body', '/settings': 'Settings' };

function App() {
  const [data, setData] = useState(null); const [error, setError] = useState(''); const [path, setPath] = useState(here()); const [ui, setUiAll] = useState({}); const [note, setNote] = useState(null); const [syncing, setSyncing] = useState(false); const [party, setParty] = useState(null); const scroll = useRef({}); const main = useRef(null); const checked = useRef(0); const reading = useRef(0);
  const [prefs, setPrefsAll] = useState(() => ({ units: 'imperial', motion: 'full', ...stored('prefs', {}) })); const osReduced = useMedia('(prefers-reduced-motion: reduce)'); const reduced = osReduced || prefs.motion === 'reduced';
  const setPrefs = useCallback((p) => setPrefsAll((x) => { const n = { ...x, ...p }; store('prefs', n); return n; }), []);
  const reload = useCallback(async () => { try { setData(await api(GUEST ? 'open/home' : 'home')); setError(''); } catch (e) { if (GUEST) setData((was) => was || guestData()); else setError(e.message); } }, []);
  const toast = useCallback((text) => setNote({ text, id: Math.random() }), []);
  const go = useCallback((to) => { scroll.current[here()] = window.scrollY; if (to !== here()) window.history.pushState(null, '', `/health${to === '/' ? '' : to}`); setPath(to); }, []);
  const sync = useCallback(async (loud) => { setSyncing(true); try { const r = await api('strava/sync', { method: 'POST' }); await reload(); if (loud) toast(r.error ? 'Strava didn’t answer. It tries again on its own.' : 'Up to date.'); } catch (e) { if (loud) toast(e.message); } finally { setSyncing(false); } }, [reload, toast]);
  useEffect(() => { reload(); const back = () => setPath(here()); const wake = () => { if (!document.hidden) reload(); }; window.addEventListener('popstate', back); document.addEventListener('visibilitychange', wake); return () => { window.removeEventListener('popstate', back); document.removeEventListener('visibilitychange', wake); }; }, [reload]);
  // Opening the page is enough to bring in new runs. No button needed.
  useEffect(() => { const s = data?.strava; if (!s || !['connected', 'limited'].includes(s.status) || Date.now() - checked.current < 600000) return; if (s.stale || !s.syncedAt || Date.parse(data.now) - s.syncedAt > 1200000) { checked.current = Date.now(); sync(false); } }, [data, sync]);
  // Fastest times come out of old runs a few at a time, so Strava's limits hold. It stops when it is told to and picks up later.
  useEffect(() => { const s = data?.strava; if (!s?.unread || syncing || s.status === 'sandbox' || reading.current > Date.now()) return; reading.current = Date.now() + 900000; api('strava/bests', { method: 'POST' }).then((r) => { if (!r.error) reading.current = 0; return reload(); }).catch(() => {}); }, [data, syncing, reload]);
  useEffect(() => { window.scrollTo(0, /^\/runs\/./.test(path) ? 0 : scroll.current[path] || 0); document.title = TITLES[path] ? `${TITLES[path]}, Trev’s Health` : 'Trev’s Health'; }, [path]);
  useEffect(() => { document.documentElement.toggleAttribute('data-reduced', reduced); }, [reduced]);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(null), 4500); return () => clearTimeout(t); }, [note]);
  // A new longest run gets confetti, once. The first visit only takes note of the record.
  useEffect(() => { if (!data?.runs.length || data.guest) return; const top = data.runs.reduce((m, r) => (r.distance > m.distance ? r : m)); const was = stored('longest', null); if (was === null || top.distance > was) store('longest', top.distance); if (was !== null && top.distance > was && top.id === data.runs[0].id) setParty(top); }, [data]);
  const ctx = useMemo(() => { if (!data) return null; const today = localDate(data.now); return { data, today, body: cartoon(data.days, today), prefs, setPrefs, go, reload, toast, sync, syncing, ui, setUi: (k, v) => setUiAll((x) => ({ ...x, [k]: v })) }; }, [data, prefs, setPrefs, go, reload, toast, sync, syncing, ui]);
  if (!data) return <div className="boot">{error ? <><p role="alert">{error}</p><Button onClick={reload}>Try again</Button></> : <><Logo /><p>Loading Trev’s Health…</p></>}</div>;
  const run = /^\/runs\/([\w-]+)$/.exec(path);
  return <MotionContext.Provider value={reduced}><AppContext.Provider value={ctx}>
    <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current.focus(); }}>Skip to content</a>
    {data.sandbox && <p className="sandbox-bar">Preview. Everything here is made up.</p>}
    <header className="top"><Link to="/" className="brand" aria-label="Trev’s Health, home"><Logo /><span>Trev’s Health</span></Link>{data.strava.status === 'reconnect' && <Link to="/settings" className="chip">Reconnect Strava</Link>}{!GUEST && <Link to="/settings" className="icon-btn" aria-label="Settings"><Icon name="gear" /></Link>}</header>
    <main id="main" ref={main} tabIndex={-1} key={path}><ErrorNote>{error}</ErrorNote>{run ? <RunDetail id={run[1]} /> : path === '/runs' ? <Runs /> : path === '/body' ? <Body /> : path === '/settings' && !GUEST ? <Settings /> : <Home />}</main>
    {party && <><Confetti /><div className="party" role="status"><p>Longest run ever!</p><Button onClick={() => { setParty(null); go(`/runs/${party.id}`); }}>See it</Button><button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => setParty(null)}><Icon name="close" /></button></div></>}
    <div className="toast-area" aria-live="polite">{note && <div className="toast" key={note.id}>{note.text}</div>}</div>
  </AppContext.Provider></MotionContext.Provider>;
}
const Logo = () => <img className="logo" src="/health-assets/logo.svg" alt="" width="44" height="44" />;
createRoot(document.getElementById('app')).render(<App />);
