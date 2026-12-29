// Calendar logic works on ISO dates (YYYY-MM-DD) in a named zone, so DST never
// turns a day into 23 or 25 hours.
export const TZ = 'America/Denver';
const DAY = 86400000;
const cache = new Map();
const formatter = (tz) => {
  if (!cache.has(tz)) {
    cache.set(tz, new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }));
  }
  return cache.get(tz);
};

export function localParts(instant, tz = TZ) {
  const p = {};
  for (const { type, value } of formatter(tz).formatToParts(new Date(instant))) p[type] = value;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}:${p.second}` };
}
export const localDate = (instant, tz = TZ) => localParts(instant, tz).date;

export function isIsoDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export const isTimeZone = (tz) => {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return typeof tz === 'string' && tz.length > 0; } catch { return false; }
};
const dayNumber = (iso) => Date.parse(`${iso}T00:00:00Z`) / DAY;
export const addDays = (iso, n) => new Date((dayNumber(iso) + n) * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => dayNumber(b) - dayNumber(a);
/** Monday of the local week. */
export const weekStart = (iso) => addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

/** Wall-clock time in a zone to a UTC instant. In a spring-forward gap the time moves later. */
export function zonedToUtc(date, time = '00:00:00', tz = TZ) {
  const wall = Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}Z`);
  if (Number.isNaN(wall)) return null;
  const offsetAt = (t) => {
    const p = localParts(t, tz);
    return Date.parse(`${p.date}T${p.time}Z`) - Math.floor(t / 1000) * 1000;
  };
  let guess = wall - offsetAt(wall);
  const second = wall - offsetAt(guess);
  if (second !== guess) guess = Math.max(guess, second);
  return new Date(guess).toISOString();
}

/** Parses timestamps from exports. An explicit offset wins; otherwise the wall time is read in tz. */
export function parseTimestamp(text, tz = TZ) {
  const s = String(text ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/,? at /, ', ').trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ,]+(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(AM|PM)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(s);
  let y, mo, d, h, mi, se, ap, off;
  if (m) [, y, mo, d, h, mi, se, ap, off] = m;
  else {
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i.exec(s);
    if (m) { [, mo, d, y, h, mi, se, ap] = m; if (y.length === 2) y = `20${y}`; }
    else {
      m = /^([A-Z][a-z]{2})[a-z]* (\d{1,2}), (\d{4})(?:,? (\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/.exec(s);
      if (!m) return null;
      const idx = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[1]);
      if (idx < 0) return null;
      mo = String(idx / 3 + 1);
      [, , d, y, h, mi, se, ap] = m;
    }
  }
  const p2 = (v) => String(v).padStart(2, '0');
  const date = `${y}-${p2(mo)}-${p2(d)}`;
  if (!isIsoDate(date)) return null;
  if (h === undefined) return { instant: null, date, time: null };
  let hour = Number(h);
  if (ap) hour = (hour % 12) + (/pm/i.test(ap) ? 12 : 0);
  if (hour > 23 || Number(mi) > 59 || Number(se || 0) > 59) return null;
  const time = `${p2(hour)}:${p2(mi)}:${p2(se || 0)}`;
  let instant;
  if (off) {
    const zone = /^z$/i.test(off) ? 'Z' : `${off.slice(0, 3)}:${off.slice(-2)}`;
    const t = Date.parse(`${date}T${time}${zone}`);
    if (Number.isNaN(t)) return null;
    instant = new Date(t).toISOString();
  } else instant = zonedToUtc(date, time, tz);
  return { instant, date, time };
}

export const fmtDate = (iso, opts = { month: 'short', day: 'numeric' }) =>
  iso ? new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`)) : '–';
