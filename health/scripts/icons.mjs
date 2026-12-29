// The logo is Trev's own head, cut from the sprite, so it always matches him.
import { crc32, deflateSync } from 'node:zlib';
import { writeFile } from 'node:fs/promises';
import { drawLogo } from '../shared/trev.mjs';

const css = (v) => `#${[v & 255, (v >> 8) & 255, (v >> 16) & 255].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
/** One path per colour, one box per run of pixels. */
function svg(p) {
  const paths = new Map(); for (let y = 0; y < p.h; y += 1) for (let x = 0; x < p.w;) { const v = p.d[y * p.w + x]; let n = 1; while (x + n < p.w && p.d[y * p.w + x + n] === v) n += 1; if (v) paths.set(v, `${paths.get(v) || ''}M${x} ${y}h${n}v1h-${n}z`); x += n; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.w} ${p.h}" shape-rendering="crispEdges">${[...paths].map(([v, d]) => `<path fill="${css(v)}" d="${d}"/>`).join('')}</svg>\n`;
}
function png(p, size) {
  const raw = Buffer.alloc((size * 4 + 1) * size); for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) raw.writeUInt32LE(p.d[Math.floor((y * p.h) / size) * p.w + Math.floor((x * p.w) / size)], y * (size * 4 + 1) + 1 + x * 4);
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]); const out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(size); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export async function writeIcons(out) { await writeFile(`${out}/logo.svg`, svg(drawLogo())); for (const n of [180, 512]) await writeFile(`${out}/logo-${n}.png`, png(drawLogo({ tile: '#fdf0da' }), n)); }
