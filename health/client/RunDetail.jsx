import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from './state.js';
import { api } from './api.js';
import * as U from '../shared/units.mjs';
import { fmtDate } from '../shared/dates.mjs';
import { halfSplit, hasRoute, hasTimes, sampleAt } from '../shared/track.mjs';
import { useReduced, useTicker, useWidth } from './motion.js';
import { useRoute } from './RouteDrawing.jsx';
import { TrevSprite } from './Sprite.jsx';
import { Crumb, ErrorNote, Icon, Link, Section, Segmented, Stat } from './ui.jsx';

export function RunDetail({ id }) {
  const { data, prefs } = useApp(); const u = prefs.units; const r = data.runs.find((x) => x.id === id); const [x, setX] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { let on = true; if (r) api(`${data.guest ? 'open/' : ''}runs/${r.id}`).then((v) => on && setX(v)).catch((e) => on && setErr(e.message)); return () => { on = false; }; }, [r?.id]);
  if (!r) return <><Crumb to="/runs">All runs</Crumb><p>That run isn’t here anymore.</p></>;
  const i = data.runs.indexOf(r); const [newer, older] = [data.runs[i - 1], data.runs[i + 1]]; const splits = x?.splits?.[u]; const half = x?.track ? halfSplit(x.track) : null; const paces = splits?.map((s) => s.seconds / s.length) || []; const best = Math.min(...paces); const worst = Math.max(...paces);
  return <><div className="run-nav"><Crumb to="/runs">All runs</Crumb><nav aria-label="Other runs">{newer && <Link to={`/runs/${newer.id}`} className="btn"><span>Newer</span></Link>}{older && <Link to={`/runs/${older.id}`} className="btn"><span>Older</span></Link>}</nav></div>
    <div className="page-head"><h1>{r.name}</h1><p className="muted">{fmtDate(r.date, { weekday: 'long', month: 'long', day: 'numeric' })}{r.time && `, ${r.time}`}</p></div>
    <dl className="stats big"><Stat label="Distance" value={U.fmtDist(r.distance, u, 2)} /><Stat label="Pace" value={U.fmtPace(r.moving ? r.moving / r.distance : null, u)} /><Stat label="Time" value={U.fmtDuration(r.moving)} />{r.climb != null && <Stat label="Climb" value={U.fmtElev(r.climb, u)} />}{r.hr && <Stat label="Heart rate" value={`${Math.round(r.hr)} bpm`} />}</dl>
    <ErrorNote>{err || x?.notice}</ErrorNote>
    {x && (hasRoute(x.track) || x.outline || hasTimes(x.track)) ? <Replay track={x.track} outline={x.outline} units={u} /> : <p className="muted">{!x && !err ? 'Loading the route…' : r.indoor ? 'Treadmill. The route is a dot.' : 'No route was recorded.'}</p>}
    {splits?.length > 0 && <Section title="Splits">{half && <p>{Math.abs(half.diff) < 2 ? 'Dead even halves.' : `Second half was ${U.fmtDuration(Math.abs(half.diff))} ${half.diff < 0 ? 'faster' : 'slower'}.`}</p>}<table className="splits"><thead><tr><th scope="col">{U.distUnit(u)}</th><th scope="col">Pace</th><th scope="col" className="wide-col"><span className="sr">Speed</span></th></tr></thead><tbody>{splits.map((s, k) => <tr key={s.index}><td>{s.partial ? U.toDist(s.length, u).toFixed(2) : s.index}</td><td>{U.fmtPace(paces[k], u, false)}</td><td className="wide-col"><span className="speed" aria-hidden="true"><i style={{ width: `${worst > best ? 35 + 65 * ((worst - paces[k]) / (worst - best)) : 100}%`, '--i': k }} /></span></td></tr>)}</tbody></table></Section>}
    {!data.sandbox && !data.guest && <p><a className="strava-link" href={`https://www.strava.com/activities/${r.id}`} target="_blank" rel="noopener noreferrer">View on Strava</a></p>}</>;
}

function Replay({ track, outline, units }) {
  const reduced = useReduced(); const timed = hasTimes(track); const shape = hasRoute(track) ? track : outline; const box = useRef(null); const [wrap, w] = useWidth(700); const h = Math.round(Math.min(420, Math.max(240, w * 0.56))); const route = useRoute(shape, w, h, 38);
  const total = timed ? track.t.at(-1) : 1; const [t, setT] = useState(0); const [playing, setPlaying] = useState(!reduced); const [speed, setSpeed] = useState(1); const tRef = useRef(0); const run = useRef({ face: 1, x: null });
  const seek = (v) => { tRef.current = Math.max(0, Math.min(total, v)); setT(tRef.current); };
  // One pass takes about 24 seconds at normal speed, whatever the run length.
  useTicker(box, (dt) => { const n = tRef.current + (dt * total * speed) / 24; if (n >= total) { seek(total); setPlaying(false); } else seek(n); }, playing && timed);
  const at = timed ? sampleAt(track, 't', t) : null; const unitM = U.metersPer(units);
  const marks = useMemo(() => { if (!timed || !hasRoute(track) || !route) return []; const out = []; const n = Math.floor(track.d.at(-1) / unitM); const every = Math.ceil(n / 14); for (let i = every; i <= n; i += every) { const s = sampleAt(track, 'd', i * unitM); if (s.lat != null) out.push({ i, t: s.t, p: route.at(s.lat, s.lng) }); } return out; }, [track, route, unitM]);
  const done = useMemo(() => { if (!route || !timed || !hasRoute(track)) return ''; let s = ''; for (let i = 0; i < track.t.length && track.t[i] <= t; i += 1) if (track.lat[i] != null) { const [x, y] = route.at(track.lat[i], track.lng[i]); s += `${s ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; } if (at?.lat != null) { const p = route.at(at.lat, at.lng); s += `${s ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`; } return s; }, [route, track, t]);
  const pos = at?.lat != null && route ? route.at(at.lat, at.lng) : null;
  // He faces the way he is going, and only turns once the route clearly has.
  if (pos) { const c = run.current; if (c.x == null) c.x = pos[0]; else if (Math.abs(pos[0] - c.x) > 5) { c.face = pos[0] > c.x ? 1 : -1; c.x = pos[0]; } }
  const pace = useMemo(() => (timed ? smoothPace(track) : null), [track]);
  return <Section title="Replay"><div ref={box} className="replay"><div ref={wrap}>
    {route && <svg width={w} height={h} className="route big" role="img" aria-label="Route drawn on a plain grid, without a map"><defs><pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" className="grid" fill="none" /></pattern></defs><rect width={w} height={h} fill="url(#grid)" /><path d={route.d} className={timed ? 'route-under' : 'route-line'} />{timed && <path d={done} className="route-line" />}{marks.map((m) => <g key={m.i} transform={`translate(${m.p.join(' ')})`} className={`mile ${t >= m.t ? 'hit' : ''}`}><circle r="9" /><text y="3.6" textAnchor="middle">{m.i}</text></g>)}{pos && <g transform={`translate(${pos[0].toFixed(1)} ${pos[1].toFixed(1)})`}>{playing && <circle r="6" className="pulse" />}<circle r="6" className="runner" /></g>}</svg>}{pos && <div className="mini" ref={(e) => { if (e) e.style.transform = `translate(${Math.round(pos[0] - 23)}px, ${Math.round(pos[1] - 60)}px) scaleX(${run.current.face})`; }}><TrevSprite mode={playing ? 'run' : 'stand'} scale={1} fps={speed > 1 ? 16 : 11} /></div>}
    {timed && <><div className="controls"><button type="button" className="play" aria-label={playing ? 'Pause' : t >= total ? 'Replay' : 'Play'} onClick={() => { if (t >= total) seek(0); setPlaying(!playing); }}><Icon name={playing ? 'pause' : t >= total ? 'replay' : 'play'} /></button><input type="range" min="0" max={Math.ceil(total)} step="1" value={Math.round(t)} aria-label="Position in the run" aria-valuetext={`${U.fmtDuration(t)}, ${U.fmtDist(at.d, units)}`} onChange={(e) => { setPlaying(false); seek(Number(e.target.value)); }} /><Segmented label="Speed" value={speed} onChange={setSpeed} options={[[0.5, '½×'], [1, '1×'], [3, '3×']]} /></div>
      <dl className="stats live"><Stat label="Time" value={U.fmtDuration(t)} /><Stat label="Distance" value={U.fmtDist(at.d, units, 2)} /><Stat label="Pace" value={U.fmtPace(pace[at.index], units)} />{track.ele && <Stat label="Elevation" value={U.fmtElev(at.ele, units)} />}{track.hr && <Stat label="Heart rate" value={at.hr ? `${Math.round(at.hr)} bpm` : '–'} />}</dl>
      <Profile track={track} values={pace.map((p) => (p ? p * unitM : null))} name="Pace" fmt={(v) => U.fmtDuration(v)} invert d={at.d} onSeek={(dist) => { setPlaying(false); seek(sampleAt(track, 'd', dist).t); }} w={w} units={units} />
      {track.ele && <Profile track={track} values={track.ele.map((e) => (e == null ? null : units === 'metric' ? e : e / U.M_PER_FT))} name="Elevation" fmt={(v) => Math.round(v).toLocaleString('en-US')} area d={at.d} onSeek={(dist) => { setPlaying(false); seek(sampleAt(track, 'd', dist).t); }} w={w} units={units} />}</>}
    {!timed && <p className="muted">Only the route’s outline is available, so there is nothing to replay.</p>}</div></div></Section>;
}
function smoothPace(track, win = 200) {
  const { t, d } = track; let a = 0; let b = 0;
  return d.map((x, i) => { while (d[a] < x - win / 2) a += 1; while (b < d.length - 1 && d[b] < x + win / 2) b += 1; const m = d[b] - d[a]; const s = t[b] - t[a]; return m > 10 && s / m < 1.5 ? s / m : null; });
}
function Profile({ track, values, name, fmt, invert, area, d, onSeek, w, units }) {
  const H = 96; const L = 48; const T = 20; const B = 14; const v = values.filter((x) => x != null); if (!v.length) return null;
  let lo = Math.min(...v); let hi = Math.max(...v); const min = invert ? 60 : 20; if (hi - lo < min) { const m = (hi + lo) / 2; lo = m - min / 2; hi = m + min / 2; }
  const total = track.d.at(-1); const x = (m) => L + ((w - L - 6) * m) / total; const y = (q) => T + (H - T - B) * (invert ? (q - lo) / (hi - lo) : 1 - (q - lo) / (hi - lo)); let pen = false; let p = '';
  values.forEach((q, i) => { if (q == null) { pen = false; return; } p += `${pen ? 'L' : 'M'}${x(track.d[i]).toFixed(1)} ${y(q).toFixed(1)}`; pen = true; });
  const go = (e) => { const r = e.currentTarget.getBoundingClientRect(); onSeek(Math.max(0, Math.min(total, ((e.clientX - r.left - L) / (w - L - 6)) * total))); };
  return <svg width={w} height={H} className="profile" role="img" aria-label={`${name} by distance, from ${fmt(lo)} to ${fmt(hi)}. Use the slider above to read values.`} onPointerDown={go} onPointerMove={(e) => e.buttons && go(e)}><text x={L} y="11" className="tick">{name}{invert ? ` per ${U.distUnit(units)}, faster is higher` : `, ${U.elevUnit(units)}`}</text>{[lo, hi].map((q) => <text key={q} x={L - 7} y={y(q) + 4} textAnchor="end" className="tick">{fmt(q)}</text>)}<line x1={L} x2={w - 6} y1={H - B} y2={H - B} className="grid" />{area && <path d={`${p}V${H - B}H${L}Z`} className="area" />}<path d={p} className={`trend ${area ? 'alt' : ''}`} /><line x1={x(d)} x2={x(d)} y1={T} y2={H - B} className="cross" /></svg>;
}
