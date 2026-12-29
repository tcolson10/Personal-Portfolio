// A tiny software canvas. Everything on screen is drawn into one of these at low resolution,
// then scaled up with hard edges. It has no browser parts, so tests and scripts can draw too.
const cache = new Map();
/** '#rrggbb' to the packed colour ImageData uses (little-endian ABGR). */
export function ink(hex) { let v = cache.get(hex); if (v === undefined) { const n = parseInt(hex.slice(1), 16); v = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; cache.set(hex, v); } return v; }
const R = Math.round;

export class Pixels {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  clear() { this.d.fill(0); return this; }
  dot(x, y, c) { x = R(x); y = R(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = ink(c); }
  rect(x, y, w, h, c) { const v = ink(c); const [x0, y0] = [R(x), R(y)]; for (let j = Math.max(0, y0); j < Math.min(this.h, y0 + R(h)); j += 1) for (let i = Math.max(0, x0); i < Math.min(this.w, x0 + R(w)); i += 1) this.d[j * this.w + i] = v; }
  oval(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1) for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) if (((x - cx) / (rx + 0.25)) ** 2 + ((y - cy) / (ry + 0.25)) ** 2 <= 1) this.dot(x, y, c); }
  /** A line drawn with a square brush `t` pixels wide. */
  line(x0, y0, x1, y1, t, c) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i += 1) this.rect(x0 + ((x1 - x0) * i) / n - (t - 1) / 2, y0 + ((y1 - y0) * i) / n - (t - 1) / 2, t, t, c); }
  /** A rounded limb that can taper from r0 to r1, lit from the upper left. */
  limb(x0, y0, x1, y1, r0, r1, c, shade = c) {
    const r = Math.max(r0, r1) + 1; const [dx, dy] = [x1 - x0, y1 - y0]; const len = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.max(y0, y1) + r; y += 1) for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r; x += 1) {
      const t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / len)); const [ox, oy] = [x - x0 - dx * t, y - y0 - dy * t]; const w = r0 + (r1 - r0) * t; if (ox * ox + oy * oy <= w * w) this.dot(x, y, ox * 0.55 + oy * 0.83 > w * 0.3 ? shade : c);
    }
  }
  /** A picture typed out as rows of letters. `.` and space are see-through. */
  art(rows, x, y, colors, shift = null) { rows.forEach((row, j) => { const s = shift ? shift(j) : 0; for (let i = 0; i < row.length; i += 1) { const c = colors[row[i]]; if (c) this.dot(R(x) + i + s, R(y) + j, c); } }); }
  /** Puts a dark edge around everything drawn so far. */
  edge(c) { const src = this.d.slice(); const v = ink(c); const { w, h } = this; for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = y * w + x; if (!src[i] && ((x && src[i - 1]) || (x < w - 1 && src[i + 1]) || (y && src[i - w]) || (y < h - 1 && src[i + w]))) this.d[i] = v; } return this; }
  stamp(p, x, y, flip = false) { x = R(x); y = R(y); for (let j = Math.max(0, -y); j < p.h && y + j < this.h; j += 1) for (let i = Math.max(0, -x); i < p.w && x + i < this.w; i += 1) { const v = p.d[j * p.w + (flip ? p.w - 1 - i : i)]; if (v) this.d[(y + j) * this.w + x + i] = v; } }
  /** Fills the width with a strip that repeats, starting `offset` pixels in. */
  tile(p, offset, y) { const o = ((R(offset) % p.w) + p.w) % p.w; for (let x = -o; x < this.w; x += p.w) this.stamp(p, x, y); }
}
/** A quarter turn, so whatever faced right now faces up. */
export function turned(p) { const q = new Pixels(p.h, p.w); for (let y = 0; y < p.h; y += 1) for (let x = 0; x < p.w; x += 1) q.d[(p.w - 1 - x) * p.h + y] = p.d[y * p.w + x]; return q; }
export function noise(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
