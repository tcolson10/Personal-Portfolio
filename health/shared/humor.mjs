// Local joke bank. Lines are picked on the device and never sent to a model.
// Rules: tease the plan and the behaviour. Never the body, health or an outage.
const L = {
  empty: {
    straightforward: ['No runs recorded yet.', 'The log is empty. Add a run to begin.'],
    playful: ['A blank page. Very literary, not very aerobic.', 'The shoes are laced. The spreadsheet is waiting.'],
    roast: ['Zero runs on file. An undefeated record, technically.', 'Currently training for the marathon in theory.'],
  },
  stale: {
    straightforward: ['The data is out of date, so there is nothing fair to say.', 'Sync first. Commentary after.'],
    playful: ['The feed went quiet, so the coach is staying quiet too.', 'Can’t tell if you rested or the internet did.'],
    roast: ['I had a joke ready, but the sync is down and I play fair.', 'No roast today. The evidence is stuck in the mail.'],
  },
  gap: {
    straightforward: ['It has been over a week since the last run.', 'No runs in the past week.'],
    playful: ['Trev, the shoes are starting to think they got laid off.', 'The running shoes have started a podcast about being left behind.', 'Rest is training. This much rest is a hobby.'],
    roast: ['Your shoes updated their status to “available”.', 'The couch would like to thank its pacer.', 'That’s not a taper. Tapers come after the training.'],
  },
  longest: {
    straightforward: ['That was the longest run on record.', 'New longest run. Good work.'],
    playful: ['Longest run on record. The map had to zoom out.', 'A new longest run. Somebody tell the shoes they earned it.'],
    roast: ['Fine, Trev. The numbers are good. I’ll find something else to complain about.', 'Longest run yet. I had material prepared and now it’s useless.'],
  },
  speed: {
    straightforward: ['The speed evidence is ahead of the endurance evidence.', 'Fast over short distances. Long runs are still the gap.'],
    playful: ['The legs sent a résumé. I’m waiting on references from mile 20.', 'Quick! Now do it for several more hours.'],
    roast: ['Great first chapter. The marathon is a trilogy.', 'You’ve proven you can leave quickly. Now prove you can keep going.'],
  },
  building: {
    straightforward: ['The base is still being built.', 'More weeks of steady running will help most.'],
    playful: ['Rome wasn’t built in a day, and Rome didn’t have a finish chute.', 'The foundation is wet cement. Keep pouring, no signatures yet.'],
    roast: ['The goal has a sub-four plan. The calendar has questions.', 'Bold target. The long run has asked to speak with its manager.', 'Ambition: marathon. Mileage: brisk errand.'],
  },
  steady: {
    straightforward: ['Training is consistent for this stage.', 'On schedule. Keep going.'],
    playful: ['Suspiciously responsible behavior out there.', 'Boring, steady, effective. The three words nobody puts on a poster.'],
    roast: ['I checked twice for something to mock. Annoyingly solid.', 'Consistency? In this economy?'],
  },
  supported: {
    straightforward: ['The evidence lines up with the goal.', 'Speed, distance and consistency all check out.'],
    playful: ['The spreadsheet is smiling. I didn’t know it could.', 'The résumé checks out, and mile 20 returned my call.'],
    roast: ['I’ve run out of material. This is your fault.', 'Congratulations, you’ve made the roast feature obsolete.'],
  },
  taper: {
    straightforward: ['Taper time. Lower mileage is the plan.', 'Resting now is part of the training.'],
    playful: ['Taper mode: professionally doing less.', 'Your job is to nap with intent.'],
    roast: ['You will feel seventeen imaginary aches. Ignore the committee.', 'Step away from the extra credit run.'],
  },
  raceday: {
    straightforward: ['Race day. Start easy.', 'Today is the day. Good luck.'],
    playful: ['Bib on. Shoes tied. Dashboard closed.', 'The canyon is pretty. Look at it, don’t race it.'],
    roast: ['Why are you reading an app? Go to the start line.', 'If you go out too fast, I will know.'],
  },
  after: {
    straightforward: ['The race is done. Recover well.', 'Well done. Rest comes next.'],
    playful: ['Stairs are now your nemesis. Walk down backwards.', 'You may now bring this up in every conversation.'],
    roast: ['You get two weeks of bragging. The clock has started.', 'Medal at the grocery store? I’ll allow it once.'],
  },
};

export function situation(verdict, { daysSinceRun = null, newestIsLongest = false } = {}) {
  const s = verdict.status;
  if (s === 'after' || s === 'raceday' || s === 'empty' || s === 'stale') return s;
  if (verdict.taper) return 'taper';
  if (newestIsLongest && daysSinceRun !== null && daysSinceRun <= 7) return 'longest';
  if (daysSinceRun !== null && daysSinceRun > 7) return 'gap';
  if (s === 'supported') return 'supported';
  if (s === 'speed-only') return 'speed';
  if (s === 'on-track') return 'steady';
  return 'building';
}
export const TONES = ['straightforward', 'playful', 'roast'];
export const linesFor = (key, tone) => L[key]?.[tone] || L.building.straightforward;
/** Steps through every line before repeating one. */
export const pickLine = (key, tone, turn = 0) => { const l = linesFor(key, tone); return l[((turn % l.length) + l.length) % l.length]; };
export const allLines = () => Object.values(L).flatMap((t) => Object.values(t).flat());
