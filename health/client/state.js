import { createContext, useContext } from 'react';
import { daysBetween, fmtDate } from '../shared/dates.mjs';
import { bodyNow, series } from '../shared/facts.mjs';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

// Kept on this device only: display choices, and which jokes have been told (their numbers, not their text).
export function stored(key, fallback) { try { return JSON.parse(localStorage.getItem(`trev:${key}`)) ?? fallback; } catch { return fallback; } }
export function store(key, value) { try { localStorage.setItem(`trev:${key}`, JSON.stringify(value)); } catch { /* private windows can refuse */ } }

/** What the cartoon is drawn from: today's numbers against where he started. */
export function cartoon(days, today) {
  const now = bodyNow(days, today); const last = (k) => series(days, k).at(-1)?.value ?? null;
  return { now, metrics: { weight: now.weight ?? last('weight'), bodyFat: now.fat ?? last('fat'), lean: last('lean'), bmi: last('bmi') }, start: { weight: now.start, bodyFat: now.startFat, lean: now.startLean, bmi: now.startBmi } };
}
export function ago(at, now) {
  const m = Math.round((Date.parse(now) - at) / 60000);
  return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : `${Math.round(m / 1440)} days ago`;
}
export function dayName(date, today) { const d = daysBetween(date, today); return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? fmtDate(date, { weekday: 'long' }) : fmtDate(date); }
