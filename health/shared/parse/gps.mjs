import { XMLParser } from 'fast-xml-parser';
import { haversine, movingSeconds, elevationGain, downsample } from '../track.mjs';

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', removeNSPrefix: true, processEntities: false, parseTagValue: false, parseAttributeValue: false });
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const n = (v) => { const x = v == null || v === '' ? NaN : Number(typeof v === 'object' ? v['#text'] ?? v.Value : v); return Number.isFinite(x) ? x : null; };
export const MAX_FILE = 25 * 1024 * 1024;

export function parseGps(text, filename = '') {
  if (text.length > MAX_FILE) throw new Error('That file is larger than 25 MB.');
  if (/<!(DOCTYPE|ENTITY)/i.test(text)) throw new Error('Files with a DOCTYPE or entities are not accepted.');
  const doc = parser.parse(text.replace(/^\uFEFF/, ''));
  if (doc.gpx) return fromPoints(gpxPoints(doc.gpx), 'gpx', gpxMeta(doc.gpx, filename));
  if (doc.TrainingCenterDatabase) return fromTcx(doc.TrainingCenterDatabase, filename);
  throw new Error('This is not a GPX or TCX file.');
}

function gpxMeta(gpx, filename) {
  const trk = arr(gpx.trk)[0] || {};
  return { name: String(trk.name ?? filename).slice(0, 200), type: String(trk.type ?? '') };
}
function gpxPoints(gpx) {
  return arr(gpx.trk).flatMap((t) => arr(t.trkseg)).flatMap((s) => arr(s.trkpt)).map((p) => {
    const ext = p.extensions?.TrackPointExtension || {};
    return { at: Date.parse(p.time), lat: n(p['@lat']), lng: n(p['@lon']), ele: n(p.ele), hr: n(ext.hr), cad: n(ext.cad), d: null };
  });
}
function fromTcx(tcx, filename) {
  const acts = arr(tcx.Activities?.Activity);
  if (!acts.length) throw new Error('No activity found in this TCX file.');
  const a = acts[0];
  const laps = arr(a.Lap);
  const pts = laps.flatMap((l) => arr(l.Track)).flatMap((t) => arr(t.Trackpoint)).map((p) => ({
    at: Date.parse(p.Time), lat: n(p.Position?.LatitudeDegrees), lng: n(p.Position?.LongitudeDegrees), ele: n(p.AltitudeMeters),
    hr: n(p.HeartRateBpm), cad: n(p.Cadence) ?? n(p.Extensions?.TPX?.RunCadence), d: n(p.DistanceMeters),
  }));
  const lapDistance = laps.reduce((s, l) => s + (n(l.DistanceMeters) || 0), 0);
  const lapTime = laps.reduce((s, l) => s + (n(l.TotalTimeSeconds) || 0), 0);
  return fromPoints(pts, 'tcx', { name: String(a.Notes ?? filename).slice(0, 200), type: String(a['@Sport'] ?? ''), lapDistance, lapTime });
}

function fromPoints(raw, source, meta) {
  if (/(rid|bik|cycl|walk|hik|swim)/i.test(meta.type)) throw new Error(`This file is a ${meta.type.toLowerCase().slice(0, 20)} activity, not a run.`);
  const pts = raw.filter((p) => Number.isFinite(p.at) && (p.lat === null || (Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180)));
  if (pts.length < 2) throw new Error('This file has no timed points, so it can’t be read as a run.');
  pts.sort((a, b) => a.at - b.at);
  const useDevice = pts.filter((p) => p.d !== null).length > pts.length / 2;
  const track = { t: [], d: [], lat: [], lng: [], ele: [], hr: [], cad: [] };
  let d = 0; let last = null;
  for (const p of pts) {
    if (useDevice) d = Math.max(d, p.d ?? d);
    else if (p.lat !== null) { if (last) d += haversine(last.lat, last.lng, p.lat, p.lng); last = p; }
    track.t.push((p.at - pts[0].at) / 1000); track.d.push(d);
    for (const k of ['lat', 'lng', 'ele', 'hr', 'cad']) track[k].push(p[k]);
  }
  for (const k of ['lat', 'lng', 'ele', 'hr', 'cad']) if (!track[k].some((v) => v !== null)) delete track[k];
  const distance = useDevice || d > 0 ? d : meta.lapDistance || 0;
  if (!(distance > 0)) throw new Error('This file has no distance.');
  const elapsed = track.t[track.t.length - 1];
  const hr = (track.hr || []).filter((v) => v > 0);
  const cad = (track.cad || []).filter((v) => v > 0);
  // Footpod files count one foot; doubling gives steps per minute.
  const cadAvg = cad.length ? cad.reduce((a, b) => a + b, 0) / cad.length : null;
  const thin = downsample(track, 1500);
  for (const k of Object.keys(thin)) thin[k] = thin[k].map((v) => (v === null ? null : Number(v.toFixed(k === 'lat' || k === 'lng' ? 5 : 1))));
  return {
    source, externalId: null, name: meta.name.replace(/\.(gpx|tcx)$/i, '') || 'Run', sportType: /trail/i.test(meta.type) ? 'TrailRun' : 'Run',
    start: new Date(pts[0].at).toISOString(), distance, elapsed, moving: Math.round(movingSeconds(track)) || elapsed,
    elevGain: elevationGain(track.ele), avgHr: hr.length ? hr.reduce((a, b) => a + b, 0) / hr.length : null, maxHr: hr.length ? hr.reduce((a, b) => Math.max(a, b), 0) : null,
    avgCadence: cadAvg ? (cadAvg < 120 ? cadAvg * 2 : cadAvg) : null, indoor: !track.lat, track: thin,
  };
}
