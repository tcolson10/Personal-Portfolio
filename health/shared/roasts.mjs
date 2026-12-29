// Coach's own material. Dry and personal, never silly.
// These work with no AI, and they are the only lines that may mention runs.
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
  ['dist', (f) => `${f.dist}. And you saved it to Strava, like somebody had asked.`],
  ['dist pace', (f) => `${f.dist} at ${f.pace}. I read it twice, hoping I’d got it wrong. I hadn’t. You had.`],
  ['pace', (f) => `${f.pace}. Don’t tell me you were holding back. We both know that was everything.`],
  ['pace', (f) => `${f.pace}. I’ve coached people who quit, and they quit faster than that.`],
  ['time', (f) => `${f.time} out there. At no point did anyone who drove past think “runner.”`],
  ['pace slow', (f) => `You’re ${f.slow} per ${f.unit} short of goal pace. That’s not a gap. That’s a different person’s race.`],
  ['slow goal', (f) => `You tell people ${f.goal}. You’re ${f.slow} a ${f.unit} away from it. Stop telling people.`],
  ['finish goal', (f) => `Your mouth says ${f.goal}. Your legs say ${f.finish}. Only one of you is lying, and it isn’t the legs.`],
  ['finish', (f) => `At that pace you’d finish in ${f.finish}. Your family will tell you they didn’t mind waiting. They will be lying.`],
  ['finish', (f) => `${f.finish}. That’s your marathon at today’s pace. The winner will have showered, eaten and forgotten the whole thing.`],
  ['quick dist', (f) => `Goal pace for ${f.dist}. Everybody’s a marathoner until mile twenty. You haven’t even met mile twenty.`],
  ['quick', () => 'You hit goal pace. Good. That’s the job. I don’t clap when the mailman finds the house.'],
  ['quick', () => 'One good run and I can already feel you getting comfortable. That’s exactly how you got like this.'],
  ['fresh dist', (f) => `You ran ${f.dist} and you’ve been carrying yourself like a veteran ever since. Sit down.`],
  ['fresh', () => 'You ran. You want something for it. There’s nothing for it. That was the minimum.'],
  ['short dist', (f) => `${f.dist}. You spent longer deciding to go than you spent going.`],
  ['short dist', (f) => `${f.dist}. That isn’t training. That’s an alibi.`],
  ['short time', (f) => `${f.time}. You quit things so early you’ve started calling it a plan.`],
  ['early', () => 'Up before seven. I’d be impressed if the run had been as serious as the alarm.'],
  ['late', () => 'You ran in the dark. Good instinct. Keep people from having to see it.'],
  ['indoor dist', (f) => `${f.dist} on a treadmill, facing a wall. Hours of effort to arrive exactly nowhere. You must feel at home.`],
  ['climb', (f) => `${f.climb} of climbing. The hill was the only thing out there with any character.`],
  ['paused', (f) => `${f.paused} standing still, and you stopped the watch so nobody would know. I know.`],
  ['paused', (f) => `You stopped for ${f.paused}. The race has no pause button. You’ve built your whole personality around one.`],
  ['hr pace', (f) => `Heart rate ${f.hr} to hold ${f.pace}. Your body is screaming for help and you’re calling it cardio.`],
  // The week
  ['week', (f) => `${f.week} in seven days. You think about running a lot more than you run.`],
  ['week weeks', (f) => `${f.week} this week with ${f.weeks} weeks left. You’re training for the version of this where you make an excuse.`],
  ['count', (f) => `${f.count} ${f.count === 1 ? 'run' : 'runs'} this week. You’ve told more people about the marathon than that.`],
  ['down', (f) => `Down ${f.down} on last week. Nobody made you stop. You just went back to being who you are.`],
  ['down', (f) => `${f.down} less than last week. Every goal you’ve ever dropped started with a week like this one.`],
  ['up', () => 'Mileage is up. I’ve watched you start strong before. Everyone has. It’s the only part you’re known for.'],
  ['up week', (f) => `${f.week} this week. Fine. Now do it when it isn’t new anymore. That’s the part you’ve never managed.`],
  // The gap
  ['gap', (f) => `${f.gap} days off. You’re not recovering. You have to do something first to recover from it.`],
  ['gap', (f) => `${f.gap} days. The first one was rest. The rest was character.`],
  ['gap', (f) => `${f.gap} days without a run. What bothers me is that nobody in your life was surprised.`],
  ['gap left', (f) => `${f.gap} days off with ${f.left} to go. You’re not behind schedule. You’re quitting slowly so you don’t have to say it.`],
  ['none', () => 'Zero runs this week. You kept every promise you made to the couch.'],
  ['none', () => 'Nothing this week. You signed up for a marathon to feel like someone else, and then you stayed you.'],
  ['empty', () => 'No runs. You’ve got a website about your running and no running. Think about that for as long as it takes.'],
  ['empty left', (f) => `${f.left} days out and not one run to show me. You love announcing things.`],
  // The race
  ['left', (f) => `${f.left} days. You’ll waste most of them, and then ask me why it hurt.`],
  ['left', (f) => `${f.left} days left. The person who finishes this race would have already gone out today.`],
  ['weeks goal', (f) => `${f.weeks} weeks to become somebody who runs ${f.goal}. You’ve had your whole life and picked now to start.`],
  ['goal', (f) => `${f.goal}. Not a goal, a loophole. You wanted to say “sub-four” without earning a single extra second of it.`],
  ['goalPace', (f) => `${f.goalPace}, for 26.2 miles. You can’t keep a New Year’s resolution that long.`],
  ['goalPace pace', (f) => `Race pace is ${f.goalPace}. Yours is ${f.pace}. I’d explain what that means, but you already know, and you’re hoping I won’t bring it up.`],
  ['longest rest', (f) => `Your longest lately is ${f.longest}. You still owe ${f.rest}, and that’s the half that finds out who you are.`],
  ['longest', (f) => `${f.longest} is as far as you’ve gone lately. That’s where the race stops being polite. You’ve never been past polite.`],
  ['rest', (f) => `There’s ${f.rest} of that course you’ve got no answer for. You’ve been avoiding the subject. I noticed.`],
  // The body
  ['weight', (f) => `${f.weight}. You carry all of it for 26.2 miles, and nobody out there takes a turn.`],
  ['weight', (f) => `${f.weight}. The mustache is doing a lot of work to keep people looking at your face.`],
  ['weight pace', (f) => `${f.weight} at ${f.pace}. You’re not running the road so much as testing it.`],
  ['weight goal', (f) => `${f.weight} and a ${f.goal} goal. One of those numbers is honest. You weigh it every morning.`],
  ['weight left', (f) => `${f.left} days to get ${f.weight} from one end of Ogden to the other. I’ve seen moving companies turn down less.`],
  ['gained', (f) => `Up ${f.gained} this month. You’re training for a marathon and getting bigger. Do you know how hard that is to do?`],
  ['gained', (f) => `Plus ${f.gained}. It’s the only number in here you’ve improved without being asked.`],
  ['gained weight', (f) => `${f.weight}, up ${f.gained}. You ran, you felt proud, and then you celebrated until it didn’t count.`],
  ['gained week', (f) => `${f.week} this week and still up ${f.gained} on the month. You’re not outrunning anything. You’re giving it a ride.`],
  ['lost', (f) => `Down ${f.lost}. Good. Now there’s a little less of you to disappoint me.`],
  ['lost', (f) => `You dropped ${f.lost} and you’re already checking mirrors. Nobody else has noticed. I asked around.`],
  ['lost pace', (f) => `Down ${f.lost} and you still ran ${f.pace}. So it was never the weight. That was your best excuse, and it’s gone.`],
  ['flat weight', (f) => `Still ${f.weight}. A month of effort and your own body didn’t notice.`],
  ['flat', () => 'Same weight as a month ago. All that talk about change, and the scale never heard a word of it.'],
  ['fat', (f) => `${f.fat} body fat. You keep calling it “a base.” A base for what?`],
  ['fat', (f) => `${f.fat} body fat. There’s an athlete in there somewhere. He’s stopped knocking.`],
  ['hiding', (f) => `You haven’t stepped on the scale in ${f.hiding} days. You already know. That’s why you haven’t.`],
  // Sleep
  ['tired', (f) => `${f.tired} of sleep. You weren’t up working. You were up on your phone, watching other people be better at things.`],
  ['tired', (f) => `${f.tired} last night. You won’t even rest properly, and that’s the part of training you do lying down.`],
  ['rested', (f) => `You slept ${f.rested}. So tiredness is off the list. What’s the next excuse? I’ll wait.`],
  ['sleep dist', (f) => `${f.sleep} asleep, ${f.dist} on your feet. Only one of those looked like commitment.`],
  // Any day
  ['', () => 'You want people to say “I can’t believe he did it.” Right now they’d be saying it because they can’t.'],
  ['', () => 'You’re not undertrained. You’re overconfident, which is the same thing with a better haircut.'],
  ['', () => 'You grew the mustache of a man who finishes things. That’s false advertising.'],
  ['', () => 'You tell everyone it’s about the journey. People who are winning don’t say that.'],
  ['', () => 'You don’t have a pacing problem. You have a problem with being told the truth, and I’m the only one left doing it.'],
  ['', () => 'You bought the shoes, the watch and the headband. You’ve paid for everything except the miles.'],
  ['', () => 'Potential is what people say about you when there’s nothing else to say. You’re a bit old for it.'],
  ['', () => 'I don’t think you’ll quit. I think you’ll do just enough to say you tried. I’d respect quitting more.'],
  ['', () => 'You’ve got one great run in you. You’ve been describing it to people for months.'],
  ['', () => 'You came here for encouragement. That should tell you how the running’s going.'],
  ['', () => 'Nobody’s doubting you. That would mean they’d been thinking about you.'],
  ['', () => 'On race day thousands of strangers will cheer for you. They’ll stop once they’ve seen you.'],
  ['', () => 'Everyone says they’re proud of you. Ask them what your time was. Watch their face.'],
  ['', () => 'You keep looking for the secret. The secret is that other people went running while you looked.'],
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
