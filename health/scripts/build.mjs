// Bundles the private app into public/health-assets, apart from the homepage bundle.
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { writeIcons } from './icons.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = `${root}public/health-assets`;
export async function buildClient({ minify = true } = {}) {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await build({
    entryPoints: { app: `${root}health/client/main.jsx` }, outdir: out, bundle: true, minify, format: 'esm', target: ['es2020', 'safari15'],
    jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.woff2': 'file' }, assetNames: '[name]-[hash]', legalComments: 'none', logLevel: 'warning',
  });
  await cp(`${root}health/client/static`, out, { recursive: true });
  await writeIcons(out);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await buildClient();
