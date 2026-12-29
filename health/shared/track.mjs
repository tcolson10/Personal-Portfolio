// Track = parallel arrays: t (s from start), d (m), and optional lat, lng, ele, hr, cad.
const R = 6371008.8;
const rad = (x) => (x * Math.PI) / 180;
export function haversine(a1, o1, a2, o2) {
  const h = Math.sin(rad(a2 - a1) / 2) ** 2 + Math.cos(rad(a1)) * Math.cos(rad(a2)) * Math.sin(rad(o2 - o1) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
const has = (a) => Array.isArray(a) && a.some((v) => v != null);
export const hasTimes = (t) => has(t?.t) && t.t.length > 1;
export const hasRoute = (t) => has(t?.lat) && has(t?.lng);

/** Standing still is anything under 0.5 m/s, or a recording gap over 30 s with little movement. */
export function movingSeconds(t, from = 0, to = t.t.length - 1) {
  let s = 0;
  for (let i = from + 1; i <= to; i += 1) {
    const dt = t.t[i] - t.t[i - 1];
    if (dt > 0 && (t.d[i] - t.d[i - 1]) / dt >= 0.5) s += dt;
  }
  return s;
}

export function elevationGain(ele, threshold = 3) {
  const e = (ele || []).filter((v) => v != null);
  if (e.length < 2) return null;
  let gain = 0; let ref = e[0];
  for (const v of e) {
    if (v - ref >= threshold) { gain += v - ref; ref = v; } else if (v < ref) ref = v;
  }
  return gain;
}

/** Real splits, interpolated at each unit boundary. Returns [] without timed points. */
export function splitsFrom(track, unitM) {
  if (!hasTimes(track) || !has(track.d)) return [];
  const { t, d } = track;
  const total = d[d.length - 1];
  const out = [];
  let i = 1; let startT = t[0]; let startIdx = 0; let from = 0;
  const avg = (arr, a, b) => {
    if (!has(arr)) return null;
    const v = arr.slice(a, b + 1).filter((x) => x != null);
    return v.length ? v.reduce((p, c) => p + c, 0) / v.length : null;
  };
  while (from < total - 1) {
    const target = Math.min(from + unitM, total);
    while (i < d.length - 1 && d[i] < target) i += 1;
    const span = d[i] - d[i - 1];
    const f = span > 0 ? (target - d[i - 1]) / span : 1;
    const at = t[i - 1] + (t[i] - t[i - 1]) * Math.min(1, Math.max(0, f));
    const length = target - from;
    if (length > unitM * 0.02) {
      out.push({ index: out.length + 1, length, seconds: at - startT, partial: length < unitM * 0.999, hr: avg(track.hr, startIdx, i), gain: has(track.ele) ? elevationGain(track.ele.slice(startIdx, i + 1)) : null });
    }
    startT = at; startIdx = i; from = target;
  }
  return out;
}

/** Second half against first half. Negative means a faster finish. */
export function halfSplit(track) {
  if (!hasTimes(track)) return null;
  const mid = track.d[track.d.length - 1] / 2;
  const at = sampleAt(track, 'd', mid).t;
  const total = track.t[track.t.length - 1] - track.t[0];
  const first = at - track.t[0];
  return first > 0 ? { first, second: total - first, diff: total - 2 * first } : null;
}

export function sampleAt(track, key, value) {
  const a = track[key];
  let lo = 0; let hi = a.length - 1;
  if (value <= a[0]) hi = 0; else if (value >= a[hi]) lo = hi;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= value) lo = m; else hi = m; }
  const f = a[hi] > a[lo] ? Math.min(1, Math.max(0, (value - a[lo]) / (a[hi] - a[lo]))) : 0;
  const out = { index: f < 0.5 ? lo : hi };
  for (const k of ['t', 'd', 'lat', 'lng', 'ele', 'hr', 'cad']) {
    const s = track[k];
    if (!s) continue;
    out[k] = s[lo] == null || s[hi] == null ? s[lo] ?? s[hi] ?? null : s[lo] + (s[hi] - s[lo]) * f;
  }
  return out;
}

export function downsample(track, max = 1500) {
  const n = track.d.length;
  if (n <= max) return track;
  const idx = Array.from({ length: max }, (_, i) => Math.round((i * (n - 1)) / (max - 1)));
  return Object.fromEntries(Object.entries(track).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, idx.map((i) => v[i])]));
}

/** Equirectangular fit into a box, corrected for latitude so shapes are not stretched. */
export function projectRoute(lat, lng, w, h, pad = 16) {
  const ok = lat.map((a, i) => a != null && lng[i] != null && Math.abs(a) <= 90 && Math.abs(lng[i]) <= 180);
  const la = lat.filter((_, i) => ok[i]); const lo = lng.filter((_, i) => ok[i]);
  if (la.length < 2) return null;
  const min = (a) => a.reduce((m, v) => Math.min(m, v), Infinity); const max = (a) => a.reduce((m, v) => Math.max(m, v), -Infinity);
  const [a0, a1, o0, o1] = [min(la), max(la), min(lo), max(lo)];
  const k = Math.cos(rad((a0 + a1) / 2));
  const s = Math.min((w - 2 * pad) / Math.max((o1 - o0) * k, 1e-5), (h - 2 * pad) / Math.max(a1 - a0, 1e-5));
  const ox = (w - (o1 - o0) * k * s) / 2; const oy = (h - (a1 - a0) * s) / 2;
  return { at: (a, o) => [ox + (o - o0) * k * s, oy + (a1 - a) * s], metersPerPx: (rad(1) * R) / s };
}

/**
 * The same shape with no place attached: moved to 0, 0, with everything near where it started or stopped cut off,
 * so nobody can lay it over a map and find a front door.
 */
export function hidePlace(track, near = 350) {
  if (!track || !hasRoute(track)) return track;
  const { lat, lng } = track; const ok = lat.map((_, i) => i).filter((i) => lat[i] != null && lng[i] != null); if (!ok.length) return { ...track, lat: null, lng: null };
  const ends = [ok[0], ok.at(-1)]; const k = Math.cos(rad(lat[ok[0]])); const far = (i) => ends.every((e) => haversine(lat[i], lng[i], lat[e], lng[e]) > near); const keep = ok.filter(far);
  if (keep.length < 2) return { ...track, lat: null, lng: null };
  const [a, o] = [lat[keep[0]], lng[keep[0]]]; const seen = new Set(keep);
  return { ...track, lat: lat.map((v, i) => (seen.has(i) ? Number((v - a).toFixed(6)) : null)), lng: lng.map((v, i) => (seen.has(i) ? Number(((v - o) * k).toFixed(6)) : null)) };
}

export function decodePolyline(str) {
  const lat = []; const lng = [];
  let i = 0; let a = 0; let o = 0;
  const next = () => {
    let r = 0; let s = 0; let b;
    do { if (i >= str.length) return null; b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32 && s < 35);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < str.length) {
    const x = next(); const y = next();
    if (x === null || y === null) break;
    a += x; o += y;
    if (Math.abs(a) > 9e6 || Math.abs(o) > 18e6) return null;
    lat.push(a / 1e5); lng.push(o / 1e5);
  }
  return lat.length > 1 ? { lat, lng } : null;
}
