# Trev's Health

One person's page at `/health`, which anybody can look at and only its owner can change: a marathon countdown, a coach with opinions, a map of how far there is to go, the latest run and a pixel-art runner. Runs come from Strava. Weight, body fat and steps come from the owner's iPhone. Nothing is typed in.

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
| `server/open.mjs` | What visitors get: a list of what goes out, so anything new stays private until it is added |
| `server/db.mjs` | Small document store: Firestore in production, memory in the sandbox and tests |
| `server/strava.mjs` | Sign-in, token refresh, sync, fastest times (read a few runs at a time, within Strava's limits), webhook, deletion |
| `server/body.mjs`, `shared/phone.mjs` | The phone upload and how it is read |
| `shared/roasts.mjs` | Coach's own lines |
| `server/roast.mjs` | Coach's lines written by Claude (optional) |
| `shared/pixels.mjs` | The small pixel canvas everything is drawn on |
| `shared/{trev,coach,world}.mjs` | The runner and the friends he passes, Coach, and the road and map |
| `shared/{places,wilds}.mjs`, `shared/paintbox.mjs` | The places along the road, what lives in each, and the brushes they share |
| `shared/game.mjs` | The game: speed, jumping, snacks, punching, the finish line |
| `shared/{history,scale}.mjs` | Months, sorting, and the words for what the scale says |
| `shared/eggs.mjs`, `shared/moon.mjs` | The surprises on the quiet stretches, and when the moon is really full |
| `shared/scenes.mjs` | What aliens, Bigfoot and Coach do to him if he punches them |
| `shared/gore.mjs` | What a moose does to him, and what aliens do when they are done testing |
| `client/{Sprite,World,Coach,LevelMap}.jsx` | How they move and what they react to |

## Settings

`HEALTH_PUBLIC_RUNS=1` shows runs to visitors, without start times, places or private runs. It is off unless set, because Strava's API terms only allow an app to show runs to the runner. Weight and steps come from the phone and are always shown.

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
- **No Strava data in AI prompts.** Strava's API agreement forbids it. Claude only gets weight, body fat and the race. Lines about runs come from `shared/roasts.mjs`.
- **The phone key can only add** Apple Health numbers (weight, body fat, BMI, lean mass, steps, calories, floors, resting heart rate). Only its hash is stored.
- **This repository is public.** No personal numbers in code, tests or commits. The sandbox routes are in the open Pacific.
