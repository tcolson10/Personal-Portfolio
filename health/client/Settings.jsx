import { useRef, useState } from 'react';
import { ago, useApp } from './state.js';
import { api } from './api.js';
import { Button, Crumb, ErrorNote, Field, Section, Segmented, useAction } from './ui.jsx';

const ERR = { rate_limited: 'Strava asked for a break. It picks up again on its own.', missing_permission: 'Strava didn’t share your runs.', unreachable: 'Strava couldn’t be reached last time.', unavailable: 'Strava had trouble last time.', refresh_failed: 'Strava had trouble last time.' };
const BODY = '[weight dates]\n\n[weight lb]\n\n[fat dates]\n\n[fat]\n\n[sleep starts]\n\n[sleep ends]\n\n[sleep stages]\n';
/** The Renpho app keeps most of its numbers to itself, but it will export them. */
export function RenphoFile() {
  const { data, reload, toast } = useApp(); const act = useAction(); const pick = useRef(null); if (data.sandbox) return null;
  const add = (e) => { const file = e.target.files[0]; e.target.value = ''; if (!file) return; act.run(async () => { if (/\.(xlsx?|pdf|zip)$/i.test(file.name)) throw new Error('That one isn’t a CSV. Pick CSV when Renpho asks.'); const r = await api('body/file', { method: 'POST', body: { text: await file.text() } }); await reload(); toast(`${r.days} ${r.days === 1 ? 'weigh-in' : 'weigh-ins'} added.`); }); };
  return <><div className="row"><input ref={pick} type="file" hidden accept=".csv,text/csv,text/comma-separated-values,text/plain" aria-label="Renpho file" onChange={add} /><Button busy={act.busy} onClick={() => pick.current.click()}>Add Renpho file</Button></div><ErrorNote>{act.error}</ErrorNote></>;
}
const Copy = ({ text, children }) => { const [ok, set] = useState(false); return <Button onClick={() => navigator.clipboard.writeText(text).then(() => { set(true); setTimeout(() => set(false), 1800); }, () => {})}>{ok ? 'Copied' : children}</Button>; };

export function Settings() {
  const { data, prefs, setPrefs, sync, syncing, reload, toast } = useApp(); const s = data.strava; const live = ['connected', 'limited'].includes(s.status); const act = useAction(); const [confirm, setConfirm] = useState('');
  const off = (r, done) => toast(r.revoked === false ? 'Deleted here. Also remove the app in Strava’s settings.' : done);
  return <><Crumb /><div className="page-head"><h1>Settings</h1></div>
    <Section title="Strava"><p>{s.status === 'sandbox' ? 'Sample runs. Strava is off in the preview.' : live ? `Connected. New runs show up on their own.${s.syncedAt ? ` Last checked ${ago(s.syncedAt, data.now)}.` : ''}` : s.status === 'reconnect' ? 'Strava signed you out. Connect it again.' : 'Not connected.'}</p>
      {s.status === 'limited' && <p>Only public runs are shared. Connect again and tick private activities to see them all.</p>}{ERR[s.error] && <p className="muted">{ERR[s.error]}</p>}
      {s.status !== 'sandbox' && <div className="row">{s.status !== 'connected' && <a className="strava-connect" href="/api/health/strava/connect"><img src="/health-assets/connect-with-strava.svg" alt="Connect with Strava" height="48" /></a>}{live && <><Button busy={syncing} onClick={() => sync(true)}>Check now</Button><Button kind="quiet" busy={act.busy} onClick={() => act.run(async () => { const r = await api('strava/disconnect', { method: 'POST' }); await reload(); off(r, 'Strava disconnected and its runs deleted.'); })}>Disconnect</Button></>}</div>}</Section>
    <Phone />
    <Section title="Everything else from Renpho"><p>Renpho only shares weight, body fat, BMI and lean mass with Apple Health. Muscle mass, metabolic age and the rest come from its export: in the Renpho app, export your history as a CSV, save it to Files, then pick it here. Do it again whenever you want fresh numbers. Nothing gets counted twice.</p><RenphoFile /></Section>
    <Section title="Display"><div className="row"><Segmented label="Units" value={prefs.units} onChange={(units) => setPrefs({ units })} options={[['imperial', 'Miles, pounds'], ['metric', 'Kilometers, kilos']]} /><Segmented label="Motion" value={prefs.motion} onChange={(motion) => setPrefs({ motion })} options={[['full', 'Animated'], ['reduced', 'Still']]} /></div></Section>
    <Section title="Leave"><div className="row"><Button onClick={() => act.run(async () => { await api('logout', { method: 'POST' }); window.location.assign('/health'); })}>Sign out</Button></div>
      {!data.sandbox && <form className="row end" onSubmit={(e) => { e.preventDefault(); act.run(async () => { const r = await api('erase', { method: 'POST', body: { confirm } }); setConfirm(''); await reload(); off(r, 'Everything was deleted.'); }); }}><Field label="Type DELETE to erase everything" value={confirm} autoComplete="off" onChange={(e) => setConfirm(e.target.value)} /><Button kind="danger" type="submit" busy={act.busy} disabled={confirm !== 'DELETE'}>Delete it all</Button></form>}<ErrorNote>{act.error}</ErrorNote></Section></>;
}

function Phone() {
  const { data, reload, toast } = useApp(); const { phone, sandbox } = data; const act = useAction(); const [key, setKey] = useState(''); const r = phone.result;
  const make = () => act.run(async () => { setKey((await api('phone', { method: 'POST' })).token); await reload(); });
  return <Section title="Weight and sleep"><p>{phone.last ? `Last sent ${ago(phone.last, data.now)}.` : 'Your scale and watch already save to Apple Health. A free iPhone Shortcut sends it here, so you never type anything in.'}</p>
    {r && r.skipped > 0 && <p className="error">Some of the last upload was skipped: {r.problems.join('. ')}.</p>}
    {!sandbox && <div className="row"><Button kind={phone.on ? '' : 'primary'} busy={act.busy} onClick={make}>{phone.on ? 'Make a new key' : 'Set up iPhone'}</Button>{phone.on && <Button kind="quiet" onClick={() => act.run(async () => { await api('phone', { method: 'DELETE' }); setKey(''); await reload(); toast('The phone key no longer works.'); })}>Turn off</Button>}</div>}<ErrorNote>{act.error}</ErrorNote>
    {key && <div className="card"><p><b>Copy this key now. It’s shown once.</b> It can only add weight and sleep, never read anything.</p><code>{key}</code><Copy text={`Bearer ${key}`}>Copy key</Copy></div>}
    <details open={Boolean(key)}><summary>How to set it up</summary><ol className="steps">
      <li>In the Renpho and Garmin Connect apps, turn on sharing to Apple Health.</li>
      <li>In iPhone Settings, under Apps, Health, turn on “Allow Shortcuts to read data”, if it’s there.</li>
      <li>In Shortcuts, make a new shortcut with three “Find Health Samples” actions: Weight, Body Fat Percentage and Sleep. Set each to Start Date in the last 14 days.</li>
      <li>Add a “Text” action and paste this in. Under each heading, insert that list and pick what the heading says: Start Date, End Date or Value. Set every date to ISO 8601 with time. <Copy text={BODY}>Copy text</Copy></li>
      <li>Add “Get Contents of URL” with this address. Method POST, a header named Authorization with the copied key as its value, and the Text as the request body (File). <Copy text={`${data.origin}/api/health/ingest`}>Copy address</Copy></li>
      <li>Run it once and allow everything. Then add an automation that runs it when you open Strava or Renpho, set to Run Immediately. Your phone is unlocked then, which Health needs.</li></ol></details></Section>;
}
