import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { HttpError, rateLimit } from './http.mjs';
import { readBody } from './body.mjs';
import { bodyFacts } from '../shared/facts.mjs';
import { DEFAULT_RACE } from '../shared/defaults.mjs';

const Lines = z.object({ roasts: z.array(z.string()) });
const SCHEMA = { type: 'object', properties: { roasts: { type: 'array', items: { type: 'string' } } }, required: ['roasts'], additionalProperties: false };
const SYSTEM = `You write roasts for a private app with one user, Trev, who built it to be roasted and asked for savage. He is training for his first marathon. Only he reads these.

Write like the meanest funny friend at the table: specific, quick, a little unhinged. Roast his weight, his body fat, his sleep, his goal, his ego, his odds. Swearing is fine in small doses. Each roast is one or two sentences, under 200 characters, and lands on its own.

Use the numbers you are given, and never invent any. You do not know how his runs are going, so do not claim to. Make every roast a different kind of joke: an absurd comparison, a fake quote, a mock award, a weather report, a legal notice, a review, a nature documentary. No two may share a premise, and none may resemble the recent ones.

Leave out self-harm, eating disorders, injuries and medical conditions, slurs, and advice to eat less or skip meals. No hashtags, no emoji, no softening at the end.`;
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
      messages: [{ role: 'user', content: `Today's facts:\n${facts.join('\n')}\n\nRecent roasts, not to be repeated:\n${recent.slice(0, 40).join('\n') || 'none yet'}\n\nWrite 8 new ones.` }],
    });
  } catch (e) {
    if (e instanceof Anthropic.APIError) throw new HttpError(502, e.status === 401 ? 'The Claude key was refused.' : 'The roast writer is on a break.');
    throw e;
  }
  let roasts = [];
  if (r.stop_reason === 'end_turn') try { roasts = Lines.parse(JSON.parse(r.content.filter((b) => b.type === 'text').map((b) => b.text).join(''))).roasts.map((s) => s.trim()).filter((s) => s && s.length <= 320).slice(0, 8); } catch { roasts = []; }
  if (!roasts.length) throw new HttpError(502, 'The roast writer is on a break.');
  await ctx.db.set(RECENT(owner), { lines: [...roasts, ...recent].slice(0, 60) });
  return { roasts, ai: true };
}
export const eraseRoasts = (db, owner) => db.del(RECENT(owner));
