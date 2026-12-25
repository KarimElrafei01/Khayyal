// The motorbike thief: a short chase through real traffic, the pull off the bike, three or two machines he calls, and the bag back to the shop.
// The driving is in thief/route.js, the bike and rider in thief/mesh.js, the tests and the bot in thief/tests.js.
import * as THREE from 'three';
import { P, gait, blend, pose } from '/web/anim.js';
import { makeFx } from '/web/mods/cables/fx.js';
import { parked } from '/web/town/cars-net.js';
import { makeRoute, makeDriver } from './thief/route.js';
import { makeBike, makeRider } from './thief/mesh.js';
import { makeSparks } from './thief/sparks.js';
import { makeTests } from './thief/tests.js';

const { sin, cos, atan2, hypot, min, max, abs, sqrt, exp, PI, round, ceil } = Math, TAU = PI * 2, cl = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t, wrap = a => atan2(sin(a), cos(a));
export const REACH = 16, ESCAPE = 130, ESCAPE_T = 12, BURST = 10, CLOSE = 30, NEED = 16, HEAD = 7; // head start and a first burst; the pull is earned by staying within CLOSE metres for NEED seconds in all

// ---------- the rider's poses (see web/anim.js for the numbers)
const RIDE = pose({ h: .925, hz: -.32, pp: .28, sp: .34, np: -.42, fx: .20, fz: -.04, fl: .34, fy: .12, fp: .12, kx: .30, ky: .25, kz: 1, ik: 1, tx: .30, ty: 1.10, tz: .12, ey: .3, ux: .3, uy: -.6, uz: .7, c: .92 });
const RACE = pose({ pp: .46, sp: .46, np: -.66, ey: .1, kx: .18 }, RIDE);
const BALL = pose({ h: .55, pp: .55, sp: .85, np: .45, fx: .13, Lfz: .28, Rfz: .12, fl: .12, fp: .4, ux: .35, uy: -.45, uz: .8, lx: -.35, ly: -.1, lz: .9, c: .8 });
const FLY = pose({ h: .98, pp: .2, sp: .25, np: -.2, Lfz: .3, Lfl: .4, Rfz: -.22, Rfl: .25, fp: .6, ux: .9, uy: .35, uz: .3, lx: .5, ly: .5, lz: .7, c: .4 });
const WAVE = pose({ Rux: .5, Ruy: .9, Ruz: .15, Rlx: .1, Rly: 1, Rlz: .1, Rc: .15, sp: -.06, np: -.12 }, P.stand);
const SIT = pose({ h: .17, pp: -.06, sp: .14, np: .34, Lfx: .24, Rfx: .30, Lfz: .48, Rfz: .34, Lfl: .0, Rfl: .02, fy: .35, kx: .45, ky: .8, kz: .55, ux: .95, uy: .12, uz: .14, lx: .12, ly: 1, lz: .18, c: .12 });
const HANDS = pose({ ux: .95, uy: .15, uz: .12, lx: .1, ly: 1, lz: .2, c: .12, np: .2 }, P.stand);
const PULL = pose({ h: .90, py: -.34, sy: -.26, sp: -.14, np: -.02, ny: .5, Lfx: .16, Lfz: .34, Rfx: .18, Rfz: -.34, Rfy: .6, Rux: .2, Ruy: -.1, Ruz: 1, Rlx: .05, Rly: -.05, Rlz: 1, Lux: .4, Luy: -.75, Luz: -.55, Llx: -.12, Lly: .25, Llz: 1, c: 1 });

export async function make(ctx, Q) {
  const { S, cam, st, city, crew, view } = ctx;
  if (!city?.town || !city.parts.cars) return {};
  const bike = makeBike(S, city); if (!bike) return {};
  const rider = makeRider(S, ctx.hero), sparks = makeSparks(S), fx = makeFx(S, cam), cable = fx.cables[0]; fx.hide(cable);
  const R = makeRoute(city);

  // ---------- where it begins: beside a shop on the main road, where the kerb lane has room for a bike
  // across the road from nothing: the west pavement, where no parked car stands between him and the thief pulling away north
  let sz = 22; for (let z = 21.5; z < 36; z++) { let ok = true; for (let k = -2; k <= 28; k += 1) if (R.onParked(-5.1, z + k, .5)) ok = false; if (ok) { sz = z; break; } }
  const START = { x: -8.1, z: sz, bx: -5.1 };
  const place = Q.place({ id: 'thief', title: 'Bag thief', text: 'Catch the rider and bring the bag back.', x: START.x, z: START.z, start: () => begin() });
  const retry = Q.place({ id: 'thief', title: 'Bag thief', text: 'Try again from the shop.', action: 'Again', x: START.x, z: START.z, start: () => { Q.put(START.x + .2, START.z - .8, 0); begin(); } }); retry.on = false; let wantRetry = false;

  const C = { on: false, phase: '', t: 0, seed: (Math.random() * 1e9) | 0, D: null, far: 0, look: 0, hud: 0, pull: null, how: '', limit: 30, left: 0, carry: false, runs: 0, sweep: 0 };
  // the bike once it is down, the thief once he is off it, the dropped bag
  const K = { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, spin: 0, roll: 0, side: 1, pitch: 0, wheel: 0, speed: 0 };
  const T = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, vy: 0, an: 0, a0: 0, c: .9, lift: 0, v: 0, ph: 0, step: 'fly', t: 0, pose: P.stand, from: P.stand, ft: 1 };
  const bagAt = new THREE.Vector3(), bagV = new THREE.Vector3(), target = { x: 0, y: 1.4, z: 0 }, tmp = new THREE.Vector3(), hand = new THREE.Vector3(), camF = new THREE.Vector3(), goal = { x: 0, z: 0 };
  const obstacles = [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }]; let obsList = null;
  const floorAt = (x, z, y) => city.floor(x, z, y ?? .4, .1);
  const riding = () => C.phase === 'chase';
  const where = () => riding() ? C.D : T;
  const distTo = o => hypot(st.x - o.x, st.z - o.z);

  // ---------- begin and end
  function begin() {
    Q.begin({ id: 'thief', title: 'Bag thief', quit: end }); retry.on = false; wantRetry = false; C.on = true; C.phase = 'chase'; C.t = 0; C.near = 0; C.far = 0; C.look = 1.15; C.pitch0 = view.pitch; C.hud = 0; C.pull = null; C.carry = false; C.runs++;
    C.D = makeDriver(city, R, C.seed + C.runs * 7919); // already out in the lane and rolling, at the first gap in the traffic down the road
    let gz = START.z + HEAD; for (const k of [HEAD, HEAD + 3, HEAD - 2, HEAD + 7, HEAD + 11]) { const z = START.z + k; if (!city.parts.cars.dynamic.some(c => abs(c.x + 1.8) < 2.6 && c.z > z - 4 && c.z < z + 14)) { gz = z; break; } }
    const l = R.nearest(-1.8, gz, 0); C.D.start(l.e, l.s, -2.3, gz); C.D.v = 8;
    bike.show(true); rider.root.visible = true; rider.bag.visible = true; bike.lean.add(rider.root); rider.root.position.set(0, 0, 0); rider.root.rotation.set(0, 0, 0); rider.spin(0, 0, .9);
    T.x = C.D.x; T.z = C.D.z; T.y = 0; T.yaw = C.D.yaw;
    obsList = city.parts.cars.obstacles; if (obsList) obsList.push(...obstacles); setObstacles();
    // R goes to the thief when he can be reached: the cables are asked before this part, so stand in front of everybody's key hook for the run
    ctx.claimR = tryPull; // R pulls the thief when it can, else it zips as usual (cables.js asks first)
    place3d(); Q.target(target); Q.say('Stop that rider!', 'Swing after them and stay close. Then R pulls them off', 3);
  }
  function end(why) {
    C.on = false; C.phase = ''; C.pull = null; C.carry = false; C.look = 0; bike.show(false); rider.root.visible = false; rider.bag.visible = false; S.add(rider.root); fx.hide(cable); sparks.clear(); 
    if (obsList) { for (const o of obstacles) { const i = obsList.indexOf(o); if (i >= 0) obsList.splice(i, 1); } obsList = null; }
    ctx.claimR = null;
    if (st.mode === 'qpull') ctx.go('ground', .1);
    if (crew.park) { for (const b of crew.bots) crew.park(b); crew.wait = 0; }
    wantRetry = why === 'lost';
  }
  const lose = (title, text) => Q.stop('lost', { title, text });

  // ---------- off the bike
  function knockOff(how) {
    const D = C.D; C.phase = 'off'; C.t = 0; C.how = how; C.pull = null;
    Object.assign(K, { x: D.x, z: D.z, yaw: D.yaw, vx: sin(D.yaw) * D.v, vz: cos(D.yaw) * D.v, speed: D.v, side: D.lean > .03 ? -1 : D.lean < -.03 ? 1 : C.runs % 2 ? 1 : -1, roll: -D.lean, pitch: 0, wheel: D.spin, spin: (C.runs % 3 - 1 || .6) * 1.3 });
    const dx = st.x - D.x, dz = st.z - D.z, l = hypot(dx, dz) || 1, toward = how === 'pull' ? 1 : 0;
    Object.assign(T, { x: D.x, z: D.z, y: .25, yaw: D.yaw, vx: K.vx * .45 + dx / l * 4.5 * toward + cos(D.yaw) * (1 - toward) * 2.4 * K.side, vz: K.vz * .45 + dz / l * 4.5 * toward - sin(D.yaw) * (1 - toward) * 2.4 * K.side, vy: how === 'pull' ? 4.6 : 3.6, an: 0, c: .8, lift: 0, v: 0, ph: 0, step: 'fly', t: 0, pose: RIDE, from: RIDE, ft: 1 });
    T.yaw = atan2(T.vx, T.vz); if (how === 'pull') T.yaw = atan2(-dx, -dz); // flung towards him, on their back
    S.add(rider.root); tmp.set(D.x, 1.1, D.z); ctx.burst?.(tmp, 16, 4); st.shake = max(st.shake, .35); ctx.emit?.('hit', { x: D.x, y: 1.1, z: D.z, ko: false });
    Q.say(how === 'pull' ? 'Got them!' : 'Knocked off!', '', 1.6);
  }
  function tryPull() {
    if (!C.on || C.phase !== 'chase' || C.pull || C.near < NEED || st.riding || st.mode === 'special' || st.mode === 'out' || st.mode === 'floored') return false;
    if (!inReach()) return false;
    const D = C.D; C.pull = { t: 0 };
    if (st.mode === 'swing' || st.mode === 'zip') ctx.go('air', .15);
    st.yaw = atan2(D.x - st.x, D.z - st.z); if (st.mode === 'ground' || st.mode === 'crouch' || st.mode === 'fight' || st.mode === 'yank') { st.vx = st.vz = 0; ctx.go('qpull', .07); }
    return true;
  }
  // near enough, on the screen and nothing solid between
  function inReach() {
    const D = C.D; if (!D || distTo(D) > REACH || st.base + st.y > 14) return false;
    cam.getWorldDirection(camF); tmp.set(D.x - cam.position.x, 1.2 - cam.position.y, D.z - cam.position.z).normalize(); if (tmp.dot(camF) < .72) return false;
    if (distTo(D) < 6 && abs(D.v) < 1) return true; // stuck between cars right beside him
    return city.ray(st.x, st.base + st.y + 1.4, st.z, D.x, 1.35, D.z, .02) > .97;
  }
  ctx.custom.qpull = { free: true, step: () => { st.vx *= .8; st.vz *= .8; st.an = 0; st.roll = 0; st.c = .98; if (st.t > .34) ctx.go('ground', .14); return blend(st.from || P.stand, PULL, ss(0, .12, st.t)); } };
  ctx.on('boom', e => { if (C.on && C.phase === 'chase' && C.near >= NEED && hypot(e.x - C.D.x, e.z - C.D.z) < 2.6 && st.base < 1) knockOff('land'); });

  // the bike sliding on its side
  function slide(dt) {
    const v = hypot(K.vx, K.vz); K.speed = v;
    K.roll += cl(K.side * 1.36 - K.roll, -dt * (2.5 + abs(K.roll) * 5), dt * (2.5 + abs(K.roll) * 5));
    if (v > .02) { const nv = max(0, v - (abs(K.roll) > 1.1 ? 7 : 3) * dt); K.vx *= nv / v; K.vz *= nv / v; K.yaw += K.spin * dt * min(1, nv / 6);
      const x = K.x + K.vx * dt, z = K.z + K.vz * dt, q = city.solve(x, z, .6, 0, 1.2); if (abs(q.x - x) > 1e-4) K.vx *= -.2; if (abs(q.z - z) > 1e-4) K.vz *= -.2; K.x = q.x; K.z = q.z; K.wheel += nv * dt / .3; }
    if (v > 1.2 && abs(K.roll) > 1.1) { const rx = -cos(K.yaw), rz = sin(K.yaw); sparks.emit(K.x - rx * .42 * K.side, .06, K.z - rz * .42 * K.side, K.vx, K.vz, ceil(v * dt * 14)); if (C.t % .09 < dt) ctx.puff?.(K.x, K.z, 4, .9, .14); }
  }

  // ---------- the thief on foot
  const set = (step, p) => { T.step = step; T.t = 0; T.from = T.pose; T.ft = 0; if (p) T.to = p; };
  const move = (dt, tx, tz, top) => { const dx = tx - T.x, dz = tz - T.z, d = hypot(dx, dz), want = d < .3 ? 0 : min(top, d * 2); T.v += (want - T.v) * min(1, dt * 6); if (T.v > .05 && d > .05) { T.yaw += wrap(atan2(dx, dz) - T.yaw) * min(1, dt * 8); const x = T.x + sin(T.yaw) * T.v * dt, z = T.z + cos(T.yaw) * T.v * dt, q = city.solve(x, z, .34, 0, 1.7); T.x = q.x; T.z = q.z; } T.ph = (T.ph + dt * (.75 + .3 * T.v)) % 1; return d; };
  const faceHero = dt => { T.yaw += wrap(atan2(st.x - T.x, st.z - T.z) - T.yaw) * min(1, dt * 5); };
  function fall(dt) {
    T.t += dt; T.vy -= 14 * dt; const g = 0;
    if (T.step === 'fly' || T.step === 'roll') { const x = T.x + T.vx * dt, z = T.z + T.vz * dt, q = city.solve(x, z, .4, 0, 1.5); if (abs(q.x - x) > 1e-4) T.vx *= -.25; if (abs(q.z - z) > 1e-4) T.vz *= -.25; T.x = q.x; T.z = q.z; }
    if (T.step === 'fly') { T.y += T.vy * dt; const back = C.how === 'pull' ? 1 : -1; T.an = back * min(PI * .9, T.t * 5.5); T.c = .75; T.pose = blend(RIDE, FLY, ss(0, .2, T.t)); if (T.y <= g && T.vy < 0) { T.y = 0; T.vy = 0; T.a0 = T.an; set('roll'); ctx.puff?.(T.x, T.z, 22, 1.8, .18); st.shake = max(st.shake, .2); } }
    else if (T.step === 'roll') { const k = exp(-dt * 2.6); T.vx *= k; T.vz *= k; const u = cl(T.t / .8), e = 1 - (1 - u) ** 1.8, end = (T.a0 > 0 ? 1 : -1) * TAU * 2; T.an = lerp(T.a0, end, e); T.c = .42; T.lift = .06 * sin(PI * u * 2) ** 2; T.pose = blend(T.from, BALL, ss(0, .16, T.t)); if (u >= 1) { T.an = 0; T.c = .9; T.vx = T.vz = 0; T.lift = 0; set('knee'); } }
    else if (T.step === 'knee') { faceHero(dt); T.pose = blend(T.from, P.knee, ss(0, .25, T.t)); if (T.t > .65) set('up'); }
    else if (T.step === 'up') { faceHero(dt); T.pose = blend(T.from, P.stand, ss(0, .45, T.t)); return T.t > .5; }
    return false;
  }
  // a spot a few steps away from him, out in the open
  let stand = null;
  function standBack(far) { let best = null, bs = -1e9; const a0 = atan2(T.x - st.x, T.z - st.z); for (let i = 0; i < 24; i++) { const a = a0 + (i % 2 ? 1 : -1) * ceil(i / 2) * .26, r = far - (i % 3); const x = T.x + sin(a) * r, z = T.z + cos(a) * r; if (city.ray(T.x, 1, T.z, x, 1, z, .4) < 1 || R.onWall(x, z, .7) || R.onParked(x, z, .5)) continue; const s = hypot(x - st.x, z - st.z) - i * .3 + (city.surface(x, z) === 'walk' ? 3 : 0); if (s > bs) { bs = s; best = [x, z]; } } return best || [T.x, T.z]; }
  const botsLeft = () => { let n = 0; for (let i = 0; i < C.bots; i++) { const b = crew.bots[i]; if (!(b.state === 'gone' || b.broken || b.hp <= 0)) n++; } return n; };
  function giveUp() { C.phase = 'giveup'; C.t = 0; set('drop'); C.dropped = false; Q.say('They give up', 'Pick up the bag', 2.6); }

  // ---------- once a step
  function stepRun(dt) {
    C.t += dt; const hy = st.base + st.y;
    if (C.phase === 'chase') {
      const D = C.D; D.burst = C.t < BURST; D.step(dt, st.x, st.z); T.x = D.x; T.z = D.z; T.y = 0; T.yaw = D.yaw; const d = distTo(D); if (d < CLOSE) C.near = min(NEED, C.near + dt * (abs(D.v) < .5 && C.t > 3 ? 4 : 1)); // held up in traffic: easy to catch
      if (C.pull) { C.pull.t += dt; if (C.pull.t > .17) knockOff('pull'); }
      // onto them from above
      else if (C.near >= NEED && st.y > .3 && st.vy < -.5 && !st.riding && hypot(st.x - D.x, st.z - D.z) < 1.25 && hy > .7 && hy < 2.9) { knockOff('land'); if (st.mode !== 'air') ctx.go('air', .12); st.vy = 6.5; st.dbl = false; st.heavy = false; st.airT = 0; }
      C.far = d > ESCAPE ? C.far + dt : max(0, C.far - dt * 2); if (C.far > ESCAPE_T) lose('They got away', 'Stay within ' + ESCAPE + ' m');
    } else {
      slide(dt);
      if (C.phase === 'off') { if (fall(dt)) { if (crew.arrive) { C.phase = 'call'; C.t = 0; set('wave'); C.called = false; } else giveUp(); } }
      else if (C.phase === 'call') { T.t += dt; faceHero(dt); const w = sin(T.t * 11) * .35; T.pose = blend(T.from, WAVE, ss(0, .25, T.t)); if (T.t > .25) T.pose = pose({ Rlx: .1 + w, Rux: .5 + w * .3 }, WAVE);
        if (!C.called && C.t > .5) { C.called = true; C.bots = 2 + ((C.seed + C.runs) % 2); crew.arrive(st, ['darter', C.runs % 2 ? 'lobber' : 'darter', 'darter'], 8, 12); if (C.bots < 3) crew.park(crew.bots[2]); }
        if (C.t > 1.5) { C.phase = 'fight'; C.t = 0; C.far = 0; C.check = 3; set('away'); stand = standBack(10); Q.say('They call for help', 'Beat the machines', 2.5); } }
      else if (C.phase === 'fight') {
        T.t += dt; const d = move(dt, stand[0], stand[1], 3.4); if (d < .4 && T.v < .3) { faceHero(dt); T.v = 0; }
        if (distTo(T) < 4.5 && T.t > 1.5) { stand = standBack(9); T.t = 0; }                // keeps well back
        T.pose = blend(T.from, T.v > .2 ? gait(T.ph, max(1.2, T.v)) : P.stand, ss(0, .3, T.t));
        // a machine that arrived behind a parapet or a fence and cannot see him is set down again on his side of it
        if ((C.check -= dt) <= 0) { C.check = 3; for (let i = 0; i < C.bots; i++) { const b = crew.bots[i]; if (b.state === 'idle' && b.hp > 0 && city.ray(st.x, st.base + 1.2, st.z, b.p.x, 1.2, b.p.z, .2) < .99) for (let k = 0; k < 16; k++) { const a = k * 2.4 + i, x = st.x + sin(a) * 6, z = st.z + cos(a) * 6; if (city.ray(st.x, st.base + 1.2, st.z, x, 1.2, z, .4) >= 1 && !R.onWall(x, z, .6)) { b.p.x = x; b.p.z = z; break; } } } }
        if (!botsLeft()) giveUp();
        C.far = distTo(T) > 90 ? C.far + dt : 0; if (C.far > ESCAPE_T) lose('They slipped away', 'Stay and finish the fight');
      }
      else if (C.phase === 'giveup' || C.phase === 'bag') {
        T.t += dt; faceHero(dt); T.v = 0;
        if (T.step === 'drop') { T.pose = blend(T.from, P.crouch, ss(0, .45, T.t)); if (T.t > .5 && !C.dropped) dropBag(); if (T.t > .8) set('sit'); }
        else if (T.step === 'sit') { T.pose = blend(T.from, SIT, ss(0, .8, T.t)); if (T.t > .9 && C.phase === 'giveup') C.phase = 'bag'; }
        else T.pose = blend(T.from, HANDS, ss(0, .35, T.t));
        const d = distTo(T); if (d < .75 && d > .01 && st.y < .5) { st.x = T.x + (st.x - T.x) / d * .75; st.z = T.z + (st.z - T.z) / d * .75; }
        if (C.dropped && hypot(st.x - bagAt.x, st.z - bagAt.z) < 1.8 && abs(st.base + st.y - bagAt.y) < 2) { C.phase = 'return'; C.carry = true; const dist = hypot(bagAt.x - START.x, bagAt.z - START.z); C.limit = round(cl(16 + dist / 8, 24, 40)); C.left = C.limit; if (T.step !== 'sit') set('sit'); Q.say('Now bring it back', C.limit + ' seconds to the shop', 2.5); }
      }
      else if (C.phase === 'return') {
        T.t += dt; if (T.step === 'sit') T.pose = blend(T.from, SIT, ss(0, .8, T.t)); C.left -= dt;
        if (hypot(st.x - START.x, st.z - START.z) < 3.2 && hy < 5) { const s = Q.time, best = Q.best('thief'); Q.stop('won', { score: s, title: 'Bag returned', text: 'Time ' + Q.fmt(s) + (best === undefined || s < best ? ' · best yet' : ' · best ' + Q.fmt(best)) }); return; }
        if (C.left <= 0) lose('Too late', 'The shop has shut. Try again');
      }
    }
    if (!C.on) return;
    // the bag on the pavement
    if (C.dropped && !C.carry && C.phase !== 'chase') { if (bagAt.y > C.bagFloor) { bagV.y -= 12 * dt; bagAt.addScaledVector(bagV, dt); if (bagAt.y <= C.bagFloor) { bagAt.y = C.bagFloor; bagAt.x = goal.x; bagAt.z = goal.z; } } }
    setObstacles();
    const o = where(); if (C.phase === 'return') { target.x = START.x; target.z = START.z; target.y = 2.2; } else if (C.phase === 'bag') { target.x = bagAt.x; target.z = bagAt.z; target.y = bagAt.y + .7; } else { target.x = o.x; target.z = o.z; target.y = riding() ? 2.1 : T.y + 2; }
    if ((C.hud -= dt) <= 0) { C.hud = .12; hudText(); }
  }
  function hudText() {
    if (C.phase === 'return') { Q.hud(Q.fmt(max(0, C.left)), Math.round(hypot(st.x - START.x, st.z - START.z)) + ' m · Bring the bag back'); return; }
    let b;
    if (C.phase === 'chase') { const d = Math.round(distTo(C.D)); b = C.far > 0 ? d + ' m · Getting away!' : C.near < NEED ? d + ' m · Stay close ' + Math.floor(C.near / NEED * 100) + '%' : d <= REACH && inReach() ? 'Press R to pull them off' : d + ' m · Get close, then R'; }
    else if (C.phase === 'fight') { const n = botsLeft(); b = 'Beat the machines · ' + n + ' left'; }
    else if (C.phase === 'bag') b = 'Pick up the bag'; else b = 'Watch out';
    Q.hud(Q.fmt(Q.time), b);
  }
  function dropBag() { C.dropped = true; bagAt.copy(rider.bag.position); const x = T.x + sin(T.yaw) * .75, z = T.z + cos(T.yaw) * .75, q = city.solve(x, z, .25, 0, 1.5); C.bagFloor = floorAt(q.x, q.z, .5) + .145; goal.x = q.x; goal.z = q.z;
    const fall = (1.2 + Math.sqrt(1.44 + 24 * max(0, bagAt.y - C.bagFloor))) / 12; bagV.set((q.x - bagAt.x) / fall, 1.2, (q.z - bagAt.z) / fall); } // lands exactly where he can stand
  function setObstacles() {
    const b = riding() ? C.D : K, fx_ = sin(b.yaw), fz = cos(b.yaw);
    for (let i = 0; i < 3; i++) { obstacles[i].x = b.x + fx_ * (i - 1) * .75; obstacles[i].z = b.z + fz * (i - 1) * .75; }
    obstacles[3].x = T.x; obstacles[3].z = T.z;
  }

  // ---------- drawing
  const bikeSt = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, pitch: 0, steer: 0, spin: 0, brake: 0 };
  function place3d(dt = 0) {
    const ch = riding(), D = C.D;
    if (ch) { bikeSt.x = D.x; bikeSt.z = D.z; bikeSt.y = 0; bikeSt.yaw = D.yaw; bikeSt.roll = -D.lean; bikeSt.pitch = D.brake * .02 - .004; bikeSt.steer = D.steer; bikeSt.spin = D.spin; bikeSt.brake = D.brake; }
    else { bikeSt.x = K.x; bikeSt.z = K.z; bikeSt.y = .14 * abs(sin(K.roll)); bikeSt.yaw = K.yaw; bikeSt.roll = K.roll; bikeSt.pitch = 0; bikeSt.steer = K.side * .35; bikeSt.spin = K.wheel; bikeSt.brake = 0; }
    bike.set(bikeSt, cam.position.distanceTo(tmp.set(bikeSt.x, 1, bikeSt.z)));
    if (ch) {
      // crouched when going fast, up on the brakes; hips and head into the corner; now and then a look over the shoulder
      const fast = ss(8, 13, D.v) * (1 - D.brake), p = blend(RIDE, RACE, fast), lean = D.lean;
      p.hx = lean * .07; p.sr = -lean * .28; p.ny = cl(lean * .7, -.45, .45); p.nr = lean * .2; p.sp -= D.brake * .14; p.h += sin(st.time * 23) * .0025 * min(1, D.v / 6);
      const back = distTo(D) < 34 && (st.time % 3.4) < .9 ? ss(0, .25, st.time % 3.4) * ss(.9, .65, st.time % 3.4) : 0; if (back) { const side = wrap(atan2(st.x - D.x, st.z - D.z) - D.yaw) > 0 ? 1 : -1; p.ny += side * 1.25 * back; p.sy += side * .38 * back; p.np += .2 * back; }
      if (D.v < 1.5) { const k = 1 - D.v / 1.5; p.Lfl = lerp(p.Lfl, 0, k); p.Lfx = lerp(p.Lfx, .34, k); p.Lfz = lerp(p.Lfz, -.2, k); }           // a foot down when stopped
      rider.apply(p); rider.spin(0, 0, .9);
    } else {
      rider.root.position.set(T.x, floorAt(T.x, T.z, .5) + T.y + T.lift, T.z); rider.root.rotation.y = T.yaw; rider.apply(T.pose); rider.spin(T.an, 0, T.c);
    }
    rider.flutter(st.time, ch ? D.v : hypot(T.vx, T.vz));
    rider.root.updateMatrixWorld(true);
    if (C.carry) rider.wear(ctx.hero.bone.spine02, .185);
    else if (C.dropped && !ch) { rider.bag.position.copy(bagAt); rider.bag.rotation.set(bagAt.y > C.bagFloor ? .4 : 0, T.yaw + .5, 0); }
    else rider.wear(rider.bone.spine02, .145);
  }
  function drawCable(dt) {
    if (!C.pull && !(C.phase === 'off' && C.how === 'pull' && C.t < .4)) { fx.hide(cable); return; }
    ctx.hero.bone['finger3-1.R'].getWorldPosition(hand); cable.from.copy(hand); rider.bone.spine02.getWorldPosition(cable.to);
    const t = C.pull ? C.pull.t : .17 + C.t; fx.draw(cable, { grow: cl(t / .1), wave: .1 * (1 - cl(t / .17)), fade: 1 - ss(.35, .55, t), phase: t * 40, flash: t - .1 });
  }

  const api = {
    step(dt) {
      if (C.on) stepRun(dt);
      else if (wantRetry || retry.on) {
        if (wantRetry && st.mode !== 'out' && st.mode !== 'floored') { wantRetry = false; if (distTo(place) > 6) { retry.on = true; retry.x = st.x; retry.z = st.z; retry.y = city.floor(st.x, st.z, st.base + st.y); retry.b.move(retry.x, retry.y, retry.z); C.sweep = 0; } }
        if (retry.on) { C.sweep += dt; if (Q.now || distTo(retry) > 40 || C.sweep > 60) retry.on = false; }
      }
      sparks.step(dt);
    },
    // show him the thief for about a second, then leave the camera to the player
    view(dt) { if (!C.on || C.look <= 0) return; C.look -= dt; if (st.drag) { C.look = 0; return; }
      view.pitch = lerp(C.pitch0, max(C.pitch0, .27), ss(0, .3, C.look) * ss(1.15, .85, C.look)); // up over the parked cars, and down again
      const D = where(), want = atan2(st.x - D.x, st.z - D.z) - .22; view.yaw += wrap(want - view.yaw) * (1 - exp(-dt * 6)) * ss(0, .25, C.look); },
    draw(dt, snap) { if (!C.on) return; place3d(dt); drawCable(dt); sparks.draw(); },
    key(code, down) { return code === 'KeyR' && down ? tryPull() : false; },
    reset() { wantRetry = false; retry.on = false; sparks.clear(); },
    tests: []
  };
  api.state = { C, T };
  api.tests = makeTests(ctx, Q, { api, C, K, T, R, bike, rider, START, begin, place, retry, inReach, tryPull, knockOff, botsLeft, obstacles, bagAt, makeDriver: seed => makeDriver(city, R, seed) });
  api.debug = { C, K, T, START, bagAt, R, bike, rider };
  return api;
}
