// The thief's driving: its own graph made from the traffic network (plus a few links into the alleys), a planner that looks ahead for
// walls, parked and moving vehicles and people, and the bike's motion. No three.js here.
import { lanes, conns, poseOn, parked, parkedScooters, LANE_OFF } from '/web/town/cars-net.js';
const { sin, cos, atan, atan2, hypot, min, max, abs, sqrt, exp, PI, floor, ceil, round } = Math, wrap = a => atan2(sin(a), cos(a)), cl = (x, a, b) => x < a ? a : x > b ? b : x;
const DS = .5, HALF = { motorbike: [.42, 1], oldtaxi: [.9, 2.1], newtaxi: [.9, 2.15], saloon: [.9, 2.2], hatch: [.88, 1.95], microbus: [1, 2.45], pickup: [1, 2.45], tuktuk: [.7, 1.35], minivan: [.72, 1.7], highvan: [.97, 2.72], longvan: [1.02, 2.68], minibus: [1.07, 3.52], suv: [1.01, 2.49], crossover: [.95, 2.24], crossover_open: [.95, 2.7], exec: [.97, 2.49], coupe: [.97, 2.31] };

// ---------- parked things, in a coarse grid
function parkedGrid() {
  const m = new Map(), add = (x, z, yaw, hx, hz) => { const o = { x, z, s: sin(yaw), c: cos(yaw), hx, hz }, k = floor(x / 8) * 1000 + floor(z / 8); (m.get(k) || m.set(k, []).get(k)).push(o); };
  for (const p of parked) add(p.x, p.z, p.yaw, ...(HALF[p.id] || [1, 2.5]));
  for (const p of parkedScooters) add(p.x, p.z, p.yaw, .36, .92);
  return (x, z, r) => { const i = floor(x / 8), j = floor(z / 8); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const l = m.get(a * 1000 + b); if (!l) continue; for (let n = 0; n < l.length; n++) { const o = l[n], dx = x - o.x, dz = z - o.z, u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c; if (abs(u) < o.hx + r && abs(v) < o.hz + r) return true; } } return false; };
}

// the walls, stalls, posts and anything else solid at the bike's height (cars are not in this: city.solve would add them)
function wallGrid(boxes) {
  const m = new Map(); for (const b of boxes) { if (b.y0 > 1.5 || b.y1 < .45) continue; for (let i = floor(b.x0 / 8); i <= floor(b.x1 / 8); i++) for (let j = floor(b.z0 / 8); j <= floor(b.z1 / 8); j++) { const k = i * 1000 + j; (m.get(k) || m.set(k, []).get(k)).push(b); } }
  return (x, z, r) => { for (let i = floor((x - r) / 8); i <= floor((x + r) / 8); i++) for (let j = floor((z - r) / 8); j <= floor((z + r) / 8); j++) { const l = m.get(i * 1000 + j); if (!l) continue; for (let n = 0; n < l.length; n++) { const b = l[n], dx = x - max(b.x0, min(b.x1, x)), dz = z - max(b.z0, min(b.z1, z)); if (dx * dx + dz * dz < r * r) return true; } } return false; };
}

export function makeRoute(city) {
  const onParked = parkedGrid(), onWall = wallGrid(city.boxes);
  // ---------- edges: polylines sampled every DS metres
  const edges = [], edge = (pts, o) => { // pts: [x, z, x, z, ...] dense enough
    const acc = [0]; for (let i = 2; i < pts.length; i += 2) acc.push(acc[acc.length - 1] + hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
    const len = acc[acc.length - 1], n = max(2, ceil(len / DS) + 1), ds = len / (n - 1), X = new Float32Array(n), Z = new Float32Array(n), Y = new Float32Array(n);
    for (let i = 0, j = 1; i < n; i++) { const s = i * ds; while (j < acc.length - 1 && acc[j] < s) j++; const u = cl((s - acc[j - 1]) / (acc[j] - acc[j - 1] || 1), 0, 1); X[i] = pts[2 * j - 2] + (pts[2 * j] - pts[2 * j - 2]) * u; Z[i] = pts[2 * j - 1] + (pts[2 * j + 1] - pts[2 * j - 1]) * u; }
    for (let i = 0; i < n; i++) { const a = max(0, i - 1), b = min(n - 1, i + 1); Y[i] = atan2(X[b] - X[a], Z[b] - Z[a]); }
    const e = { id: edges.length, X, Z, Y, n, ds, len, next: [], lo: -1, hi: 1, narrow: false, kind: 'conn', turn: 'straight', exit: false, ...o }; edges.push(e); return e;
  };
  const at = (e, s, o) => { const f = cl(s / e.ds, 0, e.n - 1.001), i = floor(f), u = f - i; o.x = e.X[i] + (e.X[i + 1] - e.X[i]) * u; o.z = e.Z[i] + (e.Z[i + 1] - e.Z[i]) * u; o.yaw = e.Y[i] + wrap(e.Y[i + 1] - e.Y[i]) * u; o.k = wrap(e.Y[i + 1] - e.Y[i]) / e.ds; return o; };
  const bezier = (x0, z0, h0, x1, z1, h1) => { const a = hypot(x1 - x0, z1 - z0) * .45, P = [x0, z0, x0 + sin(h0) * a, z0 + cos(h0) * a, x1 - sin(h1) * a, z1 - cos(h1) * a, x1, z1], pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, u = 1 - t, b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; pts.push(P[0] * b[0] + P[2] * b[1] + P[4] * b[2] + P[6] * b[3], P[1] * b[0] + P[3] * b[1] + P[5] * b[2] + P[7] * b[3]); } return pts; };
  const clearLine = pts => { for (let i = 0; i < pts.length; i += 2) if (onWall(pts[i], pts[i + 1], .5) || onParked(pts[i], pts[i + 1], .45)) return false; return true; };

  // lanes (road lanes and tuk-tuk alleys) and the junction curves; plus the tree lane across downtown
  const L = lanes.filter(l => l.road.id !== 'bridge').map(l => ({ x0: l.x0, z0: l.z0, dx: l.dx, dz: l.dz, len: l.len, yaw: l.yaw, src: l, id: l.road.id, c: l.road.c, narrow: l.narrow, lo: l.narrow ? -(LANE_OFF + l.road.w - .55) : -3.6, hi: l.narrow ? l.road.w - LANE_OFF - .55 : l.road.road - l.road.lane - .55, cuts: [], exit: l.to.exit, dead: l.to.dead }));
  for (const [dir, x0, x1] of [[-1, -12, -116], [1, -116, -12]]) L.push({ x0, z0: -41 + dir * LANE_OFF, dx: dir, dz: 0, len: abs(x1 - x0), yaw: dir * PI / 2, id: 'westlane', c: -41, narrow: true, lo: -1.6, hi: .9, cuts: [], end: true });
  const links = [];
  const laneS = (l, x, z) => (x - l.x0) * l.dx + (z - l.z0) * l.dz, ptOn = (l, s) => [l.x0 + l.dx * s, l.z0 + l.dz * s];
  // out: leave road lane r at (s) into the start of alley lane a; in: from the end of alley lane a onto road lane r
  const link = (from, sf, to, st) => { const [x0, z0] = ptOn(from, sf), [x1, z1] = ptOn(to, st), pts = bezier(x0, z0, from.yaw, x1, z1, to.yaw); if (sf < 1.5 && !from.end || st > to.len - 1.5 && !to.end || sf < -.1 || sf > from.len + .1 || st < -.1 || st > to.len + .1) return false; if (!clearLine(pts)) return false; const k = { from, sf: cl(sf, 0, from.len), to, st: cl(st, 0, to.len), pts }; links.push(k); from.cuts.push(k.sf); to.cuts.push(k.st); return true; };
  const roads = id => L.filter(l => l.id === id && !l.narrow);
  const mouth = (road, X, zLane) => { for (const a of L.filter(l => l.narrow && abs(l.c - X) < .1 && l.dz && abs((l.dz > 0 ? l.z0 : l.z0 + l.dz * l.len) - zLane) < 8)) for (const r of roads(road)) { const along = a.dz > 0 ? -1 : 1; for (const d of [6, 8, 4.5]) { const sr = laneS(r, X + r.dx * along * d, r.z0); if (a.dz > 0 ? link(r, sr, a, 0) : link(a, a.len, r, sr)) break; } } };
  for (const X of [-73, -35, 0, 40, 78, 116]) mouth('north', X, 150);
  // (not the east lane at x 69: it is a dead end where the tuktuks wait, and he could not get out of it)
  const west = L.filter(l => l.id === 'westlane');
  for (const [road, edge0] of [['main', -12], ['corniche', -116]]) for (const r of roads(road)) for (const w of west) {
    const enter = abs(w.x0 - edge0) < 1; for (const d of [7, 9, 5.5]) { const sr = laneS(r, r.x0, -41 + (enter ? -1 : 1) * r.dz * d); if (enter ? link(r, sr, w, 0) : link(w, w.len, r, sr)) break; } }
  // cut every lane at its branch and merge points
  for (const l of L) {
    const c = [0, ...l.cuts, l.len].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > .3); l.parts = [];
    for (let i = 0; i + 1 < c.length; i++) { const e = edge([...ptOn(l, c[i]), ...ptOn(l, c[i + 1])], { kind: 'lane', narrow: l.narrow, lo: l.lo, hi: l.hi, s0: c[i], s1: c[i + 1], exit: l.exit && i + 2 === c.length, road: l.id }); if (i) l.parts[i - 1].next.push(e); l.parts.push(e); }
  }
  const E = new Map(L.filter(l => l.src).map(l => [l.src.id, l]));
  for (const c of conns) { const a = E.get(c.from.id), b = E.get(c.to.id); if (!a || !b) continue; const pts = [], o = {}; for (let s = 0; s <= c.len + .001; s += .25) { poseOn(c, s, o); pts.push(o.x, o.z); }
    const e = edge(pts, { narrow: c.narrow, lo: c.narrow ? -.8 : -1.6, hi: c.narrow ? .5 : 1.6, turn: c.turn }); a.parts[a.parts.length - 1].next.push(e); e.next.push(b.parts[0]); }
  for (const k of links) { const e = edge(k.pts, { kind: 'link', narrow: true, lo: -1.4, hi: 1.4 }), from = k.from.parts.find(p => abs(p.s1 - k.sf) < .35) || (k.sf < .35 ? null : k.from.parts[k.from.parts.length - 1]), to = k.to.parts.find(p => abs(p.s0 - k.st) < .35) || k.to.parts[k.to.parts.length - 1];
    if (from) from.next.push(e); e.next.push(to); }

  // the nearest lane sample that runs a given way
  const nearest = (x, z, yaw, r = 9) => { let best = null, bd = r * r; for (const e of edges) { if (e.kind !== 'lane') continue; for (let i = 0; i < e.n; i += 2) { const d = (e.X[i] - x) ** 2 + (e.Z[i] - z) ** 2; if (d < bd && abs(wrap(e.Y[i] - yaw)) < .6) { bd = d; best = { e, s: i * e.ds }; } } } return best; };
  return { edges, at, edge, bezier, nearest, onParked, onWall };
}

// ---------- the driver
export function makeDriver(city, R, seed = 1) {
  let sd = seed % 2147483646 || 1; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; rnd(); rnd();
  const B = { x: 0, z: 0, yaw: 0, v: 0, d: 0, dt: 0, vd: 0, vmax: 13, brake: 0, lean: 0, steer: 0, rate: 0, spin: 0, stuck: 0, still: 0, turns: 0, narrowTime: 0, dist: 0, free: 99, why: '' };
  const route = [], P = { x: 0, z: 0, yaw: 0, k: 0 }, hero = { x: 0, z: 0 }; let s = 0, plan = 0, wobble = rnd() * 6;
  const cars = city.parts.cars, people = () => city.parts.people?.people || [];
  // ---- the way ahead
  const endPoint = e => { let q = e; for (let i = 0; i < 4 && q.kind !== 'lane' && q.next[0]; i++) q = q.next[0]; return q; };
  const choose = e => {
    if (!e.next.length) return null; if (e.next.length === 1) return e.next[0];
    let sum = 0; const w = e.next.map(n => { const q = endPoint(n), x = q.X[q.n - 1], z = q.Z[q.n - 1], ex = e.X[e.n - 1], ez = e.Z[e.n - 1];
      let k = exp(cl((hypot(x - hero.x, z - hero.z) - hypot(ex - hero.x, ez - hero.z)) / 22, -2.5, 2.5));
      if (n.turn === 'uturn') k *= .02; else if (n.turn !== 'straight') k *= 1.7; if (n.kind === 'link') k *= e.narrow ? .8 : .55; if (q.exit) k *= .001; if (q.dead && q.next.length < 2) k *= .3; sum += k; return k; });
    let r = rnd() * sum; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return e.next[i]; } return e.next[0];
  };
  const extend = () => { let have = -s; for (let i = 0; i < route.length; i++) have += route[i].len; while (have < 60) { const n = choose(route[route.length - 1]); if (!n) break; route.push(n); have += n.len; } };
  const on = (k, o) => { let q = s + k, i = 0; while (i < route.length - 1 && q > route[i].len) q -= route[i++].len; R.at(route[i], q, o); o.e = route[i]; o.over = q > route[i].len; return o; };
  B.start = (e, s0, x, z) => { route.length = 0; route.push(e); s = s0; R.at(e, s, P); B.x = x ?? P.x; B.z = z ?? P.z; B.yaw = P.yaw; B.d = B.dt = (B.x - P.x) * -cos(P.yaw) + (B.z - P.z) * sin(P.yaw); B.v = B.vd = B.lean = B.steer = B.brake = B.stuck = B.still = B.rate = B.dist = B.turns = B.narrowTime = 0; B.vmax = 13; B.burst = false; B.back = B.wedged = 0; B.tight = B.tried = false; plan = 0; extend(); };
  // ---- what is near, gathered once per plan
  const NC = [], NP = []; let nc = 0, np = 0;
  // (not the ones following behind in the same direction: they brake for him)
  const gather = () => { nc = np = 0; const D = cars?.dynamic, n = cars?.sim.cars.length || 0, fx = sin(B.yaw), fz = cos(B.yaw); for (let i = 0; i < n; i++) { const c = D[i]; if (abs(c.x - B.x) < 45 && abs(c.z - B.z) < 45 && !((c.x - B.x) * fx + (c.z - B.z) * fz < -(c.hz + .9) && c.vx * fx + c.vz * fz > .5)) NC[nc++] = c; } const Q = people(); for (let i = 0; i < Q.length; i++) { const p = Q[i]; if (abs(p.x - B.x) < 30 && abs(p.z - B.z) < 30) NP[np++] = p; } };
  const carHit = (x, z, t, m) => { for (let i = 0; i < nc; i++) { const c = NC[i], dx = x - c.x - c.vx * t, dz = z - c.z - c.vz * t; if (abs(dx) > 5 || abs(dz) > 5) continue; const sn = sin(c.yaw), cs = cos(c.yaw); if (abs(dx * cs - dz * sn) < c.hx + m && abs(dx * sn + dz * cs) < c.hz + m) return true; } return false; };
  const personHit = (x, z, r) => { for (let i = 0; i < np; i++) { const p = NP[i], dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz < r * r) return true; } return false; };
  // how far the bike gets if it moves over to offset c
  const freeAt = (c, L) => {
    for (let k = 1; k <= L; k++) {
      const q = on(k, P); if (q.over) return k;
      const d = cl(B.d + cl(c - B.d, -k * .4, k * .4), min(q.e.lo, B.d), max(q.e.hi, B.d)), x = q.x - cos(q.yaw) * d, z = q.z + sin(q.yaw) * d, t = min(1.6, k / max(B.v, 5));
      if (R.onWall(x, z, .46) || R.onParked(x, z, .36) || carHit(x, z, t, B.tight ? .24 : .5) || (t > .3 && carHit(x, z, 0, B.tight ? .24 : .42)) || personHit(x, z, .8)) return k - 1;
    }
    return L + 1;
  };
  const replan = () => {
    gather(); const e = on(3, P).e, lo = e.lo, hi = e.hi, L = max(10, round(B.v * 1.5)), pref = cl(sin(wobble * .8) * .6, lo, hi);
    let best = B.dt, bs = -1e9, bf = 0; const N = 12;
    for (let i = 0; i <= N; i++) { const c = lo + (hi - lo) * i / N, f = freeAt(c, L), sc = min(f, L) - abs(c - pref) * .45 - abs(c - B.dt) * .7 - abs(c - B.d) * .25; if (sc > bs) { bs = sc; best = c; bf = f; } }
    B.dt = best; B.free = bf > L ? 99 : bf;
    // turns ahead: arrive at them at a speed the bike can hold
    let vc = B.vmax; B.why = '';
    for (let k = 0; k <= 30; k += 1.5) { const q = on(k, P); const a = abs(q.k); if (a > .03) { const v = sqrt(max(3.8, sqrt(6.5 / a)) ** 2 + 2 * 5 * k); if (v < vc) { vc = v; B.why = 'corner'; } } }
    if (B.free < 99) { const v = sqrt(2 * 6.5 * max(0, B.free - 1.6)); if (v < vc) { vc = v; B.why = 'blocked'; } }
    B.vd = vc;
  };
  // overlap of the bike (three discs) with any moving vehicle; more is worse
  const overlap = (x, z, yaw) => { const pad = B.tight ? .12 : .24, D = cars?.dynamic, n = cars?.sim.cars.length || 0, fx = sin(yaw), fz = cos(yaw); let worst = 0; for (let i = 0; i < n; i++) { const c = D[i]; if (abs(c.x - x) > 5 || abs(c.z - z) > 5) continue; const sn = sin(c.yaw), cs = cos(c.yaw); for (let k = -1; k <= 1; k++) { const dx = x + fx * k * .65 - c.x, dz = z + fz * k * .65 - c.z, u = c.hx + pad - abs(dx * cs - dz * sn), v = c.hz + pad - abs(dx * sn + dz * cs); if (u > 0 && v > 0) worst = max(worst, min(u, v)); } } return worst; };
  // turn round onto the other side of the road when there is no way on
  const turnBack = () => { const n = R.nearest(B.x, B.z, wrap(B.yaw + PI)); if (!n) return false; const s1 = min(n.e.len, n.s + 7); R.at(n.e, s1, P); const e = R.edge(R.bezier(B.x, B.z, B.yaw, P.x, P.z, P.yaw), { lo: -1.5, hi: 1.5, kind: 'uturn' }); R.edges.pop();
    const rest = R.edge([P.x, P.z, n.e.X[n.e.n - 1], n.e.Z[n.e.n - 1]], { kind: 'lane', lo: n.e.lo, hi: n.e.hi }); R.edges.pop(); rest.next = n.e.next; e.next = [rest]; route.length = 0; route.push(e); s = 0; B.d = B.dt = 0; B.turns++; extend(); return true; };

  B.step = (dt, hx, hz) => {
    hero.x = hx; hero.z = hz; wobble += dt;
    const gap = hypot(B.x - hx, B.z - hz); B.vmax = B.burst && gap < 30 ? 16.5 : gap < 28 ? 13 : gap < 60 ? 13 - (gap - 28) / 32 * 2.5 : gap < 100 ? 10 : 9;
    if ((plan -= dt) <= 0) { plan = .1; replan(); }
    // wedged: squeeze through narrower gaps, and if that does not do it, push back a couple of metres and look again
    if (B.still > 1.6 && B.back <= 0 && !B.tried) { B.back = 1.6; B.tried = true; } B.back -= dt; B.tight = B.wedged > 0; B.wedged -= dt; if (B.still > 1) B.wedged = 2.5;
    const want = B.back > 0 ? -1.6 : max(0, B.vd), dv = cl(want - B.v, -10 * dt, 6 * dt); B.v += dv; B.brake += ((want < B.v - .35 || abs(B.v) < .5 ? 1 : 0) - B.brake) * min(1, dt * 14);
    // across the road: quicker the faster it goes; it can paddle sideways when wedged
    const lat = min(4.2, .4 + abs(B.v) * .5) * (B.stuck > .8 ? 1 : min(1, B.v / 2)) + (B.stuck > .8 ? .8 : 0), dd = cl(B.dt - B.d, -lat * dt, lat * dt), sNew = max(0, s + B.v * dt);
    let i = 0, q = sNew; while (i < route.length - 1 && q > route[i].len) q -= route[i++].len;
    R.at(route[i], q, P); const d = B.d + dd; let x = P.x - cos(P.yaw) * d, z = P.z + sin(P.yaw) * d;
    const wall = R.onWall(x, z, .34) && !R.onWall(B.x, B.z, .34);
    const slew = atan2(dd / dt, max(B.v, 2.5)), yawT = P.yaw - (B.v > 0 ? cl(slew, -.45, .45) : 0), rate = wrap(yawT - B.yaw) * min(1, dt * 9) / dt;
    const o0 = overlap(B.x, B.z, B.yaw), o1 = overlap(x, z, B.yaw + rate * dt), people0 = np && B.v > .3 && (personHit(x + sin(B.yaw) * .9, z + cos(B.yaw) * .9, .5) || personHit(x, z, .56) && !personHit(B.x, B.z, .56));
    if (o1 > o0 + 1e-4 || people0 || wall) { if (B.back > 0) B.back = 0; B.v = 0; B.stuck += dt; plan = min(plan, .03); B.why = people0 ? 'person' : wall ? 'wall' : 'car'; B.rate *= .8; }
    else { s = q; route.splice(0, i); B.dist += B.v * dt; B.x = x; B.z = z; B.d = d; B.yaw = wrap(B.yaw + rate * dt); B.rate += (rate - B.rate) * min(1, dt * 8); if (B.v > .8) B.stuck = max(0, B.stuck - dt * 2); else B.stuck += dt; }
    if (route[0].narrow) B.narrowTime += dt;
    if (B.v > 4) { B.still = 0; B.tried = false; } else if (abs(B.v) < .5 || B.back > 0) B.still += dt;
    if (B.still > 4 && B.back <= 0 && turnBack()) { B.still = 0; B.tried = false; B.stuck = 0; plan = 0; }
    B.lean += (cl(atan(B.v * B.rate / 9.8), -.6, .6) - B.lean) * min(1, dt * 7);
    B.steer += (cl(atan(1.25 * B.rate / max(B.v, 2)), -.5, .5) - B.steer) * min(1, dt * 10);
    B.spin += B.v * dt / .3;
    extend();
  };
  B.overlap = () => overlap(B.x, B.z, B.yaw); B.route = route;
  return B;
}
