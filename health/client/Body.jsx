import { useState } from 'react';
import { useApp } from './state.js';
import * as U from '../shared/units.mjs';
import { addDays, daysBetween, fmtDate } from '../shared/dates.mjs';
import { series } from '../shared/facts.mjs';
import { SCALE } from '../shared/renpho.mjs';
import { RenphoFile } from './Settings.jsx';
import { trailingAverage } from '../shared/analytics.mjs';
import { BarChart, TrendChart } from './charts.jsx';
import { changeText } from './Home.jsx';
import { TrevSprite } from './Sprite.jsx';
import { Crumb, Link, Section, Segmented, Stat } from './ui.jsx';

export function Body() {
  const { data, today, body, prefs } = useApp(); const u = prefs.units; const [when, setWhen] = useState('now'); const b = body.now; const from = addDays(today, -180);
  const weights = series(data.days, 'weight'); const recent = weights.filter((w) => w.date >= from); const x = (d) => daysBetween(from, d);
  const nights = Array.from({ length: 14 }, (_, i) => { const date = addDays(today, i - 13); return { date, min: data.days[date]?.sleep }; });
  if (!Object.keys(data.days).length) return <><Crumb /><div className="page-head"><h1>Body</h1></div><p>Nothing here yet. <Link to="/settings">Connect your iPhone</Link> once and it stays up to date. Or start with a Renpho export.</p><RenphoFile /></>;
  const then = when === 'then'; const weight = then ? b.start : b.weight; const fat = then ? b.startFat : b.fat;
  return <><Crumb />
    <section className="me"><div className="me-art"><TrevSprite scale={5} then={then} mode={then ? 'stand' : 'flex'} label={then ? 'Trev when he started tracking' : 'Trev now'} /></div>
      <div className="me-copy"><h1>{weight ? U.fmtMass(weight, u, 0) : 'No recent weigh-in'}</h1><p>{then ? `Where it started, ${fmtDate(weights[0]?.date, { month: 'long', year: 'numeric' })}` : b.month != null ? changeText(b.month, u) : 'Average of the last 7 days'}{fat ? `. Body fat ${fat.toFixed(0)}%.` : '.'}</p>
        {b.start && <Segmented label="Which Trev" value={when} onChange={setWhen} options={[['then', 'Day one'], ['now', 'Now']]} />}</div></section>
    <Scale />
    {recent.length > 1 && <Section title="Weight"><TrendChart title="Weight" hideTitle unit={U.massUnit(u)} fmt={(v) => v.toFixed(U.massUnit(u) === 'lb' ? 0 : 1)} points={recent.map((w) => ({ x: x(w.date), y: U.toMass(w.value, u), label: fmtDate(w.date) }))} line={recent.map((w) => ({ x: x(w.date), y: U.toMass(trailingAverage(weights, w.date).value, u), label: fmtDate(w.date) }))} names={['Weigh-in', 'Average']} xLabels={[0, 45, 90, 135, 180].map((n) => ({ x: n, text: fmtDate(addDays(from, n)) }))} /></Section>}
    <Moving />
    {nights.some((n) => n.min) && <Section title="Sleep"><BarChart title="Hours asleep, last 14 nights" unit="hours" height={180} head={['Morning', 'Asleep']} bars={nights.map((n) => ({ label: fmtDate(n.date, { month: 'numeric', day: 'numeric' }), value: (n.min || 0) / 60, muted: !n.min, current: n.date === today, tip: fmtDate(n.date, { weekday: 'long', month: 'short', day: 'numeric' }), note: n.min ? U.fmtHours(n.min) : null }))} /></Section>}</>;
}

const say = (v, kind, u) => ({ mass: () => U.fmtMass(v, u), pct: () => `${v.toFixed(1)}%`, years: () => `${Math.round(v)}`, kcal: () => Math.round(v).toLocaleString('en-US'), num: () => String(Number(v.toFixed(1))) })[kind]();
/** Everything the scale says about him, with the change since about a month before. */
function Scale() {
  const { data, today, prefs } = useApp(); const u = prefs.units;
  const list = SCALE.map(([key, label, kind, , , good]) => { const s = series(data.days, key); const last = s.at(-1); if (!last) return null; const was = s.filter((p) => daysBetween(p.date, last.date) >= 21 && daysBetween(p.date, last.date) <= 45).at(-1); return { key, label, kind, last, good, by: was ? last.value - was.value : null }; }).filter(Boolean);
  if (!list.length) return null; const newest = list.reduce((m, x) => (x.last.date > m ? x.last.date : m), ''); const deep = list.some((x) => ['muscle', 'age'].includes(x.key));
  const note = (x) => { const old = x.last.date !== newest ? `, ${fmtDate(x.last.date)}` : ''; if (x.by === null) return old.slice(2) || null; const size = say(Math.abs(x.by), x.kind, u); if (/^0(\.0)?( |%|$)/.test(size)) return `Same as last month${old}`; return `${x.by > 0 ? 'Up' : 'Down'} ${size}${x.kind === 'years' ? (size === '1' ? ' year' : ' years') : ''}. ${Math.sign(x.by) === x.good ? 'Good.' : 'Hmm.'}${old}`; };
  return <Section title="What the scale says"><dl className="stats big tiles scale">{list.map((x) => <Stat key={x.key} label={x.label} value={say(x.last.value, x.kind, u)} note={note(x)} />)}</dl><p className="muted">Weighed {fmtDate(newest, { weekday: 'long', month: 'long', day: 'numeric' })}{newest === today ? ', today' : ''}. Changes are against about a month before.{deep ? '' : ' Add a Renpho export for muscle mass and metabolic age.'}</p><RenphoFile /></Section>;
}
/** What Garmin and the phone say he did all day, runs or no runs. */
function Moving() {
  const { data, today } = useApp(); const last = (k) => series(data.days, k).at(-1); const rhr = last('rhr'); const list = Array.from({ length: 14 }, (_, i) => { const date = addDays(today, i - 13); return { date, n: data.days[date]?.steps }; }); const had = list.filter((d) => d.n && d.date !== today);
  const tiles = [['steps', 'Steps'], ['active', 'Active calories'], ['flights', 'Floors climbed']].map(([k, label]) => [label, last(k)]).filter(([, x]) => x); if (!tiles.length && !rhr) return null;
  return <Section title="All day"><dl className="stats big tiles scale">{tiles.map(([label, x]) => <Stat key={label} label={label} value={x.value.toLocaleString('en-US')} note={x.date === today ? 'So far today' : fmtDate(x.date)} />)}{rhr && <Stat label="Resting heart rate" value={Math.round(rhr.value)} note={fmtDate(rhr.date)} />}</dl>
    {had.length > 1 && <BarChart title="Steps, last 14 days" unit="steps" fmt={(v) => `${(v / 1000).toFixed(1)}k`} height={180} head={['Day', 'Steps']} bars={list.map((d) => ({ label: fmtDate(d.date, { month: 'numeric', day: 'numeric' }), value: d.n || 0, muted: !d.n, current: d.date === today, tip: fmtDate(d.date, { weekday: 'long', month: 'short', day: 'numeric' }), note: d.n ? `${d.n.toLocaleString('en-US')} steps` : null }))} />}</Section>;
}
