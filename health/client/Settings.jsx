import { useState } from 'react';
import { ago, dayName, useApp } from './state.js';
import { series } from '../shared/facts.mjs';
import { fmtDate } from '../shared/dates.mjs';
import { api } from './api.js';
import { Button, Crumb, ErrorNote, Field, Section, Segmented, useAction } from './ui.jsx';

const ERR = { rate_limited: 'Strava asked for a break. It picks up again on its own.', missing_permission: 'Strava didn’t share your runs.', unreachable: 'Strava couldn’t be reached last time.', unavailable: 'Strava had trouble last time.', refresh_failed: 'Strava had trouble last time.' };
const BODY = '[weight dates]\n\n[weight lb]\n\n[fat dates]\n\n[fat]\n';
const Copy = ({ text, children }) => { const [ok, set] = useState(false); return <Button onClick={() => navigator.clipboard.writeText(text).then(() => { set(true); setTimeout(() => set(false), 1800); }, () => {})}>{ok ? 'Copied' : children}</Button>; };

export function Settings() {
  const { data, prefs, setPrefs, sync, syncing, reload, toast } = useApp(); const s = data.strava; const live = ['connected', 'limited'].includes(s.status); const act = useAction(); const [confirm, setConfirm] = useState('');
  const off = (r, done) => toast(r.revoked === false ? 'Deleted here. Also remove the app in Strava’s settings.' : done);
  return <><Crumb /><div className="page-head"><h1>Settings</h1></div>
    <Section title="Strava"><p>{s.status === 'sandbox' ? 'Sample runs. Strava is off in the preview.' : live ? `Connected. New runs show up on their own.${s.syncedAt ? ` Last checked ${ago(s.syncedAt, data.now)}.` : ''}` : s.status === 'reconnect' ? 'Strava signed you out. Connect it again.' : 'Not connected.'}</p>
      {s.status === 'limited' && <p>Only public runs are shared. Connect again and tick private activities to see them all.</p>}{ERR[s.error] && <p className="muted">{ERR[s.error]}</p>}
      {s.status !== 'sandbox' && <div className="row">{s.status !== 'connected' && <a className="strava-connect" href="/api/health/strava/connect"><img src="/health-assets/connect-with-strava.svg" alt="Connect with Strava" height="48" /></a>}{live && <><Button busy={syncing} onClick={() => sync(true)}>Check now</Button><Button kind="quiet" busy={act.busy} onClick={() => act.run(async () => { const r = await api('strava/disconnect', { method: 'POST' }); await reload(); off(r, 'Strava disconnected and its runs deleted.'); })}>Disconnect</Button></>}</div>}</Section>
    <Phone />
    <Arriving />
    <Section title="Display"><div className="row"><Segmented label="Units" value={prefs.units} onChange={(units) => setPrefs({ units })} options={[['imperial', 'Miles, pounds'], ['metric', 'Kilometers, kilos']]} /><Segmented label="Motion" value={prefs.motion} onChange={(motion) => setPrefs({ motion })} options={[['full', 'Animated'], ['reduced', 'Still']]} /></div></Section>
    <Section title="Leave"><div className="row"><Button onClick={() => act.run(async () => { await api('logout', { method: 'POST' }); window.location.assign('/health'); })}>Sign out</Button></div>
      {!data.sandbox && <form className="row end" onSubmit={(e) => { e.preventDefault(); act.run(async () => { const r = await api('erase', { method: 'POST', body: { confirm } }); setConfirm(''); await reload(); off(r, 'Everything was deleted.'); }); }}><Field label="Type DELETE to erase everything" value={confirm} autoComplete="off" onChange={(e) => setConfirm(e.target.value)} /><Button kind="danger" type="submit" busy={act.busy} disabled={confirm !== 'DELETE'}>Delete it all</Button></form>}<ErrorNote>{act.error}</ErrorNote></Section></>;
}

/** Every number the page can show, where it comes from, and the last day it turned up. */
const FEEDS = [
  ['weight', 'Weight', 'Renpho, through Apple Health'], ['fat', 'Body fat', 'Renpho, through Apple Health'], ['bmi', 'BMI', 'Renpho, through Apple Health'], ['lean', 'Everything but fat', 'Renpho, through Apple Health'],
  ['steps', 'Steps', 'Garmin or iPhone, through Apple Health'], ['active', 'Active calories', 'Garmin, through Apple Health'], ['flights', 'Floors climbed', 'Garmin or iPhone, through Apple Health'], ['rhr', 'Resting heart rate', 'Apple Health, if anything saves it there'],
];
function Arriving() {
  const { data, today } = useApp(); const rows = [['run', 'Runs', 'Garmin, through Strava', data.runs[0]?.date], ...FEEDS.map(([k, name, from]) => [k, name, from, series(data.days, k).at(-1)?.date])];
  return <Section title="What’s coming in"><div className="scroll-x"><table className="feeds"><thead><tr><th scope="col">Number</th><th scope="col">Comes from</th><th scope="col">Newest</th></tr></thead><tbody>{rows.map(([k, name, from, date]) => <tr key={k} className={date ? 'got' : ''}><th scope="row">{name}</th><td>{from}</td><td>{date ? dayName(date, today) : 'Nothing yet'}</td></tr>)}</tbody></table></div>
    <p className="muted">Garmin keeps HRV, Body Battery, stress and training scores inside its own app, so they can’t get here.</p></Section>;
}
/** How far back the weigh-ins go, and what to do when that isn't far enough. */
function Reach() {
  const { data } = useApp(); const first = series(data.days, 'weight')[0]?.date; if (!first) return null;
  return <details><summary>Weigh-ins go back to {fmtDate(first, { month: 'long', year: 'numeric' })}. Missing older ones?</summary><ol className="steps"><li>The first Shortcut only asked for one year. On your iPhone, delete it, get the new one from the steps above, and run it once. It asks for everything Apple Health has.</li><li>Still short? Then Apple Health doesn’t have them. In the Health app, go to Browse, Body Measurements, Weight, Show All Data to see the oldest one. Anything older is only in the Renpho app.</li></ol></details>;
}
function Phone() {
  const { data, reload, toast } = useApp(); const { phone, sandbox } = data; const act = useAction(); const [key, setKey] = useState(''); const r = phone.result;
  const make = () => act.run(async () => { setKey((await api('phone', { method: 'POST' })).token); await reload(); });
  return <Section title="iPhone: Garmin, Renpho and Apple Health"><p>{phone.last ? `Last sent ${ago(phone.last, data.now)}.` : phone.on ? 'The key is made, but the phone hasn’t sent anything yet.' : 'Garmin and Renpho save to Apple Health. A Shortcut on your iPhone sends it here, so you never type anything in.'}</p>
    {r && r.skipped > 0 && <p className="error">Some of the last upload was skipped: {r.problems.join('. ')}.</p>}
    <details open={Boolean(key) || !phone.last}><summary>How to set it up</summary>{/iPhone/.test(navigator.userAgent) ? <p className="muted">It takes a few minutes, once.</p> : <p><b>Open this page on your iPhone to do this.</b> The Shortcut can’t run on a Mac. If a Mac says “Find Health Samples” isn’t supported, nothing is broken. Run it on the phone instead.</p>}<ol className="steps">
      <li><b>Share to Apple Health.</b> In the Health app, tap your picture, then Apps. Open Garmin Connect and turn on everything. Do the same for Renpho Health. If one isn’t listed, turn on Apple Health from that app’s own settings first. In Garmin Connect that’s under More, Settings, Connected Apps.</li>
      <li><b>Let Shortcuts send it.</b> In iPhone Settings, go to Apps, Shortcuts, Advanced, and turn on Allow Sharing Large Amounts of Data.</li>
      <li><b>Make your key</b> and copy it.{phone.on && !key ? ' You already made one. If you didn’t keep it, make a new one and the old one stops working.' : ''}
        {!sandbox && <div className="row"><Button kind={phone.on ? '' : 'primary'} busy={act.busy} onClick={make}>{phone.on ? 'Make a new key' : 'Make my key'}</Button></div>}<ErrorNote>{act.error}</ErrorNote>
        {key && <div className="card"><p><b>Copy this now. It’s shown once.</b> It can only add numbers, never read them.</p><code>{key}</code><Copy text={key}>Copy key</Copy></div>}</li>
      <li><b>Add the Shortcut.</b> Tap the button, then Download, then open the file. Paste your key when it asks, and tap Add Shortcut.<div className="row"><a className="btn btn-primary" href="/health-assets/Trevs-Health.shortcut" download><span>Get the Shortcut</span></a></div></li>
      <li><b>Run it once, on the iPhone.</b> Tap it in the Shortcuts app and allow everything it asks for. The first time asks a lot. When it’s done, your phone says what it sent.</li>
      <li><b>Make it automatic.</b> In Shortcuts, go to Automation and add a new one. Pick App, choose Garmin Connect and Renpho Health, Is Opened, Run Immediately. Then pick Trev’s Health. Now opening either app sends the newest numbers. It can’t run while the phone is locked, because Health is locked too.</li></ol></details>
    {phone.last && <Reach />}
    <details><summary>If the Shortcut won’t open</summary><p className="muted">Build a small one by hand. It covers weight and body fat.</p><ol className="steps">
      <li>In Shortcuts, make a new shortcut with two Find Health Samples actions: Weight and Body Fat Percentage. Set each to Start Date is in the last 7300 days, which is everything.</li>
      <li>Add a Text action and paste this in. Under each heading, insert that list and pick what the heading says: Start Date or Value. Set every date to ISO 8601 with time. If your scale is in kilos, change lb to kg. <Copy text={BODY}>Copy text</Copy></li>
      <li>Add Get Contents of URL with this address. Set Method to POST, add a header named Authorization with your key as its value, and set Request Body to File, using the Text. <Copy text={`${data.origin}/api/health/ingest`}>Copy address</Copy></li></ol></details>
    {phone.on && !sandbox && <div className="row"><Button kind="quiet" onClick={() => act.run(async () => { await api('phone', { method: 'DELETE' }); setKey(''); await reload(); toast('The phone key no longer works.'); })}>Turn off phone sending</Button></div>}</Section>;
}
