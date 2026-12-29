import { MARATHON_M, HALF_M, metersPer } from './units.mjs';
import { daysBetween } from './dates.mjs';

/**
 * Seconds to reach `d` metres. `negativeSplit` is the fraction of half-time moved
 * from the second half to the first (0.02 means the first half is 2% slower).
 */
export function timeAt(d, { distance = MARATHON_M, goalSeconds, negativeSplit = 0 }) {
  const half = distance / 2;
  const first = (goalSeconds / 2) * (1 + negativeSplit);
  if (d <= half) return (d / half) * first;
  return first + ((d - half) / half) * (goalSeconds - first);
}

/** Segments are differences of rounded cumulatives, so they always sum to the target exactly. */
export function buildSplits({ distance = MARATHON_M, goalSeconds, negativeSplit = 0, step }) {
  const rows = [];
  let prev = 0;
  let prevD = 0;
  for (let i = 1; ; i += 1) {
    const d = Math.min(i * step, distance);
    const last = d >= distance - 1e-6;
    const cumulative = last ? Math.round(goalSeconds) : Math.round(timeAt(d, { distance, goalSeconds, negativeSplit }));
    rows.push({ index: i, distance: last ? distance : d, segment: cumulative - prev, length: d - prevD, cumulative, partial: d - prevD < step - 1e-6 });
    prev = cumulative;
    prevD = d;
    if (last) return rows;
  }
}

export function keyCheckpoints(opts) {
  const { distance = MARATHON_M, goalSeconds } = opts;
  return [
    ['5K', 5000], ['10K', 10000], ['Halfway', distance / 2], ['30K', 30000],
    ['20 miles', 20 * metersPer('imperial')], ['Finish', distance],
  ].filter(([label, d]) => d < distance || label === 'Finish')
    .sort((a, b) => a[1] - b[1])
    .map(([label, d]) => ({ label, distance: d, cumulative: Math.round(d === distance ? goalSeconds : timeAt(d, opts)) }));
}

export function racePhase(raceDate, today) {
  const days = daysBetween(today, raceDate);
  return { days, phase: days > 0 ? 'before' : days === 0 ? 'raceday' : 'after' };
}
export const isMarathon = (d) => Math.abs(d - MARATHON_M) < 1;
export { MARATHON_M, HALF_M };
