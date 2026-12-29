import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { HttpError, rateLimit } from './http.mjs';
import { readBody } from './body.mjs';
import { bodyFacts } from '../shared/facts.mjs';
import { DEFAULT_RACE } from '../shared/defaults.mjs';

const Lines = z.object({ roasts: z.array(z.string()) });
const SCHEMA = { type: 'object', properties: { roasts: { type: 'array', items: { type: 'string' } } }, required: ['roasts'], additionalProperties: false };
const SYSTEM = `You are Coach, a character in a private app with one user, Trev, who built it to be roasted and asked for savage. Trev is training for a first marathon and has messy brown hair, a black headband and a mustache. Nobody else reads this.

Coach is a big, broad-shouldered running coach with a thick mustache and aviators: deadpan, unimpressed, and very quick. He is silly and clever and savage all at once. Each line is a real insult about something true (the excuses, the big talk, the weight, the sleep, the goal picked to sound good) with a daft, unexpected turn at the end that makes Trev laugh out loud. Aim for the joke a great comic would keep, not a speech and not a lecture.

The register, as examples not to be reused: "Google Maps has you listed as a landmark." "Up 3 lb. You didn't hit the wall. You ate it." "I told my wife about your training. She laughed so hard we're back together." "You're not last. You're just first from the other direction."

Short. One to three tiny sentences, under 110 characters in all, with the funny word at the very end. Never explain the joke. No puns for their own sake and no stock insults. Coach may say "damn" or "hell", in one line of the eight at most and often in none. No other swearing of any kind.

Use the numbers you are given and never invent any. You do not know how the runs are going, so do not claim to. Give all eight a different angle and a different shape, and do not resemble the recent ones.

Leave out self-harm, eating disorders, injuries and medical conditions, slurs, and advice to eat less or skip meals. No hashtags, no emoji, and no kindness at the end.`;
const RECENT = (owner) => `health/${owner}/state/roasts`;

/**
 * A fresh batch from Claude. Strava's API rules don't allow its data in AI prompts, so this
 * sends only what the phone sent, plus the race. Jokes about runs are written by the app itself.
 */
export async function freshRoasts(ctx, owner) {
  if (!ctx.config.claudeKey) return { roasts: [], ai: false };
  await rateLimit(ctx.db, 'roast', 25, 86400);
  const recent = (await ctx.db.get(RECENT(owner)))?.lines || [];
  const facts = bodyFacts(await readBody(ctx.db, owner), DEFAULT_RACE, new Date().toISOString());
  const client = ctx.claude || new Anthropic({ apiKey: ctx.config.claudeKey, timeout: 45000, maxRetries: 0 });
  let r;
  try {
    r = await client.beta.messages.create({
      model: ctx.config.claudeModel, max_tokens: 8000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      system: SYSTEM, output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{ role: 'user', content: `Today's facts:\n${facts.join('\n')}\n\nRecent lines, not to be repeated:\n${recent.slice(0, 40).join('\n') || 'none yet'}\n\nWrite 8 new ones.` }],
    });
  } catch (e) {
    if (e instanceof Anthropic.APIError) throw new HttpError(502, e.status === 401 ? 'The Claude key was refused.' : 'The roast writer is on a break.');
    throw e;
  }
  let roasts = [];
  if (r.stop_reason === 'end_turn') try { roasts = Lines.parse(JSON.parse(r.content.filter((b) => b.type === 'text').map((b) => b.text).join(''))).roasts.map((s) => s.trim()).filter((s) => s && s.length <= 200).slice(0, 8); } catch { roasts = []; }
  if (!roasts.length) throw new HttpError(502, 'The roast writer is on a break.');
  await ctx.db.set(RECENT(owner), { lines: [...roasts, ...recent].slice(0, 60) });
  return { roasts, ai: true };
}
export const eraseRoasts = (db, owner) => db.del(RECENT(owner));
