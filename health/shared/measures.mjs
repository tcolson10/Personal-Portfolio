import { KG_PER_LB } from './units.mjs';

// Canonical unit and plausible human range per type. Out-of-range values are rejected, not clamped.
export const MEASURES = {
  weight: { label: 'Weight', unit: 'kg', min: 30, max: 300 },
  body_fat: { label: 'Body fat', unit: '%', min: 2, max: 70 },
  muscle_mass: { label: 'Muscle mass (scale estimate)', unit: 'kg', min: 10, max: 150 },
  skeletal_muscle: { label: 'Skeletal muscle', unit: '%', min: 10, max: 80 },
  lean_mass: { label: 'Lean mass', unit: 'kg', min: 20, max: 200 },
  body_water: { label: 'Body water', unit: '%', min: 20, max: 85 },
  bone_mass: { label: 'Bone mass', unit: 'kg', min: 0.5, max: 10 },
  resting_hr: { label: 'Resting heart rate', unit: 'bpm', min: 25, max: 130 },
  hrv_sdnn: { label: 'HRV (SDNN, Apple)', unit: 'ms', min: 1, max: 400 },
  hrv_rmssd: { label: 'HRV (RMSSD, Garmin)', unit: 'ms', min: 1, max: 400 },
  stress: { label: 'Stress (Garmin)', unit: 'score', min: 0, max: 100 },
  body_battery: { label: 'Body Battery (Garmin)', unit: 'score', min: 0, max: 100 },
};

/** Returns { value } in the canonical unit, or { error }. A percent that looks like a fraction is an error. */
export function normalizeMeasure(type, raw, unit) {
  const def = MEASURES[type];
  if (!def) return { error: `Unknown measurement type` };
  const v = typeof raw === 'number' ? raw : raw === '' || raw == null ? NaN : Number(raw);
  if (!Number.isFinite(v)) return { error: `${def.label}: not a number` };
  const u = String(unit || def.unit).trim().toLowerCase();
  let value = v;
  if (def.unit === 'kg') {
    if (/^(lb|lbs|pounds?)$/.test(u)) value = v * KG_PER_LB;
    else if (!/^(kg|kgs|kilograms?)$/.test(u)) return { error: `${def.label}: unit “${u.slice(0, 12)}” is not lb or kg` };
  } else if (def.unit === '%') {
    if (!/^(%|percent)$/.test(u)) return { error: `${def.label}: expected a percentage` };
    if (v > 0 && v <= 1) return { error: `${def.label}: ${v} looks like a fraction, not a percentage` };
  }
  if (value < def.min || value > def.max) return { error: `${def.label}: outside the plausible range` };
  return { value };
}
