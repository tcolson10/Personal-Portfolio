// Coach's own material. Short, silly and savage: a real insult with a daft twist on the end. He may say damn or hell, rarely, and nothing stronger.
// These work with no AI, and they are the only lines that may mention runs.
// Each entry is [needs, line]. `needs` picks the facts it can be told with; a line never guesses.
import { addDays, daysBetween } from './dates.mjs';
import * as U from './units.mjs';
import { rolling } from './analytics.mjs';
import { bodyNow, series } from './facts.mjs';

export function roastFacts({ runs, days, race, today, units = 'imperial', guest = false }) {
  const u = units; const b = bodyNow(days, today); const [age, muscle] = ['age', 'muscle'].map((k) => series(days, k).at(-1)); const steps = series(days, 'steps').filter((s) => s.date < today).at(-1); const run = runs[0]; const w7 = rolling(runs, today, 7); const prev = rolling(runs, addDays(today, -7), 7); const long = rolling(runs, today, 56).longest;
  const pace = run?.moving ? run.moving / run.distance : null; const goal = race.goalSeconds / race.distance; const gap = run ? daysBetween(run.date, today) : null; const left = daysBetween(today, race.date); const per = U.metersPer(u);
  return {
    left: left > 0 ? left : null, weeks: left > 13 ? Math.floor(left / 7) : null, goal: U.fmtDuration(race.goalSeconds), goalPace: U.fmtPace(goal, u), unit: u === 'metric' ? 'kilometer' : 'mile',
    dist: run ? U.fmtDist(run.distance, u) : null, pace: pace ? U.fmtPace(pace, u) : null, time: run?.moving ? U.fmtDuration(run.moving) : null, name: run?.name, indoor: run?.indoor || null,
    fresh: gap !== null && gap <= 1 ? 1 : null, gap: gap >= 4 ? gap : null, short: run && run.distance < 5000 ? 1 : null, early: run?.time < '07:00' || null, late: run?.time > '20:00' || null, climb: run?.climb > 100 ? U.fmtElev(run.climb, u) : null,
    slow: pace && pace > goal * 1.04 ? U.fmtDuration((pace - goal) * per) : null, quick: pace && pace <= goal ? 1 : null, finish: pace && pace > goal * 1.04 ? U.fmtDuration(pace * race.distance) : null,
    paused: run?.elapsed - run?.moving > 180 ? U.fmtDuration(run.elapsed - run.moving) : null, hr: run?.hr > 150 ? Math.round(run.hr) : null,
    week: w7.count ? U.fmtDist(w7.distance, u) : null, count: w7.count || null, none: runs.length && !w7.count ? 1 : null, down: w7.count && prev.distance > w7.distance * 1.25 ? U.fmtDist(prev.distance - w7.distance, u) : null, up: prev.count && w7.distance > prev.distance * 1.2 ? 1 : null,
    longest: long ? U.fmtDist(long, u) : null, rest: long && long < race.distance * 0.8 ? U.fmtDist(race.distance - long, u) : null, empty: runs.length || guest ? null : 1,
    weight: b.weight ? U.fmtMass(b.weight, u, 0) : null, gained: b.month > 0.45 ? U.fmtMass(b.month, u) : null, lost: b.month < -0.45 ? U.fmtMass(-b.month, u) : null, flat: b.month !== null && Math.abs(b.month) <= 0.45 ? 1 : null, fat: b.fat ? `${b.fat.toFixed(0)}%` : null, steps: steps && steps.date === addDays(today, -1) ? steps.value.toLocaleString('en-US') : null, lazy: steps && steps.date === addDays(today, -1) && steps.value < 6000 ? steps.value.toLocaleString('en-US') : null, bodyAge: age ? String(Math.round(age.value)) : null, muscle: muscle ? U.fmtMass(muscle.value, u, 0) : null, hiding: b.weighed && daysBetween(b.weighed, today) > 7 ? daysBetween(b.weighed, today) : null,
    sleep: b.sleep ? U.fmtHours(b.sleep.value) : null, tired: b.sleep && b.sleep.value < 390 ? U.fmtHours(b.sleep.value) : null, rested: b.sleep && b.sleep.value >= 480 ? U.fmtHours(b.sleep.value) : null,
  };
}

export const LINES = [
  // The run
  ['dist', (f) => `${f.dist}. I’ve had longer sneezes.`],
  ['dist', (f) => `${f.dist}? My mailman does that with a bag.`],
  ['dist pace', (f) => `${f.dist} at ${f.pace}. Your GPS asked if you’d parked.`],
  ['pace', (f) => `${f.pace}. Google Maps has you listed as a landmark.`],
  ['pace', (f) => `${f.pace}. I timed it with a calendar.`],
  ['pace', (f) => `${f.pace}. Cody’s mustache could run that without Cody.`],
  ['pace', (f) => `${f.pace}. A squirrel stopped to ask you for directions. It had time.`],
  ['time', (f) => `${f.time} of running, and the bugs were hitting you from behind.`],
  ['pace slow', (f) => `You’re ${f.slow} per ${f.unit} off goal pace. That’s not a gap. That’s a zip code.`],
  ['slow goal', (f) => `${f.goal}? You’re ${f.slow} a ${f.unit} off. I’ve read horoscopes with better math.`],
  ['finish goal', (f) => `You say ${f.goal}. Your legs say ${f.finish}. I’m going with the legs. They were there.`],
  ['finish', (f) => `A ${f.finish} marathon. Pack a lunch. Pack a dinner. Pack a tent.`],
  ['finish', (f) => `At this pace you finish in ${f.finish}. Ogden may have a new mayor by then.`],
  ['finish', (f) => `${f.finish}. The finish line has a curfew, and a family.`],
  ['quick dist', (f) => `Goal pace for ${f.dist}. Great. Now do it until your toenails resign.`],
  ['quick', () => 'You hit goal pace. I checked the watch. I checked your pulse. I checked for a bus.'],
  ['quick', () => 'Goal pace! I’d clap, but I’m holding a sandwich, and I respect the sandwich.'],
  ['fresh dist', (f) => `You ran ${f.dist}. The story about it has already gone farther.`],
  ['fresh', () => 'You ran! I’ve alerted nobody.'],
  ['short dist', (f) => `${f.dist}. That’s not a run. That’s leaving.`],
  ['short dist', (f) => `${f.dist}. The headband didn’t even get damp. It’s asking for a transfer.`],
  ['short dist', (f) => `${f.dist}. Your warm-up called. It wants to know when you’re starting.`],
  ['short time', (f) => `${f.time}. I’ve microwaved burritos with more endurance.`],
  ['early', () => 'Up before seven to run like that? Even the rooster said “why.”'],
  ['late', () => 'Running at night. Smart. No witnesses.'],
  ['indoor dist', (f) => `${f.dist} on a treadmill. You went nowhere and still came in last.`],
  ['climb', (f) => `${f.climb} of climbing. The hill filed a noise complaint.`],
  ['paused', (f) => `You stopped for ${f.paused}. Pigeons started making plans.`],
  ['paused', (f) => `${f.paused} standing still. The statue in the park wants its spot back.`],
  ['hr pace', (f) => `Heart rate ${f.hr} at ${f.pace}. Your heart thinks you’re being chased. I wish.`],
  // The week
  ['week', (f) => `${f.week} this week. My recliner has more miles, and it only reclines.`],
  ['week weeks', (f) => `${f.week} this week, ${f.weeks} weeks left. I ran the numbers. They ran farther than you.`],
  ['count', (f) => `${f.count} ${f.count === 1 ? 'run' : 'runs'} this week. That’s not a training plan. That’s a coincidence.`],
  ['down', (f) => `Down ${f.down} on last week. Bold of you to taper for training you haven’t done.`],
  ['down', (f) => `Down ${f.down}. At this rate you’ll reach the start line owing miles.`],
  ['up', () => 'Mileage is up. Don’t wave at me. Keep going. I said don’t wave.'],
  ['up week', (f) => `${f.week} this week! I’m so proud I almost looked up.`],
  // The gap
  ['gap', (f) => `${f.gap} days off. Your shoes have started seeing other people.`],
  ['gap', (f) => `${f.gap} days. There’s a spider living in your left shoe. Her name’s Linda. She’s faster.`],
  ['gap', (f) => `${f.gap} days off. Strava sent flowers.`],
  ['gap left', (f) => `${f.gap} days off, ${f.left} to go. Even your calendar is making the face.`],
  ['none', () => 'Zero runs this week. Still undefeated.'],
  ['none', () => 'Nothing this week. Hell of a taper.'],
  ['empty', () => 'No runs. You built the trophy case before the trophy. And the case has animations.'],
  ['empty left', (f) => `${f.left} days out and no runs. I’m coaching a website.`],
  // The race
  ['left', (f) => `${f.left} days left. Rome wasn’t built in a day, but at least Rome showed up.`],
  ['left', (f) => `${f.left} days. I’ve got yogurt with more urgency than you.`],
  ['weeks goal', (f) => `${f.weeks} weeks to run ${f.goal}. I’ve already written the speech. It’s mostly sighing.`],
  ['goal', (f) => `${f.goal}. I love a goal. I also love unicorns.`],
  ['goalPace', (f) => `${f.goalPace} for 26.2 miles. You can’t stay on hold that long.`],
  ['goalPace pace', (f) => `You need ${f.goalPace}. You’ve got ${f.pace}. Have you tried rolling?`],
  ['longest rest', (f) => `Longest run: ${f.longest}. Still missing: ${f.rest}. That’s not a finish line. That’s a rumor.`],
  ['longest', (f) => `${f.longest} is your longest lately. The marathon calls that “the parking lot.”`],
  ['rest', (f) => `There’s ${f.rest} of that course you’ve never met. Bring snacks. Bring a priest.`],
  // The body
  ['steps', (f) => `${f.steps} steps yesterday. How many were toward the fridge?`],
  ['lazy', (f) => `${f.lazy} steps yesterday. My houseplant wants a rematch.`],
  ['bodyAge', (f) => `Metabolic age ${f.bodyAge}. Your liver gets the senior discount.`],
  ['bodyAge pace', (f) => `Metabolic age ${f.bodyAge}. At ${f.pace}, I’d have guessed fossil.`],
  ['muscle', (f) => `${f.muscle} of muscle. Where? I’ve looked.`],
  ['muscle pace', (f) => `${f.muscle} of muscle and it all voted for ${f.pace}.`],
  ['weight', (f) => `${f.weight}. Gravity has a favorite.`],
  ['weight', (f) => `${f.weight}. At least six of that is mustache.`],
  ['weight pace', (f) => `${f.weight} at ${f.pace}. That’s not a run. That’s weather moving in.`],
  ['weight goal', (f) => `${f.weight}, going for ${f.goal}. Physics asked me to talk to you.`],
  ['weight left', (f) => `${f.left} days to move ${f.weight} across Ogden. I called a moving company. They hung up.`],
  ['gained', (f) => `Up ${f.gained} this month. That’s not carb-loading. That’s carb-hoarding.`],
  ['gained', (f) => `Plus ${f.gained}. Finally, a personal record.`],
  ['gained weight', (f) => `${f.weight}, up ${f.gained}. You didn’t hit the wall. You ate it.`],
  ['gained week', (f) => `${f.week} this week and up ${f.gained}. You’re in a race with a burrito, and the burrito is pacing well.`],
  ['lost', (f) => `Down ${f.lost}. Check the couch. It’s probably in the couch.`],
  ['lost', (f) => `Down ${f.lost}. Somewhere a taco truck is laying people off.`],
  ['lost pace', (f) => `Down ${f.lost} and still ${f.pace}. So the weight was innocent. We owe it a damn apology.`],
  ['flat weight', (f) => `Still ${f.weight}. The scale changed its own batteries, just to be sure.`],
  ['flat', () => 'Same weight as last month. Statues have better before-and-afters.'],
  ['fat', (f) => `${f.fat} body fat. The rest is mustache and opinions.`],
  ['fat', (f) => `${f.fat} body fat. There’s a six-pack in there. It’s in witness protection.`],
  ['hiding', (f) => `${f.hiding} days since you weighed in. The scale filed a missing person report.`],
  // Sleep
  ['tired', (f) => `${f.tired} of sleep. I know raccoons with a better routine.`],
  ['tired', (f) => `${f.tired}. That’s not a night’s sleep. That’s a long blink.`],
  ['rested', (f) => `You slept ${f.rested}. So we can’t blame that. Shame. It was my best theory.`],
  ['sleep dist', (f) => `${f.sleep} asleep, ${f.dist} running. We’ve found your sport.`],
  // The game he built. Lexi, Cody and Colsbag are the people he passes.
  ['', () => 'There’s a UFO in this game. They looked at you and took the cow.'],
  ['', () => 'You had to write code to be faster than your friends.'],
  ['', () => 'You made Colsbag bigger than you and slower than you. One of those is true.'],
  ['', () => 'You gave Cody your mustache. That’s how cults start.'],
  ['', () => 'In here you jump six feet for a donut. Out there you use the drive-through.'],
  ['', () => 'A moose watched you go by. He’s telling the other moose. They’re doing impressions.'],
  ['', () => 'Bigfoot saw you run. Nobody believes him either.'],
  ['', () => 'That wolf wasn’t howling at the moon. That was a review.'],
  ['', () => 'The aliens crossed a galaxy, saw your pace, and asked if you needed a ride.'],
  // Any day
  ['', () => 'I told my wife about your training. She laughed so hard we’re back together.'],
  ['', () => 'You’re not last. You’re just first from the other direction.'],
  ['', () => 'You’ve got the heart of a champion. He’d like it back.'],
  ['', () => 'I wrote your training plan in pencil. Then I ate the pencil.'],
  ['', () => 'The headband is doing its job. That makes one of you.'],
  ['', () => 'I’ve got two rules. One, never give up. Two, I’m making an exception for you.'],
  ['', () => 'My grandma could beat you. She’s ninety-one, she’s in Florida, and she’s still ahead.'],
  ['', () => 'You don’t get a runner’s high. You get a runner’s medium.'],
  ['', () => 'I yelled “dig deep” and you found a snack.'],
  ['', () => 'Pain is weakness leaving the body. Yours needed a moving van.'],
  ['', () => 'You sweat like you’re guilty.'],
  ['', () => 'What doesn’t make you stronger makes me laugh.'],
  ['', () => 'I believe in you. I also believed in the salad I packed in March.'],
  ['', () => 'The shoes are carbon. The watch is titanium. The engine is ranch dressing.'],
  ['', () => 'Hell, I’ve seen fog with more drive.'],
  ['', () => 'Somebody yelled “looking good!” at you. There was a dog behind you.'],
  ['', () => 'You have two speeds, and the other one is worse.'],
  ['', () => 'I’d tell you to chase your dreams, but I’ve seen you chase things.'],
  ['', () => 'Every damn legend starts somewhere. Yours is still looking for parking.'],
  ['', () => 'Winners never quit. Quitters never win. You’ve invented a third thing.'],
  ['', () => 'You run like you’re carrying soup.'],
  ['', () => 'You came to a cartoon for encouragement. The cartoon is worried about you.'],
];

/** What he says about the game, as it happens. */
export const HECKLES = {
  punch: ['Finally passed somebody. All it took was a crime.', 'That’s the fastest any part of you has moved all year.', 'Five-star punch. Two-star runner.', 'I saw nothing. I’m wearing sunglasses.', 'If you can’t beat them, beat them. Smart.', 'Great. Now you’ve got a reason to run.'],
  snack: ['You jumped for that. Write down whatever you were feeling.', 'He refuels! The tank was full, but he refuels!', 'Caught it with your mouth. That’s years of training.', 'That’s mile three’s problem now.'],
  finish: ['You finished! It’s a cartoon, but still.', 'They’re cheering for you. I checked behind you twice.', 'Confetti! Somebody has to sweep that up, you know.', 'Finish line! Keep going. The crowd likes you better from a distance.'],
  alien: ['You punched an alien. That’s not a personal best. That’s a war.', 'He said hi! He said HI!', 'Good luck up there. I’m not paying for the ride home.'],
  tested: ['They ran every test they have. You came back “slow.”', 'They crossed the galaxy to study you, and kept the mustache.', 'Science has seen enough. Out you go.'],
  back: ['They gave you back. Even aliens have a return policy.', 'You went to space and your pace didn’t change.'],
  bigfoot: ['You hit Bigfoot. He’s not mad. He’s memorizing your face.', 'He’s got a long memory and size thirty feet. Run.', 'That was Bigfoot. Do you want me to call anybody?'],
  coach: ['That was me. You hit ME.', 'Oh, you want one-on-one coaching?', 'I’m putting down my whistle.'],
  beaten: ['Best core work you’ve done all year. Mostly mine.', 'You’ve got two black eyes. Now everybody will think you do a sport.', 'I went easy. I had a sandwich in the other hand.'],
  moose: ['Moose. Do not. I know that look. Do NOT.', 'Eight hundred pounds of salad says you’re waiting.'],
  moosed: ['You punched a moose. The moose had a better form.', 'I had you down for a cramp. Not a moose.', 'He’s from here. You could’ve asked anybody.'],
  raccoon: ['You outran a raccoon. It has four-inch legs, but still.', 'You ate that? It was in his MOUTH.'],
  robbed: ['Robbed by a raccoon. He’s in better shape, and he lives in a can.', 'He’ll remember you as the easy one.'],
  skunk: ['Good news. Nobody’s going to run near you. Nobody’s going to do anything near you.', 'I’m a cartoon and I can smell that.'],
  ate: ['You won! At eating. We knew that one was yours.', 'Finally, a sport you trained for.'],
  outate: ['You lost to Colsbag. At LUNCH.', 'You quit running early and you quit eating early. Pick one.'],
  gotta: ['Three tacos. Oh, this is my favorite workout.', 'NOW you’ve got a finishing kick.'],
  relief: ['Fastest split of your life, and it was to a toilet.', 'Lighter already. That counts as weight loss.'],
  oops: ['We don’t have to talk about it. But I’m going to.', 'Keep running. Stay downwind.'],
  ghost: ['That was you, back when you tried.', 'Passed by yourself. That’s a new kind of losing.'],
  outran: ['You beat your best self. Do it with shoes on.', 'You outran your own ghost. Now do it where Strava can see.'],
  escaped: ['You beat up Bigfoot. I’m going to need a minute.', 'He’s on the phone with his mother right now.'],
  howl: ['Great. Now you’re hairy AND slow.', 'Even the wolf wants to walk the hills.'],
  fat: ['That’s four snacks. You’re not carb-loading. You’re moving in.', 'The road just asked how much you weigh.', 'You’re about to need your own zip code.'],
  eaten: ['He ate you. First time anybody’s called you lean.', 'Well, he’s had worse. He told me. He’s had way worse.', 'I’d say you gave an arm and a leg, but he only took the arms.'],
  passed: ['You just got passed in a game you made.', 'Passed! You programmed that person!'],
};
export function heckle(kind, last = '', random = Math.random) { const pool = HECKLES[kind].filter((t) => t !== last); return pool[Math.floor(random() * pool.length)]; }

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
