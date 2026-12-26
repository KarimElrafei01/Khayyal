// The life of the gated compound: its guards, the people who live there, their cars. Built once, drawn and moved only within 150 m.
import * as THREE from 'three';
import { loadCrowd, makeCrowdMeshes, playClip, newPerson } from './people-render.js';
import { makeLook } from './people-looks.js';
import { makeWear } from './people-wear.js';
import { rng } from './newcairo-geo.js';
import { NC } from './plan.js';
import { Y, ringAt, lagoon, bag, solids } from './compound-kit.js';
import { makeGate } from './compound-gate.js';
import { loadCompound, makeCart, DRIVER } from './compound-cart.js';
import { makeCars } from './compound-cars.js';
import { captions, navGrid } from './compound-guard.js';
const { sin, cos, atan2, hypot, min, max, abs, PI } = Math, TAU = PI * 2;
const C = NC.compound, inside = (x, z, m = 0) => x > C.x0 + m && x < C.x1 - .5 - m && z > C.z0 + m && z < C.z1 - m;
const wrap = a => atan2(sin(a), cos(a));

export async function makeLife(ctx) {
  const { city, st, S } = ctx, P = city.parts.people, assets = P.assets, names = assets.names, R = rng(31337), rg = (a, b) => a + (b - a) * R();
  const group = new THREE.Group(); group.name = 'compound'; S.add(group);
  const solid = solids(city), kit = await loadCompound(S), gate = makeGate(group, solid, kit), list = [];
  const inView = (x, z, r = 2) => { const c = ctx.cam, v = new THREE.Vector3(x, 1, z).project(c); return v.z < 1 && abs(v.x) < 1 + r * .05 && abs(v.y) < 1.2; };
  const traffic = { list, inView }, cars = await makeCars(group, solid, gate, ctx, traffic);
  // ---------- people
  let uid = 500;
  const person = (name, x, z, yaw, clip, o = {}) => { const look = makeLook(name, R, true), p = newPerson(assets, names.indexOf(name), look, { name, id: uid++, x, z, yaw, y: o.y ?? Y, face: 0, rate: 1, ...o });
    if (o.scale) { p.sh *= o.scale; p.sw *= o.scale * 1.02; } if (o.top !== undefined) { const c = new THREE.Color(o.top); p.st.set([c.r, c.g, c.b], 0); } if (o.bot !== undefined) { const c = new THREE.Color(o.bot); p.st.set([c.r, c.g, c.b], 4); }
    p.home = { x, z, yaw, clip }; list.push(p); return p; };
  const guard = (x, z, yaw, clip, shirt, o) => person('man_shirt', x, z, yaw, clip, { top: shirt, bot: 0x14161c, face: 2, capColor: 0x141c33, guard: true, seen: 0, ...o });
  const BLUE = 0x8fb0d8, NAVY = 0x1b2440;
  const cabin = guard(301.6, -92, PI / 2, 'idle', BLUE, { y: Y + .18, post: 'cabin', kit: ['flaps', 'radio'] });
  const barrier = guard(308.45, -92, PI / 2, 'inspect', NAVY, { y: Y + .18, post: 'barrier', kit: ['flaps', 'radio', 'vest', 'board'] });
  const greeter = guard(307.2, -81.3, PI / 2, 'idle', BLUE, { post: 'walkin', kit: ['flaps', 'radio'] });
  const patrol = guard(245, -65, -PI / 2, 'walkS', NAVY, { post: 'patrol', kit: ['flaps', 'radio'], ring: { a: PI / 2, off: -2.6, v: 1.0, dir: 1 } });
  const driver = guard(245, -131, 0, 'drive', BLUE, { post: 'cart', kit: ['flaps', 'radio'] }); driver.sh = driver.sw = 1;
  const guards = [cabin, barrier, greeter, patrol, driver], walkers = [patrol];
  // joggers, people out walking, children on their bikes: all on the ring, clear of the cars' side
  const ringer = (name, a, off, v, dir, clip, o) => { const [x, z] = ringAt(a, off), p = person(name, x, z, 0, clip, { ring: { a, off, v, dir }, ...o }); walkers.push(p); return p; };
  ringer('man_tee', .9, 2.2, 3.1, 1, 'jog'); ringer('girl_pony', 3.9, 2.2, 2.6, -1, 'jog');
  ringer('man_polo', 2.0, 2.45, .95, 1, 'walkS'); ringer('woman_tunic', 2.035, 1.55, .95, 1, 'walkS'); ringer('girl_bob', 5.0, 2.3, .85, -1, 'walkS'); ringer('man_shirt', 4.966, 1.45, .85, -1, 'walkS', { top: 0xf2f2ee });
  const bikes = [ringer('youth_tee', .2, .7, 2.3, 1, 'pedal', { scale: .74 }), ringer('youth_hoodie', 2.9, .6, 2.0, -1, 'pedal', { scale: .7, top: 0xf0b429 })];
  for (const k of bikes) { k.ride = new THREE.Mesh(kit.props[k.sh < .72 ? 'bike' : 'bikeb'].clone().scale(.76, .76, .76), kit.mat); k.ride.name = 'bicycle'; k.ride.castShadow = k.ride.receiveShadow = true; group.add(k.ride); }
  // two children and a ball on the lawn south of the water
  const kidA = person('youth_tee', 238.5, -119, PI / 2, 'idle', { scale: .66, top: 0xd9402f }), kidB = person('girl_pony', 243.5, -119.4, -PI / 2, 'idle', { scale: .64, top: 0xe88aa0 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.14, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: .5 })); ball.castShadow = true; group.add(ball);
  // the pavilion tables: a family and friends over coffee
  for (const [n, z, s, clip] of [['man_polo', -101, -1, 'sitTalk'], ['woman_tunic', -101, 1, 'sitTea'], ['woman_dress', -95, -1, 'sitTalk'], ['girl_curly', -95, 1, 'sit']]) person(n, 266, z + s * .75, s > 0 ? PI : 0, clip, { y: Y + .06, cup: clip !== 'sit', seated: true });
  // loungers by the water (the same places newcairo-compound.js puts them)
  const L = [232, -98], lag = grow => Array.from({ length: 44 }, (_, i) => { const a = i / 44 * TAU, k = 1 + .17 * sin(3 * a + 1.2) + .09 * sin(2 * a); return [L[0] + cos(a) * (15 * k + grow), L[1] + sin(a) * (10 * k + grow)]; });
  const seats = city.parts.street?.seats || [], take = (x, z) => { for (const s of seats) if (hypot(s.x - x, s.z - z) < .5) s.taken = true; };
  for (const [a, n] of [[-.2, 'man_tee'], [1.9, 'girl_long'], [3.6, 'man_jacket']]) { const [x, z] = lag(2.2)[((a / TAU * 44 + 44) | 0) % 44], yaw = atan2(x - L[0], z - L[1]) + PI; take(x, z); person(n, x - sin(yaw) * .1, z - cos(yaw) * .1, yaw, 'lounge', { y: Y + .2, seated: true, face: n === 'man_tee' ? 1 : 0 }); }
  for (const s of city.parts.street?.spots || []) if (s.kind === 'guard' && inside(s.x, s.z, -2)) s.taken = true;      // the city's own guards give way to ours
  // neighbours talking beside a parked car; a driver polishing another; a gardener; a cleaner; a delivery rider at the gate
  const beside = (p, side, along) => [p.x + cos(p.yaw) * side + sin(p.yaw) * along, p.z - sin(p.yaw) * side + cos(p.yaw) * along];
  const c0 = cars.parked[0], c1 = cars.parked[1];
  { const [x, z] = beside(c0, 1.6, .5), [x2, z2] = beside(c0, 2.0, -.55); person('man_jacket', x, z, atan2(x2 - x, z2 - z), 'talk'); person('girl_curly', x2, z2, atan2(x - x2, z - z2), 'idle'); }
  { const [x, z] = beside(c1, 1.45, -.4); person('man_shirt', x, z, atan2(-cos(c1.yaw), sin(c1.yaw)), 'polish', { top: 0x8c8f94, bot: 0x2a2b30, kit: ['cloth'] }); }
  person('man_sweater', 252.5, -70.2, 0, 'inspect', { top: 0x4d6b45, bot: 0x3b3d42, kit: ['hose'], face: 2, capColor: 0xb59a6a });
  const cleaner = person('man_tee', 297, -83.7, -PI / 2, 'sweep', { top: 0x2f6f8f, bot: 0x22252c, kit: ['broom'], face: 2, capColor: 0x2f6f8f });
  person('youth_hoodie', 312.6, -79.6, -PI / 2, 'phone', { top: 0xd9402f, face: 2, capColor: 0xd9402f });
  // families at the villas: by the barbecue, on the lawns, with the pram; and on the apartment balconies
  person('man_polo', 263.4, -122.2, -PI / 2, 'vendor', { top: 0xf0f0ec }); person('woman_tunic', 264.6, -123.3, -1.0, 'talk'); person('girl_long', 261.8, -123.6, .7, 'idle', { scale: .8 });
  person('woman_dress', 235.8, -122.8, 1.9, 'idle'); person('man_tee', 222.6, -64.4, 2.6, 'idle'); person('youth_hoodie', 221.6, -66.4, .6, 'idle', { scale: .62 }); person('girl_bun', 220.4, -64.8, 1.9, 'phone', { face: 4 });
  for (const [cz, f, i, n, clip] of [[-97, 1, 2, 'man_tee', 'sip'], [-97, 2, 1, 'woman_dress', 'idle'], [-59, 1, 0, 'girl_bun', 'phone'], [-135, 2, 3, 'man_polo', 'idle']]) person(n, 198.75, cz - (-12.1 + i * 5 + 1.75), PI / 2, clip, { y: Y + f * 3.2 + .08, cup: clip === 'sip', fixed: true });
  const cartM = makeCart(kit); group.add(cartM.group); const cart = { a: -PI / 2, off: -1.3, v: 0, x: 0, z: 0, yaw: 0, box: solid.add(0, 0, .65, 1.2, Y, Y + 2), wheel: 0, aside: false, face: 0, back: 0 };
  traffic.cart = cart;   // the residents' cars see the cart as a car

  const atWheel = cars.movers.map((m, i) => person(['man_polo', 'girl_bob', 'man_tee'][i], m.x, m.z, m.yaw, 'sit', { car: m }));
  const crowd = makeCrowdMeshes(group, assets, list, { lodDist: 14, farDist: 125, own: true }), wear = makeWear(crowd.group, assets, list);
  for (const p of list) playClip(assets, p, p.home.clip, R(), 0);
  // ---------- what they hold and wear over the clothes
  // who is at the wheel of each car that moves (on the left, in the car's own seat)
  const seatDrivers = dt => { for (const p of atWheel) { const m = p.car, st_ = m.info.seats[0], c = cos(m.yaw), s = sin(m.yaw), used = m.state === 'leaving' || m.state === 'coming';
    p.x = m.x + c * st_.x + s * (st_.z - .06); p.z = m.z - s * st_.x + c * (st_.z - .06); p.yaw = m.yaw; p.y = used ? Y + min(st_.y - .38, m.info.height - 1.36) : -60; setPlay(p, 'sit'); advance(p, dt); } };
  const items = attach(group, assets, list, gate.mat);
  // water from the gardener's hose
  const drops = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)), new THREE.PointsMaterial({ color: 0xbfe4f4, size: .035, transparent: true, opacity: .8 })); drops.frustumCulled = false; group.add(drops);
  { const b = bag(); b.tube([[252.5, Y + .9, -69.9], [252.9, Y + .1, -70.3], [254.2, Y + .03, -70.9], [255.5, Y + .03, -69.6], [256.6, Y + .03, -70.2]], .022, 0x2f7a3a, 40); b.torus(.2, .05, 0x2f7a3a, 256.8, Y + .24, -70.2); group.add(b.mesh(gate.matte, 'hose')); solid.add(256.8, -70.2, .25, .15, Y, Y + .6); }
  { const m = new THREE.Mesh(kit.props.scoot, kit.mat); m.name = 'scooter'; m.position.set(313.3, Y, -79); m.castShadow = m.receiveShadow = true; group.add(m); solid.add(313.3, -79, .3, .8, Y, Y + 1.1); }

  // ---------- him and the guards
  const cap = captions(), nav = navGrid(solid, lagoon), hero = { x: 0, y: 0, z: 0 };
  const G = { welcome: false, away: 0, mode: 'calm', who: null, asked: false, cool: 0, remind: 0, struck: 0, replyT: 0, pend: [] };
  const later = (s, f) => G.pend.push({ t: s, f });
  const sees = (g, d) => { if (d > 32) return false; if (d > 7 && abs(wrap(atan2(hero.x - g.x, hero.z - g.z) - g.yaw)) > 1.9 && g.post !== 'cabin') return false; return city.ray(g.x, g.y + 1.6, g.z, hero.x, Y + hero.y + 1.1, hero.z, .05) > .93; };
  const goTo = (g, x, z, run) => { g.walk = { path: nav.path(g.x, g.z, x, z), at: 0, run }; if (!g.walk.path) g.walk = null; };
  const goHome = g => { g.lead = false; g.ask = false; if (g.post === 'patrol') { g.back = true; goTo(g, ...ringAt(g.ring.a, g.ring.off), false); } else { g.back = true; goTo(g, g.home.x, g.home.z, false); } };
  const welcome = (g, key = 'pass') => { G.welcome = true; G.mode = 'calm'; cap.say(key, 'Guard', 4); if (g) { g.act = 'wave'; g.actT = 1.6; } };
  function gateTalk(g) {
    G.asked = true; G.who = g; g.act = 'halt'; g.actT = 30; g.turn = true;
    cap.say('ask', 'Guard', 14, 'reply', () => { G.replyT = 1; cap.say('reply', 'You', 1.6); g.actT = 0;
      later(1.6, () => { g.act = 'radio'; g.actT = 2.4; cap.say('radio', 'Guard, on the radio', 2.4); });
      later(4.1, () => welcome(g)); });
  }
  function approach(g) {
    G.mode = 'coming'; G.who = g; g.back = false; g.act = null; G.remind = 0;
    goTo(g, hero.x, hero.z, hypot(g.x - hero.x, g.z - hero.z) > 12); g.repath = 1;
  }
  const ask = g => { G.mode = 'asked'; g.walk = null; g.turn = true; g.act = 'halt'; g.actT = 1.4;
    cap.say('notice', 'Guard', 10, 'ok', () => { cap.say('follow', 'Guard', 3); G.mode = 'escort'; g.lead = true; goTo(g, 303.5, -83.5, false); }); };
  const nearestGuard = () => { let best = null, bd = 1e9; for (const g of [greeter, patrol, barrier]) { const d = hypot(g.x - hero.x, g.z - hero.z); if (d < bd) { bd = d; best = g; } } return best; };
  // a blow that would land on a guard: judged a moment after it starts, when he has turned into it
  const aimed = () => { for (const g of guards) { if (g.post === 'cabin' || g.post === 'cart') continue; const dx = g.x - st.x, dz = g.z - st.z, d = hypot(dx, dz); if (d < .7 || d < 2 && abs(wrap(atan2(dx, dz) - st.yaw)) < 1.2) { struck(g); break; } } };
  ctx.on('mode', e => { if (e.mode !== 'fight' || !group.visible) return; later(0, aimed); later(.12, aimed); later(.3, aimed); });
  function struck(g) {
    if (G.struck > 0) return; G.struck = 4; g.act = 'startle'; g.actT = .9; const d = hypot(g.x - st.x, g.z - st.z) || 1, nx = g.x + (g.x - st.x) / d * .7, nz = g.z + (g.z - st.z) / d * .7; if (!solid.hit(nx, nz, .25)) { g.x = nx; g.z = nz; }
    G.welcome = false; G.mode = 'coming'; G.who = g; cap.say('struck', 'Guard', 4); later(1.2, () => { g.act = 'radio'; g.actT = 2; }); later(3.3, () => { if (G.mode === 'coming') approach(g); }); const o = nearestGuard(); if (o && o !== g) goTo(o, st.x, st.z, true);
  }

  // ---------- each step
  const setPlay = (p, n, rate = 1) => { if (p.clip !== n) playClip(assets, p, n, R(), .25); p.rate = rate; };
  const advance = (p, dt) => { const c = p.info, k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k) % c.n : min(c.n - 1, p.fr + k); if (p.bW > 0) { p.bW = max(0, p.bW - dt / p.bFade); p.bFr += dt * (p.bRate || 1) * (p.bN ? abs(p.bN) / (p.bDur || 1) : 0); } };
  const turn = (p, yaw, dt, rate = 6) => { p.yaw += wrap(yaw - p.yaw) * min(1, dt * rate); };
  const gait = (p, v) => { const jog = v > 2.4, n = jog ? 'jog' : v < 1.2 ? 'walkS' : 'walkM'; setPlay(p, n, v / (assets.archs[p.arch].info[n].v * p.sw)); };
  const inWay = (x, z, dx, dz, look = 1.3, cs = true) => { const ex = st.x - x, ez = st.z - z, f = ex * dx + ez * dz; if (st.y < 1.5 && f > 0 && f < look && abs(ex * dz - ez * dx) < .6) return true;
    for (const m of cars.movers) if (cs && m.state !== 'away') { const u = m.x - x, v = m.z - z, g = u * dx + v * dz; if (g > 0 && g < 3.2 && abs(u * dz - v * dx) < 1.5) return true; }
    if (cs) { const u = cart.x - x, v = cart.z - z, g = u * dx + v * dz; if (g > 0 && g < 2.2 && abs(u * dz - v * dx) < 1) return true; } return false; };
  function follow(g, dt) {    // walk or jog along a found path; true when there
    const w = g.walk, [tx, tz] = w.path[w.at], dx = tx - g.x, dz = tz - g.z, d = hypot(dx, dz), v = w.run ? 3.2 : 1.35;
    if (d < .12) { if (++w.at >= w.path.length) { g.walk = null; return true; } return false; }
    // a car that waits for him while he waits for it: after a moment he walks on, and it goes on waiting
    if (inWay(g.x, g.z, dx / d, dz / d, .7, (g.held || 0) < 3)) { g.held = (g.held || 0) + dt; setPlay(g, 'idle'); return false; } if (g.held > 0) g.held = max(0, g.held - dt * .4);
    const k = min(d, v * dt); g.x += dx / d * k; g.z += dz / d * k; turn(g, atan2(dx, dz), dt, 9); gait(g, v); return false;
  }
  const items_ = items;
  let t = 0, far = true;
  function step(dt) {
    hero.x = st.x; hero.z = st.z; hero.y = st.base + st.y - Y; t += dt;
    const dRect = hypot(max(C.x0 - hero.x, 0, hero.x - C.x1), max(C.z0 - hero.z, 0, hero.z - C.z1));
    far = dRect > 150; group.visible = !far; if (far) { if (G.mode !== 'calm') { G.mode = 'calm'; cap.hide(); } return; }
    for (let i = G.pend.length - 1; i >= 0; i--) if ((G.pend[i].t -= dt) <= 0) { const f = G.pend.splice(i, 1)[0].f; f(); }
    G.struck -= dt; cap.step(dt);
    const isIn = inside(hero.x, hero.z), atGate = hero.x > 307 && hero.x < 317 && hero.z > -101 && hero.z < -77.5 && abs(hero.y) < 1.5;
    // forgotten once he has been away for half a minute
    if (!isIn) G.inside = 0;
    if (!isIn && !atGate) { G.away += dt; if (G.away > 30) { G.asked = false; G.welcome = false; if (G.mode !== 'calm') { G.mode = 'calm'; cap.hide(); } for (const g of guards) g.seen = 0; } } else G.away = 0;
    if (G.mode === 'calm' && !G.welcome) {
      if (atGate && !G.asked && min(hypot(greeter.x - hero.x, greeter.z - hero.z), hypot(barrier.x - hero.x, barrier.z - hero.z)) < 11) gateTalk(hero.z < -87 && hypot(barrier.x - hero.x, barrier.z - hero.z) < hypot(greeter.x - hero.x, greeter.z - hero.z) ? barrier : greeter);
      if (isIn) { let who = null; for (const g of guards) { const d = hypot(g.x - hero.x, g.z - hero.z); g.seen = max(0, g.seen + (sees(g, d) ? dt : -dt * .5)); if (g.seen > 4) who = g; }
        // nobody happened to look his way: the cameras did, and the cabin sends the nearest man
        G.inside = (G.inside || 0) + dt; if (!who && G.inside > 16) who = cabin; if (who) { cap.hide(); G.pend.length = 0; approach(who.post === 'cabin' || who.post === 'cart' ? nearestGuard() : who); } }
    }
    if (G.asked && !atGate && !isIn && G.mode === 'calm' && !G.welcome && G.away > 3) { G.asked = false; if (G.who) G.who.actT = 0; cap.hide(); }
    const w = G.who;
    if (G.mode === 'coming') { if (!isIn && !atGate && G.struck < 0) { G.mode = 'calm'; cap.say('gone', 'Guard, on the radio', 3); goHome(w); }
      else if (hypot(w.x - hero.x, w.z - hero.z) < 2.2 && G.struck < 1) ask(w); else if ((w.repath -= dt) <= 0) { w.repath = 1; goTo(w, hero.x, hero.z, hypot(w.x - hero.x, w.z - hero.z) > 12); } }
    else if (G.mode === 'asked') { const d = hypot(w.x - hero.x, w.z - hero.z); if (!isIn && !atGate) { G.mode = 'calm'; cap.hide(); goHome(w); } else if (d > 4) { G.mode = 'coming'; cap.hide(); w.repath = 0; } else if (!cap.asking && (G.remind -= dt) <= 0) { G.remind = 6; ask(w); } }
    else if (G.mode === 'escort') { const d = hypot(w.x - hero.x, w.z - hero.z);
      if (!isIn && !atGate) { G.mode = 'calm'; goHome(w); } else if (hypot(hero.x - 303.5, hero.z + 83.5) < 5 && hypot(w.x - 303.5, w.z + 83.5) < 2) { G.asked = true; welcome(w, 'thanks'); later(2.5, () => goHome(w)); }
      else if (d > 7) { w.paused = true; if ((G.remind -= dt) <= 0) { G.remind = 7; cap.say('remind', 'Guard', 3.5); } } else w.paused = false; }
    if (G.welcome && G.mode === 'calm' && abs(hero.x - 306.6) < 5 && hero.z > -100 && hero.z < -84) gate.arms[hero.z < -92 ? 0 : 1].req = true;
    // the people
    for (const p of list) {
      if (p.car) continue;
      if (p.actT > 0) { p.actT -= dt; setPlay(p, p.act); if (p.turn) turn(p, atan2(hero.x - p.x, hero.z - p.z), dt); }
      else if (p.walk) { if (p.paused) { setPlay(p, 'idle'); turn(p, atan2(hero.x - p.x, hero.z - p.z), dt); } else if (follow(p, dt)) { if (p.back) { p.back = false; p.turn = false; } } }
      else if (p.guard && (G.who === p && G.mode !== 'calm' || p.ask)) { setPlay(p, 'idle'); turn(p, atan2(hero.x - p.x, hero.z - p.z), dt); }
      else if (p.ring && !p.back) { const r = p.ring, [ax, az] = ringAt(r.a, r.off), [bx, bz] = ringAt(r.a + r.dir * .02, r.off), l = hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, stop = inWay(p.x, p.z, dx, dz, 1.3, (p.held || 0) < 3); p.held = stop ? (p.held || 0) + dt : max(0, (p.held || 0) - dt * .4);
        if (stop) { if (p.clip !== 'pedal') setPlay(p, 'idle'); else p.rate = 0; } else { r.a += r.dir * r.v * dt * .02 / l; [p.x, p.z] = ringAt(r.a, r.off); p.yaw = atan2(dx, dz); if (p.ride) setPlay(p, 'pedal'); else gait(p, r.v); } }
      else if (p !== driver) { if (!p.fixed && !p.seated && p.home) turn(p, p.home.yaw, dt, 3); if (p === greeter && !G.welcome) setPlay(p, 'idle'); else setPlay(p, p.home.clip); }
      if (p === cleaner) { p.x = 297 + sin(t * .09) * 6; p.yaw = cos(t * .09) > 0 ? PI / 2 : -PI / 2; }
      advance(p, dt);
    }
    // the ball goes to and fro, each child bending to send it back
    { const u = (t / 2.6) % 2, f = u < 1 ? u : 2 - u, a = kidA, b = kidB; ball.position.set(a.x + .4 + (b.x - a.x - .8) * f, Y + .14 + abs(sin(f * PI * 2)) * .35, a.z + (b.z - a.z) * f); ball.rotation.x += dt * 5; const hit = f < .12 ? a : f > .88 ? b : null; for (const k of [a, b]) setPlay(k, k === hit ? 'sweep' : 'idle'); }
    for (const k of bikes) { k.ride.position.set(k.x, Y, k.z); k.ride.rotation.y = k.yaw; }
    // the golf cart, slow, stopping for anybody
    { const [ax, az] = ringAt(cart.a, cart.off), [bx, bz] = ringAt(cart.a - .02, cart.off), l = hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
      let stop = !!cart.hold; const chk = (x, z) => { const f = (x - ax) * dx + (z - az) * dz; return f > .8 && f < 3.6 && abs((x - ax) * dz - (z - az) * dx) < 1.2; };
      if (st.y < 1.5 && chk(st.x, st.z)) stop = true; for (const m of cars.movers) if (m.state !== 'away' && chk(m.x, m.z)) stop = true; for (const p of list) if (p !== driver && !p.car && chk(p.x, p.z)) stop = true;
      // a resident's car on its way nearby: the cart pulls over to the outer edge and waits for it to go by. Should the two still
      // end up face to face (a car turning into its drive, say), after three seconds the cart backs away (then tries forwards)
      let car = null, cd = cart.aside ? 22 : 18; for (const m of cars.movers) if ((m.state === 'leaving' || m.state === 'coming') && m.x < 308) { const d = hypot(m.x - cart.x, m.z - cart.z); if (d < cd) { cd = d; car = m; } }
      cart.aside = !!car; let want = stop ? 0 : 2.1;
      cart.face = car && car.v < .05 && cd < 9 && abs(cart.v) < .2 ? cart.face + dt : 0; if (cart.face > 3) { cart.face = 0; cart.back = cart.back > 0 ? -5 : 5; }
      if (car) { const ahead = (car.x - cart.x) * dx + (car.z - cart.z) * dz > 0; want = abs(cart.off - 1.15) < .15 ? 0 : ahead && cd < 9 ? -1.2 : stop ? 0 : 1.2; }
      if (cart.back) { want = cart.back > 0 ? -1.2 : stop ? 0 : 1.2; cart.back = cart.back > 0 ? max(0, cart.back - dt) : min(0, cart.back + dt); }
      if (want < 0 && st.y < 1.5 && hypot(st.x - (ax - dx * 2), st.z - (az - dz * 2)) < 1.4) want = 0;   // not backwards into him
      cart.off += max(-1, min(1, (car ? 1.15 : -1.3) - cart.off)) * min(1, abs(cart.v) * .8) * dt;
      cart.v += max(-5 * dt, min((cart.v < 0 || want < 0 ? 3 : 1) * dt, want - cart.v)); cart.a -= cart.v * dt * .02 / l; [cart.x, cart.z] = ringAt(cart.a, cart.off); cart.yaw = atan2(dx, dz);
      // how sharply the drive bends here (positive = to the left), and so where his hands hold the wheel
      const [ux, uz] = ringAt(cart.a - .05, cart.off), [vx, vz] = ringAt(cart.a - .07, cart.off), curve = wrap(atan2(vx - ux, vz - uz) - atan2(dx, dz)) / hypot(ux - cart.x, uz - cart.z);
      cart.wheel += (max(-.9, min(.9, curve * 17 + sin(t * 1.7) * .035 * min(1, abs(cart.v)) + sin(t * .61) * .03)) - cart.wheel) * min(1, dt * 4);
      cartM.group.position.set(cart.x, Y, cart.z); cartM.group.rotation.y = cart.yaw; cartM.drive(dt, cart.v, curve, cart.wheel); kit.tick(t); Object.assign(cart.box, { x: cart.x, z: cart.z, yaw: cart.yaw });
      driver.x = cart.x + cos(cart.yaw) * DRIVER.x + sin(cart.yaw) * DRIVER.z; driver.z = cart.z - sin(cart.yaw) * DRIVER.x + cos(cart.yaw) * DRIVER.z; driver.y = Y + DRIVER.y; driver.yaw = cart.yaw; if (!(driver.actT > 0)) { setPlay(driver, 'drive', 0); driver.fr = (cart.wheel / 1.8 + .5) * (driver.info.n - 1); } }
    cars.step(dt, hero); seatDrivers(dt); gate.step(dt);
    // water drops in an arc from the nozzle
    { const a = drops.geometry.attributes.position.array; for (let i = 0; i < 90; i++) { const u = ((i / 90 + t * .9) % 1), j = (i * 7919 % 13 - 6) * .012; a[i * 3] = 252.5 + j * u * 3; a[i * 3 + 1] = Y + 1.0 + u * 1.1 - u * u * 2.0; a[i * 3 + 2] = -69.4 + u * 2.0 + j * u; } drops.geometry.attributes.position.needsUpdate = true; }
  }
  return { group, step, list, guards, G, cap, gate, cars, cart, nav, solid, walkers, kitMs: kit.ms,
    draw() { if (far) return; items_(st.x, st.z); wear(st.x, st.z); },
    key(code, down) { return down && code === 'KeyG' && !far && cap.answer(); },
    reset() { G.welcome = false; G.asked = false; G.mode = 'calm'; G.pend.length = 0; cap.hide(); G.inside = 0; for (const g of guards) { g.seen = 0; g.walk = null; g.actT = 0; g.back = false; if (g.post !== 'patrol' && g.post !== 'cart') { g.x = g.home.x; g.z = g.home.z; g.yaw = g.home.yaw; } } } };
}

// epaulettes, radio and vest follow the chest; the clipboard, cloth, broom and hose nozzle follow the hand
function attach(group, assets, list, mat) {
  const A = assets.archs[assets.names.indexOf('man_shirt')], P = A.geos[0].attributes.position, e = A.e, v = new THREE.Vector3();
  const topAt = (x) => { let y = 0, z = 0; for (let i = 0; i < P.count; i++) if (abs(P.getX(i) - x) < .025 && P.getY(i) < e.neckY + .03 && P.getY(i) > y) { y = P.getY(i); z = P.getZ(i); } return [y, z]; };
  const frontAt = (x, y) => { let f = -1; for (let i = 0; i < P.count; i++) if (abs(P.getX(i) - x) < .03 && abs(P.getY(i) - y) < .03) f = max(f, P.getZ(i)); return f; };
  const make = {
    flaps() { const b = bag(); for (const s of [-1, 1]) { const [y, z] = topAt(s * .12); b.box(.11, .014, .05, 0x11131a, s * .125, y + .006, z, 0, 0, -s * .28); b.box(.014, .008, .014, 0xd8b84a, s * .085, y + .022, z); b.box(.04, .05, .006, 0x11131a, s * .085, e.shY - .07, frontAt(s * .085, e.shY - .07) + .004); } b.box(.028, .03, .006, 0xd8b84a, .085, e.shY - .068, frontAt(.085, e.shY - .068) + .009); return b.mesh(mat, 'g-flaps', false); },
    radio() { const b = bag(), y = e.shY - .015, z = frontAt(.13, y) + .022; b.box(.05, .085, .03, 0x17181b, .135, y, z); b.cyl(.004, .006, .07, 0x111113, .15, y + .075, z); b.box(.03, .02, .004, 0x3a8a4a, .135, y + .02, z + .017); b.tube([[.135, y - .04, z], [.1, y - .16, z + .005], [.15, y - .33, z - .03]], .004, 0x111113, 10); return b.mesh(mat, 'g-radio', false); },
    vest() { const rows = 9, cols = 28, y0 = e.hipY + .09, y1 = e.shY - .035, pos = [], col = [], idx = [], c = new THREE.Color(); let cz = 0, n = 0; for (let i = 0; i < P.count; i++) if (abs(P.getX(i)) < .05 && P.getY(i) > y0 && P.getY(i) < y1) { cz += P.getZ(i); n++; } cz /= n || 1;
      for (let j = 0; j < rows; j++) { const y = y0 + (y1 - y0) * j / (rows - 1), r = new Float32Array(cols); for (let i = 0; i < P.count; i++) { const x = P.getX(i); if (abs(P.getY(i) - y) > .035 || abs(x) > .19) continue; const dz = P.getZ(i) - cz, k = ((atan2(x, dz) / TAU + 1) % 1 * cols + .5 | 0) % cols; r[k] = max(r[k], hypot(x, dz)); }
          for (let k = 0; k < cols; k++) { let rr = max(r[k], r[(k + 1) % cols] * .96, r[(k + cols - 1) % cols] * .96) || .13; rr += .02; const a = k / cols * TAU; pos.push(sin(a) * rr, y, cz + cos(a) * rr); c.set(j === 2 || j === 5 ? 0xd8dde0 : 0xf07018); if (k === 0 && j > 3) c.set(0x333333); col.push(c.r, c.g, c.b); } }
      for (let j = 0; j < rows - 1; j++) for (let k = 0; k < cols; k++) { const a = j * cols + k, b2 = j * cols + (k + 1) % cols; idx.push(a, b2, b2 + cols, a, b2 + cols, a + cols); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat.clone()); m.material.side = THREE.DoubleSide; m.name = 'g-vest'; return m; },
    board() { const b = bag(); b.box(.23, .012, .31, 0x8a5a30, 0, 0, 0, 0, .7); b.box(.2, .008, .27, 0xf4f2ec, 0, .01, .005, 0, .7); b.box(.07, .014, .03, 0x9a9da2, 0, .11, -.095, 0, .7); return b.mesh(mat, 'g-board', false); },
    cloth() { const b = bag(); b.ball(.07, 0xe8c040, 0, 0, .02, 1.2, .35, 1); return b.mesh(mat, 'cloth', false); },
    broom() { const b = bag(); b.tube([[0, .35, -.18], [0, -.78, .42]], .014, 0x8a6236, 2); b.box(.42, .06, .09, 0x6a4a2a, 0, -.79, .43); b.box(.4, .12, .07, 0xc8a050, 0, -.86, .44); return b.mesh(mat, 'broom'); },
    hose() { const b = bag(); b.cyl(.024, .032, .2, 0xd8a020, 0, 0, .06, 0, Math.PI / 2 - .35); return b.mesh(mat, 'nozzle', false); },
  };
  const chest = new Set(['flaps', 'radio', 'vest']), held = [];
  for (const p of list) for (const k of p.kit || []) { const m = make[k](); m.matrixAutoUpdate = false; m.receiveShadow = true; group.add(m); held.push({ p, k, m }); }
  const bones = A.e.bones, bi = (a, n) => a.e.bones.findIndex(b => b[0] === n), M = new THREE.Matrix4(), Q = new THREE.Matrix4(), PM = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), w = new THREE.Vector3();
  const boneM = (p, b) => { const a = assets.archs[p.arch], data = a.bones.image.data, width = a.bones.image.width, n = p.n, f = p.info.loop ? p.fr % n : min(p.fr, n - 1), r = p.row + (Math.floor(f + .5) % n), o = (r * width + b * 3) * 4; return M.set(data[o], data[o + 1], data[o + 2], data[o + 3], data[o + 4], data[o + 5], data[o + 6], data[o + 7], data[o + 8], data[o + 9], data[o + 10], data[o + 11], 0, 0, 0, 1); };
  return (hx, hz) => { for (const it of held) { const p = it.p, a = assets.archs[p.arch]; it.m.visible = abs(p.x - hx) < 20 && abs(p.z - hz) < 20; if (!it.m.visible) continue;
      PM.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), s.set(p.sw, p.sh, p.sw));
      if (chest.has(it.k)) it.m.matrix.copy(PM).multiply(boneM(p, bi(a, 'spine01')));
      else { const wi = bi(a, 'wrist.R'), fi = bi(a, 'finger3-1.R'); boneM(p, wi); w.set(...a.e.bones[wi][2]).lerp(v.set(...a.e.bones[fi][2]), .9).applyMatrix4(M).applyMatrix4(PM); it.m.matrix.compose(w, q.setFromAxisAngle(up, p.yaw), one); }
      it.m.matrixWorldNeedsUpdate = true; } };
}
