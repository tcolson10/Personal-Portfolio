import { addDays, daysBetween, localDate } from './dates.mjs';
import { fmtDuration, fmtHours, kgToLb, M_PER_MI } from './units.mjs';
import { changeOver, mean, trailingAverage } from './analytics.mjs';

export const series = (days, key) => Object.keys(days).filter((d) => days[d][key] != null).sort().map((date) => ({ date, value: days[date][key] }));
/** What the body data says today, in kg and minutes. Anything older than ten days counts as unknown. */
export function bodyNow(days, today) {
  const fresh = (s) => (s.length && daysBetween(s.at(-1).date, today) <= 10 ? s.at(-1) : null); const w = series(days, 'weight'); const f = series(days, 'fat'); const s = series(days, 'sleep');
  const week = s.filter((x) => x.date > addDays(today, -7)); const month = changeOver(w, today, 28);
  // Where he started: the average of the first five readings. The cartoon is drawn against this.
  const start = (x) => (x.length ? mean(x.slice(0, 5).map((p) => p.value)) : null); const last = fresh(w);
  return { weight: last ? trailingAverage(w, last.date).value : null, weighed: w.at(-1)?.date || null, month: month.ok ? month.delta : null, start: start(w), fat: fresh(f)?.value ?? null, startFat: start(f), startLean: start(series(days, 'lean')), startBmi: start(series(days, 'bmi')), sleep: s.length && daysBetween(s.at(-1).date, today) <= 2 ? s.at(-1) : null, sleepAvg: week.length > 2 ? mean(week.map((x) => x.value)) : null };
}
export function bodyFacts(days, race, now) {
  const today = localDate(now); const b = bodyNow(days, today); const lb = (kg) => `${Math.abs(kgToLb(kg)).toFixed(1)} lb`; const left = daysBetween(today, race.date);
  return [
    `Today is ${new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${today}T12:00:00Z`))}.`,
    left > 0 ? `The ${race.name} is in ${left} days. His goal is ${fmtDuration(race.goalSeconds)}, which is ${fmtDuration((race.goalSeconds / race.distance) * M_PER_MI)} a mile for 26.2 miles.` : `The ${race.name} was ${-left} days ago.`,
    b.weight ? `Weight: ${lb(b.weight)}, 7-day average.` : b.weighed ? `He has not stepped on the scale in ${daysBetween(b.weighed, today)} days.` : 'No weight on record.',
    b.month != null && `Weight change over 28 days: ${b.month > 0 ? 'up' : 'down'} ${lb(b.month)}.`, b.weight && b.start && `Since he started tracking: ${b.weight > b.start ? 'up' : 'down'} ${lb(b.weight - b.start)}.`,
    b.fat && `Body fat, by a bathroom scale: ${b.fat.toFixed(1)}%.`, b.sleep && `Last night's sleep: ${fmtHours(b.sleep.value)}.`, b.sleepAvg && `Average sleep this week: ${fmtHours(b.sleepAvg)}.`,
  ].filter(Boolean);
}
