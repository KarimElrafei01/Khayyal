// The traffic network, built from plan.js: directed lanes, junction curves, which curves cross, signal phases and crosswalks.
// No three.js here, so cars.js, people.js and the node tests all share it.
import { ROADS, LANES, zoneAt, BAYS, MQ, NC } from './plan.js';
// the flyover's one lane each way runs down the middle of its half of the deck
const ELEV_OFF = 2.8;
// the new 10 m wide roads have nothing parked on them, so their lanes sit further apart: long vehicles can turn without clipping who waits
const LANE_AT = { wcorn: 2.3, dokki: 2.3, newc: 1.9 };   // newc has cars standing at both kerbs
const { sin, cos, atan2, hypot, min, max, abs, PI, floor } = Math, wrap = a => atan2(sin(a), cos(a));
export const LANE_OFF = 1.05;           // keep-right offset in the narrow lanes
export const STEP = .25;                // spacing of the samples along a junction curve
export const lanes = [], conns = [], nodes = [];

function build(lines, narrow) {
  const nodeMap = new Map(), node = (x, z) => { const k = Math.round(x * 10) + ',' + Math.round(z * 10); let n = nodeMap.get(k); if (!n) { n = { id: nodes.length, x, z, narrow, arms: [], in: [], out: [], holders: [], signal: null, exit: false, dead: false }; nodeMap.set(k, n); nodes.push(n); } return n; };
  const segs = [];
  for (const L of lines) {
    const cuts = [L.a, L.b];
    for (const o of lines) if (o.axis !== L.axis && o.c >= L.a - .1 && o.c <= L.b + .1 && L.c >= o.a - .1 && L.c <= o.b + .1) cuts.push(o.c);
    cuts.sort((p, q) => p - q); const c = cuts.filter((v, i) => !i || v - cuts[i - 1] > .5);
    for (let i = 0; i + 1 < c.length; i++) { const P = L.axis === 'z' ? node(L.c, c[i]) : node(c[i], L.c), Q = L.axis === 'z' ? node(L.c, c[i + 1]) : node(c[i + 1], L.c), s = { L, P, Q, v0: c[i], v1: c[i + 1] }; segs.push(s); P.arms.push({ s, end: 0 }); Q.arms.push({ s, end: 1 }); }
    if (L.exit) node(L.a, L.c).exit = true;
  }
  // how far before the node a lane stops: clear of the crosswalk (the crossing road's pavement) or of the other lane
  const setback = (n, L) => { if (n.exit) return 0; let m = 0; for (const a of n.arms) if (a.s.L.axis !== L.axis) m = max(m, narrow ? a.s.L.w + .5 : a.s.L.walk + .8); if (n.arms.length === 1) return narrow ? 3.2 : 8; return m || (narrow ? 3 : 8); };
  for (const s of segs) {
    const { L, P, Q } = s, zr = L.axis === 'z', off = narrow ? LANE_OFF : L.elev ? ELEV_OFF : LANE_AT[L.id] ?? L.lane;
    for (const dir of [1, -1]) {
      const A = dir > 0 ? P : Q, B = dir > 0 ? Q : P, va = dir > 0 ? s.v0 + setback(P, L) : s.v1 - setback(Q, L), vb = dir > 0 ? s.v1 - setback(Q, L) : s.v0 + setback(P, L);
      const lat = L.c + (zr ? -dir : dir) * off, x0 = zr ? lat : va, z0 = zr ? va : lat, dx = zr ? 0 : dir, dz = zr ? dir : 0;
      const l = { kind: 'lane', id: lanes.length, road: L, narrow, seg: s, dir, axis: L.axis, from: A, to: B, x0, z0, dx, dz, x1: x0 + dx * (vb - va) * dir, z1: z0 + dz * (vb - va) * dir, len: (vb - va) * dir, yaw: atan2(dx, dz), conns: [], cars: [], elev: !!L.elev, calm: (zr ? L.c : (va + vb) / 2) < -300, zone: zoneAt(zr ? L.c : (va + vb) / 2, zr ? (va + vb) / 2 : L.c) };
      lanes.push(l); A.out.push(l); B.in.push(l);
    }
  }
}
// a quintic curve whose curvature is zero at both ends, so the steering wheel turns in and out without a jerk
function curve(x0, z0, h0, x1, z1, h1) {
  const chord = hypot(x1 - x0, z1 - z0), turn = abs(wrap(h1 - h0)), a = turn > 2.6 ? chord * 0.5 : turn < .2 ? chord * .2 : chord * .22;
  const t0x = sin(h0) * a, t0z = cos(h0) * a, t1x = sin(h1) * a, t1z = cos(h1) * a, P = [[x0, z0], [x0 + t0x, z0 + t0z], [x0 + 2 * t0x, z0 + 2 * t0z], [x1 - 2 * t1x, z1 - 2 * t1z], [x1 - t1x, z1 - t1z], [x1, z1]], B = [1, 5, 10, 10, 5, 1];
  const fine = []; let len = 0; for (let i = 0; i <= 400; i++) { const t = i / 400; let x = 0, z = 0; for (let k = 0; k < 6; k++) { const w = B[k] * t ** k * (1 - t) ** (5 - k); x += P[k][0] * w; z += P[k][1] * w; } if (i) len += hypot(x - fine[i - 1][0], z - fine[i - 1][1]); fine.push([x, z, len]); }
  const n = Math.ceil(len / STEP) + 1, X = new Float32Array(n), Z = new Float32Array(n), Y = new Float32Array(n), K = new Float32Array(n), ds = len / (n - 1);
  for (let i = 0, j = 1; i < n; i++) { const s = i * ds; while (j < 400 && fine[j][2] < s) j++; const p = fine[j - 1], q = fine[j], u = max(0, min(1, (s - p[2]) / (q[2] - p[2] || 1))); X[i] = p[0] + (q[0] - p[0]) * u; Z[i] = p[1] + (q[1] - p[1]) * u; }
  Y[0] = h0; for (let i = 1; i < n - 1; i++) Y[i] = Y[i - 1] + wrap(atan2(X[i + 1] - X[i - 1], Z[i + 1] - Z[i - 1]) - Y[i - 1]); Y[n - 1] = Y[n - 2] + wrap(h1 - Y[n - 2]);
  for (let i = 0; i < n; i++) K[i] = i && i < n - 1 ? (Y[i + 1] - Y[i - 1]) / (2 * ds) : 0;
  return { X, Z, Y, K, ds, len, n };
}
build(ROADS, false);
build(LANES.filter(l => l.tuktuk), true);
for (const n of nodes) {
  n.dead = n.arms.length === 1 && !n.exit;
  for (const a of n.in) for (const b of n.out) {
    if (a.seg === b.seg && !n.dead) continue;
    const t = wrap(b.yaw - a.yaw), c = { elev: a.elev || b.elev, calm: a.calm && b.calm, kind: 'conn', id: conns.length, from: a, to: b, node: n, narrow: n.narrow, axis: a.axis, turn: abs(t) < .3 ? 'straight' : abs(t) > 2.8 ? 'uturn' : t > 0 ? 'left' : 'right', conf: new Set(), cars: [] };
    Object.assign(c, curve(a.x1, a.z1, a.yaw, b.x0, b.z0, b.yaw)); conns.push(c); a.conns.push(c);
  }
}
// which curves cannot be driven at the same time: they come within a car's width of each other, or end in the same lane
for (const n of nodes) {
  const cs = conns.filter(c => c.node === n), pts = c => { const o = []; for (let i = 0; i < c.n; i += 2) o.push(c.X[i], c.Z[i]); for (let d = .5; d <= 3.5; d += .5) o.push(c.to.x0 + c.to.dx * d, c.to.z0 + c.to.dz * d); return o; }, P = new Map(cs.map(c => [c, pts(c)])), gap = n.narrow ? 2.2 : 2.7;
  for (const a of cs) for (const b of cs) { if (a.from === b.from) continue; let hit = a.to === b.to; const p = P.get(a), q = P.get(b); for (let i = 0; !hit && i < p.length; i += 2) for (let j = 0; j < q.length; j += 2) if (hypot(p[i] - q[j], p[i + 1] - q[j + 1]) < gap) { hit = true; break; } if (hit) a.conf.add(b.id); }
}
// ---- signals: every road junction with three arms or more. ns = traffic on the z-road, ew = traffic on the x-road
export const PERIOD = 32, G = 0, AMBER = 1, RED = 2;
export const junctions = nodes.filter(n => !n.narrow && n.arms.length >= 3);
for (const n of junctions) n.signal = { x: n.x, z: n.z, offset: 0, ns: 'green', ew: 'red' };   // all in step: the street module lights every lamp from the one signal(t)
export const signals = junctions.map(n => n.signal);
export const phaseOf = (sg, axis, t) => { let c = (((t + sg.offset) % PERIOD) + PERIOD) % PERIOD; if (axis === 'x') c = (c + 16) % PERIOD; return c < 13 ? G : c < 15 ? AMBER : RED; };
export const toGreen = (sg, axis, t) => { let c = (((t + sg.offset) % PERIOD) + PERIOD) % PERIOD; if (axis === 'x') c = (c + 16) % PERIOD; return c < 13 ? 0 : PERIOD - c; };
const NAME = ['green', 'amber', 'red'];
export const updateSignals = t => { for (const s of signals) { s.ns = NAME[phaseOf(s, 'z', t)]; s.ew = NAME[phaseOf(s, 'x', t)]; } };
// ---- painted lines, for the street module: a zebra across every arm in line with the other road's pavement, a stop line before it
export const crosswalks = [], stoplines = [];
for (const n of junctions) for (const { s, end } of n.arms) {
  const L = s.L, out = end === 0 ? 1 : -1; let other = null; for (const a of n.arms) if (a.s.L.axis !== L.axis) other = a.s.L; if (!other || n.exit) continue;
  const v = (L.axis === 'z' ? n.z : n.x) + out * (other.road + other.walk) / 2;
  crosswalks.push({ axis: L.axis, c: L.c, v, half: L.road, wide: (other.walk - other.road) - .4, x: L.axis === 'z' ? L.c : v, z: L.axis === 'z' ? v : L.c, node: n });
  const sv = (L.axis === 'z' ? n.z : n.x) + out * (other.walk + .5); stoplines.push({ axis: L.axis, c: L.c, v: sv, from: L.c + (L.axis === 'z' ? out : -out) * L.road, to: L.c });
}
// ---- what the simulations share while running
export const LIVE = { cars: null, walkers: [], time: 0, stand: null };   // stand(spots): cars.js puts cars on the petrol station's standing places
export function poseOn(e, s, o) {
  if (e.kind === 'lane') { o.x = e.x0 + e.dx * s; o.z = e.z0 + e.dz * s; o.yaw = e.yaw; o.k = 0; return o; }
  const f = max(0, min(e.n - 1.001, s / e.ds)), i = floor(f), u = f - i, j = i + 1;
  o.x = e.X[i] + (e.X[j] - e.X[i]) * u; o.z = e.Z[i] + (e.Z[j] - e.Z[i]) * u; o.yaw = e.Y[i] + (e.Y[j] - e.Y[i]) * u; o.k = e.K[i] + (e.K[j] - e.K[i]) * u; return o;
}
// parked vehicles, the same on every run: along both kerbs of the roads that have room, and a few against the walls in the narrow lanes
const PARK_MIX = { downtown: { microbus: 6, oldtaxi: 7, newtaxi: 4, saloon: 3, hatch: 2, motorbike: 1 }, nile: { saloon: 7, hatch: 6, newtaxi: 3, motorbike: 1 }, brick: { tuktuk: 4, motorbike: 4, pickup: 4 }, old: { motorbike: 1 } };
const LEN = { oldtaxi: 4.2, newtaxi: 4.3, saloon: 4.4, hatch: 3.9, microbus: 4.9, pickup: 4.9, tuktuk: 2.7, motorbike: 1.3, minivan: 3.5, highvan: 5.4, longvan: 5.5, minibus: 7, suv: 5, crossover: 4.5, exec: 5, coupe: 4.6 };
export const parked = [];
// the microbuses of the station; and among those along the kerbs, some are of the other makes
export const VAN_MIX = ['microbus', 'highvan', 'microbus', 'minivan', 'longvan'];
// scooters stood about by the street module: it pushes { x, y, z, yaw } here instead of drawing them; cars.js draws them (it may fill at any time)
export const parkedScooters = [];
{ let seed = 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = m => { let t = 0; for (const k in m) t += m[k]; let r = rnd() * t; for (const k in m) { r -= m[k]; if (r <= 0) return k; } return Object.keys(m)[0]; };
  for (const R of ROADS) if (R.park > 0) for (const side of [-1, 1]) {
    let v = R.a + 3 + rnd() * 8; const dir = R.axis === 'z' ? -side : side;
    while (v < R.b - 4) {
      const x = R.axis === 'z' ? R.c + side * R.park : v, z = R.axis === 'z' ? v : R.c + side * R.park, id = pick(PARK_MIX[zoneAt(x, z)]), len = LEN[id];
      let ok = true; for (const o of ROADS) if (o.axis !== R.axis && R.c >= o.a - .1 && R.c <= o.b + .1 && abs(v - o.c) < o.walk + 3 + len / 2) ok = false;
      if (ok) parked.push({ id, x: x + (rnd() - .5) * .2, z: z + (rnd() - .5) * .2, yaw: atan2(R.axis === 'x' ? dir : 0, R.axis === 'z' ? dir : 0) + (rnd() - .5) * .08, lane: false });
      v += ok ? len + 2.5 + rnd() * (rnd() < .35 ? 16 : 6) : 3;
    }
  }
  for (const l of LANES) if (l.tuktuk) for (let v = l.a + 8 + rnd() * 10; v < l.b - 6; v += 17 + rnd() * 16) {
    const side = rnd() < .5 ? -1 : 1, at = l.w - .34, x = l.axis === 'z' ? l.c + side * at : v, z = l.axis === 'z' ? v : l.c + side * at;
    if (LANES.some(o => o !== l && o.tuktuk && o.axis !== l.axis && abs(v - o.c) < o.w + 2)) continue;
    parked.push({ id: 'motorbike', x, z, yaw: (l.axis === 'z' ? 0 : PI / 2) + (rnd() < .5 ? PI : 0) + (rnd() - .5) * .1, lane: true });
  }
}
for (let i = parked.length; i--;) { const p = parked[i]; if (p.x < 0 && p.x > -8 && MQ.gates.some(g => g.side === '+x' && abs(g.z - p.z) < 7.6)) parked.splice(i, 1); } // the station's gates stay open
// New Cairo: new cars along both kerbs of 'newc', close together at the mall and the office fronts (drop-offs), the gate and the station's drives left open
export const NC_PARK = { suv: 5, crossover: 5, exec: 4, coupe: 1.5, newtaxi: 1, saloon: 1 };
{ let seed = 4243; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = ROADS.find(r => r.id === 'newc');
  const pick = () => { let t = 0; for (const k in NC_PARK) t += NC_PARK[k]; let r = rnd() * t; for (const k in NC_PARK) { r -= NC_PARK[k]; if (r <= 0) return k; } return 'suv'; };
  if (R) for (const side of [-1, 1]) for (let v = R.a + 4 + rnd() * 6; v < R.b - 4;) {
    const id = pick(), len = LEN[id], x = R.c + side * (R.road - 1.04); let ok = true;
    for (const o of ROADS) if (o.axis !== R.axis && R.c >= o.a - .1 && R.c <= o.b + .1 && abs(v - o.c) < o.walk + 3 + len / 2) ok = false;
    if (side < 0 && abs(v - NC.compound.gate.z) < NC.compound.gate.w / 2 + 3 + len / 2) ok = false;
    if (side > 0) for (const [a, b] of NC.fuel?.drives || []) if (v > a - 3 - len / 2 && v < b + 3 + len / 2) ok = false;
    if (ok) parked.push({ id, x, z: v, yaw: (side < 0 ? 0 : PI) + (rnd() - .5) * .02, lane: false, nc: true });
    const busy = side > 0 && v < -28; v += ok ? len + 1.2 + rnd() * (busy ? 2 : rnd() < .5 ? 22 : 7) : 2;
  }
}
{ let i = 0; for (const p of parked) if (p.id === 'microbus') p.id = VAN_MIX[i++ % VAN_MIX.length]; }
for (const b of BAYS) parked.push({ id: b.id, x: b.x, z: b.z, yaw: b.yaw, lane: false, open: b.open, bay: true });
