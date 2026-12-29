import { canSignIn } from './config.mjs';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const A = '/health-assets'; const PITCH = 'Help Trev run to the Ogden Marathon. Do not punch Bigfoot.';
const shell = (title, body, extra = '') => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow, noarchive"><meta name="referrer" content="no-referrer"><meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#1c1230"><title>${esc(title)}</title>
<link rel="icon" href="${A}/logo.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${A}/logo-180.png"><link rel="manifest" href="${A}/manifest.webmanifest">
<link rel="stylesheet" href="${A}/app.css">${extra}</head><body>${body}</body></html>`;

/** `guest` is the public version, which reads the open feed. */
export const appPage = (guest = false) => shell('Trev’s Health', '<div id="app"><p class="boot">Loading Trev’s Health…</p></div><noscript><p class="boot">Trev’s Health needs JavaScript.</p></noscript>', `${guest ? `<meta name="trev-guest" content="1"><meta name="description" content="${PITCH}"><meta property="og:title" content="Trev’s Health"><meta property="og:description" content="${PITCH}"><meta property="og:image" content="https://www.trevorcolson.com${A}/logo-180.png">` : ''}<script type="module" src="${A}/app.js"></script>`);

const MESSAGES = {
  denied: 'Strava access was declined, so nothing was connected.', scope: 'Strava did not share your activities. Sign in again and leave “View data about your activities” checked.',
  owner: 'That Strava account can’t open this dashboard.', expired: 'That sign-in link expired or was already used. Please start again.', failed: 'Strava sign-in did not finish. Please try again.', out: 'You’re signed out.',
};
export function signInPage(ctx, code) {
  const msg = Object.hasOwn(MESSAGES, code || '') ? `<p class="gate-note" role="status">${esc(MESSAGES[code])}</p>` : '';
  let action;
  if (ctx.config.sandbox) {
    action = `<form method="post" action="/api/health/sandbox/enter"><button class="btn btn-primary">Open the sandbox</button></form><p class="fine">This is a preview. Everything inside is made-up sample data, and nothing you change is kept.</p>`;
  } else if (canSignIn(ctx.config)) {
    action = `<a class="strava-connect" href="/api/health/strava/connect"><img src="${A}/connect-with-strava.svg" alt="Connect with Strava" height="48"></a><p class="fine">Owner only. Signing in lets this app read the owner’s runs, including private ones, to show them here. It never writes to Strava. Access can be withdrawn and data deleted at any time in Settings. <a href="/health/privacy">Privacy</a></p>`;
  } else action = '<p class="gate-note">Sign-in isn’t available yet.</p>';
  return shell('Trev’s Health: sign in', `<main class="gate"><div class="gate-card"><img src="${A}/logo.svg" alt="" width="72" height="72"><h1>Trev’s Health</h1><p>This door is just for Trev. <a href="/health">Everybody else plays here.</a></p>${msg}${action}</div></main>`);
}
export const privacyPage = (runs = false) => shell('Trev’s Health: privacy', `<main class="gate"><article class="gate-card prose"><h1>Privacy</h1>
<p>Trev’s Health is a game anybody can play, and behind a sign-in, a training journal with one user, its owner. The owner has chosen to show visitors their weight, body measurements, sleep and daily activity${runs ? ', and their runs, without start times, exact places or anything marked private' : ''}. It collects nothing from visitors. No one else can sign in, and nothing is sold.</p>
<h2>What it collects</h2><p>With the owner’s permission it reads their running activities from the Strava API. The owner’s own phone can also send their weight, body measurements, sleep, steps, calories, floors climbed and resting heart rate from Apple Health.</p>
<h2>How it is kept</h2><p>Strava data is a temporary copy, removed within seven days unless refreshed, and within 48 hours of being deleted on Strava. Access tokens are encrypted. The site runs on Vercel and stores its data in Google Firestore.</p>
<h2>AI</h2><p>If the owner switches it on, jokes are written by Anthropic’s Claude from the owner’s weight, body fat, sleep and race date. No Strava data is sent to any AI system or analytics service.</p>
<h2>Withdrawing consent and deletion</h2><p>Disconnecting in Settings, or removing the app in Strava’s settings, ends access and deletes the Strava data held here. Settings confirms when deletion is complete.</p>
<h2>Strava</h2><p>Strava may monitor and collect usage data about this app’s use of its API and use it for its own business purposes. Strava’s own privacy policy governs what Strava does.</p>
<h2>Contact</h2><p>Use the contact section on <a href="https://www.trevorcolson.com/">trevorcolson.com</a>.</p><p><a href="/health">Back</a></p></article></main>`);
