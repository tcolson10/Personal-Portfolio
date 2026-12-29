// Local server with the same routing as production. HEALTH_SANDBOX=1 uses synthetic data.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';

const root = fileURLToPath(new URL('../../', import.meta.url));
if (process.env.HEALTH_SANDBOX !== '1' && existsSync(`${root}.env.local`)) process.loadEnvFile(`${root}.env.local`);
const { createApp } = await import('../server/app.mjs');
const port = Number(process.env.PORT || 3000);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf', '.txt': 'text/plain', '.jpg': 'image/jpeg' };
const app = createApp();

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (/^\/(api\/)?health(\/|$)/.test(url.pathname)) {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    const init = { method: req.method, headers };
    if (!['GET', 'HEAD'].includes(req.method)) { init.body = Readable.toWeb(req); init.duplex = 'half'; }
    const r = await app(new Request(url, init), { waitUntil: (p) => p });
    res.statusCode = r.status;
    r.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
    const c = r.headers.getSetCookie(); if (c.length) res.setHeader('set-cookie', c);
    res.end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  const base = existsSync(`${root}build`) ? `${root}build` : `${root}public`;
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = [rel.startsWith('/health-assets/') ? join(root, 'public', rel) : null, join(base, rel), join(base, 'index.html')].filter(Boolean);
  for (const f of file) {
    if (!(await stat(f).catch(() => null))?.isFile()) continue;
    res.setHeader('content-type', TYPES[extname(f)] || 'application/octet-stream');
    res.end(await readFile(f));
    return;
  }
  res.statusCode = 404; res.end();
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/health`));
