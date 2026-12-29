import { MARATHON_M } from './units.mjs';
export const DEFAULT_RACE = { name: 'Ogden Marathon', place: 'Ogden, Utah', date: '2027-05-15', distance: MARATHON_M, goalSeconds: 14399, negativeSplit: 0, startTime: null };
export const DEFAULT_PREFS = {
  units: 'imperial', tone: 'playful', motion: 'auto', theme: 'auto', includeStrava: false,
  avatar: { shirt: '#ef6c3a', shorts: '#123f4a', hair: '#5b3a22', skin: '#f0c19a' },
  // Neutral body for the cartoon. Set by the owner in Settings and stored privately.
  reference: { weight: null, bodyFat: null, muscle: null },
  sources: { weight: null, sleep: null },
};
