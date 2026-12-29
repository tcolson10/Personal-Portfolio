import { useEffect, useId, useRef, useState } from 'react';

const P = {
  journey: 'M3 20l6-11 4 6 3-5 5 10zM17 5.5a1.5 1.5 0 1 1 0 .01', runs: 'M4 16c4 0 4-8 8-8s3 6 8 6M4 16v.01M20 14v.01M4 20h16', plan: 'M6 21V4m0 0h11l-2.5 4L17 12H6', body: 'M4 18a8 8 0 1 1 16 0M12 18l4-6M7 18h.01M17 18h.01', settings: 'M4 7h9m5 0h2M4 17h2m5 0h9M15.5 7a2 2 0 1 0 .01 0M8.5 17a2 2 0 1 0 .01 0',
  plus: 'M12 5v14M5 12h14', sync: 'M20 11a8 8 0 0 0-14-4L4 9m0-5v5h5M4 13a8 8 0 0 0 14 4l2-2m0 5v-5h-5', close: 'M6 6l12 12M18 6L6 18', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', replay: 'M4 12a8 8 0 1 0 3-6.2L4 8m0-4v4h4', check: 'M5 13l4 4L19 7', near: 'M5 12h14', cross: 'M7 7l10 10M17 7L7 17', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', file: 'M7 3h7l4 4v14H7zM14 3v4h4', scale: 'M5 5h14v14H5zM9 10a4 4 0 0 1 6 0M12 10l1-2', moon: 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z', warn: 'M12 4l9 16H3zM12 10v4M12 17v.01', out: 'M14 5h5v14h-5M10 8l-4 4 4 4M6 12h9',
};
export const Icon = ({ name, size = 22 }) => <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={P[name]} /></svg>;
export const Button = ({ kind = '', icon, busy, children, ...p }) => <button type="button" className={`btn ${kind ? `btn-${kind}` : ''}`} disabled={busy || p.disabled} {...p}>{icon && <Icon name={icon} size={19} />}{children && <span>{busy ? 'Working…' : children}</span>}</button>;

export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null); const id = useId();
  useEffect(() => { const d = ref.current; const from = document.activeElement; d.showModal(); return () => { d.close(); from?.focus?.(); }; }, []);
  return <dialog ref={ref} className={wide ? 'wide' : ''} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()}>
    <div className="dialog-in"><header><h2 id={id}>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button></header>{children}</div></dialog>;
}
export function Field({ label, hint, suffix, ...p }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><div className="input">{p.options ? <select id={id} {...p} options={undefined}>{p.options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select> : p.rows ? <textarea id={id} {...p} /> : <input id={id} {...p} />}{suffix && <span className="suffix">{suffix}</span>}</div>{hint && <p className="hint">{hint}</p>}</div>;
}
export const Segmented = ({ label, value, options, onChange }) => { const n = useId(); return <fieldset className="seg"><legend className="sr">{label}</legend>{options.map(([v, t]) => <label key={String(v)} className={value === v ? 'on' : ''}><input type="radio" name={n} checked={value === v} onChange={() => onChange(v)} />{t}</label>)}</fieldset>; };
export const Toggle = ({ label, hint, checked, onChange }) => <label className="toggle"><input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span className="track" aria-hidden="true" /><span><b>{label}</b>{hint && <small>{hint}</small>}</span></label>;
export const Section = ({ title, aside, children, className = '', id }) => <section className={`section ${className}`} id={id}><header className="section-head"><h2>{title}</h2>{aside}</header>{children}</section>;
export const Stat = ({ label, value, note }) => <div className="stat"><dt>{label}</dt><dd>{value}</dd>{note && <dd className="note">{note}</dd>}</div>;

/** Runs an async action with busy and error state. */
export function useAction() {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const run = async (fn) => { setBusy(true); setError(''); try { return await fn(); } catch (e) { setError(e.message); return undefined; } finally { setBusy(false); } };
  return { busy, error, run, setError };
}
export const ErrorNote = ({ children }) => (children ? <p className="error" role="alert"><Icon name="warn" size={18} />{children}</p> : null);
