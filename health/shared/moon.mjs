// When the moon is really full. Meeus's method with the big corrections, good to within the hour.
import { localParts, TZ } from './dates.mjs';
const rad = (deg) => (deg * Math.PI) / 180; const HOUR = 3600000;
/** The full moon nearest `now`, both in milliseconds. */
export function fullMoon(now) {
  const at = (k) => { const T = k / 1236.85; const M = rad(2.5534 + 29.1053567 * k); const m = rad(201.5643 + 385.81693528 * k); const F = rad(160.7108 + 390.67050284 * k);
    const day = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.40614 * Math.sin(m) + 0.17302 * Math.sin(M) + 0.01614 * Math.sin(2 * m) + 0.01043 * Math.sin(2 * F) + 0.00734 * Math.sin(m - M) - 0.00515 * Math.sin(m + M) + 0.00209 * Math.sin(2 * M); return (day - 2440587.5) * 24 * HOUR - 70000; };
  const k = Math.round((now / HOUR / 24 + 2440587.5 - 2451550.09766) / 29.530588861 - 0.5) + 0.5; return [k - 1, k, k + 1].map(at).reduce((a, b) => (Math.abs(b - now) < Math.abs(a - now) ? b : a));
}
/** Dark out in Ogden, and the moon is as full as it gets. */
export function wolfNight(now, tz = TZ) { const hour = Number(localParts(now, tz).time.slice(0, 2)); return (hour >= 19 || hour < 6) && Math.abs(fullMoon(now) - now) < 16 * HOUR; }
