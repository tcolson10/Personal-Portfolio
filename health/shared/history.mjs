// Everything, month by month, back to the first thing on record.
import { mean, sum } from './analytics.mjs';
/** 'YYYY-MM' for every month from `a` to `b`, both included. */
export function months(a, b) { const out = []; let [y, m] = a.split('-').map(Number); for (let k = a.slice(0, 7); k <= b.slice(0, 7);) { out.push(k); m += 1; if (m > 12) { m = 1; y += 1; } k = `${y}-${String(m).padStart(2, '0')}`; } return out; }
/** Miles by month. A month with no runs is a real zero, once he has started. */
export function runMonths(runs, today) { if (!runs.length) return []; const first = runs.reduce((a, r) => (r.date < a ? r.date : a), today); return months(first, today).map((month) => { const list = runs.filter((r) => r.date.startsWith(month)); return { month, count: list.length, distance: sum(list, (r) => r.distance) }; }); }
/** The average of each number for each month that has any, newest first. */
export function bodyMonths(days, keys) { const by = {}; for (const [date, d] of Object.entries(days)) for (const k of keys) if (d[k] != null) ((by[date.slice(0, 7)] ||= {})[k] ||= []).push(d[k]); return Object.keys(by).sort().reverse().map((month) => ({ month, ...Object.fromEntries(Object.entries(by[month]).map(([k, v]) => [k, mean(v)])) })); }
/** Newest, longest or fastest first. Anything under a mile doesn't get to be the fastest. */
export function sortRuns(runs, how) { const pace = (r) => r.moving / r.distance; if (how === 'far') return [...runs].sort((a, b) => b.distance - a.distance); if (how === 'fast') return runs.filter((r) => r.moving > 0 && r.distance >= 1600).sort((a, b) => pace(a) - pace(b)); return runs; }
