import { useState } from 'react';
import { useApp } from './state.js';
import * as U from '../shared/units.mjs';
import { addDays, daysBetween, fmtDate } from '../shared/dates.mjs';
import { series } from '../shared/facts.mjs';
import { mean, trailingAverage } from '../shared/analytics.mjs';
import { bodyMonths } from '../shared/history.mjs';
import { DAILY, SCALE } from '../shared/scale.mjs';
import { TrendChart } from './charts.jsx';
import { Section, Segmented, Stat } from './ui.jsx';

export const say = (v, kind, u) => ({ mass: () => U.fmtMass(v, u), pct: () => `${v.toFixed(1)}%`, min: () => U.fmtHours(v), count: () => Math.round(v).toLocaleString('en-US'), num: () => v.toFixed(1) })[kind]();
const RANGES = [[0, 'All'], [365, '1 year'], [90, '3 months'], [30, '1 month']];
/** Any number, as far back as it goes. */
export function History({ days }) {
  const { today, prefs } = useApp(); const u = prefs.units; const all = [...SCALE, ...DAILY].filter(([k]) => series(days, k).length > 1); const [key, setKey] = useState('weight'); const [range, setRange] = useState(0);
  if (!all.length) return null; const [k, name, kind, good] = all.find(([x]) => x === key) || all[0]; const whole = series(days, k); const some = range ? whole.filter((p) => p.date > addDays(today, -range)) : whole; const start = some[0]?.date; const x = (d) => daysBetween(start, d); const span = some.length ? Math.max(1, x(some.at(-1).date)) : 1;
  const show = (v) => (kind === 'mass' ? U.toMass(v, u) : kind === 'min' ? v / 60 : v); const unit = { mass: U.massUnit(u), pct: '%', min: 'hours', count: '', num: '' }[kind]; const vals = some.map((p) => show(p.value)); const wide = vals.length ? Math.max(...vals) - Math.min(...vals) : 0; const fmt = (v) => (kind === 'count' ? Math.round(v).toLocaleString('en-US') : v.toFixed(wide > 12 ? 0 : 1));
  const avg = (d) => trailingAverage(whole, d).value; const low = some.reduce((a, p) => (!a || p.value < a.value ? p : a), null); const high = some.reduce((a, p) => (!a || p.value > a.value ? p : a), null); const by = some.length > 1 ? avg(some.at(-1).date) - mean(some.slice(0, 3).map((p) => p.value)) : null; const long = { month: 'short', day: 'numeric', year: 'numeric' };
  const marks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(span * f)).filter((n, i, a) => a.indexOf(n) === i);
  return <Section title="All of it"><div className="chips" role="group" aria-label="What to show">{all.map(([id, label]) => <button type="button" key={id} aria-pressed={id === k} onClick={() => setKey(id)}>{label}</button>)}</div>
    <Segmented label="How far back" value={range} onChange={setRange} options={RANGES} />
    {some.length > 1 ? <><dl className="stats big tiles scale"><Stat label="Now" value={say(some.at(-1).value, kind, u)} note={fmtDate(some.at(-1).date, long)} /><Stat label="Change" value={say(Math.abs(by), kind, u)} note={/^[0.,%hm lbkg]+$/.test(say(Math.abs(by), kind, u)) ? 'No change' : `${by > 0 ? 'Up' : 'Down'} since ${fmtDate(start, long)}${Math.sign(by) === good ? '. Good.' : '. Hmm.'}`} /><Stat label="Lowest" value={say(low.value, kind, u)} note={fmtDate(low.date, long)} /><Stat label="Highest" value={say(high.value, kind, u)} note={fmtDate(high.date, long)} /></dl>
      <TrendChart key={`${k}${range}`} title={name} hideTitle unit={unit} fmt={fmt} points={some.map((p) => ({ x: x(p.date), y: show(p.value), label: fmtDate(p.date, long) }))} line={some.map((p) => ({ x: x(p.date), y: show(avg(p.date)), label: fmtDate(p.date, long) }))} names={['Each day', '7-day average']} xLabels={marks.map((n) => ({ x: n, text: fmtDate(addDays(start, n), span > 330 ? { month: 'short', year: '2-digit' } : undefined) }))} /></> : <p className="muted">Nothing in that stretch. Pick a longer one.</p>}</Section>;
}
/** One line a month, so the whole story fits on a screen. */
export function Months({ days }) {
  const { prefs } = useApp(); const u = prefs.units; const cols = [...SCALE.filter(([k]) => k !== 'bmi'), ...DAILY].filter(([k]) => series(days, k).length); const rows = bodyMonths(days, cols.map(([k]) => k)); if (!rows.length) return null;
  return <Section title="Month by month"><div className="scroll-x" tabIndex={0} role="region" aria-label="Averages for each month"><table className="months"><thead><tr><th scope="col">Average</th>{cols.map(([k, label]) => <th key={k} scope="col">{label}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r.month}><th scope="row">{fmtDate(`${r.month}-01`, { month: 'short', year: 'numeric' })}</th>{cols.map(([k, , kind]) => <td key={k}>{r[k] == null ? '–' : say(r[k], kind, u)}</td>)}</tr>)}</tbody></table></div></Section>;
}
