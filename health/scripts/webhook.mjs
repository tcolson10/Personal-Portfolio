// Strava webhook subscription helper. `status` only reads. `register` refuses to replace anything.
const { STRAVA_CLIENT_ID: id, STRAVA_CLIENT_SECRET: secret, STRAVA_WEBHOOK_VERIFY_TOKEN: verify, HEALTH_ORIGIN: origin } = process.env;
const cmd = process.argv[2] || 'status';
const API = 'https://www.strava.com/api/v3/push_subscriptions';
if (!id || !secret) { console.error('STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET are required.'); process.exit(1); }
const r = await fetch(`${API}?${new URLSearchParams({ client_id: id, client_secret: secret })}`);
if (!r.ok) { console.error(`Strava answered ${r.status}.`); process.exit(1); }
const list = await r.json();
console.log(list.length ? list.map((s) => `Subscription ${s.id} -> ${s.callback_url}`).join('\n') : 'No subscription exists.');
if (cmd === 'register') {
  if (list.length) { console.error('One already exists. Nothing was changed.'); process.exit(1); }
  if (!verify || !origin?.startsWith('https://')) { console.error('STRAVA_WEBHOOK_VERIFY_TOKEN and an https HEALTH_ORIGIN are required.'); process.exit(1); }
  const c = await fetch(API, { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secret, callback_url: `${origin}/api/health/strava/webhook`, verify_token: verify }) });
  if (!c.ok) { console.error(`Registration failed with ${c.status}.`); process.exit(1); }
  console.log(`Registered. Set STRAVA_WEBHOOK_SUBSCRIPTION_ID=${(await c.json()).id} in Vercel, then redeploy.`);
}
