import { addDays, daysBetween, weekStart } from './dates.mjs';

export const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun', 'Treadmill']);
export const sum = (a, f = (x) => x) => a.reduce((t, x) => t + (f(x) || 0), 0);
export const mean = (a) => (a.length ? sum(a) / a.length : null);
const within = (iso, from, to) => iso >= from && iso <= to;

export const runsBetween = (runs, from, to) => runs.filter((r) => within(r.date, from, to));

export function weekly(runs, today, weeks = 12) {
  const start = addDays(weekStart(today), -7 * (weeks - 1));
  const out = Array.from({ length: weeks }, (_, i) => ({ start: addDays(start, i * 7), distance: 0, seconds: 0, count: 0, longest: 0 }));
  for (const r of runs) {
    const i = Math.floor(daysBetween(start, r.date) / 7);
    if (i < 0 || i >= weeks || r.date > today) continue;
    const w = out[i];
    w.distance += r.distance; w.seconds += r.moving || 0; w.count += 1;
    w.longest = Math.max(w.longest, r.distance);
  }
  // Weeks before the first known run are unknown history, not zero exercise.
  const first = runs.reduce((m, r) => (!m || r.date < m ? r.date : m), null);
  return out.map((w) => ({ ...w, known: Boolean(first) && addDays(w.start, 6) >= first, current: w.start === weekStart(today) }));
}

/** Trailing calendar-day window that includes today. */
export function rolling(runs, today, days) {
  const list = runsBetween(runs, addDays(today, -(days - 1)), today);
  return { distance: sum(list, (r) => r.distance), seconds: sum(list, (r) => r.moving), count: list.length, longest: list.reduce((m, r) => Math.max(m, r.distance), 0) };
}

export function trailingAverage(series, date, days = 7) {
  const pts = series.filter((p) => within(p.date, addDays(date, -(days - 1)), date));
  return { value: mean(pts.map((p) => p.value)), n: pts.length };
}

/** Compares two 7-day averages. Both windows need `min` weigh-in days, or there is no answer. */
export function changeOver(series, today, days = 28, min = 3) {
  const now = trailingAverage(series, today);
  const then = trailingAverage(series, addDays(today, -days));
  const ok = now.n >= min && then.n >= min;
  return { ok, delta: ok ? now.value - then.value : null, now, then };
}

/** The distances worth a trophy. */
export const RECORDS = [['mile', '1 mile', 1609.344], ['k5', '5K', 5000], ['k10', '10K', 10000], ['half', 'Half marathon', 21097.5], ['full', 'Marathon', 42195]];
/**
 * The fastest time at each distance. Strava finds the quickest 5K hiding inside a longer run. Where it has not said
 * (treadmills, or a run not read yet), a run of just about that length counts at its own average pace.
 */
export function records(runs) {
  return RECORDS.map(([key, label, meters]) => {
    let top = null;
    for (const r of runs) { const whole = r.moving > 0 && r.distance >= meters * 0.995 && r.distance <= meters * 1.05 ? (r.moving / r.distance) * meters : null; const seconds = r.best?.[key] ?? whole; if (seconds > 0 && (!top || seconds < top.seconds)) top = { seconds, run: r }; }
    return { key, label, meters, ...top };
  });
}
/** Average distance of the last finished weeks, counting only weeks since the first run. */
export function weeklyAverage(runs, today, weeks = 8) { const list = weekly(runs, today, weeks + 1).filter((w) => w.known && !w.current); return { distance: mean(list.map((w) => w.distance)), weeks: list.length }; }

/** The usual first-marathon build: a 6-mile long run 20 weeks out, growing evenly to 20 miles 3 weeks out. In meters. */
export function plannedLongRun(daysLeft) { const weeks = daysLeft / 7; return 1609.344 * (6 + 14 * Math.min(1, Math.max(0, (20 - weeks) / 17))); }
