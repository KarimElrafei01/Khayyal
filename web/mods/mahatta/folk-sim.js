// The station's own people as the simulation sees them: passengers, drivers, collectors and the boss (el me'allem).
import { toWorld, toLocal, inVan } from './drive.js';
import { L } from './lines.js';
const { hypot, min, max, abs, floor, sin, cos, atan2, PI } = Math;
export const EXITS = [[-7.7, 94], [-7.7, 112.4], [-7.7, 131.6], [-60.2, 112.5], [-60.2, 129], [-60.2, 94.2]];
// where people stand about waiting for their line
const WAIT = [[-33.6, 114.6], [-32.6, 116.8], [-13.4, 114.8], [-15.2, 116.4], [-49.6, 93.8], [-44, 93.6], [-28, 93.9], [-21, 93.7], [-46, 131.5], [-36, 131.6], [-25, 131.4], [-52, 114.4], [-14, 94], [-52.6, 117]];
const TEA = [-55.7, 99.6], PATROL = [[-33.2, 115.6], [-13.6, 115.8], [-26, 114.2], [-43, 117.4], [-53, 112.6], [-24, 94], [-40, 93.8], [-13.5, 104.7], [-38, 131.4]];
const MAXPASS = 26;
export const BODIES = ['man_shirt', 'man_tee', 'man_polo', 'man_jacket', 'man_sweater', 'man_gala', 'man_gala2', 'woman_abaya', 'woman_dress', 'woman_older', 'woman_tunic', 'girl_long'];
const WOMEN = BODIES.filter(n => n.startsWith('woman') || n.startsWith('girl')), MEN = BODIES.filter(n => !WOMEN.includes(n));

export function makeFolk(S) {
  const W = S.W, nav = S.nav, rg = S.rg, pick = S.pick, agents = [];
  let ids = 0;
  const F = { agents };
  function agent(kind, x, z, o = {}) { const a = { id: ++ids, kind, x, z, y: 0, yaw: rg(-PI, PI), path: null, pi: 0, speed: rg(1.05, 1.45), clip: 'idle', clipT: 0, rate: 1, holds: null, t: rg(0, 4), seed: W.rnd(), ...o }; agents.push(a); return a; }
  F.make = agent;
  F.drop = a => { if (!a || a.gone) return; a.gone = true; const i = agents.indexOf(a); if (i >= 0) agents.splice(i, 1); };
  const play = F.play = (a, clip, rate = 1) => { if (a.clip !== clip) { a.clip = clip; a.clipT = 0; } a.rate = rate; };
  F.go = (a, x, z, o = {}) => { a.path = nav.path(a.x, a.z, x, z); a.pi = 0; a.jog = !!o.jog; a.then = o.then || null; a.rep = 0; a.goal = [x, z]; };
  const face = F.face = (a, x, z, dt, k = 8) => { const want = atan2(x - a.x, z - a.z); a.yaw += atan2(sin(want - a.yaw), cos(want - a.yaw)) * min(1, dt * k); };
  const turnTo = (a, yaw, dt, k = 8) => { a.yaw += atan2(sin(yaw - a.yaw), cos(yaw - a.yaw)) * min(1, dt * k); };

  // the way in and out of the station that he is least likely to be looking at
  const exitFor = (x, z) => { let best = null, bd = 1e9; for (const e of EXITS) { let d = hypot(e[0] - x, e[1] - z); const h = hypot(e[0] - W.hero.x, e[1] - W.hero.z); if (h < 6) d += 60; else if (W.sees(e[0], e[1]) && h < 35) d += 14; if (d < bd) { bd = d; best = e; } } return best; };
  F.exitFor = exitFor;
  F.leave = (a, jog) => { const e = exitFor(a.x, a.z); a.kind = a.kind === 'pass' || a.kind === 'onlook' ? 'leave' : a.kind; a.holds = a.bag; F.go(a, e[0], e[1], { jog, then: () => F.drop(a) }); };
  const passengers = () => agents.filter(a => a.kind === 'pass' || a.kind === 'wait' || a.kind === 'leave' || a.kind === 'onlook').length;
  const bagOf = () => pick([null, 'shop', 'duffel', 'pack', 'shop', null]);
  // the body fewest people here are wearing just now, and seldom a galabeya and cap like the boss's
  const fresh = list => { const n = {}; for (const a of agents) if (a.body && !a.gone) n[a.body] = (n[a.body] || 0) + 1; const w = b => (n[b] || 0) + (b === 'man_gala2' ? 3 : b === 'man_gala' ? 1 : 0), low = Math.min(...list.map(w)); return pick(list.filter(b => w(b) === low)); };
  F.passenger = (x, z, kind = 'pass') => { const bag = bagOf(); return agent(kind, x, z, { bag, holds: bag, body: fresh(W.rnd() < .42 ? WOMEN : MEN) }); };

  // ---------- the queue at a van's sliding door: it runs back along the van, away from the aisle
  const slot = (v, k) => toWorld(v, -(v.spec.hx + .45), v.spec.door - .1 - .66 * k);
  F.slot = slot;
  F.queueNow = (v, n) => { v.queue = []; v.boardCd = 1; for (let k = 0; k < n; k++) { const [x, z] = slot(v, k), a = F.passenger(x, z); a.van = v; a.yaw = v.yaw; v.queue.push(a); } };
  F.queueDone = v => { for (const a of v.queue || []) { a.kind = 'wait'; a.van = null; a.path = null; const w = freeWait(a); F.go(a, w[0], w[1]); } v.queue = []; };
  const freeWait = a => { const free = WAIT.filter(w => !agents.some(o => o !== a && o.goal && o.kind === 'wait' && hypot(o.goal[0] - w[0], o.goal[1] - w[1]) < .8)); return free.length ? pick(free) : pick(WAIT); };
  // somebody more for this van: one of those waiting, or somebody hurrying in from the street
  F.joinQueue = (v, jog) => {
    if (!v.queue) v.queue = []; if (v.queue.length >= 6) return null;
    const tail = slot(v, v.queue.length); let a = null, bd = 26;
    for (const p of agents) if (p.kind === 'wait') { const d = hypot(p.x - tail[0], p.z - tail[1]); if (d < bd) { bd = d; a = p; } }
    if (!a) { if (passengers() >= MAXPASS) return null; const e = exitFor(tail[0], tail[1]); a = F.passenger(e[0] + rg(-.4, .4), e[1] + rg(-.4, .4)); }
    a.kind = 'pass'; a.van = v; a.jog = jog || bd > 14; v.queue.push(a); F.go(a, tail[0], tail[1], { jog: a.jog }); a.holds = a.bag; return a;
  };
  F.loadQueue = (v, dt) => {
    v.boardCd = (v.boardCd || 0) - dt; const q = v.queue || (v.queue = []);
    if ((v.callCd = (v.callCd || 0) - dt) <= 0 && v.n + q.length + F.boardingAt(v) < v.goal + 1 && q.length < 5) { v.callCd = rg(.6, 1.6); F.joinQueue(v); }
    for (let k = 0; k < q.length; k++) { const a = q[k], [x, z] = slot(v, k), d = hypot(a.x - x, a.z - z);
      if (a.path) { if (a.goal && hypot(a.goal[0] - x, a.goal[1] - z) > .7 && a.pi >= a.path.length - 1) F.go(a, x, z, { jog: a.jog }); continue; }
      if (d > .22) F.go(a, x, z); else { face(a, ...toWorld(v, -(v.spec.hx - .3), v.spec.door), dt, 4); play(a, k && a.seed < .3 ? 'phone' : k && a.seed < .5 ? 'talk' : 'idle'); if (k === 0 && v.boardCd <= 0 && v.n + F.boardingAt(v) < v.full.length) { q.shift(); v.boardCd = rg(.9, 1.4); step(a, v, false); } } }
  };
  // one step up into the van, or down out of it
  function step(a, v, out) { a.kind = 'board'; a.path = null; a.van = v; a.inside = true; a.anim = { t: 0, dur: out ? 1.15 : 1.25, out }; a.holds = null; play(a, 'mq_board', out ? -1 : 1); }
  F.alight = v => { const near = agents.some(a => a.anim && a.van === v); if (near) return false; const [x, z] = toWorld(v, -(v.spec.hx - .3), v.spec.door), a = F.passenger(x, z, 'board'); a.holds = null; step(a, v, true); return true; };
  F.boardingAt = v => agents.reduce((n, a) => n + (a.anim && a.van === v && !a.anim.out && a.kind !== 'driver' ? 1 : 0), 0);
  function boarding(a, dt) {
    const v = a.van, m = a.anim; m.t += dt; const k = min(1, m.t / m.dur), u = m.out ? 1 - k : k, e = u * u * (3 - 2 * u), driver = a.kind === 'driver';
    const side = driver ? 1 : -1, lz = driver ? v.spec.hz - 1.25 : v.spec.door, [x, z] = toWorld(v, side * (v.spec.hx + .45 - e * .75), lz);
    a.x = x; a.z = z; a.y = v.spec.floor * max(0, min(1, (u - .25) / .55)); a.yaw = v.yaw - side * PI / 2 * (m.out ? -1 : 1); a.sink = u > .85 ? (u - .85) / .15 : 0;
    if (k >= 1) { a.anim = null; a.sink = 0;
      if (!m.out) { if (driver) { v.driverIn = true; v.driver = null; } else { const i = v.full.indexOf(false); if (i >= 0) { v.full[i] = true; v.n++; S.stats.boarded++; } } F.drop(a); }
      else { a.inside = false; a.y = 0; [a.x, a.z] = toWorld(v, side * (v.spec.hx + .45), lz); if (driver) driverRest(a, v); else { a.kind = 'leave'; a.speed = rg(1.1, 1.5); F.leave(a); } } }
  }

  // ---------- drivers
  const archD = () => 'driver' + (1 + floor(W.rnd() * 4));
  const out = () => agents.filter(a => a.kind === 'driver').length;
  const restSpot = v => toWorld(v, v.spec.hx + .42, v.spec.hz - rg(.3, .7));
  F.driverOut = (v, instant) => {
    v.driverReady = true; if (out() >= 4 || v.driver) return;
    const a = agent('driver', 0, 0, { arch: archD(), van: v }); v.driver = a; v.driverIn = false;
    if (instant) { [a.x, a.z] = restSpot(v); a.yaw = v.yaw; driverRest(a, v); }
    else { a.anim = { t: 0, dur: 1.2, out: true }; a.inside = true; play(a, 'mq_board', -1); boarding(a, 0); }
  };
  function driverRest(a, v) { a.rest = true; a.t = 0; a.next = rg(.5, 2); if (a.van !== v) a.van = v; }
  F.board = v => { const a = v.driver; if (!a) { v.driverIn = true; return; } a.rest = false; const [x, z] = toWorld(v, v.spec.hx + .45, v.spec.hz - 1.25); F.go(a, x, z, { jog: hypot(a.x - x, a.z - z) > 2.5, then: () => { a.anim = { t: 0, dur: 1.1, out: false }; a.inside = true; play(a, 'mq_board'); } }); };
  F.seat = v => { if (v.driver) F.drop(v.driver); v.driver = null; v.driverIn = true; };
  function driver(a, dt) {
    const v = a.van; if (!a.rest || !v) return; a.t += dt;
    if (a.t > a.next) { a.t = 0; a.next = rg(4, 9); const r = W.rnd(), prev = a.doing;
      a.doing = r < .2 ? 'idle' : r < .38 ? 'phone' : r < .56 ? 'holdTea' : r < .72 ? 'mq_beads' : r < .92 ? 'mq_wipe' : 'talk'; a.holds = a.doing === 'holdTea' ? 'glass' : a.doing === 'mq_wipe' ? 'cloth' : null;
      if (a.doing === 'mq_wipe') { const [x, z] = toWorld(v, v.spec.hx * .45, v.spec.hz + .3); F.go(a, x, z); a.back = 0; }
      else if (prev === 'mq_wipe') { const [x, z] = restSpot(v); F.go(a, x, z); }
      if (W.rnd() < .07) S.say('driver', pick(L.chat), 2.6, a); }
    if (!a.path) { play(a, a.doing || 'idle'); if (a.doing === 'mq_wipe') face(a, ...toWorld(v, v.spec.hx * .3, v.spec.hz - .4), dt); else turnTo(a, v.yaw + (a.id % 2 ? .5 : -.3), dt, 3); }
  }

  // ---------- collectors: at the door of the vans that are loading
  function collectors(dt) {
    const list = agents.filter(a => a.kind === 'collector'), busy = new Set(list.map(a => a.van));
    for (const v of S.vans) if (v.mode === 'loading' && !busy.has(v)) { let a = list.find(a => !a.van || a.van.mode !== 'loading'); if (!a) { if (list.length >= 2) continue; const [x, z] = door(v); a = agent('collector', x, z, { arch: 'collector' + (list.length + 1), speed: 1.8 }); list.push(a); } a.van = v; a.there = false; busy.add(v); }
    for (const a of list) { const v = a.van; if (!v || v.mode !== 'loading') { a.van = null; a.holds = 'money'; if (!a.path) play(a, a.seed < .5 ? 'mq_count' : 'idle'); continue; }
      const climbing = agents.some(o => o.anim && o.van === v && o.kind !== 'driver'), [x, z] = climbing ? toWorld(v, -(v.spec.hx + 1.2), v.spec.door + 1.55) : door(v); if (hypot(a.x - x, a.z - z) > .35) { if (!a.path) F.go(a, x, z, { jog: hypot(a.x - x, a.z - z) > 5 }); continue; }
      a.path = null; face(a, ...slot(v, 3), dt, 4); a.holds = 'money';
      if ((a.t -= dt) <= 0) { a.t = rg(5, 8); a.shout = 2.6; S.say('collector', v.n >= v.goal - 1 ? L.one(v.dest) : L.collect(v.dest), 2.6, a); }
      a.shout = (a.shout || 0) - dt; play(a, a.shout > 1.2 ? 'call' : a.shout > 0 ? 'callIn' : 'mq_count'); }
  }
  const door = v => toWorld(v, -(v.spec.hx + .5), v.spec.door + 1.25);

  // ---------- the boss
  const boss = F.boss = agent('boss', -33.2, 115.4, { arch: 'boss', speed: 1.3, holds: 'book' });
  const B = F.B = { task: 'idle', t: 2, v: null, step: 0, teaT: 20, acted: 0, clipT: 0 };
  F.bossTask = (task, o = {}) => { Object.assign(B, { task, t: 0, step: 0, v: null }, o); boss.path = null; };
  F.bossPoint = v => { if (B.task === 'idle' || B.task === 'patrol' || B.task === 'tea') { B.act = 1.8; B.actClip = S.W.rnd() < .5 ? 'mq_whistle' : 'mq_point'; B.look = v; } };
  F.waveOff = v => { if (hypot(boss.x - v.x, boss.z - v.z) < 12 && B.task !== 'fight') { B.act = 2.4; B.actClip = 'mq_wave'; B.look = v; } };
  function bossStep(dt) {
    B.teaT -= dt; boss.holds = 'book';
    if (B.task === 'fight' || B.task === 'held') return;
    const due = S.vans.find(v => v.mode === 'fee' && !v.feeDone && v.t > .5);
    if (due && B.task !== 'fee' && B.task !== 'offer') F.bossTask('fee', { v: due });
    if (B.act > 0) { B.act -= dt; boss.path && (B.act = 0); if (!boss.path) { play(boss, B.actClip); if (B.look) face(boss, B.look.x, B.look.z, dt); if (B.actClip === 'mq_whistle') boss.holds = 'whistle'; return; } }
    switch (B.task) {
      case 'fee': {
        const v = B.v; if (!v || v.mode !== 'fee' || v.feeDone) { F.bossTask('idle', { t: 0 }); break; }
        B.t += dt; const [x, z] = toWorld(v, v.spec.hx + .55, v.spec.hz - 1.5);
        if (B.step === 0) { if (!boss.goal || hypot(boss.goal[0] - x, boss.goal[1] - z) > .5 || !boss.path && hypot(boss.x - x, boss.z - z) > .5) F.go(boss, x, z, { jog: hypot(boss.x - x, boss.z - z) > 9 }); if (hypot(boss.x - x, boss.z - z) <= .55) { B.step = 1; B.s = 0; boss.path = null; S.say('boss', L.fee, 2, boss); } if (B.t > 9) { v.feeDone = true; S.say('boss', L.noted, 2, boss); B.act = 2; B.actClip = 'mq_wave'; B.look = v; B.task = 'idle'; } break; }
        B.s += dt; face(boss, ...toWorld(v, 0, v.spec.hz - 1.3), dt);
        if (B.s < 2) play(boss, 'mq_count'), boss.holds = 'money'; else if (B.s < 3.8) { play(boss, 'mq_write'); boss.holds = 'book'; if (!v.said) { v.said = true; S.say('driver', L.paid, 1.8, v); } } else { v.feeDone = true; S.later(.3, () => S.say('boss', L.noted, 2, boss)); B.act = 1.6; B.actClip = 'mq_slap'; B.look = v; F.bossTask('idle', { t: 1.6 }); }
        break; }
      case 'tea': { B.t += dt; if (B.step === 0) { if (!boss.path) F.go(boss, TEA[0], TEA[1]); if (hypot(boss.x - TEA[0], boss.z - TEA[1]) < .4) { B.step = 1; B.t = 0; boss.path = null; S.say('boss', L.tea, 2.4, boss); } if (B.t > 40) F.bossTask('idle'); break; }
        play(boss, 'holdTea'); boss.holds = 'glass'; turnTo(boss, 1.2, dt, 3); if (B.t > 10) { F.bossTask('idle'); B.teaT = rg(70, 110); } break; }
      case 'patrol': { B.t += dt; if (B.step === 0) { if (!boss.path) F.go(boss, B.at[0], B.at[1]); if (hypot(boss.x - B.at[0], boss.z - B.at[1]) < .45 || B.t > 25) { B.step = 1; B.t = 0; boss.path = null; } break; }
        play(boss, B.t < 3 ? 'mq_write' : 'idle'); if (B.t > 4.5) F.bossTask('idle'); break; }
      case 'scold': { B.t += dt; const d = B.who; if (!d || d.gone || !d.rest) { F.bossTask('idle'); break; } const x = d.x + sin(d.yaw) * .95, z = d.z + cos(d.yaw) * .95;
        if (B.step === 0) { if (!boss.path) F.go(boss, x, z); if (hypot(boss.x - d.x, boss.z - d.z) < 1.3 || B.t > 20) { B.step = 1; B.t = 0; boss.path = null; S.say('boss', pick(L.scold), 3, boss); } break; }
        play(boss, 'mq_argue1'); face(boss, d.x, d.z, dt); if (!d.path) { play(d, B.t > 1.5 ? 'talk' : 'idle'); face(d, boss.x, boss.z, dt); d.doing = d.clip; d.t = 0; } if (B.t > 3.6) F.bossTask('idle'); break; }
      case 'offer': { if (!boss.path) { play(boss, 'talk'); face(boss, W.hero.x, W.hero.z, dt); } break; }
      case 'walk': { if (!boss.path) F.bossTask('idle', { t: 1 }); break; }
      default: {
        if (!boss.path) { play(boss, 'idle'); if (B.look && !B.look.gone) face(boss, B.look.x, B.look.z, dt, 2); }
        if ((B.t -= dt) > 0) break;
        const d = agents.find(a => a.kind === 'driver' && a.rest && hypot(a.x - boss.x, a.z - boss.z) < 18);
        if (B.teaT <= 0) F.bossTask('tea'); else if (d && W.rnd() < .25) F.bossTask('scold', { who: d }); else F.bossTask('patrol', { at: pick(PATROL) });
      }
    }
  }

  // ---------- everybody, each tick
  F.shoo = (a, v) => { if (a.kind === 'fighter' || a.anim) return; const [lx] = toLocal(v, a.x, a.z), s = (lx >= 0 ? 1 : -1); a.shoo = .45; a.sx = cos(v.yaw) * s; a.sz = -sin(v.yaw) * s; };
  F.nudge = (p, v, q) => { if (p.mqN === S.t) return; p.mqN = S.t; const [lx] = toLocal(q, p.x, p.z), s = lx >= 0 ? 1 : -1; p.x += cos(q.yaw) * s * .028; p.z += -sin(q.yaw) * s * .028; };
  F.start = () => { for (let i = 0; i < 7; i++) { const w = WAIT[(i * 3) % WAIT.length], a = F.passenger(w[0] + rg(-.3, .3), w[1] + rg(-.3, .3), 'wait'); a.goal = w; } };
  let fillT = 3;
  F.update = dt => {
    if ((fillT -= dt) <= 0) { fillT = 2.5; if (agents.filter(a => a.kind === 'wait').length < 7 && passengers() < MAXPASS - 6) { const e = pick(EXITS), a = F.passenger(e[0], e[1], 'wait'), w = freeWait(a); F.go(a, w[0], w[1]); } }
    collectors(dt); bossStep(dt);
    const h = W.hero, moving = S.vans.filter(v => v.path && v.v > .05);
    for (let i = agents.length - 1; i >= 0; i--) {
      const a = agents[i]; if (!a) continue; a.clipT += dt * a.rate; a.v = 0;
      if (a.anim) { boarding(a, dt); continue; }
      if (a.kind === 'driver') driver(a, dt);
      if (a.shoo > 0) { a.shoo -= dt; const nx = a.x + a.sx * 1.8 * dt, nz = a.z + a.sz * 1.8 * dt; a.x = nx; a.z = nz; a.v = 1.8; play(a, 'walk', 1.3); a.wasShoo = true; continue; }
      if (a.wasShoo) { a.wasShoo = false; if (a.path && a.goal) F.go(a, a.goal[0], a.goal[1], { jog: a.jog, then: a.then }); }
      if (a.path) {
        const t = a.path[a.pi], dx = t[0] - a.x, dz = t[1] - a.z, d = hypot(dx, dz), sp = a.jog ? 3 : a.speed;
        if (d < .14) { if (++a.pi >= a.path.length) { const f = a.then; a.path = null; a.then = null; a.jog = false; play(a, 'idle'); f?.(); } continue; }
        const ux = dx / d, uz = dz / d, px = a.x + ux * .6, pz = a.z + uz * .6;
        if (moving.some(v => v !== a.van && inVan(v, v.type, px, pz, .35) && !inVan(v, v.type, a.x, a.z, .35))) { play(a, 'idle'); continue; }
        let sx = ux, sz = uz; const hx = h.x - a.x, hz = h.z - a.z, hd = hypot(hx, hz); if (hd < 1.4 && h.y < 1.5 && hx * ux + hz * uz > 0) { const side = hx * uz - hz * ux > 0 ? -1 : 1; sx += uz * side * 1.1; sz -= ux * side * 1.1; const l = hypot(sx, sz); sx /= l; sz /= l; }
        const q = min(d, sp * dt); a.x += sx * q; a.z += sz * q; a.v = sp; face(a, a.x + sx, a.z + sz, dt, 10); play(a, sp > 2.2 ? 'jog' : 'walk', sp > 2.2 ? sp / 3 : sp / 1.2);
        // stuck against something: look for another way
        a.rep += dt; if (a.rep > 2.5) { if (a.was && hypot(a.x - a.was[0], a.z - a.was[1]) < .5) { a.stuck = (a.stuck || 0) + 1; if (a.stuck > 3 && !W.sees(a.x, a.z)) { a.x = a.goal[0]; a.z = a.goal[1]; a.path = [a.goal]; a.pi = 0; } else F.go(a, a.goal[0], a.goal[1], { jog: a.jog, then: a.then }); } else a.stuck = 0; a.was = [a.x, a.z]; a.rep = 0; }
      } else if (a.kind === 'wait') { if ((a.t -= dt) <= 0) { a.t = rg(4, 9); a.doing = pick(['idle', 'idle', 'phone', 'talk', 'idle']); } play(a, a.doing || 'idle'); }
      else if (a.kind === 'pass' && !a.van?.queue?.includes(a)) { a.kind = 'wait'; }
      // nobody but those in it stands inside a quarrel's circle
      const fq = S.fights?.now; if (fq && fq.stage !== 'gather' && a.kind !== 'fighter' && a.kind !== 'onlook' && a.kind !== 'boss') { const fx = a.x - fq.x, fz = a.z - fq.z, fd = hypot(fx, fz); if (fd < 2.9 && fd > .01) { const k = min(2.9 - fd, 1.6 * dt); a.x += fx / fd * k; a.z += fz / fd * k; } }
      // nobody inside anybody, or inside him
      if (a.kind !== 'fighter') { const hx = a.x - h.x, hz = a.z - h.z, hd = hypot(hx, hz); if (hd < .55 && hd > .01 && h.y < 1.5) { a.x += hx / hd * (.55 - hd); a.z += hz / hd * (.55 - hd); }
        for (const o of agents) { if (o === a || o.anim) continue; const ox = a.x - o.x, oz = a.z - o.z; if (ox > .46 || ox < -.46 || oz > .46 || oz < -.46) continue; const e = hypot(ox, oz); if (e >= .46) continue; const k = (.46 - e) * (a.path ? .5 : .15); if (e > .01) { a.x += ox / e * k; a.z += oz / e * k; } else a.x += .05; } }
    }
    // vans do not pass through anybody: whoever is inside one that stands or rolls is put out at its side
    for (const a of agents) { if (a.inside || a.anim) continue; for (const v of S.vans) if (inVan(v, v.type, a.x, a.z, .12)) { const [lx, lz] = toLocal(v, a.x, a.z), sx = lx >= 0 ? 1 : -1, ex = v.spec.hx + .14 - abs(lx), ez = v.spec.hz + .14 - abs(lz); if (ex <= ez || v.path) [a.x, a.z] = toWorld(v, sx * (v.spec.hx + .14), lz); else [a.x, a.z] = toWorld(v, lx, (lz >= 0 ? 1 : -1) * (v.spec.hz + .14)); } }
  };
  return F;
}
