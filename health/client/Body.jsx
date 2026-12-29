import { useState } from 'react';
import { useApp } from './state.js';
import * as U from '../shared/units.mjs';
import { addDays, daysBetween, fmtDate } from '../shared/dates.mjs';
import { LOOK } from '../shared/defaults.mjs';
import { series } from '../shared/facts.mjs';
import { trailingAverage } from '../shared/analytics.mjs';
import { BarChart, TrendChart } from './charts.jsx';
import { changeText } from './Home.jsx';
import { Trev } from './Trev.jsx';
import { Crumb, Link, Section, Segmented } from './ui.jsx';

export function Body() {
  const { data, today, body, prefs } = useApp(); const u = prefs.units; const [when, setWhen] = useState('now'); const b = body.now; const from = addDays(today, -180);
  const weights = series(data.days, 'weight'); const recent = weights.filter((w) => w.date >= from); const x = (d) => daysBetween(from, d);
  const nights = Array.from({ length: 14 }, (_, i) => { const date = addDays(today, i - 13); return { date, min: data.days[date]?.sleep }; });
  if (!Object.keys(data.days).length) return <><Crumb /><div className="page-head"><h1>Body</h1></div><p>Nothing here yet. <Link to="/settings">Connect your iPhone</Link> once and it stays up to date.</p></>;
  const then = when === 'then'; const weight = then ? b.start : b.weight; const fat = then ? b.startFat : b.fat;
  return <><Crumb />
    <section className="me"><div className="me-art"><Trev metrics={then ? body.start : body.metrics} reference={body.reference} look={LOOK} mode={then ? 'stand' : 'flex'} label={then ? 'Trev when he started tracking' : 'Trev now'} /></div>
      <div className="me-copy"><h1>{weight ? U.fmtMass(weight, u, 0) : 'No recent weigh-in'}</h1><p>{then ? `Where it started, ${fmtDate(weights[0]?.date, { month: 'long', year: 'numeric' })}` : b.month != null ? changeText(b.month, u) : 'Average of the last 7 days'}{fat ? `. Body fat ${fat.toFixed(0)}%.` : '.'}</p>
        {b.start && <Segmented label="Which Trev" value={when} onChange={setWhen} options={[['then', 'Day one'], ['now', 'Now']]} />}</div></section>
    {recent.length > 1 && <Section title="Weight"><TrendChart title="Weight" hideTitle unit={U.massUnit(u)} fmt={(v) => v.toFixed(U.massUnit(u) === 'lb' ? 0 : 1)} points={recent.map((w) => ({ x: x(w.date), y: U.toMass(w.value, u), label: fmtDate(w.date) }))} line={recent.map((w) => ({ x: x(w.date), y: U.toMass(trailingAverage(weights, w.date).value, u), label: fmtDate(w.date) }))} names={['Weigh-in', 'Average']} xLabels={[0, 45, 90, 135, 180].map((n) => ({ x: n, text: fmtDate(addDays(from, n)) }))} /></Section>}
    {nights.some((n) => n.min) && <Section title="Sleep"><BarChart title="Hours asleep, last 14 nights" unit="hours" height={180} head={['Morning', 'Asleep']} bars={nights.map((n) => ({ label: fmtDate(n.date, { month: 'numeric', day: 'numeric' }), value: (n.min || 0) / 60, muted: !n.min, current: n.date === today, tip: fmtDate(n.date, { weekday: 'long', month: 'short', day: 'numeric' }), note: n.min ? U.fmtHours(n.min) : null }))} /></Section>}</>;
}
