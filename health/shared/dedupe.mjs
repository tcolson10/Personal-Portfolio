/** 'same' merges, 'review' asks the owner, null keeps both. */
export function compareRuns(a, b) {
  if (a.externalId && b.externalId && a.externalId === b.externalId) return 'same';
  const sa = Date.parse(a.start); const sb = Date.parse(b.start);
  const da = (a.elapsed || a.moving || 0) * 1000; const db = (b.elapsed || b.moving || 0) * 1000;
  const gap = Math.abs(sa - sb);
  const dist = Math.abs(a.distance - b.distance) / Math.max(a.distance, b.distance, 1);
  const durs = [['moving', 'moving'], ['elapsed', 'elapsed']].filter(([x]) => a[x] && b[x]).map(([x]) => Math.abs(a[x] - b[x]) / Math.max(a[x], b[x]));
  const dur = durs.length ? Math.min(...durs) : 1;
  if (gap <= 120000 && dist <= 0.03 && dur <= 0.05) return 'same';
  const overlap = Math.min(sa + da, sb + db) - Math.max(sa, sb);
  if (overlap > 0.5 * Math.min(da || 1, db || 1) && da && db) return 'review';
  if (gap <= 120000 && dist <= 0.1) return 'review';
  return null;
}
// First-party records win, so history survives when a provider cache expires.
export const SOURCE_RANK = { manual: 5, gpx: 4, tcx: 4, garmin_csv: 3, strava_export: 2, strava: 0, sample: 0 };
