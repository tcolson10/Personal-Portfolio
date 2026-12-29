import { useMemo, useState } from 'react';
import { useApp, sourceName, KIND } from './state.js';
import { api } from './api.js';
import * as U from '../shared/units.mjs';
import { addDays, fmtDate, weekStart } from '../shared/dates.mjs';
import * as A from '../shared/analytics.mjs';
import { BarChart, TrendChart } from './charts.jsx';
import { Button, ErrorNote, Field, Section, Segmented, Stat, useAction } from './ui.jsx';

const PAGE = 25;
const INITIAL = { q: '', kind: '', from: '', to: '', min: '', max: '', sort: 'newest', page: 1, view: 'log' };
export function Runs() {
  const { data, d, prefs, openAdd, ui, setUi } = useApp(); const u = prefs.units; const f = { ...INITIAL, ...ui.runs }; const set = (x) => setUi('runs', { ...f, page: 1, ...x }); const [filters, showFilters] = useState(Boolean(f.kind || f.from || f.to || f.min || f.max));
  const list = useMemo(() => {
    const q = f.q.trim().toLowerCase(); const mn = Number(f.min) * U.metersPer(u) || 0; const mx = Number(f.max) * U.metersPer(u) || Infinity; const pace = (r) => (r.moving ? r.moving / r.distance : Infinity);
    return d.runs.filter((r) => (!q || `${r.name} ${r.note}`.toLowerCase().includes(q)) && (!f.kind || r.kind === f.kind || r.sportType === f.kind) && (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to) && r.distance >= mn && r.distance <= mx)
      .sort({ newest: (a, b) => (a.start < b.start ? 1 : -1), fastest: (a, b) => pace(a) - pace(b), longest: (a, b) => b.distance - a.distance }[f.sort]);
  }, [d.runs, f.q, f.kind, f.from, f.to, f.min, f.max, f.sort, u]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE)); const page = Math.min(f.page, pages); const total = A.sum(list, (r) => r.distance);
  return <><div className="page-head"><h1>Runs</h1><Button kind="primary" icon="plus" onClick={() => openAdd('file')}>Add a run</Button></div>
    {data.review.length > 0 && <Review />}
    <Segmented label="View" value={f.view} onChange={(view) => set({ view })} options={[['log', 'Log'], ['trends', 'Trends'], ['calendar', 'Calendar'], ['records', 'Records']]} />
    {f.view === 'log' && <Section title={list.length === d.runs.length ? `${list.length} ${list.length === 1 ? 'run' : 'runs'}` : `${list.length} of ${d.runs.length} runs`} aside={<span className="muted">{U.fmtDist(total, u, 0)} total</span>}>
      <div className="filters"><Field label="Search names and notes" type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} /><Field label="Sort" value={f.sort} onChange={(e) => set({ sort: e.target.value })} options={[['newest', 'Newest'], ['fastest', 'Fastest pace'], ['longest', 'Longest']]} /><Button aria-expanded={filters} onClick={() => showFilters(!filters)}>{filters ? 'Hide filters' : 'Filters'}</Button></div>
      {filters && <div className="filters more"><Field label="Type" value={f.kind} onChange={(e) => set({ kind: e.target.value })} options={[['', 'All types'], ...Object.entries(KIND), ['TrailRun', 'Trail'], ['Treadmill', 'Treadmill'], ['VirtualRun', 'Virtual']]} /><Field label="From" type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} /><Field label="To" type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} /><Field label="Shortest" type="number" min="0" inputMode="decimal" suffix={U.distUnit(u)} value={f.min} onChange={(e) => set({ min: e.target.value })} /><Field label="Longest" type="number" min="0" inputMode="decimal" suffix={U.distUnit(u)} value={f.max} onChange={(e) => set({ max: e.target.value })} /><Button kind="quiet" onClick={() => setUi('runs', { ...INITIAL })}>Clear</Button></div>}
      {list.length ? <ul className="run-list">{list.slice((page - 1) * PAGE, page * PAGE).map((r) => <RunRow key={r.id} r={r} />)}</ul> : <div className="empty"><p>{d.runs.length ? 'No runs match these filters.' : 'No runs yet. Add one from a file or by hand, or connect Strava in Settings.'}</p></div>}
      {pages > 1 && <nav className="pager" aria-label="Pages"><Button icon="back" disabled={page === 1} onClick={() => set({ page: page - 1 })}>Newer</Button><span>Page {page} of {pages}</span><Button disabled={page === pages} onClick={() => set({ page: page + 1 })}>Older</Button></nav>}
    </Section>}
    {f.view === 'trends' && <Trends />}{f.view === 'calendar' && <Calendar />}{f.view === 'records' && <Records />}</>;
}
export function RunRow({ r }) {
  const { go, prefs, d } = useApp(); const u = prefs.units;
  return <li><button type="button" onClick={() => go(`/runs/${r.id}`)}><time dateTime={r.date}><b>{fmtDate(r.date, { day: 'numeric' })}</b>{fmtDate(r.date, r.date.slice(0, 4) === d.today.slice(0, 4) ? { month: 'short' } : { month: 'short', year: 'numeric' })}</time><span className="run-name"><b>{r.name || 'Run'}</b><small>{[r.kind && KIND[r.kind], r.sportType === 'TrailRun' && 'Trail', r.indoor && 'Indoor', sourceName(r.source)].filter(Boolean).join(', ')}</small></span><span className="run-num"><b>{U.fmtDist(r.distance, u, 2)}</b><small>{U.fmtPace(r.moving ? r.moving / r.distance : null, u)}</small></span><span className="run-time">{U.fmtDuration(r.moving ?? r.elapsed)}</span></button></li>;
}
function Trends() {
  const { d, data, prefs } = useApp(); const u = prefs.units; const mo = A.monthly(d.runs, d.today, 12); const first = d.runs.at(-1)?.date; const longs = A.weekly(d.runs, d.today, 26).filter((w) => w.longest); const D = (iso) => Date.parse(iso) / 86400000;
  const r7 = A.rolling(d.runs, d.today, 7); const r28 = A.rolling(d.runs, d.today, 28); const goal = data.goals.weekly_distance?.value; const n = (v) => v.toFixed(1);
  return <><dl className="stats big card"><Stat label="Last 7 days" value={U.fmtDist(r7.distance, u)} note={`${r7.count} runs, ${U.fmtDuration(r7.seconds)}`} /><Stat label="Last 28 days" value={U.fmtDist(r28.distance, u)} note={`${r28.count} runs`} /><Stat label="This week, from Monday" value={U.fmtDist(A.weekly(d.runs, d.today, 1)[0].distance, u)} note={goal ? `Goal ${U.fmtDist(goal, u, 0)}` : 'No weekly goal set'} /></dl>
    <Section title="By month"><BarChart unit={U.distUnit(u)} head={['Month', 'Distance']} bars={mo.map((m) => ({ label: fmtDate(`${m.month}-15`, { month: 'short' }), value: U.toDist(m.distance, u), muted: !first || m.month < first.slice(0, 7), current: m.month === d.today.slice(0, 7), tip: fmtDate(`${m.month}-15`, { month: 'long', year: 'numeric' }), note: `${m.count} runs` }))} summary="A dash marks months before your first recorded run." /></Section>
    <Section title="Longest run each week">{longs.length ? <TrendChart title="Weekly long run" names={['Longest run']} unit={U.distUnit(u)} fmt={n} points={longs.map((w) => ({ x: D(w.start), y: U.toDist(w.longest, u), label: `Week of ${fmtDate(w.start)}` }))} xLabels={longs.filter((_, i) => i % Math.ceil(longs.length / 5) === 0).map((w) => ({ x: D(w.start), text: fmtDate(w.start) }))} summary="Weeks without a run are skipped." /> : <p className="empty">No runs in the last 26 weeks.</p>}</Section></>;
}
function Calendar() {
  const { d, prefs, go, ui, setUi } = useApp(); const u = prefs.units; const month = ui.month || d.today.slice(0, 7); const start = weekStart(`${month}-01`); const by = new Map(); for (const r of d.runs) by.set(r.date, [...(by.get(r.date) || []), r]);
  const move = (n) => { const x = new Date(`${month}-15T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + n); setUi('month', x.toISOString().slice(0, 7)); }; const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (__, i) => addDays(start, w * 7 + i))).filter((w) => w.some((x) => x.startsWith(month)));
  return <Section title={fmtDate(`${month}-15`, { month: 'long', year: 'numeric' })} aside={<div className="row tight"><Button icon="back" aria-label="Previous month" onClick={() => move(-1)} /><Button icon="next" aria-label="Next month" disabled={month >= d.today.slice(0, 7)} onClick={() => move(1)} /></div>}>
    <table className="cal"><thead><tr>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead><tbody>{weeks.map((w) => <tr key={w[0]}>{w.map((x) => { const rs = by.get(x) || []; return <td key={x} className={`${x.startsWith(month) ? '' : 'out'} ${x === d.today ? 'today' : ''}`}><span>{Number(x.slice(8))}</span>{rs.map((r) => <button key={r.id} type="button" onClick={() => go(`/runs/${r.id}`)} aria-label={`${r.name || 'Run'}, ${U.fmtDist(r.distance, u)}`}>{U.toDist(r.distance, u).toFixed(1)}</button>)}</td>; })}</tr>)}</tbody></table></Section>;
}
function Records() {
  const { d, prefs, go } = useApp(); const u = prefs.units; const rec = A.activityRecords(d.runs); const long = [...d.runs].sort((a, b) => b.distance - a.distance)[0];
  return <Section title="Whole-run records"><p className="muted">The fastest complete runs close to each distance, by moving time. These aren’t measured best efforts inside longer runs; when a source supplies those, they appear on the run itself.</p>{rec.length || long ? <ul className="run-list records">{long && <li><button type="button" onClick={() => go(`/runs/${long.id}`)}><b>Longest</b><span>{U.fmtDist(long.distance, u, 2)}</span><small>{fmtDate(long.date, { month: 'short', day: 'numeric', year: 'numeric' })}</small></button></li>}{rec.map((r) => <li key={r.label}><button type="button" onClick={() => go(`/runs/${r.run.id}`)}><b>{r.label}</b><span>{U.fmtDuration(r.seconds)} for {U.fmtDist(r.run.distance, u, 2)}</span><small>{fmtDate(r.run.date, { month: 'short', day: 'numeric', year: 'numeric' })}</small></button></li>)}</ul> : <p className="empty">Records appear once there are runs near a standard distance.</p>}</Section>;
}
function Review() {
  const { data, prefs, reload } = useApp(); const { busy, error, run } = useAction(); const u = prefs.units; const p = data.review[0]; const [a, b] = [p.a, p.b].map((id) => data.runs.find((r) => r.id === id));
  const decide = (decision) => run(async () => { await api('runs/pair', { method: 'POST', body: { a: a.id, b: b.id, decision } }); await reload(); });
  return <section className="notice"><h2>Are these the same run?</h2><p>They overlap in time but don’t match closely. Until you decide, both count.</p><div className="pair">{[a, b].map((r) => <div key={r.id}><b>{r.name || 'Run'}</b><span>{fmtDate(r.date)} at {r.time.slice(0, 5)}</span><span>{U.fmtDist(r.distance, u, 2)} in {U.fmtDuration(r.moving ?? r.elapsed)}</span><small>{sourceName(r.source)}</small></div>)}</div><ErrorNote>{error}</ErrorNote><div className="row"><Button kind="primary" busy={busy} onClick={() => decide('same')}>Same run</Button><Button busy={busy} onClick={() => decide('different')}>Two runs</Button></div></section>;
}
