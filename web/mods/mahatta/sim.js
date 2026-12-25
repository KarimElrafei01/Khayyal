// The life of the station: vans come, unload, wait their turn, load and go; the boss runs it. No three.js (tested in node).
// W = the world around it: { hero: {x,z,y,yaw}, boxes, sees(x,z), say(who, ar, en, secs, at), pay(n, why), city: () => [people with x,z], cars: () => [moving traffic {x,z,vx,vz}], emit(name, o), rnd }
// the town files of the city in use (game.js sets KH_TOWN before the mods load; node tests have none)
const T = `../../${globalThis.KH_TOWN || 'town'}`;
const { BAYS } = await import(`${T}/plan.js`);
import { SPEC, toWorld, toLocal, arrive, depart, shift, canShift, poseAt, laneOf, typeOf, LANE, ROAD, inVan } from './drive.js';
import { makeNav } from './nav.js';
import { makeFolk } from './folk-sim.js';
import { makeFights } from './fight-sim.js';
import { makeJobs } from './jobs-sim.js';
import { L } from './lines.js';
const { hypot, min, max, abs, floor, sin, cos, atan2, PI } = Math;

export const ACTIVE = 4, LOADING = 3;   // vans going round at once, and how many of them take people
const PAINT = { highvan: [0xe8e6e0, 0xd8d8d4, 0xcfd4d8], minivan: [0xf0ede4, 0xd9d4c4, 0xbfc9cc, 0x9fb4c8, 0xe2d8b8] };

export function makeSim(W, life, opts = {}) {
  const R = W.rnd, rg = (a, b) => a + (b - a) * R(), pick = a => a[floor(R() * a.length)];
  const nav = makeNav(W.boxes);
  const S = { opts, vans: [], t: 0, lanes: { west: null, east: null }, stats: { arrived: 0, departed: 0, boarded: 0, alighted: 0, fights: 0, maxBlock: 0, overlaps: 0 }, nav, W, rg, pick, ids: 0, pend: [], navDirty: true };
  S.later = (s, f) => S.pend.push({ t: s, f });
  S.say = (who, l, secs = 3.2, at = null) => W.say(who, l[0], l[1], secs, at);
  const laneKey = bay => laneOf(bay) === LANE.west ? 'west' : 'east';
  S.laneKey = laneKey;
  const load = life.loading.filter(c => c.bay >= 0), loadBay = d => load.find(c => c.dest === d)?.bay ?? -1;
  S.load = load;
  S.bayFree = bay => !S.vans.some(v => v.bay === bay || v.to === bay);

  function newVan(bay, type, o = {}) {
    const b = BAYS[bay];
    const v = { id: ++S.ids, type, bay, to: -1, dest: -1, mode: 'static', t: 0, x: b.x, z: b.z, yaw: b.yaw, v: 0, door: 0, doorWant: 0, full: new Array(SPEC[type].ride).fill(false), n: 0, driver: null, driverIn: true, path: null, s: 0, hint: 0, steer: 0, roll: 0, brake: 0, blink: 0, speedMul: 1, waited: 0, stall: 0, blockedT: 0, spec: SPEC[type],
      paint: PAINT[type] ? pick(PAINT[type]) : 0xffffff, dirt: rg(.25, .9), seed: R(), ...o };
    S.vans.push(v); S.navDirty = true; return v;
  }
  S.newVan = newVan;
  S.fill = (v, n) => { v.full.fill(false); v.n = min(n, v.full.length); for (let i = 0; i < v.n; i++) v.full[i] = true; };
  S.remove = v => { const i = S.vans.indexOf(v); if (i >= 0) S.vans.splice(i, 1); for (const k in S.lanes) if (S.lanes[k] === v) S.lanes[k] = null; if (v.driver) S.folk.drop(v.driver); S.navDirty = true; };

  S.leaning = new Set(life.leaning);
  S.folk = makeFolk(S);
  const F = S.folk;
  S.fights = makeFights(S, opts);
  S.jobs = makeJobs(S);

  // ---------- how it looks when he first comes: a station already at work
  {
    const used = new Set(load.map(c => c.bay)), leaning = new Set(life.leaning);
    // bays left empty for vans that wait their turn: a few upstream of each caller's bay
    const spare = []; for (const c of load) for (let i = 0; i < BAYS.length; i++) if (!used.has(i) && !leaning.has(i) && !spare.includes(i) && canShift(i, c.bay)) spare.push(i);
    spare.sort(() => R() - .5); const keepFree = new Set(spare.slice(0, 6));
    for (let i = 0; i < BAYS.length; i++) if (!used.has(i) && !keepFree.has(i)) { const v = newVan(i, typeOf(i), { driverIn: false }); v.open0 = BAYS[i].open; v.doorWant = v.door = BAYS[i].open ? 1 : 0; }
    const order = [...load].sort(() => R() - .5), pickLane = k => order.find(c => laneKey(c.bay) === k && !S.vans.some(v => v.bay === c.bay));
    const start = []; for (const k of ['west', 'east', 'west', 'east']) { const c = pickLane(k); if (!c) continue; const v = newVan(c.bay, typeOf(c.bay), { dest: c.dest, driverIn: false }); start.push(v); }
    start.forEach((v, i) => { if (i < LOADING) { v.mode = 'loading'; v.doorWant = v.door = 1; S.fill(v, 2 + floor(R() * 4)); v.goal = goalOf(v); F.queueNow(v, 3); } else { v.mode = 'wait'; v.waited = 20 - i * 3; F.driverOut(v, true); } });
    F.start();
  }
  function goalOf(v) { return min(v.full.length, 6 + floor(R() * 3)); }

  // ---------- turns: the boss decides who loads, who moves up, who is sent in
  let turnT = 3, spawnT = 6, hootT = 0;
  const active = () => S.vans.filter(v => v.mode !== 'static');
  function turns() {
    const loading = S.vans.filter(v => v.mode === 'loading').length;
    const wait = S.vans.filter(v => v.mode === 'wait').sort((a, b) => b.waited - a.waited);
    if (loading < LOADING) { const v = wait.find(v => v.bay === loadBay(v.dest) && !v.held); if (v) { v.mode = 'loading'; v.t = 0; v.doorWant = 1; v.goal = goalOf(v); v.waited = 0; S.say('boss', L.turn(v.dest), 3.5, F.boss); F.bossPoint(v); } }
    // move up
    for (const v of wait) { const to = loadBay(v.dest); if (v.held || v.bay === to || !canShift(v.bay, to) || !S.bayFree(to) || S.lanes[laneKey(v.bay)] || !v.driverReady) continue; F.board(v); v.mode = 'shift'; v.to = to; v.t = 0; S.lanes[laneKey(v.bay)] = v; v.path = null; break; }
  }
  function spawn() {
    if (active().length >= ACTIVE) return;
    const lanes = ['west', 'east'].filter(k => !S.lanes[k]); if (!lanes.length) return;
    lanes.sort((a, b) => active().filter(v => laneKey(v.bay) === a).length - active().filter(v => laneKey(v.bay) === b).length || R() - .5);
    for (const k of lanes) {
      const dests = load.filter(c => laneKey(c.bay) === k && !S.vans.some(v => v.dest === c.dest && v.mode !== 'departing')).sort(() => R() - .5);
      for (const c of dests) {
        let bay = S.bayFree(c.bay) ? c.bay : -1;
        if (bay < 0) { const w = []; for (let i = 0; i < BAYS.length; i++) if (!load.some(o => o.bay === i) && canShift(i, c.bay) && S.bayFree(i)) w.push(i); if (w.length) bay = pick(w); }
        if (bay < 0) continue;
        const z0 = entry(k); if (z0 === null) continue;
        const type = typeOf(bay), v = newVan(bay, type, { dest: c.dest, mode: 'arriving', driverIn: true });
        S.fill(v, 3 + floor(R() * 4)); v.path = arrive(bay, type, z0); place(v, 0); v.v = 5; S.lanes[k] = v; S.stats.arrived++; F.bossPoint(v); return;
      }
    }
  }
  // where on the street it appears: not under his nose
  function entry(k) {
    const x = k === 'west' ? ROAD.main : ROAD.garden, tries = k === 'west' ? [58, 40, 26] : [160, 178, 148];
    const far = z => hypot(x - W.hero.x, z - W.hero.z);
    const clearRoad = z => !W.cars().some(c => abs(c.x - x) < 3 && abs(c.z - z) < 18);
    return tries.find(z => clearRoad(z) && (far(z) > 75 || !W.sees(x, z))) ?? tries.find(z => clearRoad(z) && far(z) > 40) ?? null;
  }

  function place(v, s) { const p = poseAt(v.path, s, v.hint); v.hint = p.i; const turn = atan2(sin(p.yaw - v.yaw), cos(p.yaw - v.yaw)), ds = max(.001, abs(s - v.s)); v.steer += ((s === 0 ? 0 : max(-.55, min(.55, turn / ds * 2.6 * p.g))) - v.steer) * .15; v.x = p.x; v.z = p.z; v.yaw = p.yaw; v.s = s; return p; }
  const end = v => v.path[v.path.length - 1].s;
  const onRoad = v => v.x > -9.2 || v.x < -60.2;

  // a city car's box (centre, yaw, half sizes) against a van's at pose q, with a margin
  const hits = (q, spec, c, m = .3) => { const dx = c.x - q.x, dz = c.z - q.z; if (dx * dx + dz * dz > 90) return false; const as = sin(q.yaw), ac = cos(q.yaw), bs = sin(c.yaw), bc = cos(c.yaw), hx = spec.hx + m, hz = spec.hz + m;
    for (const [ux, uz] of [[as, ac], [ac, -as], [bs, bc], [bc, -bs]]) if (abs(dx * ux + dz * uz) > hz * abs(as * ux + ac * uz) + hx * abs(ac * ux - as * uz) + c.hz * abs(bs * ux + bc * uz) + c.hx * abs(bc * ux - bs * uz)) return false; return true; };
  // the two lanes the vans join: the garden road (vans of rows A and B, southbound) and the main road (row C, northbound)
  const JOIN = { west: { x: ROAD.garden, dir: -1, edge: -62.4 }, east: { x: ROAD.main, dir: 1, edge: -3.7 } };
  // how far along its way out its body first reaches into the lane
  const joinAt = v => { if (v.joinPath === v.path) return v.join; v.joinPath = v.path; v.join = -1; if (v.mode !== 'departing') return -1; const J = JOIN[laneKey(v.bay)], { hx, hz } = v.spec;
    for (const q of v.path) { const reach = abs(sin(q.yaw)) * hz + abs(cos(q.yaw)) * hx; if (J.dir > 0 ? q.x + reach > J.edge : q.x - reach < J.edge) { v.join = q.s; v.joinZ = q.z; v.J = J; break; } } return v.join; };
  // nothing coming along that lane, and nothing standing where it will turn
  const gapFree = v => !W.cars().some(c => { if (abs(c.x - v.J.x) > 2.4) return false; const rel = (c.z - v.joinZ) * v.J.dir, sp = hypot(c.vx || 0, c.vz || 0); return rel < 11 && (rel > -10 || sp > .8 && rel > -32); });

  // is there anybody or anything on the few metres ahead of it
  function ahead(v) {
    let stop = 1e9, slow = false, who = null; const P = v.path, h = W.hero, spec = v.spec;
    for (const d of [.25, .8, 1.5, 2.4, 3.4]) {
      const s = v.s + d; if (s > end(v)) break; const q = poseAt(P, s, v.hint);
      if (h.y < 2 && inVan(q, v.type, h.x, h.z, .38)) { stop = min(stop, d); who = 'hero'; }
      for (const o of S.vans) if (o !== v && o.mode !== 'static') { const sp = o.spec, dx = o.x - q.x, dz = o.z - q.z; if (dx * dx + dz * dz > 40) continue; for (const lz of [-sp.hz, 0, sp.hz]) for (const lx of [-sp.hx, sp.hx]) { const [x, z] = toWorld(o, lx, lz); if (inVan(q, v.type, x, z, .05)) { stop = min(stop, d); who = 'van'; } } }
      for (const a of F.agents) if (!a.gone && a !== v.driver && !a.inside && inVan(q, v.type, a.x, a.z, .3)) { slow = true; if (d < 1) stop = min(stop, d); F.shoo(a, v); }
      for (const p of W.city()) if (inVan(q, v.type, p.x, p.z, .28)) { slow = true; if (d < .5) stop = min(stop, d); F.nudge(p, v, q); }
      for (const c of W.cars()) if (hits(q, spec, c)) { stop = min(stop, d); who = who || 'car'; }
    }
    return { stop, slow, who };
  }

  function drive(v, dt) {
    const p = poseAt(v.path, v.s, v.hint), q = poseAt(v.path, min(end(v), v.s + 2.5), v.hint), turning = abs(atan2(sin(q.yaw - p.yaw), cos(q.yaw - p.yaw))) > .12;
    let want = p.g < 0 ? 1.25 : onRoad(v) ? 6 : turning ? 2.1 : 2.6; want *= v.speedMul;
    const left = end(v) - v.s; if (v.mode !== 'departing') want = min(want, .35 + left * .9);
    // a change of gear: stop first
    let gearAt = null; for (let i = p.i; i < v.path.length - 1 && v.path[i].s < v.s + 3; i++) if (v.path[i + 1].g !== v.path[i].g) { gearAt = v.path[i].s; break; }
    if (gearAt !== null && gearAt > v.s + .02) want = min(want, .3 + (gearAt - v.s) * .9);
    const j = joinAt(v); if (j >= 0 && v.s < j - .2 && v.s > j - 8 && !gapFree(v)) want = min(want, max(0, (j - .6 - v.s) * 1.2));
    v.g = p.g;
    const A = ahead(v); if (A.stop < 1e9) want = min(want, max(0, (A.stop - .9) * 1.4)); else if (A.slow) want = min(want, .8);
    if (A.stop < 2.5 && A.who === 'hero' && hootT <= 0) { hootT = 4; S.say('driver', L.hoot, 2.2, v); v.hooted = S.t; }
    v.who = A.who; v.blockedT = want < .05 ? v.blockedT + dt : 0; if (A.who !== 'hero' && !v.stall) S.stats.maxBlock = max(S.stats.maxBlock, v.blockedT);
    const a = want > v.v ? 1.6 : -4; v.v = a > 0 ? min(want, v.v + a * dt) : max(want, v.v + a * dt);
    v.brake = want < v.v - .1 || v.v < .2 ? 1 : 0;
    const go = v.v * dt; v.roll += go * p.g; place(v, min(end(v), v.s + go));
  }

  function step(v, dt) {
    v.t += dt; v.door += max(-dt * 1.6, min(dt * 1.6, v.doorWant - v.door));
    switch (v.mode) {
      case 'arriving': {
        drive(v, dt); if (v.x < -10 && v.x > -59.5 && !v.announced) { v.announced = true; S.say('boss', L.inHere(v.dest), 2.6, F.boss); }
        if (v.stall && v.s >= v.stall) break;
        if (v.s >= end(v) - .03) { v.v = 0; v.path = null; S.lanes[laneKey(v.bay)] = null; S.navDirty = true; v.mode = 'unload'; v.t = 0; v.doorWant = 1; v.outT = 1.2; F.driverOut(v); }
        break; }
      case 'unload':
        if (v.door > .9 && (v.outT -= dt) <= 0) { if (v.n > 0 && F.alight(v)) { v.n--; v.full[v.n] = false; v.outT = rg(.7, 1.1); S.stats.alighted++; } else if (v.n === 0) { v.mode = 'wait'; v.waited = 0; v.t = 0; if (v.bay !== loadBay(v.dest)) v.doorWant = 0; } else v.outT = .5; }
        break;
      case 'wait': v.waited += dt; break;
      case 'shift':
        if (!v.path) { v.doorWant = 0; if (v.driverIn && v.door < .05) { v.path = shift(v.bay, v.to, v.type); v.s = 0; v.hint = 0; v.bay = v.to; v.to = -1; v.from = true; S.navDirty = true; } else if (v.t > 14) F.seat(v); break; }
        drive(v, dt); if (v.s >= end(v) - .03) { v.v = 0; v.path = null; S.lanes[laneKey(v.bay)] = null; S.navDirty = true; v.mode = 'wait'; v.waited = 40; v.t = 0; F.driverOut(v); }
        break;
      case 'loading':
        if (v.door > .9) F.loadQueue(v, dt);
        if (v.n >= v.goal || v.t > 14 && v.n > 2) { v.mode = 'fee'; v.t = 0; v.feeDone = false; F.queueDone(v); F.board(v); S.say('collector', L.one(v.dest), 2.4, v); }
        break;
      case 'fee':   // door shut; the driver in; the boss takes the station fee and waves it off
        if (F.boardingAt(v) === 0) v.doorWant = 0; if (!v.driverIn && v.t > 4) F.seat(v);
        if (!v.feeDone && v.t > 4) v.feeDone = true;
        if (v.feeDone && v.driverIn && v.door < .05) {
          const k = laneKey(v.bay); if (S.lanes[k]) break;
          v.path = depart(v.bay, v.type, k === 'west' ? 45 : 150); v.s = 0; v.hint = 0; v.mode = 'departing'; v.t = 0; S.lanes[k] = v; S.navDirty = true; F.waveOff(v); S.say('boss', L.go, 2, F.boss);
        }
        break;
      case 'departing': {
        if (v.stall > 0 && v.s >= v.stall) { S.jobs.stalled(v, dt); break; }
        drive(v, dt);
        const k = laneKey(v.bay); if (S.lanes[k] === v && (k === 'west' ? v.x < -63.6 : v.x > -2.6)) S.lanes[k] = null;
        if (v.s > 4) v.bayLeft = v.bay;
        const gone = v.x < -62 || v.x > -4, far = hypot(v.x - W.hero.x, v.z - W.hero.z);
        if (v.s >= end(v) - .1 || gone && far > 45 && !W.sees(v.x, v.z) || far > 140) { S.stats.departed++; S.remove(v); }
        break; }
    }
  }

  S.update = dt => {
    S.t += dt; hootT -= dt;
    for (let i = S.pend.length - 1; i >= 0; i--) if ((S.pend[i].t -= dt) <= 0) { const f = S.pend.splice(i, 1)[0].f; f(); }
    if ((turnT -= dt) <= 0) { turnT = 1.5; turns(); }
    if ((spawnT -= dt) <= 0) { spawnT = 2; if (spawn(), S.vans.filter(v => v.mode !== 'static').length >= ACTIVE - 1) spawnT = rg(6, 14); }
    for (let i = S.vans.length - 1; i >= 0; i--) if (S.vans[i] && S.vans[i].mode !== 'static') step(S.vans[i], dt); else if (S.vans[i]) S.vans[i].door += max(-dt, min(dt, S.vans[i].doorWant - S.vans[i].door));
    if (S.navDirty) { S.navDirty = false; nav.setVans(S.vans.filter(v => !v.path).map(v => ({ x: v.x, z: v.z, yaw: v.yaw, hx: v.spec.hx, hz: v.spec.hz }))); }
    F.update(dt); S.fights.update(dt); S.jobs.update(dt);
  };
  // the departing van keeps its old bay number only for its lane
  S.bayFree = bay => !S.vans.some(v => v.to === bay || v.bay === bay && !(v.mode === 'departing' && v.s > 7));
  return S;
}
