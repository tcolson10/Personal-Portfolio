import { useId, useRef, useState } from 'react';
import { useApp } from './state.js';
import { useReduced, useTicker } from './motion.js';

const P = {
  gear: 'M4 7h9m5 0h2M4 17h2m5 0h9M15.5 7a2 2 0 1 0 .01 0M8.5 17a2 2 0 1 0 .01 0', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', replay: 'M4 12a8 8 0 1 0 3-6.2L4 8m0-4v4h4', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', warn: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  fire: 'M12.500 2c.6 3.800 5.500 6.300 5.500 12a6 6 0 0 1-12 .3c0-2.700 1.300-4.400 2.500-5.800.2 1.600.8 2.500 1.700 3C11.800 9 12.800 5.800 12.500 2z',
};
export const Icon = ({ name, size = 22 }) => <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={P[name]} /></svg>;
export const Button = ({ kind = '', icon, busy, children, ...p }) => <button type="button" className={`btn ${kind ? `btn-${kind}` : ''}`} disabled={busy || p.disabled} {...p}>{icon && <Icon name={icon} size={19} />}{children && <span>{busy ? 'Working…' : children}</span>}</button>;

export function Field({ label, hint, suffix, ...p }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><div className="input"><input id={id} {...p} />{suffix && <span className="suffix">{suffix}</span>}</div>{hint && <p className="hint">{hint}</p>}</div>;
}
export const Segmented = ({ label, value, options, onChange }) => { const n = useId(); return <fieldset className="seg"><legend className="sr">{label}</legend>{options.map(([v, t]) => <label key={String(v)} className={value === v ? 'on' : ''}><input type="radio" name={n} checked={value === v} onChange={() => onChange(v)} />{t}</label>)}</fieldset>; };
export const Section = ({ title, aside, children, className = '', id }) => <section className={`section ${className}`} id={id}><header className="section-head"><h2>{title}</h2>{aside}</header>{children}</section>;
export const Stat = ({ label, value, note }) => <div className="stat"><dt>{label}</dt><dd>{value}</dd>{note && <dd className="note">{note}</dd>}</div>;

/** Runs an async action with busy and error state. */
export function useAction() {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const run = async (fn) => { setBusy(true); setError(''); try { return await fn(); } catch (e) { setError(e.message); return undefined; } finally { setBusy(false); } };
  return { busy, error, run, setError };
}
export const ErrorNote = ({ children }) => (children ? <p className="error" role="alert"><Icon name="warn" size={18} />{children}</p> : null);

/** Counts to `value` once on arrival. Screen readers only get the real number. */
export function CountTo({ value, from }) {
  const reduced = useReduced(); const el = useRef(null); const age = useRef(0); const [done, setDone] = useState(false);
  useTicker(el, (dt) => { age.current += dt; const k = Math.min(1, age.current / 1.1); el.current.textContent = String(Math.round(from + (value - from) * (1 - (1 - k) ** 4))); if (k === 1) setDone(true); }, !reduced && !done);
  return <><span className="sr">{value}</span><span ref={el} aria-hidden="true" key={value}>{value}</span></>;
}
export function Link({ to, children, ...p }) { const { go } = useApp(); return <a href={`/health${to === '/' ? '' : to}`} {...p} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(to); }}>{children}</a>; }
export const Crumb = ({ to = '/', children = 'Home' }) => <Link to={to} className="crumb"><Icon name="back" size={18} />{children}</Link>;
