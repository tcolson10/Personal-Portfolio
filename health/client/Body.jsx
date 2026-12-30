import { useMemo, useState } from 'react';
import { useApp } from './state.js';
import * as U from '../shared/units.mjs';
import { addDays, daysBetween, fmtDate } from '../shared/dates.mjs';
import { series } from '../shared/facts.mjs';
import { describe, fillIn, SCALE } from '../shared/scale.mjs';
import * as T from '../shared/trev.mjs';
import { History, Months, say } from './History.jsx';
import { BarChart } from './charts.jsx';
import { changeText } from './Home.jsx';
import { TrevSprite } from './Sprite.jsx';
import { Crumb, Link, Section, Segmented, Stat } from './ui.jsx';

export function Body() {
  const { data, today, body, prefs } = useApp(); const u = prefs.units; const [when, setWhen] = useState('now'); const b = body.now; const days = useMemo(() => fillIn(data.days), [data.days]); const weights = series(days, 'weight');
  const nights = Array.from({ length: 14 }, (_, i) => { const date = addDays(today, i - 13); return { date, min: days[date]?.sleep }; });
  if (!Object.keys(days).length) return <><Crumb /><div className="page-head"><h1>Body</h1></div><p>Nothing here yet.{!data.guest && <> <Link to="/settings">Connect your iPhone</Link> once and it stays up to date.</>}</p></>;
  const then = when === 'then'; const weight = then ? b.start : b.weight; const made = then ? body.start : body.metrics; const build = T.build(made); const words = describe({ bodyFat: made.bodyFat, size: build.size });
  return <><Crumb />
    <section className="me"><div className="me-art"><TrevSprite scale={5} then={then} mode="flex" label={`Trev ${then ? 'when he started tracking' : 'now'}, flexing`} /></div>
      <div className="me-copy"><h1>{weight ? U.fmtMass(weight, u, 0) : 'No recent weigh-in'}</h1><p>{then ? `Where it started, ${fmtDate(weights[0]?.date, { month: 'long', year: 'numeric' })}.` : b.month != null ? `${changeText(b.month, u)}.` : 'Average of the last 7 days.'}</p>
        {words.fat && <dl className="build"><Meter label="Body fat" word={words.fat} value={`${made.bodyFat.toFixed(0)}%`} k={(made.bodyFat - 5) / 35} />{words.muscle && <Meter label="Muscle" word={words.muscle} value={made.lean ? U.fmtMass(made.lean, u, 0) : ''} k={(build.size - 19) / 8.5} good />}</dl>}
        {words.fat && <p className="muted small">That’s what he’s drawn from. Weight doesn’t count, so gaining muscle never makes him look fat.</p>}
        {b.start && <Segmented label="Which Trev" value={when} onChange={setWhen} options={[['then', 'Day one'], ['now', 'Now']]} />}</div></section>
    <Scale days={days} />
    <History days={days} />
    <Moving />
    {nights.some((n) => n.min) && <Section title="Sleep"><BarChart title="Hours asleep, last 14 nights" unit="hours" height={180} head={['Morning', 'Asleep']} bars={nights.map((n) => ({ label: fmtDate(n.date, { month: 'numeric', day: 'numeric' }), value: (n.min || 0) / 60, muted: !n.min, current: n.date === today, tip: fmtDate(n.date, { weekday: 'long', month: 'short', day: 'numeric' }), note: n.min ? U.fmtHours(n.min) : null }))} /></Section>}
    <Months days={days} /></>;
}
const Meter = ({ label, word, value, k, good }) => <div className="meter"><dt>{label}</dt><dd><b>{word}</b> <span>{value}</span><i className={good ? 'good' : ''} aria-hidden="true"><s style={{ width: `${Math.min(100, Math.max(4, k * 100))}%` }} /></i></dd></div>;

/** What the last weigh-in said, with the change since about a month before. */
function Scale({ days }) {
  const { today, prefs } = useApp(); const u = prefs.units;
  const list = SCALE.map(([key, label, kind, good]) => { const s = series(days, key); const last = s.at(-1); if (!last) return null; const was = s.filter((p) => daysBetween(p.date, last.date) >= 21 && daysBetween(p.date, last.date) <= 45).at(-1); return { key, label, kind, last, good, by: was ? last.value - was.value : null }; }).filter(Boolean).slice(0, 4);
  if (!list.length) return null; const newest = list.reduce((m, x) => (x.last.date > m ? x.last.date : m), '');
  const note = (x) => { const old = x.last.date !== newest ? `, ${fmtDate(x.last.date)}` : ''; if (x.by === null) return old.slice(2) || null; const size = say(Math.abs(x.by), x.kind, u); if (/^0(\.0)?( |%|$)/.test(size)) return `Same as last month${old}`; return `${x.by > 0 ? 'Up' : 'Down'} ${size}. ${Math.sign(x.by) === x.good ? 'Good.' : 'Hmm.'}${old}`; };
  return <Section title="What the scale says"><dl className="stats big tiles scale">{list.map((x) => <Stat key={x.key} label={x.label} value={say(x.last.value, x.kind, u)} note={note(x)} />)}</dl><p className="muted">Weighed {fmtDate(newest, { weekday: 'long', month: 'long', day: 'numeric' })}{newest === today ? ', today' : ''}. Changes are against about a month before.</p></Section>;
}
/** What Garmin and the phone say he did all day, runs or no runs. */
function Moving() {
  const { data, today } = useApp(); const last = (k) => series(data.days, k).at(-1); const rhr = last('rhr'); const list = Array.from({ length: 14 }, (_, i) => { const date = addDays(today, i - 13); return { date, n: data.days[date]?.steps }; }); const had = list.filter((d) => d.n && d.date !== today);
  const tiles = [['steps', 'Steps'], ['active', 'Active calories'], ['flights', 'Floors climbed']].map(([k, label]) => [label, last(k)]).filter(([, x]) => x); if (!tiles.length && !rhr) return null;
  return <Section title="All day"><dl className="stats big tiles scale">{tiles.map(([label, x]) => <Stat key={label} label={label} value={x.value.toLocaleString('en-US')} note={x.date === today ? 'So far today' : fmtDate(x.date)} />)}{rhr && <Stat label="Resting heart rate" value={Math.round(rhr.value)} note={fmtDate(rhr.date)} />}</dl>
    {had.length > 1 && <BarChart title="Steps, last 14 days" unit="steps" fmt={(v) => `${(v / 1000).toFixed(1)}k`} height={180} head={['Day', 'Steps']} bars={list.map((d) => ({ label: fmtDate(d.date, { month: 'numeric', day: 'numeric' }), value: d.n || 0, muted: !d.n, current: d.date === today, tip: fmtDate(d.date, { weekday: 'long', month: 'short', day: 'numeric' }), note: d.n ? `${d.n.toLocaleString('en-US')} steps` : null }))} />}</Section>;
}
