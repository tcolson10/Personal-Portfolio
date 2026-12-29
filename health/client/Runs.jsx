import { Fragment, useMemo } from 'react';
import { useApp } from './state.js';
import * as U from '../shared/units.mjs';
import { fmtDate } from '../shared/dates.mjs';
import { records, sum } from '../shared/analytics.mjs';
import { runMonths, sortRuns } from '../shared/history.mjs';
import { BarChart } from './charts.jsx';
import { Crumb, Link, Segmented, Stat } from './ui.jsx';

/** Every run he has, all at once: how far by month, then a wall of the shapes they made. */
export function Runs() {
  const { data, today, prefs, ui, setUi } = useApp(); const u = prefs.units; const { runs } = data; const { year = 'all', sort = 'new' } = ui.runs || {}; const set = (v) => setUi('runs', { year, sort, ...v });
  const medals = useMemo(() => { const m = {}; for (const r of records(runs)) if (r.run) (m[r.run.id] ||= []).push(r.label); return m; }, [runs]); const years = useMemo(() => [...new Set(runs.map((r) => r.date.slice(0, 4)))].sort().reverse(), [runs]);
  if (!runs.length) return <><Crumb /><div className="page-head"><h1>Runs</h1></div><p>{data.guest ? 'No runs to see here.' : 'No runs yet. They arrive from Strava on their own.'}</p></>;
  const mine = year === 'all' ? runs : runs.filter((r) => r.date.startsWith(year)); const list = sortRuns(mine, sort); const far = sum(mine, (r) => r.distance); const time = sum(mine, (r) => r.moving); const climb = sum(mine, (r) => r.climb); const months = runMonths(mine, year === 'all' || year === today.slice(0, 4) ? today : `${year}-12-31`);
  const month = (m, o) => fmtDate(`${m}-01`, o); const jump = (b) => { if (!b.value) return; if (sort !== 'new') set({ sort: 'new' }); requestAnimationFrame(() => document.getElementById(`m-${b.key}`)?.scrollIntoView({ behavior: prefs.motion === 'reduced' ? 'auto' : 'smooth' })); };
  return <><Crumb />
    <div className="page-head"><h1>Runs</h1>{years.length > 1 && <Segmented label="Year" value={year} onChange={(y) => set({ year: y })} options={[['all', 'All'], ...years.map((y) => [y, y])]} />}</div>
    <dl className="stats big tiles"><Stat label="Distance" value={U.fmtDist(far, u, 0)} note={year === 'all' ? `Since ${fmtDate(runs.at(-1).date, { month: 'long', year: 'numeric' })}` : null} /><Stat label="Runs" value={mine.length} note={`${U.fmtDist(far / mine.length, u)} each, on average`} /><Stat label="Time running" value={`${Math.round(time / 3600)} hr`} note={`${U.fmtPace(far ? time / far : null, u)} on average`} /><Stat label="Climbed" value={U.fmtElev(climb, u)} /></dl>
    <BarChart title="Distance each month" unit={U.distUnit(u)} height={190} head={['Month', 'Distance']} onPick={jump} fmt={(v) => v.toFixed(v < 100 ? 1 : 0)} bars={months.map((m) => ({ key: m.month, label: month(m.month, m.month.endsWith('-01') || months.length < 13 ? { month: 'short' } : { month: 'narrow' }) + (m.month.endsWith('-01') && year === 'all' ? ` ’${m.month.slice(2, 4)}` : ''), value: U.toDist(m.distance, u), muted: false, current: m.month === today.slice(0, 7), tip: month(m.month, { month: 'long', year: 'numeric' }), note: `${m.count} ${m.count === 1 ? 'run' : 'runs'}` }))} />
    <div className="wall-head"><p>Tap a run to watch it back.</p><Segmented label="Order" value={sort} onChange={(s) => set({ sort: s })} options={[['new', 'Newest'], ['far', 'Longest'], ['fast', 'Fastest']]} /></div>
    <div className="wall">{list.map((r, i) => { const m = r.date.slice(0, 7); const first = sort === 'new' && m !== list[i - 1]?.date.slice(0, 7); const total = first && months.find((x) => x.month === m);
      return <Fragment key={r.id}>{first && <h2 id={`m-${m}`}>{month(m, { month: 'long', year: 'numeric' })}<small>{U.fmtDist(total?.distance, u, 0)}</small></h2>}
        <Link to={`/runs/${r.id}`} className={medals[r.id] ? 'best' : ''}><svg viewBox="0 0 48 48" aria-hidden="true">{r.thumb ? <path d={r.thumb} /> : <g className="mill"><rect x="10" y="33" width="28" height="4" /><path d="M35 33L31 15h-5" /></g>}</svg>
          <b>{U.fmtDist(r.distance, u)}</b><span>{U.fmtPace(r.moving ? r.moving / r.distance : null, u)}</span><small>{fmtDate(r.date, sort === 'new' ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' })}</small><small className="wall-name">{r.name}</small>{medals[r.id] && <em>Fastest {medals[r.id].join(', ')}</em>}</Link></Fragment>; })}</div></>;
}
