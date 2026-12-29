// The app's own jokes. They work with no AI, and they are the only ones that may mention runs.
// Each entry is [needs, line]. `needs` picks the facts it can be told with; a line never guesses.
import { addDays, daysBetween } from './dates.mjs';
import * as U from './units.mjs';
import { rolling } from './analytics.mjs';
import { bodyNow } from './facts.mjs';

export function roastFacts({ runs, days, race, today, units = 'imperial' }) {
  const u = units; const b = bodyNow(days, today); const run = runs[0]; const w7 = rolling(runs, today, 7); const prev = rolling(runs, addDays(today, -7), 7); const long = rolling(runs, today, 56).longest;
  const pace = run?.moving ? run.moving / run.distance : null; const goal = race.goalSeconds / race.distance; const gap = run ? daysBetween(run.date, today) : null; const left = daysBetween(today, race.date); const per = U.metersPer(u);
  return {
    left: left > 0 ? left : null, weeks: left > 13 ? Math.floor(left / 7) : null, goal: U.fmtDuration(race.goalSeconds), goalPace: U.fmtPace(goal, u), unit: u === 'metric' ? 'kilometer' : 'mile',
    dist: run ? U.fmtDist(run.distance, u) : null, pace: pace ? U.fmtPace(pace, u) : null, time: run?.moving ? U.fmtDuration(run.moving) : null, name: run?.name, indoor: run?.indoor || null,
    fresh: gap !== null && gap <= 1 ? 1 : null, gap: gap >= 4 ? gap : null, short: run && run.distance < 5000 ? 1 : null, early: run?.time < '07:00' || null, late: run?.time > '20:00' || null, climb: run?.climb > 100 ? U.fmtElev(run.climb, u) : null,
    slow: pace && pace > goal * 1.04 ? U.fmtDuration((pace - goal) * per) : null, quick: pace && pace <= goal ? 1 : null, finish: pace && pace > goal * 1.04 ? U.fmtDuration(pace * race.distance) : null,
    paused: run?.elapsed - run?.moving > 180 ? U.fmtDuration(run.elapsed - run.moving) : null, hr: run?.hr > 150 ? Math.round(run.hr) : null,
    week: w7.count ? U.fmtDist(w7.distance, u) : null, count: w7.count || null, none: runs.length && !w7.count ? 1 : null, down: w7.count && prev.distance > w7.distance * 1.25 ? U.fmtDist(prev.distance - w7.distance, u) : null, up: prev.count && w7.distance > prev.distance * 1.2 ? 1 : null,
    longest: long ? U.fmtDist(long, u) : null, rest: long && long < race.distance * 0.8 ? U.fmtDist(race.distance - long, u) : null, empty: runs.length ? null : 1,
    weight: b.weight ? U.fmtMass(b.weight, u, 0) : null, gained: b.month > 0.45 ? U.fmtMass(b.month, u) : null, lost: b.month < -0.45 ? U.fmtMass(-b.month, u) : null, flat: b.month !== null && Math.abs(b.month) <= 0.45 ? 1 : null, fat: b.fat ? `${b.fat.toFixed(0)}%` : null, hiding: b.weighed && daysBetween(b.weighed, today) > 7 ? daysBetween(b.weighed, today) : null,
    sleep: b.sleep ? U.fmtHours(b.sleep.value) : null, tired: b.sleep && b.sleep.value < 390 ? U.fmtHours(b.sleep.value) : null, rested: b.sleep && b.sleep.value >= 480 ? U.fmtHours(b.sleep.value) : null,
  };
}

export const LINES = [
  // The run
  ['dist pace', (f) => `${f.dist} at ${f.pace}. Glaciers are filing a complaint about the comparison.`],
  ['dist time', (f) => `You ran for ${f.time} and got ${f.dist} away. Bold escape plan.`],
  ['pace', (f) => `${f.pace}. That’s not a pace, that’s a parade float.`],
  ['pace', (f) => `At ${f.pace}, the headwind was mostly pedestrians passing you.`],
  ['pace slow', (f) => `You’re ${f.slow} per ${f.unit} off goal pace. The goal has stopped sharing its location with you.`],
  ['finish', (f) => `Hold that pace for a whole marathon and you finish in ${f.finish}. They’ll hand you your medal and a broom.`],
  ['finish goal', (f) => `Goal: ${f.goal}. Current trajectory: ${f.finish}. One of those is a time and the other is a shift at work.`],
  ['slow', (f) => `Only ${f.slow} per ${f.unit} to find. Have you checked behind the couch, where you live?`],
  ['quick', () => 'You hit goal pace. Statistically, somebody had to hold your watch.'],
  ['quick', () => 'Goal pace? You? I’d like to see the other suspect.'],
  ['quick dist', (f) => `Goal pace for ${f.dist}. Congratulations on being a marathoner for the length of a podcast ad.`],
  ['fresh dist', (f) => `Fresh ${f.dist} on the board. The knees have asked for a lawyer.`],
  ['fresh name', (f) => `“${f.name}.” You named it that, or Strava did, and either way nobody was proud.`],
  ['short dist', (f) => `${f.dist}. People park farther than that at Costco.`],
  ['short dist', (f) => `${f.dist}? The warm-up called. It wants to know when the run starts.`],
  ['short time', (f) => `${f.time} of running. You spent longer picking the playlist.`],
  ['early', () => 'Up before 7 to run. The birds saw everything, and they’re talking.'],
  ['early', () => 'You ran before sunrise so there’d be no witnesses. Smart.'],
  ['late', () => 'Running after dark. Finally, a form that suits your form.'],
  ['indoor dist', (f) => `${f.dist} on a treadmill. All that effort and you’re still exactly where you started. Metaphor’s free.`],
  ['indoor', () => 'The treadmill said “workout complete.” It says that to everyone, buddy.'],
  ['climb', (f) => `${f.climb} of climbing. The hill would like it known that it won.`],
  ['paused', (f) => `${f.paused} of “stopped time.” That’s not a pause, that’s a residency.`],
  ['paused', (f) => `You stood still for ${f.paused} mid-run. Honestly, your best split.`],
  ['hr', (f) => `Average heart rate ${f.hr}. Your heart ran a marathon. You came along for part of it.`],
  ['hr pace', (f) => `${f.hr} beats a minute to go ${f.pace}. That’s a jet engine bolted to a shopping cart.`],
  // The week
  ['week', (f) => `${f.week} this week. My search history has covered more ground.`],
  ['count', (f) => `${f.count} ${f.count === 1 ? 'run' : 'runs'} in seven days. Mall walkers have a group chat about you.`],
  ['week weeks', (f) => `${f.week} this week, ${f.weeks} weeks to go. I’ve seen better math on a parking ticket.`],
  ['down', (f) => `Down ${f.down} from last week. It’s called a taper when you’ve earned it. This is just leaving.`],
  ['down', (f) => `You dropped ${f.down} off your week like it was a gym membership in February.`],
  ['up', () => 'Mileage is up. Your body has noticed and would like to speak to whoever approved this.'],
  ['up week', (f) => `${f.week} and climbing. Look at you, sprinting toward being mediocre.`],
  // The gap
  ['gap', (f) => `${f.gap} days since your last run. The shoes have started dating other people.`],
  ['gap', (f) => `Day ${f.gap} without a run. We’ve moved your file from “resting” to “furniture.”`],
  ['gap', (f) => `${f.gap} days off. Even your watch thinks it’s being worn to a funeral.`],
  ['gap left', (f) => `${f.gap} days off, ${f.left} days left. At this rate you’ll be carb-loading for a nap.`],
  ['gap', (f) => `It’s been ${f.gap} days. Moss grows on the north side of things that don’t move. Check your north side.`],
  ['none', () => 'Zero runs this week. A perfect record, technically.'],
  ['none', () => 'You ran nowhere this week, and it still took you all seven days.'],
  ['empty', () => 'No runs at all. I’ve been given nothing to work with, which is also how your coach would feel.'],
  ['empty left', (f) => `${f.left} days out and zero runs on file. This is less a training plan and more a hostage situation.`],
  // The race
  ['left', (f) => `${f.left} days until Ogden. The mountains are already embarrassed for you.`],
  ['left', (f) => `${f.left} days. Rome wasn’t built in a day, but Rome also wasn’t this winded.`],
  ['weeks goal', (f) => `${f.weeks} weeks to run ${f.goal}. I’ve seen houseplants with stronger odds.`],
  ['goal', (f) => `${f.goal}. You picked one second under four hours, like a man haggling with God.`],
  ['goalPace', (f) => `You need ${f.goalPace} for four hours. You can’t hold an opinion for four hours.`],
  ['longest rest', (f) => `Longest run lately: ${f.longest}. Leaves just ${f.rest} for the ambulance.`],
  ['longest rest', (f) => `You’ve proven you can run ${f.longest}. The other ${f.rest} is what we in the business call “the marathon.”`],
  ['rest', (f) => `Only ${f.rest} past your longest run. Bring a book. Bring a will.`],
  ['longest', (f) => `${f.longest} is your longest lately. The race calls that “the part where people are still smiling.”`],
  // The body
  ['weight', (f) => `${f.weight}. On race day the course marshals will wave you through as a float.`],
  ['weight', (f) => `${f.weight} of marathoner. The bridge on the course has a posted limit, just saying.`],
  ['weight pace', (f) => `${f.weight} moving at ${f.pace}. In physics that’s called a slow-motion landslide.`],
  ['weight left', (f) => `${f.left} days to drag ${f.weight} across Utah. Pioneers used oxen for this.`],
  ['weight', (f) => `Scale says ${f.weight}. It said it quietly, out of respect.`],
  ['gained', (f) => `Up ${f.gained} in a month. Most people pack for the race a little closer to the date.`],
  ['gained', (f) => `You’ve gained ${f.gained}. Technically you’re the only thing in this app showing growth.`],
  ['gained longest', (f) => `Up ${f.gained} this month. Carb-loading for a race five months early. Visionary.`],
  ['gained', (f) => `Plus ${f.gained}. Your shoes just updated their résumé.`],
  ['gained weight', (f) => `${f.weight}, up ${f.gained}. Drafting behind you has become a premium service.`],
  ['lost', (f) => `Down ${f.lost} this month. The wind has started making plans.`],
  ['lost', (f) => `You lost ${f.lost}. Don’t look for it. It heard about the training plan and left on purpose.`],
  ['lost pace', (f) => `Down ${f.lost} and still running ${f.pace}. So it was never the weight, huh.`],
  ['flat weight', (f) => `Still ${f.weight}. Your weight is the only thing here holding a steady pace.`],
  ['flat', () => 'The scale hasn’t moved in a month. Finally, a training partner on your level.'],
  ['fat', (f) => `${f.fat} body fat. The rest is excuses and Gatorade.`],
  ['fat', (f) => `The scale says ${f.fat} body fat. Scales guess. This one was being nice.`],
  ['fat', (f) => `${f.fat} body fat. In a shipwreck, you’re the flotation device.`],
  ['hiding', (f) => `${f.hiding} days since you faced the scale. It’s not a parole officer. Although.`],
  ['hiding', (f) => `No weigh-in for ${f.hiding} days. The scale filed a missing person report. A large one.`],
  // Sleep
  ['tired', (f) => `${f.tired} of sleep. That’s not a night, that’s a long blink.`],
  ['tired', (f) => `You slept ${f.tired} and plan to run a marathon. Your body thinks it’s being robbed.`],
  ['tired pace', (f) => `${f.tired} asleep, then ${f.pace} awake. Hard to say where one ended and the other began.`],
  ['rested', (f) => `${f.rested} asleep. At last, an endurance event you can finish.`],
  ['rested', (f) => `You slept ${f.rested}. Bears have asked for your routine.`],
  ['sleep dist', (f) => `${f.sleep} of sleep for ${f.dist} of running. The bed is winning, and it isn’t close.`],
  ['sleep', (f) => `Slept ${f.sleep}. Strongest stretch of not quitting you’ve had all week.`],
  // Any day
  ['', () => 'You have the form of a man being chased by a bee he respects.'],
  ['', () => 'You run like you’re carrying a couch only you can see.'],
  ['', () => 'Your cadence sounds like somebody dropping a lasagna, over and over, with feeling.'],
  ['', () => 'You built a website to insult you because the running wasn’t doing it fast enough.'],
  ['', () => 'The little cartoon on this page has never once stopped at a crosswalk to fake-stretch. Be the cartoon.'],
  ['', () => 'Course photographers don’t crop you out. They just sigh.'],
  ['', () => 'Your running style has been described as “assembly required.”'],
  ['', () => 'You don’t hit the wall. The wall sees you coming and has time to redecorate.'],
  ['', () => 'Spectators will cheer for you. It’s the same cheer they use for a toddler with a fork.'],
  ['', () => 'You’re proof the human body can do anything, eventually, with a lot of sighing.'],
  ['', () => 'Your shoes have a carbon plate. It’s the only fast thing below your neck. Or above it.'],
  ['', () => 'You’ve got a runner’s mindset and a couch’s everything else.'],
  ['', () => 'If excuses burned calories you’d be a hologram.'],
  ['', () => 'Your finisher photo is going to look like evidence.'],
  ['', () => 'Somewhere a golf cart with a flashing light is warming up just for you.'],
  ['', () => 'You’re not bad at running. Running is bad at being whatever that is.'],
];

/** Picks a line that fits today and hasn't been told. When all have been told, the oldest come back first. */
export function pickRoast(facts, told = [], random = Math.random) {
  const fits = LINES.map(([needs], i) => ({ i, needs: needs.split(' ').filter(Boolean) })).filter((x) => x.needs.every((k) => facts[k] != null));
  let pool = fits.filter((x) => !told.includes(x.i));
  if (!pool.length) { const old = [...fits].sort((a, b) => told.lastIndexOf(a.i) - told.lastIndexOf(b.i)); pool = old.slice(0, Math.ceil(old.length / 3)); }
  // Lines about today beat lines that would work on anyone, three to one.
  const weight = (x) => (x.needs.length ? 3 : 1); let n = random() * pool.reduce((s, x) => s + weight(x), 0);
  const x = pool.find((y) => { n -= weight(y); return n < 0; }) || pool.at(-1);
  return { id: x.i, text: LINES[x.i][1](facts) };
}
