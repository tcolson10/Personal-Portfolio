// The Coach's call. Pure and deterministic: same inputs, same verdict. No model involved.
import { addDays, daysBetween, weekStart } from './dates.mjs';
import { runsBetween, sum, weekly } from './analytics.mjs';
import { M_PER_MI, MARATHON_M } from './units.mjs';

export const RULES = {
  volumeWeeks: 6, consistencyWeeks: 8, runsPerWeek: 3, longWindowDays: 70, effortWindowDays: 112,
  projectionLong: 24000, projectionEffort: 10000, taperDays: 21, staleHours: 48, riegel: 1.06, riegelSlow: 1.15,
};
// Conventions from ordinary first-marathon plans. Shown to the owner as assumptions.
const STAGES = [
  { from: 141, name: 'Base', long: 13000, volume: 24000 },
  { from: 85, name: 'Build', long: 19000, volume: 35000 },
  { from: 22, name: 'Peak', long: 27000, volume: 48000 },
  { from: 1, name: 'Taper', long: 27000, volume: 48000 },
];
export const stageFor = (days) => STAGES.find((s) => days >= s.from) || STAGES[STAGES.length - 1];
export const riegel = (seconds, from, to, exponent = RULES.riegel) => seconds * (to / from) ** exponent;

const HARD = new Set(['race', 'time_trial']);

export function coachVerdict({ runs, race, goalSeconds, today, now, sync = null, excludedStrava = 0 }) {
  const days = daysBetween(today, race.date);
  const distance = race.distance || MARATHON_M;
  const stage = stageFor(days);
  const known = runs.filter((r) => r.date <= today && r.distance > 0);
  const stale = Boolean(sync && sync.connected && (!sync.lastSuccess || Date.parse(now) - Date.parse(sync.lastSuccess) > RULES.staleHours * 3600000));

  // In the taper, volume is judged on the weeks before it began, so resting costs nothing.
  const taper = days > 0 && days <= RULES.taperDays;
  const anchor = taper ? addDays(race.date, -RULES.taperDays) : today;
  const fullEnd = addDays(weekStart(anchor), -1);
  const volFrom = addDays(fullEnd, -(7 * RULES.volumeWeeks - 1));
  const avgWeek = sum(runsBetween(known, volFrom, fullEnd), (r) => r.distance) / RULES.volumeWeeks;
  const conWeeks = weekly(known.filter((r) => r.date <= fullEnd), fullEnd, RULES.consistencyWeeks);
  const steady = conWeeks.filter((w) => w.count >= RULES.runsPerWeek).length;
  const longFrom = addDays(today, -RULES.longWindowDays);
  const longest = runsBetween(known, longFrom, today).reduce((m, r) => (!m || r.distance > m.distance ? r : m), null);
  const effortFrom = addDays(today, -RULES.effortWindowDays);
  const effort = runsBetween(known, effortFrom, today)
    .filter((r) => HARD.has(r.kind) && r.distance >= 4900 && r.distance < distance * 0.95 && r.moving > 0)
    .sort((a, b) => b.distance - a.distance || (a.date < b.date ? 1 : -1))[0] || null;

  // Races use elapsed time, because the clock does not stop at aid stations.
  const effortSeconds = effort ? effort.elapsed || effort.moving : null;
  const scenario = effort ? {
    run: effort, seconds: effortSeconds,
    fast: riegel(effortSeconds, effort.distance, distance), slow: riegel(effortSeconds, effort.distance, distance, RULES.riegelSlow),
    supported: effort.distance >= RULES.projectionEffort && Boolean(longest) && longest.distance >= RULES.projectionLong,
  } : null;

  const check = (value, need) => (value >= need ? 'yes' : value >= need * 0.75 ? 'close' : 'no');
  const evidence = {
    longRun: { state: longest ? check(longest.distance, stage.long) : 'no', value: longest?.distance ?? null, need: stage.long, run: longest, from: longFrom, to: today },
    volume: { state: check(avgWeek, stage.volume), value: avgWeek, need: stage.volume, from: volFrom, to: fullEnd },
    consistency: { state: steady >= 6 ? 'yes' : steady >= 4 ? 'close' : 'no', value: steady, need: 6, of: RULES.consistencyWeeks, from: conWeeks[0].start, to: fullEnd },
    speed: { state: !scenario ? 'missing' : scenario.fast <= goalSeconds ? 'yes' : scenario.fast <= goalSeconds * 1.05 ? 'close' : 'no', from: effortFrom, to: today },
  };

  const missing = [];
  if (!effort) missing.push('a recent hard effort of 5K or longer, tagged Race or Time trial');
  else if (effort.distance < RULES.projectionEffort) missing.push('a hard effort of 10K or longer, since a 5K says little about 26 miles');
  if (!longest || longest.distance < RULES.projectionLong) missing.push(`a long run of at least ${Math.round(RULES.projectionLong / M_PER_MI)} miles in the last 10 weeks`);
  if (excludedStrava) missing.push(`${excludedStrava} Strava-only ${excludedStrava === 1 ? 'run' : 'runs'} left out of the analysis (change this in Settings)`);

  const span = known.length ? daysBetween(known.reduce((m, r) => (r.date < m ? r.date : m), today), today) : 0;
  let status;
  if (days < 0) status = 'after';
  else if (days === 0) status = 'raceday';
  else if (!known.length) status = 'empty';
  else if (stale) status = 'stale';
  else if (known.length < 6 || span < 21) status = 'thin';
  else {
    const e = [evidence.longRun, evidence.volume, evidence.consistency].map((x) => x.state);
    const endurance = e.every((s) => s === 'yes') ? 'yes' : e.includes('no') ? 'no' : 'close';
    if (endurance === 'yes' && evidence.speed.state === 'yes' && scenario.supported) status = 'supported';
    else if (endurance === 'no' && evidence.speed.state === 'yes') status = 'speed-only';
    else if (endurance !== 'no') status = 'on-track';
    else status = 'building';
  }

  const HEADLINES = {
    empty: 'No runs to judge yet.', stale: 'On hold until the data catches up.', thin: 'Too early to call.',
    building: 'Not there yet. The base comes first.', 'speed-only': 'The speed is showing up. The endurance hasn’t.',
    'on-track': 'On schedule for this stage.', supported: 'The evidence supports the goal.',
    raceday: 'It’s race day.', after: 'The race is run.',
  };
  const NEXT = {
    empty: 'Add one run, from a file or by hand, and the picture starts.',
    stale: 'Sync or reconnect, then read this again. A quiet feed is not a quiet week.',
    thin: 'Three more ordinary weeks of runs will say more than any single one.',
    building: evidence.longRun.state === 'no' ? 'Watch whether the longest run inches up over the next few weeks.' : 'Watch the number of weeks with three or more runs.',
    'speed-only': 'Watch the long run. It is the number that decides whether that speed travels.',
    'on-track': effort ? 'Watch how the longest run feels at an easy pace.' : 'If it suits your body and plan, a 10K effort would show how fitness is moving.',
    supported: 'Nothing to prove. Arrive healthy.',
    raceday: 'First half patient. That’s the whole note.', after: 'Log the result, then rest.',
  };
  const confidence = scenario?.supported && evidence.consistency.state === 'yes' ? 'moderate' : 'low';
  return {
    status, headline: HEADLINES[status], next: NEXT[status], days, stage: stage.name, taper, stale,
    evidence, scenario, projection: scenario?.supported && days > 0 && !stale ? { fast: scenario.fast, slow: scenario.slow } : null,
    missing: days > 0 ? missing : [], confidence, runCount: known.length, goalSeconds, distance,
  };
}
