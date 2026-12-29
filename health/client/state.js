import { createContext, useContext, useMemo } from 'react';
import { localDate } from '../shared/dates.mjs';
import * as A from '../shared/analytics.mjs';
import { coachVerdict } from '../shared/coach.mjs';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
export const SOURCE = { strava: 'Strava', gpx: 'GPX file', tcx: 'TCX file', garmin_csv: 'Garmin file', strava_export: 'Strava export', manual: 'Entered by hand', sample: 'Sample data', renpho_csv: 'Scale file' };
export const sourceName = (s) => SOURCE[s] || s;
export const KIND = { easy: 'Easy', long: 'Long', workout: 'Workout', race: 'Race', time_trial: 'Time trial' };

export function useDerived(data) {
  return useMemo(() => {
    if (!data) return null;
    const today = localDate(data.now, data.timezone); const { prefs } = data;
    const runs = data.runs.filter(A.isRun);
    const analysis = prefs.includeStrava ? runs : runs.filter((r) => r.source !== 'strava');
    const excludedStrava = runs.length - analysis.length;
    const pick = (type) => (type === 'weight' && prefs.sources.weight ? data.measurements.filter((m) => m.source === prefs.sources.weight) : data.measurements);
    const series = Object.fromEntries(['weight', 'body_fat', 'muscle_mass', 'lean_mass', 'skeletal_muscle', 'resting_hr', 'hrv_sdnn', 'hrv_rmssd'].map((t) => [t, A.dailySeries(pick(t), t)]));
    const s = data.strava; const connected = ['connected', 'limited', 'reconnect'].includes(s.status);
    const verdict = coachVerdict({ runs: analysis, race: data.race, goalSeconds: data.race.goalSeconds, today, now: data.now, excludedStrava, sync: connected && prefs.includeStrava ? { connected, lastSuccess: s.lastSuccess } : null });
    const last = (t) => series[t].at(-1) || null;
    const metrics = { weight: series.weight.length ? A.trailingAverage(series.weight, last('weight').date).value : null, bodyFat: last('body_fat')?.value ?? null, muscle: last('muscle_mass')?.value ?? null };
    return { today, runs, analysis, excludedStrava, series, verdict, metrics, last, nights: A.nightly(data.sleep, prefs.sources.sleep), milestones: A.milestones(runs), connected };
  }, [data]);
}
