// The moving traffic: car following along the lanes, signals, junction reservations, giving way, braking for people.
// The reference point of every vehicle is its rear axle: it follows the curve exactly and the body points along it, so nothing slides.
// No three.js, no allocation per step.
import { lanes, conns, nodes, poseOn, phaseOf, updateSignals, LIVE, G, AMBER } from './cars-net.js';
import { deckY, inNewCairo } from './plan.js';
const { sin, cos, atan, atan2, hypot, min, max, abs, sqrt, exp, PI } = Math;
// how much a type likes to be in a zone: newer cars by the Nile, microbuses and taxis downtown, pickups and motorbikes among the brick houses
export const LIKES = { oldtaxi: { downtown: 3, nile: 1.2, old: 1.5, brick: 1 }, newtaxi: { downtown: 2.2, nile: 2.6, old: 1, brick: .5 }, saloon: { downtown: 1.6, nile: 3.2, old: .8, brick: .5 }, hatch: { downtown: 1.4, nile: 3.2, old: .8, brick: .6 },
  microbus: { downtown: 3.2, nile: .8, old: 1.6, brick: 2 }, pickup: { downtown: .4, nile: .3, old: 1.6, brick: 4 }, motorbike: { downtown: 1, nile: .6, old: 1, brick: 2.2 }, tuktuk: { downtown: .1, nile: .1, old: .1, brick: 3 },
  minivan: { downtown: 1.6, nile: .7, old: 1.8, brick: 2.4 }, highvan: { downtown: 2.8, nile: 1.6, old: .8, brick: 1.2 }, longvan: { downtown: 2, nile: .6, old: 1.2, brick: 2 }, minibus: { downtown: 3, nile: 1.4, old: .5, brick: .8 },
  // the modern cars: New Cairo is theirs ('nc'), a few get about the old city. A type without 'nc' never turns into a road that only leads to New Cairo
  suv: { downtown: .9, nile: 1.2, old: .25, brick: .12, nc: 3 }, crossover: { downtown: 1, nile: 1.3, old: .3, brick: .15, nc: 3 }, exec: { downtown: .9, nile: 1.3, old: .2, brick: .1, nc: 2.5 }, coupe: { downtown: .6, nile: 1, old: .1, brick: .08, nc: 1.2 } };
LIKES.newtaxi.nc = .6; LIKES.saloon.nc = .15; LIKES.hatch.nc = .06;
const TURN_W = { straight: 1.3, right: 1, left: .8, uturn: 1 }, CRUISE = { oldtaxi: 7.5, newtaxi: 8.5, saloon: 8.5, hatch: 8, microbus: 9, pickup: 7, tuktuk: 5, motorbike: 9, minivan: 8, highvan: 9, longvan: 7.5, minibus: 7, suv: 8.5, crossover: 8.5, exec: 9, coupe: 9.5 };

// on the flyover everything drives at about 60 km/h
const DECK_CRUISE = { oldtaxi: 15.5, newtaxi: 17, saloon: 17.5, hatch: 16.5, microbus: 18, pickup: 14.5, motorbike: 17, minivan: 16, highvan: 17.5, longvan: 15, minibus: 14, suv: 17, crossover: 17, exec: 18, coupe: 18.5 };
// New Cairo: its own road, and every lane from which there is no way but into it
for (const l of lanes) l.nc = inNewCairo((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2) && !l.elev;
for (let k = 0; k < 3; k++) for (const l of lanes) if (!l.narrow && l.conns.length && l.conns.every(c => c.to.nc)) l.nc = true;
const deckLanes = lanes.filter(l => l.elev), groundLanes = lanes.filter(l => !l.elev), ncLanes = lanes.filter(l => l.nc);

/** fleet: [{ id, hx, hz, zr (rear axle, negative), wb (wheelbase), narrow, deck, nc }] */
export function createSim(fleet, rnd, hooks = {}) {
  for (const l of lanes) l.cars.length = 0; for (const c of conns) c.cars.length = 0; for (const n of nodes) { n.holders.length = 0; n.waiter = null; }
  const cars = [], P = { x: 0, z: 0, yaw: 0, k: 0 }, Q = { x: 0, z: 0, yaw: 0, k: 0 }, stats = { stuck: 0, longestStill: 0, moved: 0, granted: 0, recycled: 0 };
  // which curves a long vehicle cannot take without its body reaching a car that waits at another stop line of that junction
  const wide = new Map(), over = (a, b) => { for (const w of [a.yaw, a.yaw + PI / 2, b.yaw, b.yaw + PI / 2]) { const ux = sin(w), uz = cos(w), R = c => c.hz * abs(ux * sin(c.yaw) + uz * cos(c.yaw)) + c.hx * abs(ux * cos(c.yaw) - uz * sin(c.yaw)); if (abs((b.x - a.x) * ux + (b.z - a.z) * uz) >= R(a) + R(b)) return false; } return true; };
  for (const f of fleet) if (f.hz > 2.6 && !wide.has(f.id)) { const no = new Set(); wide.set(f.id, no);
    for (const c of conns) { if (c.turn === 'straight' || c.from.narrow) continue; const wait = c.node.in.filter(l => l !== c.from).map(l => { const s = l.len - .8 - 2.5; return { x: l.x0 + l.dx * s, z: l.z0 + l.dz * s, yaw: atan2(l.dx, l.dz), hx: 1, hz: 2.5 }; });
      for (let s = 0; s <= c.len; s += .5) { poseOn(c, s, P); const fo = f.hz - f.zr, d = max(-1, min(1, P.k * fo * fo * .3)), x = P.x + cos(P.yaw) * d, z = P.z - sin(P.yaw) * d, b = { x: x - sin(P.yaw) * f.zr, z: z - cos(P.yaw) * f.zr, yaw: P.yaw, hx: f.hx, hz: f.hz }; if (wait.some(w => over(b, w))) { no.add(c.id); break; } } } }
  hooks.wide = wide;
  const drop = (a, v) => { const i = a.indexOf(v); if (i < 0) return; for (let j = i; j < a.length - 1; j++) a[j] = a[j + 1]; a.length--; };
  const hero = { x: 0, z: 0, on: false }; let inView = () => false;

  const pickNext = v => {
    const l = v.e; if (!l.conns.length) { v.next = null; return; }
    const L = LIKES[v.id], far = hero.on && hypot(v.x - hero.x, v.z - hero.z) > 55; let sum = 0;
    for (let i = 0; i < l.conns.length; i++) { const c = l.conns[i], t = c.to; let w = TURN_W[c.turn] * (v.narrow ? 1 : t.nc ? (L.nc || 1e-6) * (v.nc ? 3 : 1) : L[t.zone] * (v.nc ? .25 : 1)) * (t.to.exit ? .22 : 1) * (t.elev ? (v.deck ? 8 : .5) : 1) * (t.calm && !l.calm ? .65 : 1);
      if (v.hz > 3 && c.turn !== 'straight' && (t.road.road <= 4 || l.road.road <= 4)) w *= .03;   // the long ones keep out of the tight corners
      if (v.hz > 2.6 && wide.get(v.id).has(c.id)) w *= 1e-6;
      if (v.nc && !l.nc) w *= exp(max(-3, min(3, (hypot(l.to.x - 320, l.to.z + 60) - hypot(t.to.x - 320, t.to.z + 60)) / 25)));   // New Cairo's own cars make for home
      if (far) w *= exp(max(-3, min(3, (hypot(l.to.x - hero.x, l.to.z - hero.z) - hypot(t.to.x - hero.x, t.to.z - hero.z)) / 40))); c.w = w; sum += w; }
    let r = rnd() * sum; for (let i = 0; i < l.conns.length; i++) { r -= l.conns[i].w; if (r <= 0) { v.next = l.conns[i]; return; } } v.next = l.conns[0];
  };
  const release = v => { if (v.hold) { drop(v.hold.node.holders, v); v.hold = null; } };
  const poseCar = v => {
    poseOn(v.e, v.s, P); let yaw = P.yaw, x = P.x, z = P.z, k = P.k;
    if (v.e.kind === 'lane' && !v.narrow) { // nobody drives on a ruler: a slow weave that dies out before the junctions
      const win = max(0, min(1, (v.s - v.len) / 8, (v.e.len - v.s - v.len * 2) / 8)); if (win > 0) { const q = v.dist * .17 + v.wob, d = v.wa * sin(q) * win, dd = v.wa * .17 * cos(q) * win; x += cos(yaw) * d; z -= sin(yaw) * d; yaw += atan(dd); k -= v.wa * .0289 * sin(q) * win; } }
    if (v.hz > 2.6 && v.e.kind === 'conn') { const d = max(-1, min(1, k * v.fo * v.fo * .3)); x += cos(yaw) * d; z -= sin(yaw) * d; }   // a van or minibus driver swings the tail in, so the nose does not reach into the other lane
    v.rx = x; v.rz = z; v.yaw = yaw; v.x = x - sin(yaw) * v.zr; v.z = z - cos(yaw) * v.zr;
    // on the flyover both axles stand on the road: height at the reference point and the tilt follow from the two heights
    if (v.e.elev) { const yr = deckY(x), sl = (deckY(x + sin(yaw) * v.wb) - yr) / v.wb; v.y = yr - v.zr * sl; v.tilt = -atan(sl); } else v.y = v.tilt = 0;
    v.steer = max(-.65, min(.65, atan(v.wb * k)));
  };
  const place = (v, l, s) => { if (v.e) drop(v.e.cars, v); release(v); v.e = l; v.s = s; l.cars.push(v); v.sp = (l.elev ? v.vd * .8 : v.v0 * .5); v.a = 0; v.still = 0; poseCar(v); pickNext(v); };
  // room on a lane for v around s
  const roomAt = (v, l, s) => { for (const o of l.cars) if (o !== v && abs(o.s - s) < v.len + o.len + (l.elev ? 24 : 4)) return false; for (const c of l.from.in) for (const c2 of c.conns) if (c2.to === l && s < 14 && c2.cars.length) return false; return true; };
  const spawn = (v, ok) => {
    const L = LIKES[v.id]; let best = null, bs = 0, got = 0;
    const pool = v.deck ? deckLanes : v.nc ? ncLanes : groundLanes;
    for (let k = 0; k < 60 && got < 8; k++) { const l = pool[(rnd() * pool.length) | 0]; if (l.narrow !== v.narrow || (l.nc && !v.narrow && !L.nc) || l.len < v.len * 2 + 8) continue; const s = v.len + rnd() * (l.len - v.len * 2 - 6), x = l.x0 + l.dx * s, z = l.z0 + l.dz * s;
      if (!roomAt(v, l, s) || (ok && !ok(x, z))) continue; got++; const w = (v.narrow ? 1 : l.nc ? L.nc || 0 : L[l.zone]) * (l.calm ? .55 : 1) * l.len / 100 * (.3 + rnd()); if (w > bs) { bs = w; best = l; v._s = s; } }
    if (best) place(v, best, v._s); return !!best;
  };
  fleet.forEach((f, i) => { const v = { n: i, id: f.id, deck: !!f.deck, nc: !!f.nc, y: 0, tilt: 0, vd: (DECK_CRUISE[f.id] || 8) * (.94 + (i * 37 % 13) / 100), hx: f.hx, hz: f.hz, zr: f.zr, wb: f.wb, narrow: !!f.narrow, fo: f.hz - f.zr, ro: f.hz + f.zr, len: f.hz * 2, e: null, s: 0, next: null, hold: null, sp: 0, a: 0, v0: (f.narrow ? (f.id === 'tuktuk' ? 3.4 : 4) : CRUISE[f.id]) * (.88 + rnd() * .24), x: 0, z: 0, rx: 0, rz: 0, yaw: 0, steer: 0, vx: 0, vz: 0, dist: rnd() * 40, wob: rnd() * 6.28, wa: .05 + rnd() * .09, still: 0, brake: 0, waitT: 0, honkCd: 2 + rnd() * 8, brakeCd: 0, why: '' }; cars.push(v); let put = false; for (let k = 0; k < 6 && !put; k++) put = spawn(v); if (!put) throw new Error('no room for ' + f.id); });

  // ---- may v take its curve through the node?
  const mayGo = (v, c, d, t) => {
    const n = c.node, l = v.e;
    for (const o of l.cars) if (o !== v && o.s > v.s && o.hold === null) return false;         // only the front of the queue asks
    if (n.signal) { const ph = phaseOf(n.signal, c.axis, t); if (ph !== G && !(ph === AMBER && (d < v.sp * v.sp / 7 - .1 || v.still > 4))) return false; }   // one who has been waiting at the line clears the junction on amber
    const w = n.waiter; if (w && w !== v) { if (w.hold || w.next?.node !== n || w.still < 1 || (n.signal && phaseOf(n.signal, w.next.axis, t) === 2)) n.waiter = null; else if (c.conf.has(w.next.id) || w.hz > 3) return false; }   // someone has waited long enough: nobody new gets in his way
    for (const o of n.holders) if (o.hold.from !== c.from && (v.narrow || c.conf.has(o.hold.id) || v.hz > 2.6 || o.hz > 2.6)) { if (v.still > 7 && !n.waiter) n.waiter = v; return false; }
    let free = c.to.len + 3; for (const o of c.to.cars) free = min(free, o.s - o.ro); for (const o of n.holders) if (o !== v && o.hold.to === c.to && o.e !== c.to) free -= o.len + 1.5;
    if (free < v.len + .6) return false;
    if (c.turn === 'left' && n.signal && v.still < 5) for (const i of n.in) if (i !== c.from && i.axis === c.axis) for (const o of i.cars) if (!o.hold && o.next && o.next.turn !== 'left' && o.sp > 1.5 && i.len - o.s - o.fo < 16 && c.conf.has(o.next.id)) return false;   // turning left gives way to what is coming
    return true;
  };

  // ---- the points to brake for this step
  const OX = new Float32Array(192), OZ = new Float32Array(192), OR = new Float32Array(192), OV = new Float32Array(192), OW = new Float32Array(192), OY = new Float32Array(192); let no = 0;
  const addPoint = (x, z, r, vx, vz, y = 0) => { if (no >= 192) return; OY[no] = y; OX[no] = x; OZ[no] = z; OR[no] = r; OV[no] = vx; OW[no] = vz; no++; };
  // point d metres further along v's route (from the rear axle)
  const ahead = (v, d) => { let e = v.e, s = v.s + d; if (s <= e.len) return poseOn(e, s, Q); s -= e.len; let n = v.next; if (n && s > n.len) { s -= n.len; n = n.kind === 'conn' ? n.to : (n.conns[0] || null); if (n && s > n.len) s = n.len; }
    if (n) return poseOn(n, s, Q); poseOn(e, e.len, Q); Q.x += sin(Q.yaw) * s; Q.z += cos(Q.yaw) * s; return Q; };

  let gap = 1e9, dv = 0, why = '';
  const see = (g, d, w) => { if (g < gap) { gap = max(.01, g); dv = d; why = w; } };
  const follow = (v, list, base, maxS) => { for (let i = 0; i < list.length; i++) { const o = list[i]; if (o === v || o.s > maxS) continue; const d = base + o.s; if (d < 0 || (d === 0 && o.n < v.n)) continue; see(d - v.fo - o.ro, v.sp - o.sp, 'car'); } };

  function step(dt, time, h, points) {
    LIVE.time = time; updateSignals(time); hero.on = !!h; if (h) { hero.x = h.x; hero.z = h.z; }
    no = 0; if (h) addPoint(h.x, h.z, .4, h.vx || 0, h.vz || 0, h.y || 0);
    if (points) for (let i = 0; i < points.length; i++) { const p = points[i]; if (p !== h) addPoint(p.x, p.z, p.r || .25, p.vx || 0, p.vz || 0, p.y || 0); }
    const W = LIVE.walkers; for (let i = 0; i < W.length; i++) addPoint(W[i].x, W[i].z, .23, 0, 0, W[i].y || 0);
    for (let n = 0; n < cars.length; n++) {
      const v = cars[n], e = v.e, onLane = e.kind === 'lane'; gap = 1e9; dv = 0; why = '';
      let d = 1e9;                                                          // from the front bumper to the stop line
      if (onLane && v.next && !v.hold) { d = e.len - v.s - v.fo; if (d < v.sp * v.sp / 5 + 6) { if (mayGo(v, v.next, d, time)) { v.hold = v.next; v.next.node.holders.push(v); stats.granted++; } } if (!v.hold) see(d + (v.narrow ? -.75 : -.4), v.sp, 'line'); }   // in the narrow lanes they wait a little back, or a rickshaw turning in clips them
      // whoever is ahead: on this stretch, on the curve we are about to take, and beyond it
      follow(v, e.cars, -v.s, 1e9);
      if (onLane) { const nx = v.next; if (nx) { const rem = e.len - v.s; for (let i = 0; i < e.conns.length; i++) follow(v, e.conns[i].cars, rem, e.conns[i] === nx ? 1e9 : 6); if (rem < 45) follow(v, nx.to.cars, rem + nx.len, 14); else if (rem < 90 && nx.elev) follow(v, nx.to.cars, rem + nx.len, 60); } }
      else { const sib = e.from.conns; for (let i = 0; i < sib.length; i++) if (sib[i] !== e) follow(v, sib[i].cars, -v.s, 6); follow(v, e.to.cars, e.len - v.s, 1e9); }
      // people, him, and anything else handed to us
      const reach = min(30, v.sp * v.sp / 5 + 6), fx = sin(v.yaw), fz = cos(v.yaw); let blocked = false;
      for (let i = 0; i < no; i++) { const dx = OX[i] - v.x, dz = OZ[i] - v.z, lim = v.hz + reach + 2; if (abs(dx) > lim || abs(dz) > lim || dx * fx + dz * fz < -.5) continue;
        const dy = OY[i] - v.y; if (dy > 2.6 || (dy < -2.6 && v.y > .5)) continue;   // on the deck and under it never see each other
        const w = v.hx + OR[i] + (v.narrow ? .03 : .12);
        for (let a = v.fo - 1; a <= v.fo + reach; a += .7) { const q = ahead(v, a), ex = OX[i] - q.x, ez = OZ[i] - q.z; if (ex * ex + ez * ez < w * w) { const g = a - v.fo - OR[i] - .5; if (g < gap) { see(g, v.sp - max(0, OV[i] * fx + OW[i] * fz), 'person'); v.bx = OX[i]; v.bz = OZ[i]; if (g < 12) blocked = true; } break; } } }
      // how fast here: slower into a turn
      let v0 = e.elev ? v.vd : e.calm ? v.v0 * .82 : v.v0; const c = onLane ? v.next : e;
      if (c && c.turn !== 'straight') { const tv = v.narrow ? (c.turn === 'uturn' ? 1.3 : 2.2) : c.turn === 'right' ? 3.6 : 4.6; v0 = min(v0, onLane ? sqrt(tv * tv + 2.4 * max(0, e.len - v.s - 1)) : tv); }
      const ac = v.narrow ? 1.4 : 2, br = 3.2, s0 = why === 'line' ? .5 : why === 'person' ? 1 : 1.8, T = why === 'line' || why === 'person' ? .5 : 1.1, sStar = s0 + max(0, v.sp * T + v.sp * dv / (2 * sqrt(ac * br))), r = v.sp / v0;
      let a = ac * (1 - r * r * r * r - (gap < 1e8 ? (sStar / max(gap, .05)) ** 2 : 0)); a = max(-8, min(ac, a));
      v.a += (a - v.a) * min(1, dt * 7); if (a < -4) v.a = min(v.a, a);
      v.sp = max(0, v.sp + v.a * dt); if (v.sp < .03 && a < 0) v.sp = 0;
      let ds = v.sp * dt; if (ds > gap - .05 && gap < 1e8) { ds = max(0, gap - .05); v.sp = min(v.sp, ds / dt); }        // never into what is ahead
      v.s += ds; v.dist += ds; v.why = why;
      if (v.s >= v.e.len) {
        if (v.next) { const over = v.s - v.e.len; drop(v.e.cars, v); v.e = v.next; v.s = over; v.e.cars.push(v); if (v.e.kind === 'conn') v.next = v.e.to; else pickNext(v); }
        else { const out = v.e.to.out[0]; if (roomAt(v, out, v.len)) { const sp = v.sp; place(v, out, 0); v.sp = sp; } else { v.s = v.e.len; v.sp = 0; } }     // over the bridge and back, in the haze
      }
      if (v.hold && v.e === v.hold.to && v.s > v.ro + .4) release(v);
      poseCar(v); v.vx = sin(v.yaw) * v.sp; v.vz = cos(v.yaw) * v.sp;
      // lamps, horn, bookkeeping
      const bt = max(0, min(1, (-v.a - .25) / 1.6)) + (v.sp < .3 && why === 'line' && gap < 4 ? 1 : 0); v.brake += (min(1, bt) - v.brake) * min(1, dt * 10);
      v.brakeCd -= dt; if (v.a < -3.4 && v.sp > 2 && v.brakeCd <= 0) { v.brakeCd = 3; hooks.onBrake?.(v); }
      if (blocked && v.sp < .6) { v.waitT += dt; v.honkCd -= dt; if (v.waitT > 1.3 && v.honkCd <= 0) { v.honkCd = 3.2 + rnd() * 1.5; hooks.onHonk?.(v); } } else { v.waitT = 0; v.honkCd -= dt * .25; if (v.honkCd <= 0) v.honkCd = 12 + rnd() * 25; }
      stats.moved += ds;
      if (v.sp < .1 && why !== 'person') { v.still += dt; if (v.still > stats.longestStill) stats.longestStill = v.still; if (v.still > 70) { stats.stuck++; v.still = 0; release(v); } } else if (v.sp > .5) v.still = 0;
      // left far behind and out of sight: come back in from the edge of what he can see
      if (hero.on && !v.hold && onLane && (v.n + (time * 4 | 0)) % 16 === 0) { const dh = hypot(v.x - hero.x, v.z - hero.z), off = (v.deck && !e.elev) || (v.nc && !e.nc);   // a flyover or New Cairo car that has left its road goes back sooner
        if (dh > (off ? 95 : 232) && !inView(v.x, v.z, v.y)) { const ring = (x, z, y) => { const q = hypot(x - hero.x, z - hero.z); return q > 182 && q < 215 && !inView(x, z, y); };
          if (spawn(v, v.deck ? (x, z) => ring(x, z, deckY(x)) : (x, z) => ring(x, z, 0)) || (off && spawn(v, (x, z) => hypot(x - hero.x, z - hero.z) > (v.nc ? 110 : 150) && !inView(x, z, deckY(x))))) stats.recycled++; } }
    }
  }
  return { cars, step, stats, set view(f) { inView = f; } };
}
