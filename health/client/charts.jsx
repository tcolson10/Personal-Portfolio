import { useId, useState } from 'react';
import { useWidth } from './motion.js';

const nice = (lo, hi, n = 4, steps = null) => {
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / n; const p = 10 ** Math.floor(Math.log10(raw)); const s = steps ? steps.find((m) => m >= raw) || steps.at(-1) : [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= raw);
  const a = Math.floor(lo / s) * s; const t = []; for (let v = a; v < hi + s * 0.999; v += s) t.push(Number(v.toFixed(6)));
  return t;
};
const Table = ({ head, rows }) => <details className="as-table"><summary>Show as table</summary><div className="table-scroll" tabIndex={0}><table><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div></details>;
const Frame = ({ title, hideTitle, summary, children, table, legend }) => <figure className="chart">{title && <figcaption className={hideTitle ? 'sr' : ''}>{title}</figcaption>}{legend}<div className="chart-body">{children}</div>{summary && <p className="chart-summary">{summary}</p>}{table && <Table {...table} />}</figure>;
const Tip = ({ x, w, children }) => <div className={`tip ${x > w * 0.6 ? 'left' : ''}`} ref={(e) => e && (e.style.left = `${x}px`)} role="status">{children}</div>;
function useCursor(count) {
  const [i, set] = useState(null);
  const keys = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); set((v) => Math.min(count - 1, Math.max(0, (v ?? (d > 0 ? -1 : count)) + d))); } else if (e.key === 'Escape') set(null); };
  return [i !== null && i < count ? i : null, set, { tabIndex: 0, onKeyDown: keys, onBlur: () => set(null), onPointerLeave: () => set(null) }];
}

/** bars: [{label, value, note, muted, current, tip}] */
export function BarChart({ title, bars, unit, target, height = 200, summary, fmt = (v) => v.toFixed(1), head = ['Period', 'Distance'], onPick }) {
  const [ref, w] = useWidth(); const [i, set, keys] = useCursor(bars.length);
  const L = 38; const B = 26; const T = 22; const ticks = nice(0, Math.max(1, target || 0, ...bars.map((b) => b.value)), 3); const max = ticks.at(-1);
  const y = (v) => T + (height - T - B) * (1 - v / max); const band = (w - L - 8) / bars.length; const bw = Math.min(24, band * 0.64); const every = Math.ceil(44 / band);
  const peak = bars.reduce((m, b, k) => (b.value > (bars[m]?.value || 0) ? k : m), -1);
  return <Frame title={title} summary={summary} table={{ head, rows: bars.map((b) => [b.tip || b.label, b.muted ? 'No data' : `${fmt(b.value)} ${unit}`]) }}>
    <div ref={ref} className="plot"><svg width={w} height={height} role="img" aria-label={`${title || 'Bar chart'}. ${summary || ''} Use the arrow keys to read values.`} {...keys}>
      {ticks.map((t) => <g key={t}><line x1={L} x2={w} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 7} y={y(t) + 4} textAnchor="end" className="tick">{t}</text></g>)}
      {bars.map((b, k) => { const x = L + band * k + (band - bw) / 2; const h = y(0) - y(b.value); const r = Math.min(4, h);
        return <g key={k} onPointerEnter={() => set(k)} onClick={() => onPick?.(b)}><rect x={L + band * k} y={T} width={band} height={height - T} fill="transparent" />
          {b.muted ? <path d={`M${x + bw / 2 - 4} ${y(0) - 5}h8`} className="nodata" /> : h > 0 && <path className={`bar ${b.current ? 'bar-now' : ''} ${i === k ? 'on' : ''}`} d={`M${x} ${y(0)}V${y(b.value) + r}Q${x} ${y(b.value)} ${x + r} ${y(b.value)}H${x + bw - r}Q${x + bw} ${y(b.value)} ${x + bw} ${y(b.value) + r}V${y(0)}Z`} />}
          {(k === peak || b.current) && b.value > 0 && !(target > 0 && Math.abs(y(b.value) - 10 - y(target)) < 14) && <text x={x + bw / 2} y={y(b.value) - 6} textAnchor="middle" className="val">{fmt(b.value)}</text>}
          {(bars.length - 1 - k) % every === 0 && <text x={x + bw / 2} y={height - 8} textAnchor="middle" className="tick">{b.label}</text>}</g>; })}
      {target > 0 && <g><line x1={L} x2={w} y1={y(target)} y2={y(target)} className="ref" /><text x={w} y={y(target) - 5} textAnchor="end" className="ref-text">Goal {fmt(target)}</text></g>}
    </svg>{i !== null && <Tip x={L + band * (i + 0.5)} w={w}><b>{bars[i].muted ? 'No data' : `${fmt(bars[i].value)} ${unit}`}</b><span>{bars[i].tip || bars[i].label}</span>{bars[i].note && <span>{bars[i].note}</span>}</Tip>}</div>
  </Frame>;
}

/** points: raw dots; line: optional smoothed series. Both [{x: number, y, label}] */
export function TrendChart({ title, points, line, unit, fmt, height = 230, summary, target, xLabels, names = ['Reading', '7-day average'], invert = false, hideTitle }) {
  const [ref, w] = useWidth(); const main = line?.length ? line : points; const [i, set, keys] = useCursor(main.length);
  if (!points.length) return <Frame title={title}><p className="empty-chart">No readings in this range.</p></Frame>;
  const L = 48; const R = 14; const T = 14; const B = 26; const ys = [...points, ...(line || []), ...(target ? [{ y: target }] : [])].map((p) => p.y); const xs = points.map((p) => p.x);
  const lo = Math.min(...ys); const hi = Math.max(...ys); const pad = Math.max((hi - lo) * 0.1, 0.1); const ticks = nice(lo - pad, hi + pad); const [a, b] = [ticks[0], ticks.at(-1)]; const x0 = Math.min(...xs); const x1 = Math.max(...xs, x0 + 1);
  const x = (v) => L + ((w - L - R) * (v - x0)) / (x1 - x0); const y = (v) => T + (height - T - B) * (invert ? (v - a) / (b - a) : 1 - (v - a) / (b - a)); const P = i !== null ? main[i] : null;
  const move = (e) => { const px = e.clientX - e.currentTarget.getBoundingClientRect().left; let best = 0; main.forEach((p, k) => { if (Math.abs(x(p.x) - px) < Math.abs(x(main[best].x) - px)) best = k; }); set(best); };
  const near = P && points.find((q) => q.x === P.x);
  return <Frame title={title} hideTitle={hideTitle} summary={summary} legend={line?.length ? <div className="legend"><span><i className="dot" />{names[0]}</span><span><i className="dash" />{names[1]}</span></div> : null} table={{ head: ['When', names[0], ...(line?.length ? [names[1]] : [])], rows: points.map((p) => { const l = line?.find((q) => q.x === p.x); return [p.label, `${fmt(p.y)} ${unit}`, ...(line?.length ? [l ? `${fmt(l.y)} ${unit}` : '–'] : [])]; }).reverse() }}>
    <div ref={ref} className="plot"><svg width={w} height={height} role="img" aria-label={`${title}. ${summary || ''} Use the arrow keys to read values.`} onPointerMove={move} {...keys}>
      {ticks.map((t) => <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 7} y={y(t) + 4} textAnchor="end" className="tick">{fmt(t)}</text></g>)}
      {(xLabels || []).filter((l) => l.x >= x0 && l.x <= x1).map((l) => <text key={l.x} x={Math.min(w - 26, Math.max(L + 14, x(l.x)))} y={height - 6} textAnchor="middle" className="tick">{l.text}</text>)}
      {target ? <g><line x1={L} x2={w - R} y1={y(target)} y2={y(target)} className="ref" /><text x={w - R} y={y(target) - 5} textAnchor="end" className="ref-text">Goal {fmt(target)}</text></g> : null}
      {P && <line x1={x(P.x)} x2={x(P.x)} y1={T} y2={height - B} className="cross" />}
      {line?.length ? points.map((p, k) => <circle key={k} cx={x(p.x)} cy={y(p.y)} r={points.length > 90 ? 2.2 : 3} className="raw" />) : null}
      {main.length > 1 ? <path d={`M${main.map((p) => `${x(p.x).toFixed(1)} ${y(p.y).toFixed(1)}`).join('L')}`} className="trend" /> : null}
      <circle cx={x((P || main.at(-1)).x)} cy={y((P || main.at(-1)).y)} r="5" className="end" />
    </svg>{P && <Tip x={x(P.x)} w={w}><b>{fmt(P.y)} {unit}</b><span>{P.label}</span>{near && line?.length ? <span>{names[0]}: {fmt(near.y)}</span> : null}</Tip>}</div>
  </Frame>;
}

export function Scatter({ title, points, xName, yName, fx, fy, height = 250, summary }) {
  const [ref, w] = useWidth(); const [i, set, keys] = useCursor(points.length); const id = useId();
  if (!points.length) return <Frame title={title} summary={summary}><p className="empty-chart">No matched pairs yet.</p></Frame>;
  const L = 52; const B = 40; const T = 12; const R = 22; const tx = nice(Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x)), w < 420 ? 3 : 5); const ty = nice(Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y)), 4, [5, 10, 15, 30, 60, 120, 300]);
  const x = (v) => L + ((w - L - R) * (v - tx[0])) / (tx.at(-1) - tx[0]); const y = (v) => T + ((height - T - B) * (v - ty[0])) / (ty.at(-1) - ty[0]);
  return <Frame title={title} summary={summary} table={{ head: ['Date', xName, yName], rows: points.map((p) => [p.label, fx(p.x), fy(p.y)]) }}>
    <div ref={ref} className="plot"><svg width={w} height={height} role="img" aria-labelledby={id} {...keys}><title id={id}>{`${title}. ${points.length} pairs. Faster is higher.`}</title>
      {ty.map((t) => <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 7} y={y(t) + 4} textAnchor="end" className="tick">{fy(t)}</text></g>)}
      {tx.map((t) => <text key={t} x={x(t)} y={height - 22} textAnchor="middle" className="tick">{fx(t)}</text>)}<text x={(L + w) / 2} y={height - 5} textAnchor="middle" className="tick">{xName}</text>
      {points.map((p, k) => <g key={k} onPointerEnter={() => set(k)}><circle cx={x(p.x)} cy={y(p.y)} r="13" fill="transparent" /><circle cx={x(p.x)} cy={y(p.y)} r={i === k ? 6.5 : 4.5} className="end" /></g>)}
    </svg>{i !== null && <Tip x={x(points[i].x)} w={w}><b>{fy(points[i].y)}</b><span>{fx(points[i].x)}</span><span>{points[i].label}</span></Tip>}</div>
  </Frame>;
}
