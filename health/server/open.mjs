import { sha256 } from './crypto.mjs';

// What visitors get. It lists what goes out, so anything new stays private until it is added here.
const RUN = ['id', 'name', 'indoor', 'date', 'distance', 'moving', 'climb', 'hr', 'best'];
const DAY = ['weight', 'fat', 'bmi', 'lean', 'sleep', 'deep', 'rem', 'steps', 'active', 'flights', 'rhr'];
const pick = (from, keys) => Object.fromEntries(keys.filter((k) => from[k] != null).map((k) => [k, from[k]]));

/** No start time, so nobody learns when he is out. */
export const openRun = (r) => ({ ...pick(r, RUN), id: openId(r.id) });
/** Strava's own number would lead straight to the map there. */
export const openId = (id) => sha256(`open:${id}`).slice(0, 12);
export function openHome(h, config) {
  return {
    guest: true, now: h.now, sandbox: h.sandbox, race: h.race, ai: false, runsOpen: config.publicRuns, strava: { status: 'guest', syncedAt: config.publicRuns ? h.strava.syncedAt : null, unread: 0 }, phone: { last: h.phone.last },
    runs: h.runs.map((r) => ({ ...r, climb: r.climb ?? null, moving: r.moving ?? null })), outline: h.outline, days: Object.fromEntries(Object.entries(h.days).map(([d, v]) => [d, pick(v, DAY)]).filter(([, v]) => Object.keys(v).length)),
  };
}
