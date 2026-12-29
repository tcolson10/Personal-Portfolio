import { Fragment, useState } from 'react';
import { useApp } from './state.js';
import * as U from '../shared/units.mjs';
import { fmtDate } from '../shared/dates.mjs';
import { sum, weekly } from '../shared/analytics.mjs';
import { BarChart } from './charts.jsx';
import { Button, Crumb, Link } from './ui.jsx';

const PAGE = 30;
export function Runs() {
  const { data, today, prefs, ui, setUi } = useApp(); const u = prefs.units; const { runs } = data; const [show, setShow] = useState(ui.runs || PAGE);
  if (!runs.length) return <><Crumb /><div className="page-head"><h1>Runs</h1></div><p>No runs yet. They arrive from Strava on their own.</p></>;
  const year = runs.filter((r) => r.date.slice(0, 4) === today.slice(0, 4)); const more = () => { setShow(show + PAGE); setUi('runs', show + PAGE); };
  return <><Crumb />
    <div className="page-head"><h1>Runs</h1><p className="muted">{year.length} this year, {U.fmtDist(sum(year, (r) => r.distance), u, 0)}</p></div>
    <BarChart title="Distance each week" unit={U.distUnit(u)} height={180} head={['Week', 'Distance']} bars={weekly(runs, today, 12).map((w) => ({ label: fmtDate(w.start, { month: 'numeric', day: 'numeric' }), value: U.toDist(w.distance, u), muted: !w.known, current: w.current, tip: `Week of ${fmtDate(w.start)}`, note: `${w.count} ${w.count === 1 ? 'run' : 'runs'}` }))} />
    <div className="run-list">{runs.slice(0, show).map((r, i) => <Fragment key={r.id}>{r.date.slice(0, 7) !== runs[i - 1]?.date.slice(0, 7) && <h2>{fmtDate(r.date, { month: 'long', year: 'numeric' })}</h2>}
      <Link to={`/runs/${r.id}`}><svg viewBox="0 0 48 48" aria-hidden="true">{r.thumb ? <path d={r.thumb} /> : <circle cx="24" cy="24" r="4" />}</svg><span><b>{r.name}</b><small>{fmtDate(r.date, { weekday: 'short', month: 'short', day: 'numeric' })}</small></span><span className="run-num"><b>{U.fmtDist(r.distance, u)}</b><small>{U.fmtPace(r.moving ? r.moving / r.distance : null, u)}</small></span></Link></Fragment>)}</div>
    {show < runs.length && <Button onClick={more}>Show older runs</Button>}</>;
}
