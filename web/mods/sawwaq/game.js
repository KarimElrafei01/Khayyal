// Ties the van to the game: getting in and out, the keys, the two cameras, traffic, people in the way, knocks.
import * as THREE from 'three';
import { drive, makeState, roadPose, toWorld, toLocal, BODY } from './drive.js';
import { makeVan } from './van.js';
import { makeCab, EYE, WHEEL } from './cab.js';
import { makeUI } from './ui.js';
import { makeWay } from './way.js';
import { keys } from './keys.js';
import { makeSpot } from '../quests/spot.js';
import { makeRoute } from './route.js';
import { pose } from '../../anim.js';
const T = `../../${globalThis.KH_TOWN}`;
const { ROADS, deckY, deckAt } = await import(`${T}/plan.js`);
const { solids } = await import(`${T}/compound-kit.js`);
const { makeAway } = await import('./away.js');
const { sin, cos, PI, abs, min, max, hypot, sign, atan2 } = Math;
const HOME = { x: -4.9, z: 112, yaw: 0 };   // at the kerb of the main road beside the station, between its two gates, door to the pavement

export async function make(ctx) {
  const { st, city, S, cam, view, custom } = ctx, cars = city.parts.cars;
  if (!cars?.models?.find(m => m.id === 'microbus')?.tex) return {};
  const group = new THREE.Group(); group.name = 'shift'; S.add(group);
  const van = makeVan(group, cars), cab = makeCab(van.body), ui = makeUI(ctx.TEST);
  const p = makeState(HOME.x, HOME.z, HOME.yaw, city.floor(HOME.x, HOME.z, .5));
  const Qs = () => ctx.mods.find(m => m.Q)?.Q;
  // parked, it is solid for people on foot
  const solid = solids(city), body = solid.add(p.x, p.z, BODY.hx, BODY.hz, p.y, p.y + 2, p.yaw);
  const world = { solve: (x, z, r, y0, y1) => city.solve(x, z, r, y0, y1), floor: (x, z, y) => city.floor(x, z, y) };
  // city traffic knows about it through these three points
  const points = [...BODY.circles, 'ahead', 'further'].map(() => ({ x: 1e5, y: 0, z: 1e5, r: 1.0, vx: 0, vz: 0 })); cars.obstacles?.push(...points);
  const way = makeWay(city, p);
  const route = makeRoute({ ctx, city, S, p, van, ui, Qs: () => Qs() });
  // people jump clear of it the way they do from the horse at a gallop
  const update = city.update; city.update = (dt, time, hero) => { update.call(city, dt, time, hero && driving ? { ...hero, riding: true, vx: p.vx, vz: p.vz } : hero); way.carry(min(dt, .05)); };
  const spot = makeSpot(S, { x: 0, y: 0, z: 0, r: .55 });
  let spotAt = null;
  const putSpot = () => { let q = toWorld(p, BODY.hx + .95, .9); const o = city.solve(q[0], q[1], .4, p.y, p.y + 1.7); if (hypot(o.x - q[0], o.z - q[1]) > .05) q = toWorld(p, -BODY.hx - .95, .9);
    spotAt = { x: q[0], z: q[1], y: city.floor(q[0], q[1], p.y + .5) }; spot.mesh.position.set(spotAt.x, spotAt.y + .05, spotAt.z); };
  const near = () => { if (st.riding || (st.mode !== 'ground' && st.mode !== 'air') || abs(st.base + st.y - p.y) > .8) return false; const [lx, lz] = toLocal(p, st.x, st.z);
    return (abs(lx) < BODY.hx + 1.5 && lz > -.6 && lz < 2.6) || (spotAt && hypot(st.x - spotAt.x, st.z - spotAt.z) < 1.3); };   // either front door, or the ring

  const away = makeAway({ city, cars, p, st, people: () => folk(), put: () => putSpot() });
  let pull = null, driving = false, inside = false, hand = false, camYaw = 0, hornT = 0, knockT = 0, repT = 0, clock = 0, door = 0, warnT = 0, lastGas = 0, parking = false;
  const bar = document.getElementById('bar'), keyBar = on => { if (bar) bar.style.visibility = on ? '' : 'hidden'; };   // one key bar at a time
  const sitting = () => pose({ h: .56, pp: -.1, sp: .06, np: .02, Lfz: .46, Rfz: .5, Lfx: .17, Rfx: .15, Lfl: .06, Rfl: .03, kx: .18, ik: 1, ey: -.9, c: .84, Ltx: .2, Lty: .67, Ltz: .5, Rtx: .2, Rty: .67, Rtz: .5 });
  let SIT = sitting();
  custom.shiftdrive = { free: true, ghost: true, step() {
    const [x, z] = toWorld(p, EYE[0], EYE[2] - .02), [L, R] = cab.grip(p.steer);
    SIT.Ltx = L[0] - EYE[0] + .01; SIT.Lty = L[1] - .5; SIT.Ltz = L[2] - (EYE[2] - .02) - .08; SIT.Rtx = -(R[0] - EYE[0] - .01); SIT.Rty = R[1] - .5; SIT.Rtz = R[2] - (EYE[2] - .02) - .08; st.x = x; st.z = z; st.base = p.y + .48; st.y = 0; st.vx = p.vx; st.vz = p.vz; st.vy = st.off = st.an = st.roll = st.flip = 0; st.yaw = p.yaw; return SIT; } };

  function enter() {
    const Q = Qs(); if (driving || Q?.now) return false;
    away.stop(); pull = null; driving = true; spot.disarm(); hand = false; p.vx = p.vz = p.w = p.steer = 0; body.on = false; camYaw = p.yaw; view.orb = 0; st.combat = 0;
    parking = false; keyBar(false); ctx.go('shiftdrive', .25); Q?.begin({ id: 'shift', title: 'Microbus shift', quit: onQuit });
    ui.say('يلا بينا يا اسطى', 'Off we go, driver', 2.4); if (!route.on) route.start(); return true;
  }
  function onQuit() { if (driving) leave(true); }                       // something else ended it: the game restarted, or he was knocked out
  function leave(forced) {
    if (!driving) return;
    route.stop(); pull = null; if (!forced) away.start(); let spotP = null; for (const [lx, lz] of [[-BODY.hx - .7, .9], [BODY.hx + .7, .9], [0, -BODY.hz - .8], [0, BODY.hz + .8]]) { const [x, z] = toWorld(p, lx, lz), q = city.solve(x, z, .32, p.y, p.y + 1.7); if (hypot(q.x - x, q.z - z) < .05) { spotP = [x, z]; break; } }
    spotP ||= toWorld(p, 0, -BODY.hz - 1.2);
    driving = false; inside = false; hand = false; parking = false; keyBar(true); actorShow(true); p.vx = p.vz = p.w = 0; body.on = true;
    st.x = spotP[0]; st.z = spotP[1]; st.base = city.floor(st.x, st.z, p.y + .5); st.y = st.vx = st.vz = st.vy = 0; st.yaw = p.yaw; ctx.go('ground', .2); view.yaw = st.yaw + PI; view.orb = 0; ui.keys('');
    putSpot(); spot.disarm(); const Q = Qs(); if (!forced && Q?.now?.id === 'shift') { Q.now.quit = null; Q.stop('end', { title: 'Parked', text: 'The microbus waits where you left it' }); }
  }
  const actorShow = on => { ctx.actor.visible = true; const h = ctx.hero.bone.head; if (h) h.scale.setScalar(on ? 1 : .001); };
  function reset() {                                                    // X: back on the road
    pull = null; parking = false;
    const free = c => BODY.circles.every(off => { const x = c.x + sin(c.yaw) * off, z = c.z + cos(c.yaw) * off, q = city.solve(x, z, 1.25, c.y, c.y + 1.9); return hypot(q.x - x, q.z - z) < .01; });
    const r = roadPose(p, ROADS, deckY, deckAt, free); Object.assign(p, { x: r.x, z: r.z, y: r.y, yaw: r.yaw, vx: 0, vz: 0, w: 0, steer: 0, pitch: 0, roll: 0, stuck: 0 }); camYaw = p.yaw; city.show(p.x, p.z);
    ui.say('رجعنا على الطريق', 'Back on the road', 1.8);
  }
  const zone = () => globalThis.KH_REP?.zone?.(p.x, p.z) ?? 'downtown';
  const rep = (n, en, ar) => { if (repT > 0) return; repT = 30; globalThis.KH_REP?.add(zone(), n, en, ar); };
  function horn() { if (hornT > 0) return; hornT = .8; cars.onHonk?.(p.x, p.z, 'microbus'); ui.say('بيب بيب', 'Beep beep', .9); }

  // keys he owns at the wheel are taken before anything else hears them
  const OWN = /^(Space|KeyG|KeyX|KeyC|KeyH|KeyF|KeyJ|KeyK|KeyE|KeyR|KeyQ|KeyZ|KeyV|KeyB|KeyT|Digit[1-5])$/;
  function onKey(code, down) {
    if (!driving) { if (down && (code === 'KeyJ' || (route.travel && /^Digit/.test(code)))) return route.key(code); if (code === 'KeyG' && down && near() && !Qs()?.now) return enter(); return false; }
    if (!OWN.test(code)) return false;
    if (code === 'Space') hand = down;
    if (!down) return true;
    if (code === 'KeyG') { if (pull) leave(); else if (abs(p.vf) < 1.8) parking = true; else ui.say('وقّف الأول', 'Slow down first', 1.4); }
    else if (code === 'KeyX') reset();
    else if (code === 'KeyC') { inside = !inside; view.orb = 0; }
    else if (code === 'KeyH') horn();
    else if (code === 'KeyT') return false;
    else if (code === 'KeyF' || code.startsWith('Digit')) route.key(code);
    return true;
  }
  keys.take = (e, down) => { if (e.metaKey || e.ctrlKey || (down && e.repeat)) { if (driving && OWN.test(e.code)) e.stopImmediatePropagation(); return; } if (onKey(e.code, down)) { e.stopImmediatePropagation(); e.preventDefault(); } };

  // ---- people in the path: the van stops short of them, whatever he does
  function folk() { return [city.parts.people?.people, globalThis.KH_MAW2AF?.sim?.folk?.agents, globalThis.KH_MAW2AF?.sim?.folk?.boss && [globalThis.KH_MAW2AF.sim.folk.boss]].filter(Boolean); }
  let held = null;
  function guard(dt) {
    if (abs(p.vf) < .05 && !lastGas) return;
    const dir = sign(p.vf || lastGas), reach = BODY.hz + .55 + p.vf * p.vf / 13; let close = 9; held = null;
    for (const list of folk()) for (const a of list) { if (abs(a.x - p.x) > 16 || abs(a.z - p.z) > 16 || a.gone || a.inside) continue; const [lx, lz] = toLocal(p, a.x, a.z), f = lz * dir; if (abs(lx) < BODY.hx + .2 && f > 0 && f < reach && f < close) { close = f; held = a; } }
    if (close > 8) return;
    const room = max(0, close - BODY.hz - .25), top = Math.sqrt(2 * 9 * room), vf = p.vx * sin(p.yaw) + p.vz * cos(p.yaw);
    if (vf * dir > top) { const cut = vf - top * dir; p.vx -= sin(p.yaw) * cut; p.vz -= cos(p.yaw) * cut;
      if (abs(cut) > 2 && warnT <= 0) { warnT = 3; ui.say('حاسب يا اسطى!', 'Watch out, driver!', 1.8); rep(-2, 'Nearly ran someone over', 'كنت هتخبط حد'); } else if (warnT <= 0 && room < .1) { warnT = 4; ui.say('استنى لما يعدي', 'Wait for them to pass', 1.6); } }
  }
  const knocks = [];
  function knocked(k) {
    if (k.v < 1.2 || knockT > 0) return; knockT = .35;
    { let car = null, gap = .6;                                      // which car box is actually against him, if any
      for (const c of cars.dynamic) { if (!c.h || abs(c.x - p.x) > 8 || abs(c.z - p.z) > 8) continue; for (const o of BODY.circles) { const dx = p.x + sin(p.yaw) * o - c.x, dz = p.z + cos(p.yaw) * o - c.z, lx = dx * cos(c.yaw) - dz * sin(c.yaw), lz = dx * sin(c.yaw) + dz * cos(c.yaw), g = hypot(max(0, abs(lx) - c.hx), max(0, abs(lz) - c.hz)) - BODY.r; if (g < gap) { gap = g; car = c; } } }
      knocks.push({ v: +k.v.toFixed(1), at: k.lz > 1.6 ? 'front' : k.lz < -1.6 ? 'rear' : 'side', x: +p.x.toFixed(1), z: +p.z.toFixed(1), mine: +p.vf.toFixed(1), car: car ? { type: car.type, v: +hypot(car.vx || 0, car.vz || 0).toFixed(1), x: +car.x.toFixed(1), z: +car.z.toFixed(1), heading: +(atan2(sin(car.yaw - p.yaw), cos(car.yaw - p.yaw))).toFixed(1) } : null }); if (knocks.length > 60) knocks.shift(); } st.shake = min(1, k.v / 9);
    route.bump(k.v); const marked = van.dent({ lx: k.lx, lz: k.lz }, k.nx, k.nz, k.v);
    if (k.v > 4) { ui.say(marked ? 'يا ساتر! العربية اتخبطت' : 'يا ساتر!', marked ? 'Good heavens! That left a mark' : 'Good heavens!', 2); if (k.v > 6.5) rep(-2, 'Crashed the microbus', 'خبطت الميكروباص'); }
    else if (marked) ui.say('براحة يا اسطى', 'Easy, driver', 1.4);
  }

  // with no steering key down, a light hand towards the right-hand lane of the road he is on
  function aid() {
    if (p.vf < 3) return 0;
    for (const r of ROADS) {
      if (r.elev) continue; const z = r.axis === 'z', along = z ? p.z : p.x, lat = (z ? p.x : p.z) - r.c; if (along < r.a || along > r.b || abs(lat) > r.road) continue;
      const f = z ? cos(p.yaw) : sin(p.yaw), dir = sign(f); if (abs(f) < .85) continue;
      const want = z ? -dir * r.lane : dir * r.lane, base = z ? (dir > 0 ? 0 : PI) : dir * PI / 2;
      const lean = max(-.22, min(.22, (want - lat) * .09)) * (z ? dir : -dir), err = atan2(sin(base + lean - p.yaw), cos(base + lean - p.yaw));
      return -max(-.3, min(.3, err * 1.6));   // D turns the yaw down
    }
    return 0;
  }
  // ---- once a picture
  const V = new THREE.Vector3(), L = new THREE.Vector3(), eye = new THREE.Vector3();
  function camera(dt) {
    if (inside) {
      eye.set(EYE[0], EYE[1] + .02, EYE[2] + .17); van.body.updateWorldMatrix(true, false); cam.position.copy(eye.applyMatrix4(van.body.matrixWorld)); cam.rotation.set(-.2 - p.pitch - max(-.1, min(.5, view.pitch - ctx.HOME.pitch)), p.yaw + PI + view.orb, -p.roll, 'YXZ');
    } else {
      const want = p.yaw; camYaw += atan2(sin(want - camYaw), cos(want - camYaw)) * (1 - Math.exp(-dt * 3.2));
      const a = camYaw + view.orb, d = 7.2 + min(2, abs(p.vf) * .09), up = 2.9 + (view.pitch - ctx.HOME.pitch) * 5;
      L.set(p.x + sin(camYaw) * 1.3, p.y + 1.5, p.z + cos(camYaw) * 1.3); V.set(p.x - sin(a) * d, p.y + max(1.2, up), p.z - cos(a) * d);
      const t = city.ray(L.x, L.y, L.z, V.x, V.y, V.z, .3); if (t < 1) V.lerpVectors(L, V, max(.18, t - .03));
      cam.position.copy(V); cam.lookAt(L);
    }
    const fov = inside ? 72 : 56 + min(9, abs(p.vf) * .5); if (abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
  // left in somebody's way, it goes back to its place once he is far off and not looking
  const fwd = new THREE.Vector3();
  function homing() {
    if (route.on || hypot(p.x - HOME.x, p.z - HOME.z) < 1 || hypot(p.x - st.x, p.z - st.z) < 60) return;
    cam.getWorldDirection(fwd); const seen = x => { const dx = x.x - cam.position.x, dz = x.z - cam.position.z, d = hypot(dx, dz); return d < 130 && (dx * fwd.x + dz * fwd.z) / d > .2; };
    if (!seen(p) && !seen(HOME)) { away.stop(); Object.assign(p, makeState(HOME.x, HOME.z, HOME.yaw, city.floor(HOME.x, HOME.z, .5))); putSpot(); }
  }
  putSpot();
  const api = {
    step(dt, inp) {
      clock += dt; hornT -= dt; knockT -= dt; repT -= dt; warnT -= dt;
      if (!driving) { route.step(dt); away.step(dt); homing(); return; }
      if (pull) {                                                       // pulling in; any pedal or the wheel takes it back
        if (abs(inp.iz) > .2 || abs(inp.ix) > .2) pull = null; else { lastGas = 0; if (away.follow(pull, dt)) { p.vx = p.vz = p.vf = 0; leave(); } route.step(dt); return; }
      }
      lastGas = parking ? 0 : inp.iz > .2 ? 1 : inp.iz < -.2 ? -1 : 0;
      // the path is cleared ahead of a rolling van, one about to roll, or one that hoots
      way.update(dt, sign(abs(p.vf) > .4 ? p.vf : lastGas) || 1, hornT > 0 ? 9 : abs(p.vf) > .4 || lastGas ? 3.5 + abs(p.vf) * 1.1 : 2);
      const k = drive(p, dt, parking ? { gas: 0, turn: 0, hand: true } : { gas: max(-1, min(1, inp.iz * 1.45)), turn: abs(inp.ix) > .05 ? max(-1, min(1, inp.ix * 1.45)) : aid(), hand }, world);
      if (parking) { const e = Math.exp(-dt * 6); p.vx *= e; p.vz *= e; if (hypot(p.vx, p.vz) < .25) { parking = false; p.vx = p.vz = 0; pull = away.plan(); if (!pull) return leave(); ui.say('هركن على جنب', 'Pulling in to the kerb', 1.8); } }
      if (k) knocked(k);
      guard(dt);
      route.step(dt);
    },
    draw(dt) {
      const Q = Qs();
      van.pose(p, dt, route.door, driving && (hand || p.ax < -2.5)); route.draw(dt, !api.hidden);
      body.x = p.x; body.z = p.z; body.yaw = p.yaw; body.y0 = p.y; body.y1 = p.y + 2;
      [1, 2].forEach(n => { const o = points[n + 2], ahead = abs(p.vf) > 2.5 && driving ? n * .8 : 0; o.x = ahead ? p.x + p.vx * ahead : 1e5; o.z = p.z + p.vz * ahead; o.y = p.y; o.r = 1.2; o.vx = p.vx; o.vz = p.vz; });
      BODY.circles.forEach((off, i) => { const o = points[i]; o.x = p.x + sin(p.yaw) * off; o.z = p.z + cos(p.yaw) * off; o.y = p.y; o.vx = p.vx; o.vz = p.vz; });
      const far = hypot(p.x - cam.position.x, p.z - cam.position.z); group.visible = !api.hidden && (driving || far < 130); if (api.hidden) spot.mesh.visible = false;
      spot.draw(dt, st, !driving && !Q?.now);
      cab.group.visible = driving && inside; van.outside = !(driving && inside);
      if (driving) { cab.update(p, dt); actorShow(!inside); camera(dt);
        ui.ask(''); ui.keys(p.stuck > 2.5 ? '<kbd>X</kbd> puts you back on the road' : `<kbd>W A S D</kbd> drive <kbd>Space</kbd> handbrake <kbd>H</kbd> horn <kbd>C</kbd> view <kbd>G</kbd> get out <kbd>X</kbd> back on road · ${Math.round(abs(p.vf) * 3.6)} km/h${route.on ? ' · ' + route.status() : ''}`);
      } else ui.ask(route.travel ? '' : near() && !Q?.now ? '<b>الوردية · Take a shift</b><kbd>G</kbd> Get in at the wheel' + (route.canRide() ? ' &nbsp; <kbd>J</kbd> Ride' : '') : route.canRide() && !route.travel ? '<b>ميكروباص · Microbus</b><kbd>J</kbd> Take a ride' : '');
      ui.tick(dt);
      if (driving && inside && !api.hidden) cab.mirrors(ctx.R, S, van.body);
    },
    key: (code, down) => onKey(code, down),
    blur() { hand = false; },
    reset() { if (driving) leave(true); away.stop(); pull = null; route.stop(); actorShow(true); Object.assign(p, makeState(HOME.x, HOME.z, HOME.yaw, city.floor(HOME.x, HOME.z, .5))); putSpot(); spot.reset(); },
  };
  // for tests: drive without drawing, the same arithmetic and the same city
  const simulate = (secs, gas = 0, turn = 0, hand = false) => { let knocks = 0, hard = 0; for (let t = 0; t < secs; t += 1 / 100) { const k = drive(p, 1 / 100, { gas, turn, hand }, world); if (k && k.v > 1.2) { knocks++; hard = max(hard, k.v); } } return { knocks, hard: +hard.toFixed(1), x: +p.x.toFixed(1), y: +p.y.toFixed(2), z: +p.z.toFixed(1), kmh: Math.round(p.vf * 3.6) }; };
  const load = (m, v) => { if (!driving) { const Q = Qs(); driving = true; keyBar(false); body.on = false; ctx.go('shiftdrive', .05); Q?.begin({ id: 'shift', title: 'Microbus shift', quit: onQuit }); spot.disarm(); } Object.assign(p, v); camYaw = p.yaw; city.show(p.x, p.z); route.load(m); };
  globalThis.KH_SHIFT = { away, get pulling() { return !!pull; }, get heldBy() { return held && { x: +held.x.toFixed(1), z: +held.z.toFixed(1), state: held.state, role: held.role, kind: held.kind, clip: held.clip }; }, route, knocks, load, quests: () => Qs(), home: () => { api.reset(); }, set hidden(h) { api.hidden = h; }, simulate, world, p, van, ui, enter, leave, reset, get driving() { return driving; }, get inside() { return inside; }, spot: () => spotAt, horn };
  return api;
}
