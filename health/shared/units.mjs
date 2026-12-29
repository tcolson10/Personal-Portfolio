// All stored values are SI. Rounding happens here, for display only.
export const M_PER_MI = 1609.344;
export const M_PER_FT = 0.3048;
export const KG_PER_LB = 0.45359237;
export const MARATHON_M = 42195;
export const HALF_M = 21097.5;

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const DASH = '–';

export const lbToKg = (lb) => lb * KG_PER_LB;
export const kgToLb = (kg) => kg / KG_PER_LB;
export const distUnit = (u) => (u === 'metric' ? 'km' : 'mi');
export const massUnit = (u) => (u === 'metric' ? 'kg' : 'lb');
export const elevUnit = (u) => (u === 'metric' ? 'm' : 'ft');
export const paceUnit = (u) => (u === 'metric' ? '/km' : '/mi');
export const metersPer = (u) => (u === 'metric' ? 1000 : M_PER_MI);
export const toDist = (m, u) => m / metersPer(u);
export const toMass = (kg, u) => (u === 'metric' ? kg : kgToLb(kg));
export const fromMass = (v, u) => (u === 'metric' ? v : lbToKg(v));

export function fmtDuration(totalSeconds, { hours = 'auto' } = {}) {
  if (!num(totalSeconds) || totalSeconds < 0) return DASH;
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h || hours === 'always' ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Accepts h:mm:ss or m:ss. Returns seconds, or null when it is not a duration. */
export function parseDuration(text) {
  const m = /^\s*(?:(\d{1,3}):)?(\d{1,3}):([0-5]\d)(?:\.\d+)?\s*$/.exec(String(text ?? ''));
  if (!m) return null;
  const h = Number(m[1] || 0);
  const min = Number(m[2]);
  if (m[1] && min > 59) return null;
  return h * 3600 + min * 60 + Number(m[3]);
}

export const paceSecPerM = (meters, seconds) =>
  num(meters) && num(seconds) && meters > 0 && seconds > 0 ? seconds / meters : null;
export const fmtPace = (secPerM, u, withUnit = true) =>
  num(secPerM) && secPerM > 0
    ? fmtDuration(secPerM * metersPer(u)) + (withUnit ? paceUnit(u) : '')
    : DASH;
export const fmtDist = (m, u, digits = 1, withUnit = true) =>
  num(m) ? toDist(m, u).toFixed(digits) + (withUnit ? ` ${distUnit(u)}` : '') : DASH;
export const fmtMass = (kg, u, digits = 1) => (num(kg) ? `${toMass(kg, u).toFixed(digits)} ${massUnit(u)}` : DASH);
export const fmtElev = (m, u) =>
  num(m) ? `${Math.round(u === 'metric' ? m : m / M_PER_FT).toLocaleString('en-US')} ${elevUnit(u)}` : DASH;
export const fmtSigned = (v, digits = 1) => {
  if (!num(v)) return DASH;
  const r = Number(v.toFixed(digits));
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(digits)}`;
};
export const fmtHours = (min) => (num(min) ? `${Math.floor(Math.round(min) / 60)}h ${Math.round(min) % 60}m` : DASH);
