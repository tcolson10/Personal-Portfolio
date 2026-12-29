// All settings come from server-side environment variables. Nothing here reaches the browser.
export function loadConfig(env = process.env) {
  const production = env.VERCEL_ENV === 'production';
  // Preview deployments run on synthetic data only, even if a database URL leaks into them.
  const sandbox = !production && (env.VERCEL_ENV === 'preview' || env.HEALTH_SANDBOX === '1');
  const list = (env.STRAVA_OWNER_ATHLETE_ID || '').trim();
  return {
    production, sandbox,
    origin: (env.HEALTH_ORIGIN || '').replace(/\/$/, '') || null,
    databaseUrl: sandbox ? null : env.DATABASE_URL || env.POSTGRES_URL || null,
    encryptionKey: env.TOKEN_ENCRYPTION_KEY || null,
    previousEncryptionKey: env.TOKEN_ENCRYPTION_KEY_PREVIOUS || null,
    cronSecret: env.CRON_SECRET || null,
    strava: {
      clientId: env.STRAVA_CLIENT_ID || null, clientSecret: env.STRAVA_CLIENT_SECRET || null,
      ownerId: /^\d{1,20}$/.test(list) ? list : null, verifyToken: env.STRAVA_WEBHOOK_VERIFY_TOKEN || null,
      subscriptionId: env.STRAVA_WEBHOOK_SUBSCRIPTION_ID || null,
    },
  };
}
export const canSignIn = (c) => Boolean(!c.sandbox && c.databaseUrl && c.origin && c.encryptionKey && c.strava.clientId && c.strava.clientSecret && c.strava.ownerId);
