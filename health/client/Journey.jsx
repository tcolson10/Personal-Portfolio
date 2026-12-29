import { useEffect, useState } from 'react';
import { useApp, sourceName, KIND } from './state.js';
import { api } from './api.js';
import * as U from '../shared/units.mjs';
import { daysBetween, fmtDate } from '../shared/dates.mjs';
import { racePhase } from '../shared/plan.mjs';
import * as A from '../shared/analytics.mjs';
import { pickLine, situation } from '../shared/humor.mjs';
import { Scene } from './Scene.jsx';
import { Trev } from './Trev.jsx';
import { BarChart } from './charts.jsx';
import { RouteDrawing } from './RouteDrawing.jsx';
import { Button, Icon, Section, Stat } from './ui.jsx';

export function ago(iso, now) {
  if (!iso) return 'never'; const m = Math.round((Date.parse(now) - Date.parse(iso)) / 60000);
  return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : `${Math.round(m / 1440)} days ago`;
}
export function dayName(date, today) { const d = daysBetween(date, today); return d === 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? `on ${fmtDate(date, { weekday: 'long' })}` : `on ${fmtDate(date)}`; }

export function useSummary() {
  const { data, d } = useApp(); const u = data.prefs.units; const parts = []; const run = d.runs[0];
  if (run) parts.push(`Trev ran ${U.fmtDist(run.distance, u)}${run.moving ? ` at ${U.fmtPace(run.moving / run.distance, u)}` : ''} ${dayName(run.date, d.today)}.`);
  const w = A.changeOver(d.series.weight, d.today, 28);
  if (w.ok) { const v = U.toMass(w.delta, u); parts.push(Math.abs(v) < 0.05 ? 'The 7-day weight average is level with four weeks ago.' : `The 7-day weight average is ${v < 0 ? 'down' : 'up'} ${Math.abs(v).toFixed(1)} ${U.massUnit(u)} over four weeks.`); }
  const month = d.runs.filter((r) => r.date.slice(0, 7) === d.today.slice(0, 7));
  if (month.length > 1) parts.push(`The longest run this month is ${U.fmtDist(Math.max(...month.map((r) => r.distance)), u)}.`);
  return parts;
}

export function Journey() {
  const { data, d, go, openAdd } = useApp(); const { race, prefs } = data; const u = prefs.units; const { days, phase } = racePhase(race.date, d.today);
  const summary = useSummary(); const run = d.runs[0]; const weeks = A.weekly(d.runs, d.today, 12); const r7 = A.rolling(d.runs, d.today, 7); const r28 = A.rolling(d.runs, d.today, 28);
  const goal = data.goals.weekly_distance?.value;
  return <>
    <section className={`poster phase-${phase}`}>
      <Scene metrics={d.metrics} reference={prefs.reference} look={prefs.avatar} running={phase !== 'after'} label="Trev jogging past a stylized Wasatch mountain range" />
      <div className="poster-copy">
        <p className="poster-date">{fmtDate(race.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
        <h1>{race.name}</h1>
        {phase === 'before' && <p className="count"><strong>{days}</strong><span>{days === 1 ? 'day' : 'days'} to go<small>{race.startTime ? `Starts ${race.startTime}` : 'Start time not announced yet'}</small></span></p>}
        {phase === 'raceday' && <p className="count"><strong>Go</strong><span>Race day<small>{race.startTime ? `Starts ${race.startTime}` : 'Check the race site for your start time'}</small></span></p>}
        {phase === 'after' && <p className="count"><strong>Done</strong><span>{-days} {days === -1 ? 'day' : 'days'} since the race<small>Set the next one in Race plan</small></span></p>}
      </div>
      <button type="button" className="poster-goal" onClick={() => go('/plan')}><small>Goal</small><b>{U.fmtDuration(race.goalSeconds)}</b><span>{U.fmtPace(race.goalSeconds / race.distance, u)}</span></button>
    </section>
    <Coach />
    {summary.length > 0 && <p className="lede">{summary.join(' ')}</p>}
    {!run && <Section title="Start the log"><div className="empty"><p>There are no runs here yet. Connect Strava to bring in your history, or add a run from a file or by hand.</p><div className="row"><Button kind="primary" icon="plus" onClick={() => openAdd('file')}>Add runs</Button><Button onClick={() => go('/settings')}>Data sources</Button></div></div></Section>}
    {run && <div className="split"><Latest run={run} />
      <Section title="Mileage" className="flat"><BarChart unit={U.distUnit(u)} target={goal ? U.toDist(goal, u) : 0} bars={weeks.map((w) => ({ label: fmtDate(w.start, { month: 'numeric', day: 'numeric' }), value: U.toDist(w.distance, u), muted: !w.known, current: w.current, tip: `Week of ${fmtDate(w.start)}`, note: `${w.count} ${w.count === 1 ? 'run' : 'runs'}` }))} head={['Week', 'Distance']}
        summary={`Weeks run Monday to Sunday. Last 7 days: ${U.fmtDist(r7.distance, u)} over ${r7.count} ${r7.count === 1 ? 'run' : 'runs'}. Last 28 days: ${U.fmtDist(r28.distance, u)}.`} /></Section></div>}
    <BodyStrip />
  </>;
}

const STATE = { yes: ['check', 'On track'], close: ['near', 'Close'], no: ['cross', 'Not yet'], missing: ['cross', 'No evidence'] };
export function Coach() {
  const { data, d, prefs, savePrefs, openAdd } = useApp(); const [turn, setTurn] = useState(0); const v = d.verdict; const u = prefs.units; const run = d.runs[0]; const n = (m) => U.fmtDist(m, u, 0);
  if (!d.analysis.length && d.excludedStrava) return <section className="coach"><div className="coach-main"><p className="label">Coach’s call</p><h2>The coach can’t use your Strava runs yet.</h2><p>Strava’s API rules restrict “analytics” on its data, even your own, without saying whether a private dashboard counts. So your Strava runs are shown and totalled here, but not scored. You can let the coach use them, or import your own files from Garmin or a Strava bulk export.</p><div className="row"><Button kind="primary" onClick={() => savePrefs({ includeStrava: true })}>Use my Strava runs</Button><Button icon="file" onClick={() => openAdd('file')}>Import files</Button></div></div></section>;
  const newestIsLongest = d.analysis.length > 2 && d.analysis[0]?.distance >= Math.max(...d.analysis.map((r) => r.distance));
  const key = situation(v, { daysSinceRun: run ? daysBetween(run.date, d.today) : null, newestIsLongest }); const e = v.evidence;
  const S = v.scenario; const range = (x) => `${fmtDate(x.from)} to ${fmtDate(x.to)}`;
  const rows = [['Long run', e.longRun, e.longRun.value ? `${U.fmtDist(e.longRun.value, u)} longest, about ${n(e.longRun.need)} expected now` : 'None in the last 10 weeks'], ['Volume', e.volume, `${U.fmtDist(e.volume.value, u)} a week, about ${n(e.volume.need)} expected now`], ['Consistency', e.consistency, `${e.consistency.value} of ${e.consistency.of} weeks had three or more runs`], ['Speed', e.speed, S ? `${U.fmtDist(S.run.distance, u)} ${KIND[S.run.kind].toLowerCase()} in ${U.fmtDuration(S.seconds)}` : 'No race or time trial tagged recently']];
  return <section className={`coach is-${v.status}`}>
    <div className="coach-main"><p className="label">Coach’s call{['empty', 'after', 'raceday'].includes(v.status) ? '' : `, ${v.stage.toLowerCase()} phase`}</p><h2>{v.headline}</h2><p className="joke" aria-live="polite">{pickLine(key, prefs.tone, turn + d.runs.length)}</p>
      <div className="row"><Button onClick={() => setTurn((t) => t + 1)}>{prefs.tone === 'straightforward' ? 'Say it another way' : 'Roast me again'}</Button></div>
      <p className="next"><b>Next:</b> {v.next}</p></div>
    {v.days > 0 && v.runCount > 0 && <ul className="evidence">{rows.map(([label, x, text]) => <li key={label} className={`ev-${x.state}`}><span className="mark"><Icon name={STATE[x.state][0]} size={16} /></span><div><b>{label}</b><span>{text}</span></div><em>{STATE[x.state][1]}</em></li>)}</ul>}
    <details className="scored"><summary>How I scored it</summary><div>
      <p>This is fixed arithmetic on {v.runCount} {v.runCount === 1 ? 'run' : 'runs'}, not a prediction and not medical advice. Weight plays no part. Confidence is {v.confidence}. Jokes come from a list stored in the app; no AI is used.</p>
      <ul><li>Long run: the longest between {range(e.longRun)}.</li><li>Volume: a six-week average, {range(e.volume)}. {v.taper ? 'It stops where the taper began, so resting costs nothing.' : 'The current part-week is left out.'}</li><li>Consistency: full weeks with at least three runs, {range(e.consistency)}.</li><li>Speed: only runs tagged Race or Time trial count, {range(e.speed)}. Easy runs are never read as slow races.</li><li>The expected numbers are common first-marathon plan conventions for the {v.stage.toLowerCase()} phase. They are assumptions, not a rule for you.</li>
        {S && <li>Scenario: {U.fmtDist(S.run.distance, u)} in {U.fmtDuration(S.seconds)} scales to {U.fmtDuration(S.fast)} with Riegel’s formula at exponent 1.06, or {U.fmtDuration(S.slow)} at 1.15. It assumes marathon endurance that a shorter effort can’t show, on a similar course and day.</li>}</ul>
      {v.projection ? <p><b>Range the evidence allows:</b> {U.fmtDuration(v.projection.fast)} to {U.fmtDuration(v.projection.slow)}.</p> : v.missing.length > 0 && <p><b>No finish range yet.</b> Still missing: {v.missing.join('; ')}.</p>}
      {d.excludedStrava === 0 && data.prefs.includeStrava && <p>Strava runs are included because you chose that in Settings.</p>}
    </div></details>
  </section>;
}

function Latest({ run }) {
  const { go, prefs, d } = useApp(); const u = prefs.units; const [track, setTrack] = useState(null);
  useEffect(() => { let on = true; setTrack(null); if (run.hasTrack || run.hasMap) api(`runs/${run.id}`).then((x) => on && setTrack(x.track?.lat ? x.track : x.outline)).catch(() => {}); return () => { on = false; }; }, [run.id]);
  return <Section title="Latest run" className="latest flat"><button type="button" className="latest-card" onClick={() => go(`/runs/${run.id}`)}>
    <div className="latest-map">{track ? <RouteDrawing track={track} /> : <p>{run.indoor ? 'Indoor run' : run.hasTrack || run.hasMap ? 'Drawing the route…' : 'No route recorded'}</p>}</div>
    <div className="latest-text"><h3>{run.name || 'Run'}</h3><p>{fmtDate(run.date, { weekday: 'long', month: 'short', day: 'numeric' })}, {sourceName(run.source)}</p>
      <dl className="stats"><Stat label="Distance" value={U.fmtDist(run.distance, u, 2)} /><Stat label="Pace, moving" value={U.fmtPace(run.moving ? run.moving / run.distance : null, u)} /><Stat label="Moving time" value={U.fmtDuration(run.moving)} /></dl></div></button></Section>;
}
function BodyStrip() {
  const { d, data, go, openAdd } = useApp(); const { prefs } = data; const u = prefs.units; const w = A.trailingAverage(d.series.weight, d.today); const c = A.changeOver(d.series.weight, d.today); const lastW = d.last('weight'); const night = d.nights.at(-1); const bf = d.last('body_fat');
  return <Section title="Body and recovery" aside={<Button kind="quiet" onClick={() => go('/body')}>See trends</Button>}><div className="strip"><Trev metrics={d.metrics} reference={prefs.reference} look={prefs.avatar} label="Trev standing, drawn from the latest readings" />
    {lastW || night ? <dl className="stats big">{lastW && <Stat label="Weight, 7-day average" value={w.n ? U.fmtMass(w.value, u) : U.fmtMass(lastW.value, u)} note={w.n ? (c.ok ? `${U.fmtSigned(U.toMass(c.delta, u))} ${U.massUnit(u)} in 28 days` : 'Too few weigh-ins for a 28-day change') : `Last reading ${fmtDate(lastW.date)}`} />}{bf && <Stat label="Body fat, scale estimate" value={`${bf.value.toFixed(1)}%`} note={fmtDate(bf.date)} />}{night?.asleepMin && <Stat label="Last sleep" value={U.fmtHours(night.asleepMin)} note={`Woke ${fmtDate(night.wakeDate)}`} />}</dl>
      : <div className="empty"><p>No weigh-ins or sleep yet. Both are optional, and neither affects the race verdict.</p><Button icon="plus" onClick={() => openAdd('weigh')}>Add a weigh-in</Button></div>}</div></Section>;
}
