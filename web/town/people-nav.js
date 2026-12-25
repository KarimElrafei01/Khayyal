// The walking network, built from plan.js: pavements, lanes, the square, the promenade and the zebra crossings, joined at nodes.
// No three.js. An edge is straight; hw is how far a walker may stray either side of its middle.
import { ROADS, LANES, SQUARE, PLAY, zoneAt, surface, LOTS, deckY } from './plan.js';
import { LIVE, signals, phaseOf, toGreen, RED } from './cars-net.js';
const { min, max, abs, hypot, floor } = Math;
const segs = [], seg = (axis, c, v0, v1, hw, kind, o = {}) => segs.push({ axis, c, v0, v1, hw, kind, ...o });
for (const R of ROADS) if (!R.elev) for (const side of [-1, 1]) seg(R.axis, R.c + side * (R.road + R.walk) / 2, max(R.a - R.ea, PLAY.x0 + 3), R.b + R.eb, (R.walk - R.road) / 2 - .45, R.id === 'bridge' ? 'bridge' : R.id === 'tunnel' ? 'tunnel' : 'walk');
seg('z', -141.6, PLAY.z0 + 2, 147, 2.6, 'prom');
seg('z', -304.8, PLAY.z0 + 2, 50, 2.6, 'wprom');   // the west bank's riverside walk
seg('x', -106, SQUARE.x0 + 2, SQUARE.x1 - 2, 1.1, 'square'); for (const [a, b] of [[SQUARE.x0 + 2, 11], [37.5, SQUARE.x1 - 2]]) seg('x', -91.5, a, b, 1.1, 'square'); // the ahwa stands between (x 12..36.5)
for (const x of [-45, -29, -15, 15, 31, 50, 68]) seg('z', x, -111.25, x === 15 || x === 31 ? -106 : -91.5, 1, 'square');
for (const l of LANES) seg(l.axis, l.c, l.a, l.b, l.tuktuk ? l.w - .25 : l.w - (l.market ? 1 : .55), l.tuktuk ? 'tlane' : 'lane', { market: !!l.market, lw: l.w, lane: true });
// Al Maw2af: ways across the microbus station, between the rows of vans and out of its gates to the pavements
for (const z of [93.7, 131.7]) seg('x', z, -54, -13, .8, 'mq');
seg('x', 114.3, -54, -13, .6, 'mq');
for (const z of [104.7, 120.7]) seg('x', z, -60.5, -7.75, 1.1, 'mq');
for (const x of [-54, -13]) seg('z', x, 93.7, 131.7, .7, 'mq');
// a lane that stops short of the pavement or lane it meets is carried on to its middle
for (const s of segs) if (s.lane) for (const end of ['v0', 'v1']) { let best = null, bd = 6.1; for (const o of segs) if (o.axis !== s.axis && s.c >= o.v0 - .5 && s.c <= o.v1 + .5) { const d = abs(o.c - s[end]); if (d < bd) { bd = d; best = o; } } if (best) s[end] = best.c; }
// where a line meets a road it becomes a crossing
const pieces = [];
for (const s of segs) {
  const gaps = []; for (const O of ROADS) if (O.axis !== s.axis && s.c >= O.a - .1 && s.c <= O.b + .1 && O.c > s.v0 + .5 && O.c < s.v1 - .5 && !(O.elev && deckY(s.c) > 1)) gaps.push(O); gaps.sort((a, b) => a.c - b.c);   // (under the raised flyover there is nothing to cross)
  let v = s.v0; for (const O of gaps) { const p = O.c - O.road - .55, q = O.c + O.road + .55; if (p > v + .05) pieces.push({ ...s, v0: v, v1: p }); pieces.push({ ...s, v0: max(v, p), v1: min(s.v1, q), kind: 'cross', hw: .9, road: O }); v = q; }
  if (s.v1 > v + .05) pieces.push({ ...s, v0: v, v1: s.v1 });
}
// cut everything where two lines meet, so they share a node
export const nodes = [], edges = [];
{ const at = new Map(), node = (x, z) => { const k = Math.round(x * 4) + ',' + Math.round(z * 4); let n = at.get(k); if (!n) { n = { x, z, edges: [] }; at.set(k, n); nodes.push(n); } return n; };
  const W = { walk: { downtown: 1.3, nile: .65, old: .9, brick: .9 }, lane: { downtown: .9, nile: .6, old: 1.6, brick: 1.1 }, tlane: { downtown: 1, nile: 1, old: 1, brick: 1.15 } };
  for (const s of pieces) {
    const cuts = [s.v0, s.v1]; if (s.kind !== 'cross') for (const o of pieces) if (o.axis !== s.axis && o.kind !== 'cross' && o.c >= s.v0 - .05 && o.c <= s.v1 + .05 && s.c >= o.v0 - .05 && s.c <= o.v1 + .05) cuts.push(o.c);
    cuts.sort((a, b) => a - b); const c = cuts.filter((v, i) => !i || v - cuts[i - 1] > .2);
    for (let i = 0; i + 1 < c.length; i++) {
      const z = s.axis === 'z', a = z ? node(s.c, c[i]) : node(c[i], s.c), b = z ? node(s.c, c[i + 1]) : node(c[i + 1], s.c), len = c[i + 1] - c[i], zone = zoneAt((a.x + b.x) / 2, (a.z + b.z) / 2);
      const w = s.kind === 'cross' ? 0 : s.kind === 'mq' ? .35 : s.kind === 'prom' ? 1.6 : s.kind === 'square' ? .8 : s.kind === 'bridge' ? .25 : s.kind === 'tunnel' ? .12 : s.kind === 'wprom' ? .7 : s.market ? (zone === 'old' ? 3.4 : 2.8) : W[s.kind][zone];
      const e = { id: edges.length, a, b, ux: z ? 0 : 1, uz: z ? 1 : 0, len, hw: s.hw, kind: s.kind, zone, w, market: !!s.market, road: s.road || null, lw: s.lw || 0 }; edges.push(e); a.edges.push(e); b.edges.push(e);
    }
  }
}
// places to appear: a point every two metres along everything but the crossings, sorted into 24 m cells
export const CELL = 24, cellKey = (i, j) => i * 512 + j, samples = new Map(); export let sampleCount = 0;
const inLot = (x, z) => LOTS.some(l => l.style !== 'gate' && x > l.x0 - .25 && x < l.x1 + .25 && z > l.z0 - .25 && z < l.z1 + .25);
for (const e of edges) if (e.w > 0) for (let s = 1; s < e.len - .5; s += 2) {
  const x = e.a.x + e.ux * s, z = e.a.z + e.uz * s; if (x < PLAY.x0 + 4 || x > PLAY.x1 - 1 || inLot(x, z)) continue; const k = cellKey(floor(x / CELL), floor(z / CELL)); let a = samples.get(k); if (!a) samples.set(k, a = []); a.push({ x, z, e, s }); sampleCount++;
}
export const nearestEdge = (x, z) => { let best = null, bd = 1e9; for (let i = 0; i < edges.length; i++) { const e = edges[i]; if (e.kind === 'cross') continue; const s = max(0, min(e.len, (x - e.a.x) * e.ux + (z - e.a.z) * e.uz)), dx = x - e.a.x - e.ux * s, dz = z - e.a.z - e.uz * s, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = e; } } return best; };
/** is it safe to start over the road now? e is a crossing edge, dur the seconds it takes */
export function crossClear(e, time, dur) {
  const R = e.road, x = e.a.x + e.ux * e.len / 2, z = e.a.z + e.uz * e.len / 2, onZ = R.axis === 'z';
  let sig = null; for (let i = 0; i < signals.length; i++) if (abs(signals[i].x - x) < 14 && abs(signals[i].z - z) < 14) sig = signals[i];
  if (sig && (phaseOf(sig, R.axis, time) !== RED || toGreen(sig, R.axis, time) < dur * .8)) return false;
  const cars = LIVE.cars; if (!cars) return true;
  for (let i = 0; i < cars.length; i++) { const c = cars[i]; if (c.y > 2.5) continue; const across = onZ ? c.x - R.c : c.z - R.c, along = onZ ? c.z - z : c.x - x; if (abs(across) > R.road + 2 || abs(along) > 45) continue; const v = onZ ? c.vz : c.vx, sp = hypot(c.vx, c.vz);
    if (abs(along) < c.hz + 1.2) return false;                                  // standing on the crossing
    if (sp < 1) { if (abs(along) < 7 && !sig) return false; continue; }
    if (along * v < 0 && abs(along) / sp < (sig ? 2.2 : dur * .8)) return false;
    if (sig && abs(along) < 11 && sp > 1 && (onZ ? c.vx : c.vz) !== 0 && c.e.kind === 'conn' && c.e.to.axis === R.axis) return false; }   // turning into this road
  return true;
}
