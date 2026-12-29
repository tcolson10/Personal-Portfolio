# Trev's Health

A private, one-person page at `/health`: a marathon countdown, a roast, the latest run and a cartoon of the runner. Runs come from Strava. Weight, body fat and sleep come from the owner's iPhone. Nothing is typed in.

It is separate from the portfolio site. Its code is in `health/`, it has one function (`api/health.mjs`) and its own bundle (`public/health-assets`, built and ignored by Git).

## Run it

```
yarn health:sandbox   # made-up data, no accounts, http://localhost:3000/health
yarn health:dev       # real settings from .env.local
yarn health:test      # server and data tests
yarn health:e2e       # browser tests: phone, tablet, desktop, Safari engine
```

## Where things are

| Path | What it does |
| --- | --- |
| `server/app.mjs` | Every route, in one place |
| `server/db.mjs` | Small document store: Firestore in production, memory in the sandbox and tests |
| `server/strava.mjs` | Sign-in, token refresh, sync, webhook, deletion |
| `server/body.mjs`, `shared/phone.mjs` | The phone upload and how it is read |
| `shared/roasts.mjs` | The app's own jokes |
| `server/roast.mjs` | Jokes written by Claude (optional) |
| `shared/avatar.mjs`, `client/Trev.jsx`, `client/Scene.jsx` | The cartoon and how it moves |

## Settings

See `.env.example`. In Vercel they belong to **Production only**. Preview deployments always run the sandbox, even if real settings reach them.

`FIREBASE_SERVICE_ACCOUNT` is the service account JSON, or that JSON in base64. The browser never talks to Firestore, so its rules deny everything:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} { allow read, write: if false; }
  }
}
```

After the first production deploy, `yarn health:webhook status` shows whether a Strava webhook exists and `yarn health:webhook register` adds one if there is none (load the settings into the shell first). Without a webhook the app still syncs twice a day and whenever it is opened.

## Rules the code keeps

- **One owner.** Only the configured Strava athlete can sign in, and every request checks again.
- **Strava's seven days.** Run data is a copy that is hidden and deleted within seven days unless a sync refreshes it. Disconnecting deletes it at once.
- **No Strava data in AI prompts.** Strava's API agreement forbids it. Claude only gets weight, body fat, sleep and the race. Jokes about runs come from `shared/roasts.mjs`.
- **The phone key can only add** weight and sleep. Only its hash is stored.
- **This repository is public.** No personal numbers in code, tests or commits. The sandbox routes are in the open Pacific.
