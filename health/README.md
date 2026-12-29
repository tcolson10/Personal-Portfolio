# Trev's Health

A private, single-owner training journal at `/health`. It is separate from the portfolio: its own bundle (`public/health-assets`, built by esbuild), one Vercel Function (`api/health.mjs`) and a Postgres database. The homepage bundle does not include any of it.

| Path | What it holds |
| --- | --- |
| `shared/` | Pure logic used by both sides: units, dates, pacing, analytics, coach, parsers, avatar rig |
| `server/` | Routing, sign-in, Strava, phone ingest, storage |
| `client/` | The React app |
| `migrations/` | SQL, applied in name order by `yarn health:migrate` |
| `sandbox/` | Made-up data for previews and tests. Never loaded in production |

## Run it locally

```sh
yarn install
yarn health:sandbox   # synthetic data at http://localhost:3000/health
yarn health:test      # logic, parser and security tests, in-process Postgres
yarn health:e2e       # browser tests
```

`yarn health:dev` uses `.env.local` and a real database. Set `HEALTH_ORIGIN=http://localhost:3000`; Strava allows localhost callbacks.

## Environments

- **Production** needs every variable in `.env.example`. If one needed for sign-in is missing, sign-in stays closed.
- **Preview** always runs the sandbox. It ignores `DATABASE_URL`, so a preview can't touch real data. Scope all secrets to Production only.

## First production setup

1. In Vercel, open the `personal-portfolio` project, then Storage, and create a Postgres database (Neon has a free plan). Connect it to **Production** only.
2. Add the variables. `vercel env add NAME production --sensitive` prompts for the value without showing it. Generate secrets with `openssl rand -base64 32` (`TOKEN_ENCRYPTION_KEY`) and `openssl rand -hex 32` (`CRON_SECRET`, `STRAVA_WEBHOOK_VERIFY_TOKEN`).
3. `HEALTH_ORIGIN` is `https://www.trevorcolson.com`, because the bare domain redirects to `www`.
4. In Strava's API settings, the callback domain is `trevorcolson.com`. The full callback is `https://www.trevorcolson.com/api/health/strava/callback`.
5. Put the production `DATABASE_URL` in `.env.local`, then run `node --env-file=.env.local health/scripts/migrate.mjs`.
6. Deploy, open `/health` and connect Strava.
7. Register the webhook once the site is live:
   ```sh
   node --env-file=.env.local health/scripts/webhook.mjs status     # read only
   node --env-file=.env.local health/scripts/webhook.mjs register   # refuses to replace an existing one
   ```
   Save the printed ID as `STRAVA_WEBHOOK_SUBSCRIPTION_ID` and redeploy. Check that `STRAVA_WEBHOOK_VERIFY_TOKEN` in `.env.local` matches production.

## How data arrives

- **Strava** is primary; Garmin runs come through it. A full pass runs twice a day by cron (Vercel Hobby allows each cron once a day, so there are two). Webhooks add new runs within minutes. "Sync now" works any time, once a minute.
- **Phone**: Settings, "Set up iPhone", makes a write-only key for Health Auto Export and lists the steps. The app's automation feature is paid. iOS decides when background exports run.
- **Files**: GPX, TCX, scale CSV, Garmin activity CSV, Strava bulk-export `activities.csv`, Health Auto Export JSON.
- **Garmin Health API** is for approved business partners, so sleep score, HRV (RMSSD), stress and Body Battery are manual entries.

## Strava's rules, and what they changed

From the [API Policy](https://www.strava.com/legal/api_policy) in force since June 1, 2026:

- **Seven-day cache (6.2).** Every Strava row has an expiry. Each full sync renews it; expired rows are hidden at once and deleted by cron. Tracks and best efforts have their own age and are dropped after six days, then fetched again when a run is opened.
- **Deletions within 48 hours (6.3).** A finished sync removes anything Strava no longer lists.
- **No AI (5.3).** No model is called anywhere. Jokes are a fixed list.
- **"Analytics" (5.4).** The wording doesn't say whether a private dashboard for its own athlete counts. Strava runs are displayed and totalled, but the coach and comparisons skip them unless the owner turns on "Let the coach use Strava runs".
- **Export.** The app's export leaves Strava rows out. Imported files and notes are kept without expiry.

## Security notes

Sessions are random tokens stored as SHA-256 hashes, in `__Host-` HttpOnly SameSite=Lax cookies for 30 days, and each request rechecks the configured athlete ID. Changes need the exact site origin and a custom header. Strava tokens are AES-256-GCM encrypted. Logs contain a route and an error code, never values.

**Rotating the encryption key:** move the current key to `TOKEN_ENCRYPTION_KEY_PREVIOUS`, set a new `TOKEN_ENCRYPTION_KEY`, redeploy, sign in again, then remove the previous one. **Rotating the Strava secret:** generate a new one in Strava and update Vercel.

## Backup, retention and rollback

Settings has an export of everything entered or imported. Neon keeps its own short restore history. Disconnecting Strava revokes access and deletes its data at once.

To roll back the site, promote the previous deployment in Vercel. The migration only adds tables, so older code runs beside it. To remove the feature, revert the merge.
