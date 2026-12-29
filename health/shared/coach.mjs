// Coach. Bucket hat, aviators, jaw, whistle, no patience. Shown from the chest up in the dialog box.
import { Pixels } from './pixels.mjs';

export const CW = 72; export const CH = 72;
const EDGE = '#1c1230'; const SKIN = '#d98d5f'; const SHADE = '#b46a45'; const LIGHT = '#eba877'; const HAT = '#e9e1cf'; const HAT2 = '#c4b89d'; const SUIT = '#1f8a70'; const SUIT2 = '#15614f'; const GREY = '#c9c6d6';
/** pose: rest, point, palm (face in hand), peek (glasses down), clip (reads the clipboard). mouth: 0 shut to 2 wide. */
export function drawCoach({ pose = 'rest', mouth = 0, frame = 0, glint = -1 } = {}) {
  const p = new Pixels(CW, CH); const b = frame % 8 > 3 ? 1 : 0; const nod = pose === 'palm' ? 4 : pose === 'clip' ? 2 : mouth === 2 ? -1 : 0; const x = 36; const y = 12 + b + nod;
  // Body: track jacket with stripes, collar, whistle.
  p.oval(x, 78 + b, 31, 26, SUIT); p.rect(x - 31, 70 + b, 62, 4, SUIT); p.rect(x + 14, 58 + b, 12, 18, SUIT2); for (const s of [-1, 1]) { p.line(x + s * 13, 55 + b, x + s * 28, 68 + b, 2, '#ffffff'); p.line(x + s * 12, 59 + b, x + s * 25, 72 + b, 1, '#ffffff'); }
  p.rect(x - 9, 46 + b, 18, 10, SHADE); p.edge(EDGE);
  p.line(x - 11, 51 + b, x - 1, 59 + b, 4, SUIT2); p.line(x + 11, 51 + b, x + 1, 59 + b, 4, SUIT2); p.rect(x, 60 + b, 1, 14, EDGE); p.line(x - 6, 55 + b, x + 4, 65 + b, 1, '#ffcf3f'); p.line(x + 8, 55 + b, x + 4, 65 + b, 1, '#ffcf3f'); p.rect(x + 2, 65 + b, 6, 4, GREY); p.rect(x + 7, 65 + b, 3, 2, GREY); p.dot(x + 4, 67 + b, EDGE);
  // Head: mostly jaw.
  const h = new Pixels(CW, CH); h.rect(x - 14, y + 10, 28, 20, SKIN); h.oval(x, y + 31, 15, 10, SKIN); h.rect(x - 15, y + 26, 31, 8, SKIN); h.rect(x - 17, y + 17, 4, 7, SHADE); h.rect(x + 14, y + 17, 3, 7, SKIN); h.rect(x - 14, y + 12, 3, 20, SHADE); h.rect(x + 7, y + 25, 6, 2, LIGHT);
  for (let j = 0; j < 12; j += 1) for (let i = -14; i < 15; i += 1) if ((i + j) % 2 === 0 && j > 3 + (Math.abs(i) < 6 ? 0 : -3) && ((i / 15) ** 2 + ((j - 2) / 10) ** 2) < 0.95) h.dot(x + i, y + 29 + j, SHADE); // stubble
  h.rect(x - 14, y + 11, 3, 8, GREY); h.rect(x + 12, y + 11, 2, 6, GREY); // temples
  // Mouth
  if (mouth === 0) { h.rect(x - 4, y + 32, 11, 1, EDGE); h.dot(x - 5, y + 33, EDGE); h.dot(x + 7, y + 33, EDGE); } else { const m = mouth === 1 ? 3 : 6; h.rect(x - 5, y + 31, 13, m, EDGE); h.rect(x - 4, y + 31, 11, 1, '#ffffff'); if (mouth === 2) h.rect(x - 2, y + 35, 7, 2, '#c43c3c'); }
  h.rect(x + 1, y + 21, 5, 7, LIGHT); h.rect(x, y + 25, 7, 3, LIGHT); h.rect(x, y + 28, 7, 1, SHADE); // nose
  // Eyes and glasses
  const low = pose === 'peek' ? 5 : 0;
  if (low) { for (const e of [-9, 6]) { h.rect(x + e, y + 15, 7, 4, '#ffffff'); h.rect(x + e, y + 14, 7, 1, EDGE); h.rect(x + e + 3, y + 15, 3, 3, EDGE); } h.line(x - 11, y + 10, x - 3, y + 13, 2, GREY); h.line(x + 14, y + 10, x + 6, y + 13, 2, GREY); }
  const g = y + 15 + low; for (const e of [-11, 4]) { h.rect(x + e, g, 11, 6, '#2a2147'); h.rect(x + e + 1, g + 6, 9, 2, '#2a2147'); h.rect(x + e + 1, g + 1, 3, 1, '#6f62a8'); if (glint >= 0 && glint < 14) for (let j = 0; j < 7; j += 1) { const q = glint - 2 - Math.floor(j / 2); if (q >= 0 && q < 10) { h.dot(x + e + q, g + j, '#ffffff'); h.dot(x + e + q + 1, g + j, '#ffffff'); } } } h.rect(x - 14, g, 31, 1, '#ffcf3f'); h.rect(x, g + 1, 4, 1, '#ffcf3f');
  // Bucket hat
  h.rect(x - 13, y - 6, 27, 12, HAT); h.rect(x - 11, y - 8, 23, 2, HAT); h.rect(x - 13, y + 2, 27, 4, '#e8413c'); h.rect(x - 13, y - 6, 4, 8, HAT2); h.rect(x - 18, y + 6, 37, 3, HAT); h.rect(x - 20, y + 9, 41, 3, HAT); h.rect(x - 20, y + 11, 41, 2, HAT2);
  h.edge(EDGE); p.stamp(h, 0, 0);
  const hand = new Pixels(CW, CH); const sleeve = (x0, y0, x1, y1) => { hand.line(x0, y0, x1, y1, 11, SUIT); hand.line(x0, y0, x1, y1, 2, '#ffffff'); };
  if (pose === 'point') { const j = mouth ? 1 : 0; sleeve(8, 76, 11, 60 - j); hand.rect(6, 48 - j, 12, 9, SKIN); hand.rect(8, 37 - j, 4, 12, SKIN); hand.rect(13, 46 - j, 5, 3, SKIN); hand.rect(12, 50 - j, 6, 1, SHADE); hand.rect(12, 53 - j, 6, 1, SHADE); }
  if (pose === 'palm') { sleeve(14, 78, 20, 58); hand.rect(19, y + 26, 13, 13, SKIN); for (let i = 0; i < 4; i += 1) { hand.rect(23 + i * 5, y + 13 + (i % 2), 4, 15, i % 2 ? SKIN : LIGHT); hand.rect(27 + i * 5, y + 16, 1, 11, SHADE); } }
  if (pose === 'clip') { hand.rect(41, 48 + b, 25, 24, '#9a6434'); hand.rect(43, 51 + b, 21, 21, '#fff8e8'); hand.rect(49, 46 + b, 9, 4, GREY); for (let i = 0; i < 5; i += 1) hand.rect(45, 54 + b + i * 4, [16, 12, 17, 9, 14][i], 1, i === 3 ? '#e8413c' : '#8d86a8'); hand.rect(38, 60 + b, 8, 9, SKIN); }
  hand.edge(EDGE); p.stamp(hand, 0, 0); return p;
}
