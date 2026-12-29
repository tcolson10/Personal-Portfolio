// All settings come from server-side environment variables. Nothing here reaches the browser.
/** The Firebase service account, as the downloaded JSON or that JSON in base64. */
export function parseAccount(text) {
  if (!text) return null;
  try {
    const a = JSON.parse(text.trim().startsWith('{') ? text : Buffer.from(text, 'base64').toString('utf8'));
    return a.project_id && a.client_email && a.private_key ? a : null;
  } catch { return null; }
}
export function loadConfig(env = process.env) {
  const production = env.VERCEL_ENV === 'production';
  // Previews run on made-up data only, even if real settings leak into them.
  const sandbox = !production && (env.VERCEL_ENV === 'preview' || env.HEALTH_SANDBOX === '1');
  const owner = (env.STRAVA_OWNER_ATHLETE_ID || '').trim();
  return {
    production, sandbox,
    origin: (env.HEALTH_ORIGIN || '').replace(/\/$/, '') || null,
    firebase: sandbox ? null : parseAccount(env.FIREBASE_SERVICE_ACCOUNT),
    claudeKey: sandbox ? null : env.ANTHROPIC_API_KEY || null, claudeModel: env.HEALTH_ROAST_MODEL || 'claude-opus-5-6',
    // Strava only lets an app show runs to the runner. Visitors get them only if the owner has decided to turn this on.
    publicRuns: sandbox || env.HEALTH_PUBLIC_RUNS === '1',
    encryptionKey: env.TOKEN_ENCRYPTION_KEY || null, previousEncryptionKey: env.TOKEN_ENCRYPTION_KEY_PREVIOUS || null,
    cronSecret: env.CRON_SECRET || null,
    strava: {
      clientId: env.STRAVA_CLIENT_ID || null, clientSecret: env.STRAVA_CLIENT_SECRET || null,
      ownerId: /^\d{1,20}$/.test(owner) ? owner : null, verifyToken: env.STRAVA_WEBHOOK_VERIFY_TOKEN || null,
      subscriptionId: env.STRAVA_WEBHOOK_SUBSCRIPTION_ID || null,
    },
  };
}
export const canSignIn = (c) => Boolean(!c.sandbox && c.firebase && c.origin && c.encryptionKey && c.strava.clientId && c.strava.clientSecret && c.strava.ownerId);
export const ownerOf = (c) => (c.sandbox ? 'sandbox:demo' : `strava:${c.strava.ownerId}`);
