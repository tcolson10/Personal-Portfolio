// Applies pending migrations to DATABASE_URL. Safe to run twice.
import { openPg, migrate } from '../server/db.mjs';
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) { console.error('DATABASE_URL is not set. See health/README.md.'); process.exit(1); }
const db = await openPg(url);
try { const done = await migrate(db); console.log(done.length ? `Applied: ${done.join(', ')}` : 'Already up to date.'); } finally { await db.close(); }
