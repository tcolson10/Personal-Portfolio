import { useState } from 'react';
import { ago, dayName, useApp } from './state.js';
import * as U from '../shared/units.mjs';
import { daysBetween, fmtDate } from '../shared/dates.mjs';
import { series } from '../shared/facts.mjs';
import { records, rolling, runsBetween, sum, weekly, weeklyAverage } from '../shared/analytics.mjs';
import { World } from './World.jsx';
import { TrevSprite } from './Sprite.jsx';
import { Coach } from './Coach.jsx';
import { LevelMap } from './LevelMap.jsx';
import { RouteDrawing } from './RouteDrawing.jsx';
import { CountTo, Icon, Link, Stat } from './ui.jsx';

function Poster({ left }) {
  const { data, prefs } = useApp(); const { race } = data; const u = prefs.units;
  return <><div className="poster-copy"><p className="poster-date">{fmtDate(race.date, { month: 'long', day: 'numeric', year: 'numeric' })}</p><h1>{race.name}</h1>
    <p className="count">{left > 0 ? <><strong><CountTo value={left} from={left + 40} /></strong><span>{left === 1 ? 'day' : 'days'} to go</span></> : <strong>{left ? 'Done' : 'Go'}</strong>}</p></div>
    <div className="poster-goal"><small>Goal</small><b>{U.fmtDuration(race.goalSeconds)}</b><span>{U.fmtPace(race.goalSeconds / race.distance, u)}</span></div></>;
}
export function Home() {
  const { data, today } = useApp(); const { race } = data; const left = daysBetween(today, race.date); const [hits, setHits] = useState(0); const [event, setEvent] = useState(null);
  return <>
    <World hit={hits} done={left < 0} onEvent={(kind) => setEvent({ kind })}><Poster left={left} /></World>
    <Coach event={event} onHit={() => setHits((n) => n + 1)} />
    {data.guest && <section className="section guest"><h2>Help Trev get to Ogden</h2><ul><li>Jump for snacks. Eat too many and it shows.</li><li>Punch your friends. Think twice about strangers.</li><li>There are a lot of secrets on this road. One of them is painted on a wall.</li></ul></section>}
    <Numbers />
    <LevelMap />
    <div className="pair"><Did /><Look /></div>
    <Footer />
  </>;
}
/** The point of the whole thing: how much, how fast, and the best he has ever done. */
function Numbers() {
  const { data, today, prefs } = useApp(); const u = prefs.units; const { runs, race, strava } = data; if (!runs.length) return null;
  const year = runsBetween(runs, `${today.slice(0, 4)}-01-01`, today); const week = weekly(runs, today, 1)[0]; const usual = weeklyAverage(runs, today); const month = rolling(runs, today, 28); const far = sum(year, (r) => r.distance);
  return <section className="section" aria-labelledby="num-h"><div className="section-head"><h2 id="num-h">My numbers</h2><Link to="/runs">Every run</Link></div>
    <dl className="stats big tiles"><Stat label="This week" value={U.fmtDist(week.distance, u)} note={week.count ? `${week.count} ${week.count === 1 ? 'run' : 'runs'} since Monday` : 'Nothing since Monday'} />
      <Stat label="Weekly average" value={U.fmtDist(usual.distance, u)} note={usual.weeks ? `Last ${usual.weeks} full ${usual.weeks === 1 ? 'week' : 'weeks'}` : 'Needs one full week'} />
      <Stat label={`So far in ${today.slice(0, 4)}`} value={U.fmtDist(far, u, 0)} note={`${year.length} ${year.length === 1 ? 'run' : 'runs'}`} />
      <Stat label="Average pace" value={U.fmtPace(month.distance ? month.seconds / month.distance : null, u)} note={`Last 4 weeks. Goal is ${U.fmtPace(race.goalSeconds / race.distance, u)}`} /></dl>
    <h3 id="best-h">Fastest ever</h3><ul className="bests" aria-labelledby="best-h">{records(runs).map((r) => <li key={r.key}>{r.run ? <Link to={`/runs/${r.run.id}`}><span>{r.label}</span><b>{U.fmtDuration(r.seconds)}</b><small>{U.fmtPace(r.seconds / r.meters, u)}, {fmtDate(r.run.date, { month: 'short', day: 'numeric', year: 'numeric' })}</small></Link> : <div><span>{r.label}</span><b>–</b><small>{strava.unread ? 'Still looking' : r.key === 'full' && race.date >= today ? `Due ${fmtDate(race.date, { month: 'long', day: 'numeric' })}` : 'Not yet'}</small></div>}</li>)}</ul>
    {strava.unread > 0 && <p className="muted">Still going through {strava.unread} older {strava.unread === 1 ? 'run' : 'runs'} on Strava, so a faster time may turn up.</p>}</section>;
}
function Did() {
  const { data, today, prefs } = useApp(); if (data.guest && !data.runs.length) return null; const u = prefs.units; const run = data.runs[0]; const week = rolling(data.runs, today, 7);
  if (!run) return <section className="panel"><h2>What I did</h2><p>{data.strava.status === 'disconnected' ? <>Nothing yet. <Link to="/settings">Connect Strava</Link> and the evidence shows up here.</> : 'No runs on Strava yet. None. Zero.'}</p></section>;
  return <Link to="/runs" className="panel"><h2>What I did<Icon name="next" /></h2>
    <div className="panel-art">{data.outline ? <RouteDrawing track={data.outline} /> : <p>{run.indoor ? 'Treadmill. The route is a dot.' : 'No route recorded'}</p>}</div>
    <p className="panel-line"><b>{U.fmtDist(run.distance, u)}</b> at {U.fmtPace(run.moving ? run.moving / run.distance : null, u)}<small>{dayName(run.date, today)}, {run.name}</small></p>
    <dl className="stats"><Stat label="Last 7 days" value={U.fmtDist(week.distance, u)} /><Stat label="Longest in 8 weeks" value={U.fmtDist(rolling(data.runs, today, 56).longest, u)} /></dl></Link>;
}
export function changeText(kg, u) { const v = U.toMass(kg, u); return Math.abs(v) < 0.1 ? 'Same as a month ago' : `${v < 0 ? 'Down' : 'Up'} ${Math.abs(v).toFixed(1)} ${U.massUnit(u)} in a month`; }
function Look() {
  const { data, today, body, prefs } = useApp(); const u = prefs.units; const b = body.now; const [muscle, age, steps] = ['muscle', 'age', 'steps'].map((k) => series(data.days, k).at(-1));
  if (!Object.keys(data.days).length) return data.guest ? null : <section className="panel"><h2>What I look like</h2><p>Unknown. <Link to="/settings">Connect your iPhone</Link> and your weight and sleep fill in on their own.</p></section>;
  return <Link to="/body" className="panel"><h2>What I look like<Icon name="next" /></h2>
    <div className="panel-art"><TrevSprite mode="flex" label="Trev flexing, drawn from his latest numbers" /></div>
    <p className="panel-line"><b>{b.weight ? U.fmtMass(b.weight, u, 0) : 'No recent weigh-in'}</b><small>{b.weight ? (b.month == null ? 'Average of the last 7 days' : changeText(b.month, u)) : `Last one ${fmtDate(b.weighed)}`}</small></p>
    <dl className="stats">{steps && <Stat label="Steps" value={steps.value.toLocaleString('en-US')} note={steps.date === today ? 'So far today' : dayName(steps.date, today)} />}<Stat label="Last sleep" value={b.sleep ? U.fmtHours(b.sleep.value) : '–'} note={b.sleep ? dayName(b.sleep.date, today) : null} /><Stat label="Body fat" value={b.fat ? `${b.fat.toFixed(0)}%` : '–'} />{muscle && <Stat label="Muscle mass" value={U.fmtMass(muscle.value, u)} />}{age && <Stat label="Metabolic age" value={Math.round(age.value)} />}</dl></Link>;
}
function Footer() {
  const { data, syncing } = useApp(); const s = data.strava;
  if (data.guest) return <footer className="foot"><p>{data.sandbox ? 'Sample data. ' : data.phone.last ? `Real numbers, sent ${ago(data.phone.last, data.now)}. ` : ''}<a href="https://www.trevorcolson.com/">Made by Trevor Colson</a></p>{data.runs.length > 0 && <Powered />}<p><a href="/health/signin">Trev’s door</a></p></footer>;
  const parts = data.sandbox ? ['Sample data'] : [syncing ? 'Checking Strava…' : s.syncedAt ? `Strava checked ${ago(s.syncedAt, data.now)}` : 'Strava not connected', data.phone.last ? `Phone sent data ${ago(data.phone.last, data.now)}` : 'iPhone not connected'];
  return <footer className="foot"><p>{parts.join('. ')}.</p><Powered /></footer>;
}
const Powered = () => <picture><source srcSet="/health-assets/powered-by-strava-white.svg" media="(prefers-color-scheme: dark)" /><img src="/health-assets/powered-by-strava.svg" alt="Powered by Strava" height="20" /></picture>;
