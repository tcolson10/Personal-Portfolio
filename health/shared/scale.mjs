/** What the page can say about him, in the order it says it. kind: mass (kg), pct, min, or a plain number. `good` is the way he wants it to go. */
export const SCALE = [['weight', 'Weight', 'mass', -1], ['fat', 'Body fat', 'pct', -1], ['lean', 'Everything but fat', 'mass', 1], ['fatMass', 'Fat', 'mass', -1], ['bmi', 'BMI', 'num', -1]];
export const DAILY = [['steps', 'Steps', 'count', 1], ['active', 'Active calories', 'count', 1], ['flights', 'Floors climbed', 'count', 1], ['sleep', 'Sleep', 'min', 1], ['rhr', 'Resting heart rate', 'count', -1]];
/** Adds what can be worked out from the rest: how many pounds of him are fat. */
export function fillIn(days) { return Object.fromEntries(Object.entries(days).map(([date, d]) => [date, d.weight != null && d.fat != null ? { ...d, fatMass: d.weight * (d.fat / 100) } : d])); }
const pick = (steps, v) => steps.find(([top]) => v < top)[1];
/** How the cartoon was decided, in words. `cut` and `size` come from `build` in trev.mjs. */
export function describe({ bodyFat, size }) {
  return { fat: bodyFat == null ? null : pick([[9.05, 'Shredded'], [12.05, 'Ripped'], [16, 'Lean'], [20, 'Fit enough'], [25, 'Soft'], [31, 'Round'], [101, 'Very round']], bodyFat), muscle: size == null ? null : pick([[18, 'Skinny'], [19.5, 'Ordinary'], [21, 'Solid'], [22.5, 'Strong'], [24.5, 'Jacked'], [99, 'Huge']], size) };
}
