import { readdir, readFile } from 'node:fs/promises';

/** Common shape for both drivers: query(text, params) -> rows, tx(fn). */
export async function openPg(url) {
  const { default: pg } = await import('pg');
  pg.types.setTypeParser(1082, (v) => v); // dates stay YYYY-MM-DD
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const u = new URL(url);
  u.searchParams.delete('sslmode'); // certificate checking is set explicitly below
  const pool = new pg.Pool({ connectionString: u.toString(), max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000, ssl: local ? false : { rejectUnauthorized: true } });
  pool.on('error', () => {});
  const wrap = (c) => ({ query: async (t, p) => (await c.query(t, p)).rows });
  return {
    ...wrap(pool),
    async tx(fn) {
      const c = await pool.connect();
      try { await c.query('begin'); const r = await fn(wrap(c)); await c.query('commit'); return r; } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    },
    close: () => pool.end(),
  };
}

export async function openMemory() {
  const { PGlite, types } = await import('@electric-sql/pglite');
  const db = new PGlite({ parsers: { [types.DATE]: (v) => v } });
  const wrap = (c) => ({ query: async (t, p) => (await c.query(t, p)).rows });
  return { ...wrap(db), tx: (fn) => db.transaction((t) => fn(wrap(t))), exec: (s) => db.exec(s), close: () => db.close() };
}

export async function migrate(db, dir = new URL('../migrations/', import.meta.url)) {
  await db.query('create table if not exists health_migrations (name text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await db.query('select name from health_migrations')).map((r) => r.name));
  const applied = [];
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(name)) continue;
    const sql = await readFile(new URL(name, dir), 'utf8');
    await db.tx(async (t) => {
      for (const stmt of sql.replace(/^\s*--.*$/gm, '').split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean)) await t.query(stmt);
      await t.query('insert into health_migrations(name) values ($1)', [name]);
    });
    applied.push(name);
  }
  return applied;
}
