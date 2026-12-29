import { useState } from 'react';
import { ago, dayName, useApp } from './state.js';
import * as U from '../shared/units.mjs';
import { daysBetween, fmtDate } from '../shared/dates.mjs';
import { LOOK } from '../shared/defaults.mjs';
import { rolling } from '../shared/analytics.mjs';
import { Scene } from './Scene.jsx';
import { Trev } from './Trev.jsx';
import { useReduced } from './motion.js';
import { RouteDrawing } from './RouteDrawing.jsx';
import { Roast } from './Roast.jsx';
import { CountTo, Icon, Link, Stat } from './ui.jsx';

export function Home() {
  const { data, today, body, prefs } = useApp(); const { race } = data; const u = prefs.units; const left = daysBetween(today, race.date); const reduced = useReduced(); const [cheers, setCheers] = useState(0); const [burns, setBurns] = useState(0);
  return <>
    <section className="poster">
      <Scene metrics={body.metrics} reference={body.reference} look={LOOK} running={left >= 0} cheers={cheers} burns={burns} label="Trev jogging past a stylized Wasatch mountain range" />
      <div className="poster-copy"><p className="poster-date">{fmtDate(race.date, { month: 'long', day: 'numeric', year: 'numeric' })}</p><h1>{race.name}</h1>
        <p className="count">{left > 0 ? <><strong><CountTo value={left} from={left + 40} /></strong><span>{left === 1 ? 'day' : 'days'} to go</span></> : <strong>{left ? 'Done' : 'Go'}</strong>}</p></div>
      {!reduced && <button type="button" className="poster-trev" aria-label="Cheer Trev on" onClick={() => setCheers((n) => n + 1)} />}
      <div className="poster-goal"><small>Goal</small><b>{U.fmtDuration(race.goalSeconds)}</b><span>{U.fmtPace(race.goalSeconds / race.distance, u)}</span></div>
    </section>
    <Roast onBurn={() => setBurns((n) => n + 1)} />
    <div className="pair"><Did /><Look /></div>
    <Footer />
  </>;
}
function Did() {
  const { data, today, prefs } = useApp(); const u = prefs.units; const run = data.runs[0]; const week = rolling(data.runs, today, 7);
  if (!run) return <section className="panel"><h2>What I did</h2><p>{data.strava.status === 'disconnected' ? <>Nothing yet. <Link to="/settings">Connect Strava</Link> and the evidence shows up here.</> : 'No runs on Strava yet. None. Zero.'}</p></section>;
  return <Link to="/runs" className="panel"><h2>What I did<Icon name="next" /></h2>
    <div className="panel-art">{data.outline ? <RouteDrawing track={data.outline} /> : <p>{run.indoor ? 'Treadmill. The route is a dot.' : 'No route recorded'}</p>}</div>
    <p className="panel-line"><b>{U.fmtDist(run.distance, u)}</b> at {U.fmtPace(run.moving ? run.moving / run.distance : null, u)}<small>{dayName(run.date, today)}, {run.name}</small></p>
    <dl className="stats"><Stat label="Last 7 days" value={U.fmtDist(week.distance, u)} /><Stat label="Longest in 8 weeks" value={U.fmtDist(rolling(data.runs, today, 56).longest, u)} /></dl></Link>;
}
export function changeText(kg, u) { const v = U.toMass(kg, u); return Math.abs(v) < 0.1 ? 'Same as a month ago' : `${v < 0 ? 'Down' : 'Up'} ${Math.abs(v).toFixed(1)} ${U.massUnit(u)} in a month`; }
function Look() {
  const { data, today, body, prefs } = useApp(); const u = prefs.units; const b = body.now;
  if (!Object.keys(data.days).length) return <section className="panel"><h2>What I look like</h2><p>Unknown. <Link to="/settings">Connect your iPhone</Link> and your weight and sleep fill in on their own.</p></section>;
  return <Link to="/body" className="panel"><h2>What I look like<Icon name="next" /></h2>
    <div className="panel-art"><Trev metrics={body.metrics} reference={body.reference} look={LOOK} mode="flex" label="Trev flexing, drawn from his latest numbers" /></div>
    <p className="panel-line"><b>{b.weight ? U.fmtMass(b.weight, u, 0) : 'No recent weigh-in'}</b><small>{b.weight ? (b.month == null ? 'Average of the last 7 days' : changeText(b.month, u)) : `Last one ${fmtDate(b.weighed)}`}</small></p>
    <dl className="stats"><Stat label="Last sleep" value={b.sleep ? U.fmtHours(b.sleep.value) : '–'} note={b.sleep ? dayName(b.sleep.date, today) : null} /><Stat label="Body fat" value={b.fat ? `${b.fat.toFixed(0)}%` : '–'} /></dl></Link>;
}
function Footer() {
  const { data, syncing } = useApp(); const s = data.strava;
  const parts = data.sandbox ? ['Sample data'] : [syncing ? 'Checking Strava…' : s.syncedAt ? `Strava checked ${ago(s.syncedAt, data.now)}` : 'Strava not connected', data.phone.last ? `Phone sent data ${ago(data.phone.last, data.now)}` : 'iPhone not connected'];
  return <footer className="foot"><p>{parts.join('. ')}.</p><picture><source srcSet="/health-assets/powered-by-strava-white.svg" media="(prefers-color-scheme: dark)" /><img src="/health-assets/powered-by-strava.svg" alt="Powered by Strava" height="20" /></picture></footer>;
}
