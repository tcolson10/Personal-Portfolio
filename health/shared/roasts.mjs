// Coach's own material. Cruel, dry and personal, never silly. He may say damn or hell, rarely, and nothing stronger.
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
  ['dist', (f) => `${f.dist}. And you saved it, like evidence. It is evidence. Just not of what you think.`],
  ['dist pace', (f) => `${f.dist} at ${f.pace}. I’ve seen that number before. It was on a treadmill nobody was using.`],
  ['pace', (f) => `${f.pace}. Don’t tell me you were holding back. That was the whole tank. That’s what’s so sad about it.`],
  ['pace', (f) => `${f.pace}. I’ve coached people who quit, and they quit faster than that.`],
  ['pace', (f) => `${f.pace}. Somebody’s mother passed you today and felt bad about it all the way home.`],
  ['time', (f) => `${f.time} out there, and not one person who drove past thought “runner.” Two of them thought about calling someone.`],
  ['pace slow', (f) => `You’re ${f.slow} per ${f.unit} off goal pace. That’s not a gap. That’s a different person’s life.`],
  ['slow goal', (f) => `You tell people ${f.goal}. You’re ${f.slow} a ${f.unit} away from it. At this point it’s not a goal, it’s a lie you’re training for.`],
  ['finish goal', (f) => `Your mouth says ${f.goal}. Your legs say ${f.finish}. Your legs are the only honest thing about you.`],
  ['finish', (f) => `At that pace you finish in ${f.finish}. Your family will say they didn’t mind waiting. They’ll have practiced it in the car.`],
  ['finish', (f) => `${f.finish}. That’s your marathon at today’s pace. They’ll be taking down the finish line and asking you to grab an end.`],
  ['finish', (f) => `${f.finish}. The winner will have showered, eaten, flown home and forgotten Ogden exists. You’ll be at mile nineteen, bargaining.`],
  ['quick dist', (f) => `Goal pace for ${f.dist}. Congratulations, you can pretend for ${f.dist}. The race is 26.2 and it’s very good at spotting pretenders.`],
  ['quick', () => 'You hit goal pace. That’s the job. I don’t clap when the mailman finds the house.'],
  ['quick', () => 'One good run and you’re already unbearable. God help everyone who knows you if you ever have two.'],
  ['fresh dist', (f) => `You ran ${f.dist} and you’ve worked it into every conversation since. People have started leaving rooms.`],
  ['fresh', () => 'You ran, and now you’re standing here waiting for something. There’s nothing. That was the minimum. You did the minimum and came for a medal.'],
  ['short dist', (f) => `${f.dist}. You spent longer deciding to go than you spent going.`],
  ['short dist', (f) => `${f.dist}. That isn’t training. That’s an alibi.`],
  ['short dist', (f) => `${f.dist}. You put on the whole outfit for that. The headband. Hell, you probably stretched.`],
  ['short time', (f) => `${f.time}. You quit so early and so often you’ve started calling it pacing.`],
  ['early', () => 'Up before seven to be slow in private. Honestly, it’s the most considerate thing you’ve ever done.'],
  ['late', () => 'You ran in the dark. Good instinct. If I ran like that, I’d wait for nightfall too.'],
  ['indoor dist', (f) => `${f.dist} on a treadmill. All that effort to end up exactly where you started. That’s not a workout, that’s your autobiography.`],
  ['climb', (f) => `${f.climb} of climbing. The hill was the only thing out there with a spine.`],
  ['paused', (f) => `${f.paused} standing still, and you stopped the watch so nobody would know. You cheated at being alone.`],
  ['paused', (f) => `You stopped for ${f.paused}. The race has no pause button. You’ve built an entire personality around one.`],
  ['hr pace', (f) => `Heart rate ${f.hr} to hold ${f.pace}. Your heart did more today than you’ve done all year, and it’s stuck with you.`],
  // The week
  ['week', (f) => `${f.week} in seven days. You talk about running more than you run, and you’re not even good at talking about it.`],
  ['week weeks', (f) => `${f.week} this week with ${f.weeks} weeks left. You’re not training for the race. You’re training for the story about why it went badly.`],
  ['count', (f) => `${f.count} ${f.count === 1 ? 'run' : 'runs'} this week. You’ve told more people about the marathon than that. Today.`],
  ['down', (f) => `Down ${f.down} on last week. Nobody made you stop. You just went back to being who everyone said you were.`],
  ['down', (f) => `${f.down} less than last week. Every damn thing you’ve ever given up on started with a week exactly like this one.`],
  ['up', () => 'Mileage is up. You always start strong. It’s the only part anyone’s ever seen, because it’s the only part there’s ever been.'],
  ['up week', (f) => `${f.week} this week. Good. Now do it when nobody’s impressed anymore. That’s where you always leave.`],
  // The gap
  ['gap', (f) => `${f.gap} days off. You call it recovery. Recovery from what? You have to do something first.`],
  ['gap', (f) => `${f.gap} days. The first one was rest. The others were your personality.`],
  ['gap', (f) => `${f.gap} days without a run. The worst part isn’t that you stopped. It’s that nobody who loves you was surprised.`],
  ['gap left', (f) => `${f.gap} days off with ${f.left} to go. You’re quitting. You’re just doing it slowly so you don’t have to say it out loud.`],
  ['none', () => 'Zero runs this week. You finally found something you can do every day.'],
  ['none', () => 'Nothing this week. You signed up for a marathon to become somebody else, and then you stayed you. What a damn shame for both of us.'],
  ['empty', () => 'No runs. You built a website about your running before you did any running. I’ve never seen a man summed up that fast.'],
  ['empty left', (f) => `${f.left} days out and not one run to show me. You don’t want to do it. You want to have done it.`],
  // The race
  ['left', (f) => `${f.left} days. You’ll waste most of them, and then have the nerve to ask me why it hurt.`],
  ['left', (f) => `${f.left} days left. The person who finishes this race already went out today. You’re in here talking to a cartoon.`],
  ['weeks goal', (f) => `${f.weeks} weeks to become somebody who runs ${f.goal}. You’ve had your entire life, and look what you did with that.`],
  ['goal', (f) => `${f.goal}. You wanted to say “sub-four” without earning one extra second of it. Even your ambition is looking for the exit.`],
  ['goalPace', (f) => `${f.goalPace}, for 26.2 miles. You’ve never kept a promise to yourself for 26 days.`],
  ['goalPace pace', (f) => `Race pace is ${f.goalPace}. Yours is ${f.pace}. I’d explain it, but you already know. I can see you hoping I won’t bring it up.`],
  ['longest rest', (f) => `Your longest lately is ${f.longest}. You still owe ${f.rest}, and that’s the part that finds out what you are. I already know. I’m dreading it for you.`],
  ['longest', (f) => `${f.longest} is as far as you’ve gone lately. That’s where the race stops being polite. You’ve never been past polite in your life.`],
  ['rest', (f) => `There’s ${f.rest} of that course you’ve got no answer for. You’re going to walk it, and somebody’s going to film it.`],
  // The body
  ['weight', (f) => `${f.weight}. You’re hauling all of that for 26.2 miles, and nobody out there is going to take a turn.`],
  ['weight', (f) => `${f.weight}. The mustache is working overtime to keep people looking at your face. The face isn’t helping.`],
  ['weight pace', (f) => `${f.weight} at ${f.pace}. You’re not running on that road. You’re an inspection.`],
  ['weight goal', (f) => `${f.weight} and a ${f.goal} goal. One of those numbers is real, and you flinch at it every morning.`],
  ['weight left', (f) => `${f.left} days to get ${f.weight} from one end of Ogden to the other. Moving companies would want a deposit.`],
  ['gained', (f) => `Up ${f.gained} this month. You’re training for a marathon and getting bigger. Do you know how hard you have to work to fail like that?`],
  ['gained', (f) => `Plus ${f.gained}. It’s the only number in here you’ve ever improved without being asked.`],
  ['gained weight', (f) => `${f.weight}, up ${f.gained}. You ran, you got proud, and you celebrated until it never happened.`],
  ['gained week', (f) => `${f.week} this week and still up ${f.gained}. You’re not outrunning it. Hell, you’re giving it a tour.`],
  ['lost', (f) => `Down ${f.lost}. Good. There’s a little less of you to be disappointed in.`],
  ['lost', (f) => `You dropped ${f.lost} and you’re already checking every window you walk past. Nobody’s noticed. I asked around.`],
  ['lost pace', (f) => `Down ${f.lost} and you still ran ${f.pace}. So it was never the weight. It was you. I’m sorry you had to find out like this.`],
  ['flat weight', (f) => `Still ${f.weight}. A whole month of “locking in,” and your own body didn’t notice.`],
  ['flat', () => 'Same weight as a month ago. All that talk about changing, and even the scale got tired of listening.'],
  ['fat', (f) => `${f.fat} body fat. You keep calling it “a base.” A base for what? Nothing’s been built on it in years.`],
  ['fat', (f) => `${f.fat} body fat. There’s an athlete in there somewhere. He stopped knocking a while ago.`],
  ['hiding', (f) => `You haven’t stepped on the scale in ${f.hiding} days. You’re hiding from a thing that lives on your bathroom floor.`],
  // Sleep
  ['tired', (f) => `${f.tired} of sleep. You weren’t up working. You were on your phone, watching people your age be better than you.`],
  ['tired', (f) => `${f.tired} last night. You’re failing the one part of training you do unconscious.`],
  ['rested', (f) => `You slept ${f.rested}. So it isn’t tiredness. It isn’t the weather. We’re running out of things to blame before we get to you.`],
  ['sleep dist', (f) => `${f.sleep} asleep, ${f.dist} on your feet. We’ve found your event.`],
  // The page he built. Lexi, Cody and Tyler are the people he passes in the game.
  ['', () => 'You built a video game where you pass Cody, Tyler and Lexi. They’re set to slow. You had to write code to be faster than your friends.'],
  ['', () => 'I noticed you made Tyler run slower than you. I also noticed you didn’t try it in real life.'],
  ['', () => 'You gave Cody the same mustache and made him shorter. That’s not a game, that’s something to bring up with a professional.'],
  ['', () => 'In here you can jump over your own height for a donut. Out there you walk to one.'],
  // Any day
  ['', () => 'You want people to say “I can’t believe he did it.” Right now they’d stop at “I can’t believe him.”'],
  ['', () => 'You’re not undertrained. You’re overconfident. It’s the same body with a worse surprise coming.'],
  ['', () => 'You grew the mustache of a man who finishes things. That’s false advertising, and it’s on your face.'],
  ['', () => 'You tell everyone it’s about the journey. Nobody who’s any damn good has ever said that.'],
  ['', () => 'You don’t have a pacing problem. You’ve got a whole circle of people too nice to tell you the truth, and then you’ve got me.'],
  ['', () => 'The shoes, the watch, the headband, the earbuds. You’ve bought everything a runner has except the running.'],
  ['', () => 'Potential is what people call it when they’ve given up looking for results. You’ve had potential for a long time.'],
  ['', () => 'I don’t think you’ll quit. I think you’ll do just enough to say you tried. Quitting would at least be a decision.'],
  ['', () => 'You’ve got one great run in you. You’ve been describing it to people for months. They’re starting to ask questions.'],
  ['', () => 'You came to a cartoon for encouragement. Sit with that for a second.'],
  ['', () => 'Nobody’s doubting you. To doubt you they’d have to be thinking about you.'],
  ['', () => 'On race day thousands of strangers will cheer for you. They cheer for everyone. That’s what makes it so easy to say.'],
  ['', () => 'Everyone says they’re proud of you. Ask them what they’re proud of. Give them a minute. Hell, give them two.'],
  ['', () => 'You keep looking for the secret. The secret is that other people went running while you were looking.'],
  ['', () => 'You run like you’re hoping someone will stop you and ask if you’re okay.'],
  ['', () => 'Somewhere out there is the version of you that did the work. He wouldn’t be friends with you.'],
  ['', () => 'I’ve buried better excuses than yours. At least those were original.'],
  ['', () => 'You think I’m hard on you. I’m reading you your own numbers out loud.'],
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
