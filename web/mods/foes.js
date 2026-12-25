// Opponents: three armoured machines of one family that notice the hero, take turns, telegraph their blows and can be beaten.
// makeCrew replaces makeBots of web/fight.js (same interface); init adds the hero's health, hit reactions and the dodge on L.
import * as THREE from 'three';
import { MOVES, LOCK } from '/web/fight.js';
import { makeBody } from './foes/body.js';
import { POSES, mix as pmix, apply, walk } from './foes/rig.js';
import './foes/sound.js';
import { makeTests } from './foes/tests.js';

const { sin, cos, atan2, hypot, min, max, abs, PI, exp, sign, floor } = Math, TAU = PI * 2, cl = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wrap = a => atan2(sin(a), cos(a));
const UP = new THREE.Vector3(0, 1, 0), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TYPES = {
  darter: { hp: 8, walk: 1.7, run: 5.4, ring: 2.7, sep: .74, step: 'f_step' },
  crusher: { hp: 18, walk: 1.0, run: 2.5, ring: 2.5, sep: .86, step: 'f_stomp' },
  lobber: { hp: 8, walk: 1.5, run: 3.9, ring: 7.5, sep: .76, step: 'f_step' }
};
// wind: how long the blow is announced; act: when in the strike it lands; clear: how high the hero must be to pass over it
export const ATTACKS = {
  lunge: { pose: ['wind', 'hit'], wind: .52, strike: .16, act: .07, open: .85, reach: 1.30, arc: .55, clear: .85, dmg: 11, snd: 'f_wind_light', swing: 'swing' },
  slam: { pose: ['wind', 'hit'], wind: 1.00, strike: .22, act: .15, open: 1.55, reach: 2.20, arc: -1, center: 1.15, radius: 1.15, clear: .55, dmg: 34, heavy: true, snd: 'f_wind_heavy', swing: 'kickswing' },
  sweep: { pose: ['wind2', 'hit2'], wind: .82, strike: .22, act: .12, open: 1.20, reach: 1.90, arc: .05, clear: .8, dmg: 26, heavy: true, snd: 'f_wind_heavy', swing: 'kickswing' },
  disc: { pose: ['wind', 'hit'], wind: .85, strike: .20, act: .08, open: .95, reach: 13, arc: .6, dmg: 14, snd: 'f_wind_throw', swing: 'f_throw', ranged: true }
};
// what each of his blows is worth; `light` blows bounce off the heavy one until it is stunned
const BLOWS = { jab: { dmg: 1, light: true }, cross: { dmg: 1.2, light: true }, hook: { dmg: 1.5, light: true }, upper: { dmg: 2.6 }, front: { dmg: 1.6, light: true }, spin: { dmg: 3.4 }, air: { dmg: 3 }, boom: { dmg: 3.5 }, horse: { dmg: 5 } };
const nameOf = m => Object.keys(MOVES).find(k => MOVES[k] === m) || (m.limb ? 'air' : 'side' in m ? 'horse' : 'boom');
// intent in the eye: calm, noticed, coming at you, open to hit, stunned
const EYES = { idle: [0x9fd6ff, .9], alert: [0xffa62b, 1.9], wind: [0xff2410, 3.4], strike: [0xff5a20, 3.8], open: [0x2fe6c0, 1.2], hurt: [0xffe0b0, 2.2], stun: [0xdfe8ff, 1.6], down: [0xffa62b, .7] };
const GROUPS = [['darter', 'crusher', 'lobber'], ['darter', 'darter', 'lobber'], ['crusher', 'darter', 'lobber'], ['darter', 'lobber', 'crusher']];

export function makeCrew(scene) {
  let seed = 91; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const api = { bots: [], ctx: null, group: 0, wait: 0, lastStart: 0, log: [], auto: true };
  const hero = () => api.ctx?.st;
  // the disc: a glowing wheel with a hot hub
  const discGeo = new THREE.TorusGeometry(.13, .032, 8, 28).rotateX(PI / 2), hubGeo = new THREE.CylinderGeometry(.075, .075, .034, 20), rimMat = new THREE.MeshStandardMaterial({ color: 0x1a0a05, emissive: 0xff4a1c, emissiveIntensity: 3.2, roughness: .35 }), hubMat = new THREE.MeshStandardMaterial({ color: 0x57534a, metalness: .85, roughness: .34, emissive: 0xffb070, emissiveIntensity: .35 });
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,150,90,.8)'); r.addColorStop(.35, 'rgba(255,70,25,.28)'); r.addColorStop(1, 'rgba(255,60,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); })();
  const mkDisc = () => { const g = new THREE.Group(), spin = new THREE.Group(), s = new THREE.Sprite(halo); s.scale.setScalar(.62); spin.add(new THREE.Mesh(discGeo, rimMat), new THREE.Mesh(hubGeo, hubMat)); for (let i = 0; i < 3; i++) { const spoke = new THREE.Mesh(new THREE.BoxGeometry(.24, .014, .022), hubMat); spoke.rotation.y = i * PI / 3; spin.add(spoke); } g.add(spin, s); g.visible = false; scene.add(g); return { g, spin, p: g.position, v: V(), t: 0, live: false, owner: null, evaded: false }; };
  const discs = [mkDisc(), mkDisc(), mkDisc()]; api.discs = discs;
  const hv = new THREE.Vector3();
  // ground warning for a heavy blow
  const warnMat = new THREE.MeshBasicMaterial({ color: 0xff3a14, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: 2 }), mkWarn = () => { const g = new THREE.Group(), edge = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 56).rotateX(-PI / 2), warnMat.clone()), fill = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-PI / 2), warnMat.clone()); g.add(edge, fill); g.visible = false; scene.add(g); return { g, edge, fill }; };

  const snd = (n, b, o = {}) => api.ctx?.snd(n, { x: b.p.x, z: b.p.z, ...o });
  const bodyOf = (b, type) => { if (b.body && b.body.type === type) return; if (b.body) { b.tilt.remove(b.body.mesh, ...b.body.bones); } b.body = b.cache[type] ||= makeBody(type); b.tilt.add(b.body.mesh, ...b.body.bones); b.body.u.uSeed.value = b.i * 3.17 + rnd(); };
  for (let i = 0; i < 3; i++) { const o = new THREE.Group(), tilt = new THREE.Group(); o.add(tilt); scene.add(o); const b = { i, o, tilt, cache: {}, body: null, warn: mkWarn(), p: V(), v: V(), yaw: 0, flash: 0, down: 0, born: 1, base: 0, held: false, broken: false, frozen: false, type: 'darter', state: 'idle', t: 0, hp: 5, stun: 0, ph: i * .31, speed: 0, atk: null, aim: 0, cool: 1 + i * .6, pose: null, from: null, ft: 1, fd: .1, slot: i, fallDir: V(0, 0, -1), ang: 0, rank: 0, home: V(), debris: new Map() };
    Object.defineProperty(b, 'lockable', { get: () => b.type !== 'crusher' || b.state === 'stunned' });
    // the game picks a leg-lock target with nearest(), which skips machines that are still "being born": the heavy one says so while he could lock it
    let born = 1; Object.defineProperty(b, 'born', { get: () => { const h = hero(); return b.type === 'crusher' && b.state !== 'stunned' && h && h.mode === 'air' && h.dbl && !h.heavy && !h.airT ? Math.min(born, .55) : born; }, set: v => born = v });
    b.held0 = mkDisc(); tilt.add(b.held0.g); b.held0.g.scale.setScalar(1); api.bots.push(b); }

  const setType = (b, type) => { b.type = type; bodyOf(b, type); b.pose = POSES[type].idle; b.from = null; };
  const go = (b, state, fade = .12) => { if (b.state === state) return; b.state = state; b.t = 0; b.from = b.pose; b.ft = 0; b.fd = fade; };
  const revive = (b, type) => { setType(b, type); Object.assign(b, { state: 'idle', t: 0, hp: TYPES[type].hp, stun: 0, down: 0, flash: 0, held: false, broken: false, atk: null, speed: 0, cool: .8 + rnd() * 1.4, lift: 0 }); b.v.set(0, 0, 0); b.o.rotation.set(0, 0, 0); b.o.scale.setScalar(1); b.tilt.position.set(0, 0, 0); b.tilt.rotation.set(0, 0, 0); b.o.visible = true; b.held0.g.visible = false; b.body.u.uDead.value = 0; b.warn.g.visible = false; };
  const park = b => { b.held0.g.visible = false; b.state = 'gone'; b.down = 999; b.o.visible = false; b.warn.g.visible = false; b.atk = null; };

  // ---- where they may stand
  const zones = [[-9.2, 9.2, -104, 104], [-77, 77, 36.4, 49.6], [8, 60, -43.6, -38.4]];
  const walkable = (x, z) => { const C = api.ctx?.city; if (C?.town) { const ok = (qx, qz) => { const s = C.surface(qx, qz); return s !== 'river' && s !== 'yard'; }; if (ok(x, z)) return [x, z];
      for (let r = 1; r <= 48; r++) for (let k = 0; k < 16; k++) { const qx = x + sin(k * TAU / 16) * r, qz = z + cos(k * TAU / 16) * r; if (ok(qx, qz)) return [qx, qz]; } return [x, z]; }
    let best = null, bd = 1e9; for (const [x0, x1, z0, z1] of zones) { const qx = cl(x, x0, x1), qz = cl(z, z0, z1), d = hypot(qx - x, qz - z); if (d < bd) { bd = d; best = [qx, qz]; } } return best; };
  const settle = (b, r) => { const city = api.ctx?.city; if (!city) return; if (!b.down) { const [x, z] = walkable(b.p.x, b.p.z); b.p.x = x; b.p.z = z; } const q = city.solve(b.p.x, b.p.z, r, b.base, b.base + 1.8); b.p.x = q.x; b.p.z = q.z; };
  const clear = (x, z, r) => { const city = api.ctx?.city; if (!city) return true; const [wx, wz] = walkable(x, z); if (hypot(wx - x, wz - z) > .01) return false; const base = city.floor(x, z, .2), q = city.solve(x, z, r, base, base + 1.8); return hypot(q.x - x, q.z - z) < .02; };
  const sees = (b, h) => { const city = api.ctx?.city; return !city || city.ray(b.p.x, b.base + 1.3, b.p.z, h.x, h.base + h.y + 1.2, h.z, .05) >= .999; };
  // a place to arrive: well away, on the pavement or street, out of the picture if possible
  api.spot = (h, r0 = 18, r1 = 30, taken = []) => { const cam = api.ctx?.cam, fr = new THREE.Frustum(); if (cam) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
    let best = null, bs = -1e9; for (let i = 0; i < 90; i++) { const a = rnd() * TAU, r = lerp(r0, r1, rnd()), x = h.x + sin(a) * r, z = h.z + cos(a) * r; if (!clear(x, z, .6) || taken.some(t => hypot(t.x - x, t.z - z) < 2)) continue; const seen = cam && fr.containsPoint(V(x, 1, z)) && (!api.ctx.city || api.ctx.city.ray(cam.position.x, cam.position.y, cam.position.z, x, 1.2, z, .05) >= .999); const s = (seen ? -100 : 0) + rnd() * 5 - abs(r - (r0 + r1) / 2) * .2; if (s > bs) { bs = s; best = { x, z, seen }; } if (!seen && i > 20) break; }
    if (!best) { const [x, z] = walkable(h.x, h.z + (h.z > 0 ? -r0 : r0)); best = { x, z, seen: false }; } return best; };
  api.arrive = (h, types, r0 = 18, r1 = 30) => { const c = api.spot(h, r0, r1), used = []; api.bots.forEach((b, i) => { revive(b, types[i]); let x = c.x, z = c.z; for (let k = 0; k < 40; k++) { const qx = c.x + (rnd() - .5) * 7, qz = c.z + (rnd() - .5) * 7; if (clear(qx, qz, .6) && !used.some(u => hypot(u.x - qx, u.z - qz) < 1.6) && hypot(qx - h.x, qz - h.z) > r0 - 3) { x = qx; z = qz; break; } } used.push({ x, z }); b.p.set(x, 0, z); b.base = api.ctx?.city ? api.ctx.city.floor(x, z, .2) : 0; b.born = 1; b.yaw = atan2(h.x - x, h.z - z); b.approach = true; pose(b, 0); }); };
  // the game's own reset and tests expect the old formation in front of him; in play they arrive from a distance instead
  const inTest = () => !api.ctx || api.ctx.TEST;
  const place = (b, x, z, yaw, k = 0) => { revive(b, GROUPS[0][b.i]); b.approach = false; const a = yaw + [0, 2.2, -2.2][b.i] + k, r = [2.6, 3.6, 3.6][b.i]; b.p.set(x + sin(a) * r, 0, z + cos(a) * r); b.yaw = atan2(x - b.p.x, z - b.p.z); b.born = 1; api.group = 0; api.wait = 0; for (const d of discs) { d.live = false; d.g.visible = false; }
    if (!inTest()) { if (!b.i) api.base0 = api.spot({ x, z }, 13, 16); const c = api.base0; for (let t = 0; t < 30; t++) { const qx = c.x + (rnd() - .5) * 5, qz = c.z + (rnd() - .5) * 5; if (clear(qx, qz, .6) && !api.bots.some(o => o !== b && o.i < b.i && hypot(o.p.x - qx, o.p.z - qz) < 1.6)) { b.p.set(qx, 0, qz); break; } } b.yaw = atan2(x - b.p.x, z - b.p.z); }
    b.base = api.ctx?.city ? api.ctx.city.floor(b.p.x, b.p.z, .2) : 0; pose(b, 0); };

  // ---- being hit
  const alertAll = () => { for (const b of api.bots) if (b.state === 'idle') { go(b, 'alert', .2); snd('f_alert', b, { delay: b.i * .12 }); } };
  const knockDown = (b, push, up, yaw) => { b.fallDir.set(sin(yaw), 0, cos(yaw)); b.v.x += b.fallDir.x * push; b.v.z += b.fallDir.z * push; b.v.y = max(b.v.y, up); go(b, 'down', .14); b.down = 1e-4; b.atk = null; b.yaw = yaw + PI; };
  const hit = (b, m, yaw) => { if (b.state === 'gone' || b.broken || b.state === 'down' || b.state === 'rising' || b.state === 'dead') return;
    const name = nameOf(m), k = BLOWS[name], h = hero(), strong = h && h.foePower > 0 && name !== 'horse', s = sin(yaw), c = cos(yaw), sd = m.side || 0, heavy = b.type === 'crusher';
    let dmg = k.dmg * (strong ? 2 : 1) * (b.state === 'recover' ? 1.3 : 1), push = m.push * (strong ? 1.4 : 1), up = m.up;
    if (strong) { h.foePower = 0; snd('f_power', b, { wet: .3 }); api.ctx.burst(V(b.p.x, b.base + 1.3, b.p.z), 40, 7); api.ctx.st.shake = max(api.ctx.st.shake, .8); }
    b.flash = 1; alertAll(); api.lastHit = { name, type: b.type, dmg: 0 };
    if (heavy && b.state !== 'stunned') {
      b.stun += dmg * (k.light ? .75 : 1.15);
      if (name === 'horse') { b.hp -= dmg; api.lastHit.dmg = dmg; knockDown(b, push * .45, 2.2, yaw); b.stun = 0; }
      else if (k.light && !strong) { b.hp -= dmg * .35; api.lastHit.dmg = dmg * .35; b.v.x += s * push * .12; b.v.z += c * push * .12; snd('f_shrug', b, { wet: .2 }); }
      else { const d = dmg * (strong ? .9 : .7); b.hp -= d; api.lastHit.dmg = d; b.v.x += s * push * .3; b.v.z += c * push * .3; if (b.state !== 'wind' && b.state !== 'strike' || strong) { b.atk = null; go(b, 'hurt', .06); b.hurtFor = .45; } snd('f_shrug', b); }
      if (b.hp > 0 && b.stun >= 7.5) { b.stun = 0; b.atk = null; go(b, 'stunned', .2); snd('f_break', b); snd('f_off', b, { g: .6 }); }
    } else {
      b.hp -= dmg; api.lastHit.dmg = dmg; snd(heavy ? 'f_shrug' : 'f_break', b, { g: .8, wet: .2 });
      if (m.ko || b.hp <= 0 && !m.ko) knockDown(b, push * (heavy ? .5 : .8), up || 2.4, yaw);
      else if (heavy) { b.v.x += s * push * .25; b.v.z += c * push * .25; }
      // a blow already on its way is not stopped by a light punch; and the quick one slips out of a long combo
      else if (k.light && !strong && (b.state === 'strike' || b.state === 'wind' && b.t > ATTACKS[b.atk].wind - .2)) { b.v.x += s * push * .25; b.v.z += c * push * .25; }
      else { b.v.x += s * push + c * sd; b.v.z += c * push - s * sd; b.v.y = max(b.v.y, up); b.atk = null;
        b.taken = api.time - (b.takenAt ?? -9) < 1.3 ? b.taken + 1 : 1; b.takenAt = api.time;
        if (b.type === 'darter' && b.taken >= 3) { b.taken = 0; b.v.x += s * 3.4; b.v.z += c * 3.4; b.cool = .25; b.state = ''; go(b, 'retreat', .08); snd('f_dodge', b, { rate: .85 }); }
        else { b.hurtFor = .5; b.state = ''; go(b, 'hurt', .05); } }
    }
    if (b.hp <= 0 && b.state !== 'down') knockDown(b, push * .5, 2.0, yaw);
  };

  // ---- coming apart under the leg-lock
  const dq = new THREE.Quaternion(), dv = V();
  const shatter = (b, c, r = rnd) => { b.o.updateMatrixWorld(true); const bones = b.body.bones, w = bones.map(m => { const p = V(), q = new THREE.Quaternion(); m.matrixWorld.decompose(p, q, V()); return [m, p, q]; }); b.o.position.set(0, 0, 0); b.o.rotation.set(0, 0, 0); b.o.scale.setScalar(1); b.tilt.position.set(0, 0, 0); b.tilt.rotation.set(0, 0, 0); for (const [m, p, q] of w) { m.position.copy(p); m.quaternion.copy(q); b.debris.set(m, { v: V(p.x - c.x, 0, p.z - c.z).multiplyScalar(2.2).add(V((r() - .5) * 4, 2 + r() * 3.6, (r() - .5) * 4)), w: V(r() - .5, r() - .5, r() - .5).multiplyScalar(14) }); }
    b.held0.g.visible = false; b.held = false; b.broken = true; b.state = 'broken'; b.down = 1e-4; b.flash = 1; b.hp = 0; b.atk = null; b.p.set(c.x, 0, c.z); snd('f_break', b, { delay: .12 }); snd('f_off', b, { delay: .2 }); };
  const pieces = (b, dt, h) => { b.down += dt; const sh = 1 - ss(2.6, 3.2, b.down), floorY = b.base + .07; for (const m of b.body.bones) { const d = b.debris.get(m); d.v.y -= 16 * dt; m.position.addScaledVector(d.v, dt); const x = m.position.x - h.x, z = m.position.z - h.z, e = hypot(x, z) || 1; if (b.down > .25 && e < .55 && m.position.y < h.base + 1.9) { const k = min(.55 - e, 5 * dt) / e; m.position.x += x * k; m.position.z += z * k; } if (m.position.y < floorY) { m.position.y = floorY; if (d.v.y < -2.5) snd('f_down', b, { g: min(.6, -d.v.y / 10) }); if (d.v.y < 0) d.v.y *= -.34; const k = exp(-dt * 7); d.v.x *= k; d.v.z *= k; d.w.multiplyScalar(k); } const a = d.w.length() * dt; if (a > 1e-5) m.quaternion.premultiply(dq.setFromAxisAngle(dv.copy(d.w).normalize(), a)); m.scale.setScalar(max(.001, sh)); }
    if (b.down > 3.25) { for (const m of b.body.bones) m.scale.setScalar(1); park(b); } };

  // ---- blows landing on him
  const land = (b, A) => { const h = hero(), C = api.ctx; if (!h) return; const fx = sin(b.yaw), fz = cos(b.yaw), dx = h.x - b.p.x, dz = h.z - b.p.z, d = hypot(dx, dz);
    let inside = A.radius ? hypot(dx - fx * A.center, dz - fz * A.center) < A.radius : d < A.reach && (dx * fx + dz * fz) / (d || 1) > A.arc;
    const high = h.base + h.y - b.base; if (high > A.clear || high < -1) inside = false;
    api.lastBlow = { atk: b.atk, type: b.type, d, high, inside, result: 'miss' };
    if (A.radius) { C.puff?.(b.p.x + fx * A.center, b.p.z + fz * A.center, 36, 2.4, .2); h.shake = max(h.shake, .55 * cl(1 - (d - 2) / 8)); snd('f_slam', b, { wet: .3 }); api.ctx.city?.parts.cars?.dynamic?.forEach((c, n) => { if (Math.abs((c.y || 0) - (b.base || 0)) < 2.5 && hypot(c.x - b.p.x - fx * A.center, c.z - b.p.z - fz * A.center) < 1.6) api.ctx.city.parts.cars.bump?.(n, fx * 2, fz * 2); }); }
    const r = api.strikeHero(A, inside, fx, fz, b); api.lastBlow.result = r; };
  api.strikeHero = () => 'miss';

  const throwDisc = (b, h) => { const d = discs.find(d => !d.live); if (!d) return; const hand = b.body.bones[6]; b.o.updateMatrixWorld(true); hand.localToWorld(d.p.set(0, -.36, 0)); const tx = b.aimAt.x, ty = b.aimAt.y, tz = b.aimAt.z, fx = sin(b.yaw), fz = cos(b.yaw), dist = max(1, hypot(tx - d.p.x, tz - d.p.z)); d.v.set(tx - d.p.x, ty - d.p.y, tz - d.p.z).normalize().multiplyScalar(10.5); d.live = true; d.g.visible = true; d.t = 0; d.evaded = false; d.owner = b; snd('f_throw', b, { wet: .25 }); };
  const flyDiscs = (dt, h) => { for (const d of discs) { if (!d.live) continue; d.t += dt; const px = d.p.x, py = d.p.y, pz = d.p.z, city = api.ctx?.city; d.p.addScaledVector(d.v, dt); d.spin.rotation.y += dt * 26; d.spin.rotation.z = .22; const pop = () => { d.live = false; d.g.visible = false; api.ctx?.burst(d.p, 22, 4.5); api.ctx?.snd('f_disc', { x: d.p.x, z: d.p.z, wet: .3 }); };
      // the nearest approach over this step, so it cannot slip through him
      const sx = d.p.x - px, sz = d.p.z - pz, k = cl(((h.x - px) * sx + (h.z - pz) * sz) / (sx * sx + sz * sz || 1)), qx = px + sx * k, qz = pz + sz * k, qy = lerp(py, d.p.y, k), feet = h.base + h.y, near = hypot(h.x - qx, h.z - qz);
      if (near < .95 && !d.evaded && h.mode === 'dodge') { if (api.strikeHero(ATTACKS.disc, true, d.v.x / 10.5, d.v.z / 10.5, d.owner) === 'dodged') d.evaded = true; }
      if (near < .42 && !d.evaded && qy > feet + .12 && qy < feet + 1.85) { const r = api.strikeHero(ATTACKS.disc, true, d.v.x / 10.5, d.v.z / 10.5, d.owner); api.lastBlow = { atk: 'disc', type: 'lobber', inside: true, result: r }; if (r === 'hit') pop(); else d.evaded = true; continue; }
      if (city && city.ray(px, py, pz, d.p.x, d.p.y, d.p.z, .1) < 1) { pop(); continue; } if (d.t > 2.2 || d.p.y < (city ? .05 : 0)) pop(); } };

  // ---- thinking
  const attackers = () => api.bots.filter(b => b.state === 'wind' || b.state === 'strike').length;
  const wants = (b, h, d, dt) => { const C = api.ctx, mode = h.mode; if (b.cool > 0 || b.frozen || !api.ai || attackers() >= 2 || api.time - api.lastStart < .55) return null;
    if (mode === 'out' || mode === 'floored' || mode === 'special' || h.riding && api.ctx.H.v > 3.5 || h.base + h.y - b.base > 1.4) return null;
    if (b.type === 'darter') return d < 3.6 ? 'lunge' : null; if (b.type === 'crusher') return d < 3.4 ? (rnd() < .62 ? 'slam' : 'sweep') : null; return d > 3 && d < 13 && sees(b, h) && !discs.some(x => x.live) ? 'disc' : null; };
  const startAttack = (b, name) => { b.atk = name; go(b, 'wind', min(.3, ATTACKS[name].wind * .45)); api.lastStart = api.time; b.landed = false; b.aimAt = null; snd(ATTACKS[name].snd, b, { wet: .18 }); api.log.push({ type: b.type, atk: name, t: api.time }); };
  const move = (b, dt, tx, tz, top, face) => { let dx = tx - b.p.x, dz = tz - b.p.z; const d = hypot(dx, dz); let v = min(top, d * 3.2); if (d < .12) v = 0; if (v > 0) { dx /= d; dz /= d; const city = api.ctx?.city, r = SPECR(b);
      // steer round whatever is in the way
      if (city) { const free = a => { const x = dx * cos(a) + dz * sin(a), z = dz * cos(a) - dx * sin(a), px = b.p.x + x * .8, pz = b.p.z + z * .8, q = city.solve(px, pz, r, b.base, b.base + 1.8), [wx, wz] = walkable(px, pz); return hypot(q.x - px, q.z - pz) < .06 && hypot(wx - px, wz - pz) < .06 ? [x, z] : null; }; const side = b.i % 2 ? 1 : -1; for (const a of [0, .6, -.6, 1.2, -1.2, 1.8, -1.8]) { const f = free(a * (b.stuckSide || side)); if (f) { [dx, dz] = f; break; } } }
      const ox = b.p.x, oz = b.p.z; b.p.x += dx * v * dt; b.p.z += dz * v * dt; settle(b, r); const got = hypot(b.p.x - ox, b.p.z - oz) / dt; b.stuck = got < v * .35 ? (b.stuck || 0) + dt : max(0, (b.stuck || 0) - dt); if (b.stuck > 1.1) { b.stuckSide = -(b.stuckSide || side0(b)); b.stuck = 0; } v = got; }
    b.speed += (v - b.speed) * (1 - exp(-dt * 10)); b.moveX = dx; b.moveZ = dz; if (face !== undefined) b.yaw += wrap(face - b.yaw) * (1 - exp(-dt * 10)); else if (v > .3) b.yaw += wrap(atan2(dx, dz) - b.yaw) * (1 - exp(-dt * 8)); };
  const side0 = b => b.i % 2 ? 1 : -1, SPECR = b => b.type === 'crusher' ? .46 : .32;

  const think = (b, dt, h) => { const T = TYPES[b.type], A = b.atk && ATTACKS[b.atk], dx = h.x - b.p.x, dz = h.z - b.p.z, d = hypot(dx, dz), toHero = atan2(dx, dz); b.t += dt; b.cool -= dt; b.speed *= exp(-dt * 8);
    if (b.frozen) return;
    switch (b.state) {
      case 'idle': { const notice = api.ai && h.mode !== 'out' && (d < 4 || d < 11 && sees(b, h)); if (notice) { alertAll(); break; } if (b.approach && d > 9) move(b, dt, h.x, h.z, T.walk); else b.yaw += sin(api.time * .5 + b.i * 2) * .25 * dt; break; }
      case 'alert': b.yaw += wrap(toHero - b.yaw) * (1 - exp(-dt * 7)); if (b.t > .55 + b.i * .12) go(b, 'ring', .25); break;
      case 'ring': { if (d > 34) { go(b, 'idle', .3); b.approach = true; break; }
        // share the circle out, and keep drifting round it
        const others = api.bots.filter(o => o !== b && !o.down); b.ang ??= atan2(-dx, -dz); let a = atan2(-dx, -dz); let push = 0; for (const o of others) { const e = wrap(a - atan2(o.p.x - h.x, o.p.z - h.z)); if (abs(e) < 1.7) push += (sign(e) || side0(b)) * (1.7 - abs(e)); }
        const drift = sin(api.time * .37 + b.i * 2.4) > 0 ? .45 : -.45; a += cl(push * .8 + drift, -1, 1) * .8; const R = b.type === 'lobber' && d < 4.5 ? 8 : T.ring, tx = h.x + sin(a) * R, tz = h.z + cos(a) * R, far = d > R + 3.5;
        if (b.type === 'lobber' && !sees(b, h)) move(b, dt, h.x, h.z, T.run); else move(b, dt, tx, tz, far || b.type === 'lobber' && d < 4.5 ? T.run : T.walk, far ? undefined : toHero);
        const w = wants(b, h, d, dt); if (w) { if (w !== 'disc') go(b, 'approach', .2), b.atk = w; else startAttack(b, w); } break; }
      case 'approach': { move(b, dt, h.x - dx / (d || 1) * 1.55, h.z - dz / (d || 1) * 1.55, T.run, toHero); if (d < (b.type === 'crusher' ? 1.85 : 1.9)) { if (attackers() < 2 && api.time - api.lastStart > .55) startAttack(b, b.atk); else if (b.t > .5) { b.atk = null; b.cool = .5; go(b, 'ring'); } } else if (b.t > (b.type === 'crusher' ? 3.5 : 2) || h.base + h.y - b.base > 1.4) { b.atk = null; b.cool = .8; go(b, 'ring'); } break; }
      case 'wind': { const lock = A.ranged ? .22 : .20; if (b.t < A.wind - lock) { b.yaw += wrap(toHero - b.yaw) * (1 - exp(-dt * (b.type === 'crusher' ? 5 : 11))); b.aimAt = { x: h.x, y: h.base + h.y - b.base > 1.4 ? b.base + .8 : h.base + min(h.y, 1.2) + .88, z: h.z }; }
        // the quick one closes the last step as it swings
        if (b.atk === 'lunge' && b.t > A.wind - .14 && d > .95) { b.p.x += sin(b.yaw) * 5.5 * dt; b.p.z += cos(b.yaw) * 5.5 * dt; settle(b, SPECR(b)); }
        if (b.t >= A.wind) { go(b, 'strike', A.act * .9); snd(A.swing, b, { rate: A.heavy ? .7 : 1.1 }); } break; }
      case 'strike': if (b.atk === 'lunge' && d > .95 && b.t < A.act) { b.p.x += sin(b.yaw) * 4.5 * dt; b.p.z += cos(b.yaw) * 4.5 * dt; settle(b, SPECR(b)); }
        if (!b.landed && b.t >= A.act) { b.landed = true; if (A.ranged) throwDisc(b, h); else land(b, A); } if (b.t >= A.strike) go(b, 'recover', .25); break;
      case 'recover': if (b.t >= A.open) { b.cool = (b.type === 'darter' ? 1.4 : b.type === 'crusher' ? 1.8 : 1.6) + rnd() * 1.2; const k = b.atk; b.atk = null; go(b, k === 'lunge' ? 'retreat' : 'ring', .3); } break;
      case 'retreat': move(b, dt, b.p.x - dx / (d || 1) * 2, b.p.z - dz / (d || 1) * 2, T.run * .8, toHero); if (b.t > .45) go(b, 'ring', .2); break;
      case 'hurt': if (b.t >= b.hurtFor) { b.cool = max(b.cool, .35); go(b, 'ring', .2); } break;
      case 'stunned': if (b.t >= 3.4) { b.cool = 1; go(b, 'ring', .4); snd('f_alert', b); } break;
      case 'down': b.down += dt; if (b.hp <= 0) { if (b.t > 1.5) { go(b, 'dead', .1); snd('f_off', b, { wet: .3 }); } } else if (b.t > 1.5 && abs(b.p.y) < .05) { go(b, 'rising', .45); snd('f_alert', b, { rate: .85 }); } break;
      case 'rising': b.down += dt; if (b.t > .85) { b.down = 0; b.cool = .7; go(b, 'ring', .35); } break;
      case 'dead': b.down += dt; if (b.t > 2.2) park(b); break;
    } };

  // ---- drawing the body into its pose
  const fq = new THREE.Quaternion(), yq = new THREE.Quaternion(), axis = V(), qI = new THREE.Quaternion();
  const pose = (b, dt) => { const P = POSES[b.type], A = b.atk && ATTACKS[b.atk], s = b.state; let want, eye = EYES.idle;
    if (s === 'idle') want = P.idle; else if (s === 'alert') { want = P.guard; eye = EYES.alert; } else if (s === 'wind') { want = P[A.pose[0]]; eye = EYES.wind; } else if (s === 'strike') { want = P[A.pose[1]]; eye = EYES.strike; } else if (s === 'recover') { want = b.type === 'crusher' && b.atk === 'sweep' ? P.hit2 : P.open; if (b.type === 'crusher' && b.atk === 'sweep') want = pmix(P.hit2, P.open, ss(.1, .6, b.t)); eye = EYES.open; }
    else if (s === 'hurt') { want = P.hurt; eye = EYES.hurt; } else if (s === 'stunned') { want = P.stun; eye = EYES.stun; } else if (s === 'down' || s === 'dead') { want = P.limp; eye = EYES.down; } else if (s === 'rising') { want = b.t < .42 ? P.rise : P.guard; eye = EYES.down; } else if (s === 'held') { want = P.held; eye = EYES.hurt; } else { want = P.guard; eye = EYES.alert; }
    const k = b.from ? ss(0, b.fd, b.ft) : 1; b.ft += dt; let p = k < 1 ? pmix(b.from, want, k) : want;
    // small life: breathing, the shake of a charging blow
    const br = sin(api.time * 2.1 + b.i * 2) * .008; p = { ...p, hip: p.hip + br * (s === 'down' || s === 'dead' ? 0 : 1) }; if (s === 'wind') { const q = sin(b.t * 58) * .012 * ss(A.wind * .4, A.wind, b.t); p.hx += q; p.roll += q; }
    if (s === 'held') { const q = sin(b.t * 17), r = cos(b.t * 13); p.la = [p.la[0], p.la[1] + q * .18, p.la[2] + r * .15]; p.ra = [p.ra[0], p.ra[1] - q * .18, p.ra[2] - r * .15]; p.lf = [p.lf[0], p.lf[1], p.lf[2] + r * .16]; p.rf = [p.rf[0], p.rf[1], p.rf[2] - r * .16]; }
    b.pose = k < 1 ? pmix(b.from, want, k) : want;
    if (b.speed > .12 && !['down', 'dead', 'held', 'stunned', 'rising'].includes(s)) { const c = cos(b.yaw), n = sin(b.yaw), mx = (b.moveX || 0) * c - (b.moveZ || 0) * n, mz = (b.moveX || 0) * n + (b.moveZ || 0) * c, w = walk(p, b.type, b.ph, b.speed, mx, mz), old = b.ph; b.ph = (b.ph + w.rate * dt) % 1; p = w.p; if (dt && (floor(old * 2) !== floor(b.ph * 2)) && b.speed > .5) snd(TYPES[b.type].step, b, { g: min(1, .4 + b.speed / 6), wet: .12 }); }
    apply(b.body.bones, b.type, p);
    const d = b.held0, holding = b.atk === 'disc' && (s === 'wind' && b.t > .12 || s === 'strike' && !b.landed); d.g.visible = holding; if (holding) { const hand = b.body.bones[6]; d.g.position.copy(hv.set(0, -.40, .02).applyQuaternion(hand.quaternion)).add(hand.position); d.spin.rotation.y += dt * (6 + 30 * b.t); d.spin.rotation.z = .5; d.g.scale.setScalar(ss(.12, .35, b.t)); }
    const u = b.body.u; let col = eye[0], pw = eye[1]; if (s === 'wind') pw *= .55 + .45 * ss(0, A.wind, b.t) + .3 * (sin(b.t * (14 + b.t * 22)) > 0 ? ss(.1, .4, b.t) : 0); if (s === 'stunned') pw *= sin(api.time * 31) + sin(api.time * 13) > .3 ? 1 : .12; if (s === 'dead') pw *= max(0, 1 - b.t / .9) * (.5 + .5 * sin(b.t * 55)); if (s === 'alert') pw *= 1 + .5 * sin(b.t * 24);
    u.uEye.value.setHex(col); u.uPow.value = pw; u.uFlash.value = b.flash; u.uDead.value = s === 'dead' ? ss(0, 1, b.t) : 0; u.uGround.value = b.base; };
  const transform = (b, dt) => { const s = b.state, fallen = s === 'down' || s === 'dead', rising = s === 'rising';
    yq.setFromAxisAngle(UP, b.yaw); const want = fallen ? 1.50 : rising ? 1.50 * (1 - ss(0, .7, b.t)) : 0; b.lift = fallen ? min(1.50, (b.lift || 0) + dt * (2.2 + (b.lift || 0) * 7)) : want;
    axis.crossVectors(UP, b.fallDir).normalize(); fq.setFromAxisAngle(axis, b.lift || 0); b.o.quaternion.copy(fq).multiply(yq); b.tilt.position.set(0, 0, 0); b.tilt.quaternion.copy(qI);
    const sink = s === 'dead' ? ss(1.3, 2.2, b.t) : 0; b.o.position.set(b.p.x, b.base + b.p.y + sin(b.lift || 0) * (b.type === 'crusher' ? .24 : .15) - sink * .45, b.p.z); b.o.scale.setScalar(1 - sink * .35); };
  const warning = (b) => { const A = b.atk && ATTACKS[b.atk], w = b.warn, on = A && A.heavy && (b.state === 'wind' || b.state === 'strike' && b.t < A.act + .05); w.g.visible = !!on; if (!on) return; const k = b.state === 'wind' ? cl(b.t / A.wind) : 1, c = A.center || .7, r = A.radius || A.reach * .8; w.g.position.set(b.p.x + sin(b.yaw) * c, b.base + .025, b.p.z + cos(b.yaw) * c); w.edge.scale.setScalar(r); w.fill.scale.setScalar(r * max(.05, k)); w.edge.material.opacity = .16 + .3 * k; w.fill.material.opacity = .05 + .12 * k; };

  const step = (dt, h, time) => { api.time = time; if (time < api.lastStart) api.lastStart = 0; api.heroStep?.(dt); let alive = 0;
    for (const b of api.bots) {
      // parked by a test (down < 0): leave it alone
      if (b.down < 0) { b.o.visible = false; b.warn.g.visible = false; b.state = 'parked'; continue; }
      b.flash *= exp(-dt * 9);
      if (b.state === 'gone') continue; alive++;
      if (b.broken) { b.body.u.uPow.value = (1 - ss(.2, 1.4, b.down)) * (.6 + .4 * sin(b.down * 60)); b.body.u.uFlash.value = b.flash * .6; pieces(b, dt, h); b.warn.g.visible = false; continue; }
      if (b.held) { if (b.state !== 'held') { go(b, 'held', .15); b.atk = null; b.speed = 0; } pose(b, dt); b.tilt.position.set(0, LOCK.neck - POSES[b.type].held.hip - (b.type === 'crusher' ? .80 : .67), 0); b.warn.g.visible = false; continue; }
      if (b.state === 'held') go(b, 'ring', .2);
      // thrown about: velocity, gravity and the ground
      b.p.addScaledVector(b.v, dt); const f = exp(-dt * (b.down ? 1.6 : 4.5)); b.v.x *= f; b.v.z *= f; if (b.p.y > 0 || b.v.y > 0) b.v.y -= 14 * dt; if (b.p.y < 0) { if (b.v.y < -2) { api.onFall?.(b, -b.v.y); snd('f_down', b, { g: min(1, -b.v.y / 6), wet: .25 }); api.ctx?.puff?.(b.p.x, b.p.z, 14, 1.4, .16); } b.p.y = 0; b.v.y = b.v.y < -2.5 ? -b.v.y * .25 : 0; }
      think(b, dt, h); if (b.state === 'gone') continue;
      // room for him and for each other
      if (!b.down) { const sep = TYPES[b.type].sep, d = hypot(h.x - b.p.x, h.z - b.p.z); if (d < sep && h.base + h.y - b.base < 1.2 && h.base + h.y - b.base > -1 && h.mode !== 'special') { const k = (sep - d) / (d || 1); b.p.x -= (h.x - b.p.x) * k; b.p.z -= (h.z - b.p.z) * k; }
        for (const c of api.bots) if (c !== b && !c.down && c.state !== 'gone') { const x = b.p.x - c.p.x, z = b.p.z - c.p.z, e = hypot(x, z) || 1, m = (SPECR(b) + SPECR(c)) * 1.25; if (e < m) { b.p.x += x / e * (m - e) * .5; b.p.z += z / e * (m - e) * .5; } } }
      if (api.ctx?.city && (b.state === 'down' || b.state === 'dead')) for (const L of [.8, 1.5]) { const x = b.p.x + b.fallDir.x * L, z = b.p.z + b.fallDir.z * L, q = api.ctx.city.solve(x, z, .25, b.base, b.base + .6), k = 1 - exp(-dt * 14); b.p.x += (q.x - x) * k; b.p.z += (q.z - z) * k; }
      settle(b, SPECR(b)); if (api.ctx?.city) b.base = api.ctx.city.floor(b.p.x, b.p.z, b.base + .1);
      transform(b, dt); pose(b, dt); warning(b); }
    flyDiscs(dt, h);
    // the next group, a little later and somewhere sensible
    if (!alive && api.auto && api.bots.every(b => b.state === 'gone')) { api.wait += dt; if (api.wait > 7) { api.wait = 0; api.group++; api.arrive(h, GROUPS[api.group % GROUPS.length]); } }
  };
  api.ai = true; api.time = 0;
  Object.assign(api, { place, hit, shatter, step, setType, revive, park, pose, transform, knockDown, startAttack });
  api.bots.forEach(b => { setType(b, GROUPS[0][b.i]); b.hp = TYPES[b.type].hp; });
  return api;
}

// ---- the hero's side: health, being hit, falling, getting up, and the dodge
export function init(ctx) {
  const { st, crew, go, snd, P, pose, blend, custom, H } = ctx, C = { health: 100, last: -9, invuln: 0, dodge: null, slow: null, cool: 0, dir: [0, 1], taken: 0, perfects: 0, deaths: 0, god: false }; crew.ctx = ctx; st.foePower = 0;
  const css = document.createElement('style'); css.textContent = '#foehp{position:fixed;right:28px;top:76px;width:148px;height:6px;border-radius:4px;background:#0c1e2ab0;border:1px solid #ffffff22;overflow:hidden;pointer-events:none;transition:opacity .6s;opacity:0}#foehp i{position:absolute;inset:0;transform-origin:left;background:linear-gradient(90deg,#1090ff,#7fffe6);transition:transform .15s}#foehp.low i{background:linear-gradient(90deg,#c23b22,#ff8a4c)}#foenote{position:fixed;right:28px;top:90px;font-size:13px;font-weight:600;color:var(--mint,#7fffe6);pointer-events:none;opacity:0;transition:opacity .25s}#foefade{position:fixed;inset:0;background:#05080c;pointer-events:none;opacity:0;z-index:1}@media (prefers-reduced-motion:reduce){#foehp,#foehp i,#foenote{transition:none}}'; document.head.append(css);
  const bar = document.createElement('div'), fill = document.createElement('i'), note = document.createElement('div'), fade = document.createElement('div'); bar.id = 'foehp'; bar.setAttribute('role', 'meter'); bar.setAttribute('aria-label', 'Health'); bar.setAttribute('aria-valuemin', 0); bar.setAttribute('aria-valuemax', 100); note.id = 'foenote'; note.setAttribute('aria-live', 'polite'); fade.id = 'foefade'; bar.append(fill); document.body.append(bar, note, fade);
  let noteT = 0; const say = t => { note.textContent = t; noteT = 1.4; };
  const GROUNDED = ['ground', 'crouch', 'fight', 'knee'];
  const leave = () => { st.an = 0; st.roll = 0; st.c = .98; if (st.y > .05) { st.vy = 0; st.dbl = st.heavy = false; st.flip = 0; st.airT = 0; go('air', .15); } else { st.y = 0; go('ground', .18); } };
  const endSlow = () => { if (C.slow) { st.slow = C.slow.was; C.slow = null; } };
  const reset = () => { endSlow(); Object.assign(C, { health: 100, last: -9, invuln: 0, dodge: null, cool: 0 }); st.foePower = 0; st.an = st.roll = 0; fade.style.opacity = 0; crew.lastStart = 0; crew.wait = 0; crew.log.length = 0; crew.ai = true; crew.auto = true; for (const b of crew.bots) b.frozen = false; };

  // ---- dodge
  const inp = { wx: 0, wz: 0, il: 0 };
  const dodge = () => { if (C.cool > 0 || st.riding || !(GROUNDED.includes(st.mode) || st.mode === 'hurt' && st.t > .22) || st.mode === 'knee' && st.t < .25) return false;
    let dx, dz, hop = false; if (inp.il > .2) { dx = inp.wx; dz = inp.wz; const l = hypot(dx, dz) || 1; dx /= l; dz /= l; } else { dx = -sin(st.yaw); dz = -cos(st.yaw); hop = true; }
    // what would have reached him if he had stood still
    C.dodge = { dx, dz, hop, x: st.x, z: st.z, t: 0, used: false }; if (!hop) st.yaw = atan2(dx, dz); st.cr = 1; st.queue = null; C.cool = .62; st.y = 0; st.an = st.roll = 0; go('dodge', .07); snd('f_dodge', { wet: .15 }); ctx.puff?.(st.x, st.z, 8, 1, .13); return true; };
  const tuck = pose({ h: .60, pp: .55, sp: .75, np: .45, fx: .12, Lfz: .16, Rfz: .02, fl: .10, ux: .25, uy: -.7, uz: .7, lx: -.2, ly: -.1, lz: 1, c: 1 });
  const hopP = pose({ h: .86, pp: -.08, sp: .22, np: -.1, fx: .20, Lfz: .24, Rfz: -.20, ux: .55, uy: -.5, uz: .55, lx: -.2, ly: .5, lz: .8, c: 1 });
  custom.dodge = { free: true, step: () => { const D = C.dodge; if (!D) { leave(); return st.cur; } const t = st.t, v = (D.hop ? 7 : 8.6) * (1 - .75 * ss(.20, .42, t)); st.vx = D.dx * v; st.vz = D.dz * v; D.t = t;
    if (D.hop) { st.y = .28 * sin(PI * cl(t / .34)); st.an = -.16 * sin(PI * cl(t / .4)); } else { const u = ss(0, .38, t); st.an = TAU * u; st.c = .56; st.y = .10 * sin(PI * u); }
    if (t > .42) { st.vx *= .3; st.vz *= .3; st.y = 0; leave(); C.dodge = null; return P.stand; } return D.hop ? hopP : blend(tuck, hopP, ss(.30, .42, t)); } };

  // ---- being struck
  const react = (heavy, fx, fz) => { const front = fx * sin(st.yaw) + fz * cos(st.yaw), side = fx * cos(st.yaw) - fz * sin(st.yaw); C.react = { t: 0, back: front <= .2, side, fx, fz, heavy, air: st.y > .25, vy: heavy ? 2.6 : 1.2 }; st.queue = null; st.big = false; st.an = st.roll = 0; st.combo = 0; st.comboT = 0; if (heavy) st.yaw = atan2(C.react.back ? -fx : fx, C.react.back ? -fz : fz); const v = heavy ? 5.2 : 2.6; st.vx = fx * v; st.vz = fz * v; go(heavy ? 'floored' : 'hurt', heavy ? .09 : .05); };
  crew.strikeHero = (A, inside, fx, fz, b) => { if (st.mode === 'out' || st.mode === 'floored' || st.mode === 'special') return 'miss'; if (st.riding && H.v > 3.5) return 'miss';
    const D = C.dodge;
    if (st.mode === 'dodge' && D && st.t < .36) { const was = A.ranged || (A.radius ? hypot(D.x - b.p.x - sin(b.yaw) * A.center, D.z - b.p.z - cos(b.yaw) * A.center) < A.radius + .35 : hypot(D.x - b.p.x, D.z - b.p.z) < A.reach + .35); if (!was) return 'miss'; if (!D.used && st.t < .34) { D.used = true; C.perfects++; st.foePower = 4; C.slow ||= { was: st.slow, t: .12 }; st.slow = true; say('Perfect dodge'); snd('f_perfect', { wet: .5, tuned: 1 }); ctx.burst(V(st.x, st.base + 1.2, st.z), 16, 3); } return 'dodged'; }
    if (!inside || C.invuln > 0) return 'miss';
    C.invuln = A.heavy ? .5 : .35; C.last = st.time; C.taken += A.dmg; if (!C.god) C.health = max(0, C.health - A.dmg); snd('f_hurt', { wet: .15, rate: A.heavy ? .8 : 1 }); if (A.heavy) snd('thud', { wet: .25 }); st.shake = max(st.shake, A.heavy ? 1 : .45); st.stop = A.heavy ? .08 : .045; ctx.burst(V(st.x - fx * .2, st.base + st.y + 1.25, st.z - fz * .2), A.heavy ? 26 : 10, A.heavy ? 5 : 3);
    endSlow();
    if (C.health <= 0) { C.deaths++; react(true, fx, fz); C.react.die = true; go('out', .12); snd('f_heart', { wet: .4, delay: .25 }); }
    else if (st.riding) st.combo = 0;
    else if (A.heavy && (GROUNDED.includes(st.mode) || ['air', 'hurt', 'dodge'].includes(st.mode))) react(true, fx, fz);
    else if (GROUNDED.includes(st.mode) || ['air', 'hurt', 'dodge'].includes(st.mode)) react(false, fx, fz);
    return 'hit'; };
  const flinchB = pose({ h: .90, hz: -.06, pp: -.22, sp: -.28, np: -.30, fx: .17, Lfz: .12, Rfz: -.30, ux: .75, uy: -.35, uz: .1, lx: .2, ly: .1, lz: .9, c: .6 });
  const flinchF = pose({ h: .86, hz: .08, pp: .28, sp: .42, np: .20, fx: .17, Lfz: .28, Rfz: -.10, ux: .60, uy: -.55, uz: -.35, lx: .2, ly: -.5, lz: .6, c: .6 });
  custom.hurt = { free: true, step: dt => { const R = C.react; if (!R) { leave(); return st.cur; } const k = exp(-dt * 8); st.vx *= k; st.vz *= k; if (st.y > 0) { st.vy -= 18 * dt; st.y = max(0, st.y + st.vy * dt); } const p = R.back ? flinchB : flinchF; st.roll = -R.side * .16 * (1 - ss(.1, .34, st.t)); if (st.t > .36) { leave(); return guardPose(); } return { ...p, sy: R.side * .5, sr: -R.side * .22 }; } };
  const guardPose = () => ctx.guard;
  const flat = pose({ h: .985, pp: -.05, sp: -.10, np: .2, fx: .22, Lfz: .12, Rfz: -.06, Lfl: .10, fp: .5, ux: .9, uy: -.2, uz: -.15, lx: .7, ly: .5, lz: .2, c: .2 });
  const prone = pose({ h: .985, pp: .05, sp: -.12, np: -.45, fx: .18, fp: .9, ux: .5, uy: .6, uz: .4, lx: -.2, ly: .4, lz: .8, c: .2 });
  const sit = pose({ h: .50, pp: .25, sp: .55, np: -.2, fx: .20, Lfz: .42, Rfz: -.16, Rfp: .8, ux: .45, uy: -.85, uz: .25, lx: .1, ly: -.7, lz: .7, c: .8 });
  const knees = pose({ h: .56, pp: .10, sp: .45, np: .55, fx: .15, Lfz: -.30, Rfz: -.34, Lfl: .08, Rfl: .08, fp: 1.1, ux: .3, uy: -1, uz: .05, lx: .1, ly: -1, lz: .2, c: .3 });
  const tumble = (R, dt) => { const k = exp(-dt * (R.t < .5 ? 2.6 : 9)); st.vx *= k; st.vz *= k; };
  custom.floored = { free: true, step: dt => { const R = C.react; if (!R) { leave(); return st.cur; } R.t += dt; tumble(R, dt); const sgn = R.back ? -1 : 1, up = R.air ? 0 : 0; st.c = 0; st.roll = 0;
    if (R.air) { R.vy -= 16 * dt; st.y += R.vy * dt; if (st.y <= .12) { st.y = .12; R.air = false; snd('f_down', { wet: .2 }); } }
    const t = R.t, fall = ss(0, .42, t) ** 1.4, rise = ss(1.05, 1.55, t); st.an = sgn * 1.47 * fall * (1 - rise); if (!R.air) st.y = .13 * fall * (1 - rise) + .12 * sin(PI * cl(t / .42));
    if (t > .40 && !R.thud) { R.thud = true; snd('land', { g: 1.2 }); ctx.puff?.(st.x + R.fx * .5, st.z + R.fz * .5, 26, 1.8, .18); st.shake = max(st.shake, .5); }
    if (ctx.city && t < 1.1) for (const L of [.6, 1.25, 1.9]) { const x = st.x + R.fx * L * fall, z = st.z + R.fz * L * fall, q = ctx.city.solve(x, z, .32, st.base, st.base + .6), k = 1 - exp(-dt * 14); st.x += (q.x - x) * k; st.z += (q.z - z) * k; }
    if (t > 1.72) { st.y = 0; C.invuln = 1.0; leave(); C.react = null; return guardPose(); }
    const low = R.back ? flat : prone; return t < .45 ? blend(R.back ? flinchB : flinchF, low, ss(.05, .45, t)) : t < 1.05 ? low : t < 1.45 ? blend(low, sit, ss(1.05, 1.35, t)) : blend(sit, guardPose(), ss(1.45, 1.72, t)); } };
  // on zero health: to his knees, down, a short dark, and back on his feet somewhere quiet nearby
  const safeSpot = () => { let best = null, bs = -1e9; for (let i = 0; i < 80; i++) { const a = i * 2.4, r = 5 + (i % 9), x = st.x + sin(a) * r, z = st.z + cos(a) * r; if (ctx.city) { const base = ctx.city.floor(x, z, .2), q = ctx.city.solve(x, z, .7, base, base + 1.8); if (hypot(q.x - x, q.z - z) > .02 || base > .2 || (ctx.city.town ? /^(river|yard)$/.test(ctx.city.surface(x, z)) : abs(x) > 9.2 && abs(z - 43) > 6.5)) continue; } const near = min(99, ...crew.bots.filter(b => !b.down).map(b => hypot(b.p.x - x, b.p.z - z))), s = min(near, 12) - r * .4; if (s > bs) { bs = s; best = [x, z]; } } return best || [st.x, st.z]; };
  custom.out = { free: true, step: dt => { const R = C.react || (C.react = { t: 0, fx: 0, fz: 1 }); R.t += dt; const t = R.t; const k = exp(-dt * 6); st.vx *= k; st.vz *= k; st.roll = 0; if (st.y > 0 && !R.moved) { st.vy -= 16 * dt; st.y = max(0, st.y + st.vy * dt); }
    if (t < 2.45) { st.c = 0; const f = ss(.75, 1.45, t) ** 1.5; st.an = (R.back ? -1 : 1) * 1.47 * f; if (f > 0) st.y = .13 * f; if (ctx.city && t < 2.3) for (const L of [.6, 1.25, 1.9]) { const x = st.x + R.fx * L * f, z = st.z + R.fz * L * f, q = ctx.city.solve(x, z, .32, st.base, st.base + .6), k = 1 - exp(-dt * 14); st.x += (q.x - x) * k; st.z += (q.z - z) * k; } if (t > 1.4 && !R.thud) { R.thud = true; snd('land', { g: 1.1 }); ctx.puff?.(st.x, st.z, 20, 1.4, .18); } }
    fade.style.opacity = ss(1.9, 2.45, t) * (1 - ss(2.8, 3.5, t));
    if (t >= 2.6 && !R.moved) { R.moved = true; const [x, z] = safeSpot(); st.x = x; st.z = z; st.y = 0; st.an = 0; st.vx = st.vz = st.vy = 0; if (ctx.city) st.base = ctx.city.floor(x, z, .2); st.off = 0; C.health = 100; st.foePower = 0; for (const d of crew.discs) { d.live = false; d.g.visible = false; }
      // the machines lose him for a while: they go back to standing about, further off
      for (const b of crew.bots) { if (b.down || b.broken) continue; if (hypot(b.p.x - x, b.p.z - z) < 14) { const q = crew.spot({ x, z }, 15, 22, crew.bots.map(o => o.p)); b.p.set(q.x, 0, q.z); } crew.revive(b, b.type); b.cool = 3; } if (ctx.view) { ctx.view.x = x; ctx.view.z = z; } st.cr = 1; }
    if (t > 3.55) { C.invuln = 2; leave(); C.react = null; fade.style.opacity = 0; return P.stand; }
    if (t >= 2.6) return P.stand; return t < .45 ? blend(R.back ? flinchB : flinchF, knees, ss(.1, .45, t)) : blend(knees, R.back ? flat : prone, ss(.8, 1.4, t)); } };

  // ---- each step, real time
  crew.heroStep = dt => { C.invuln = max(0, C.invuln - dt); C.cool = max(0, C.cool - dt); st.foePower = max(0, (st.foePower || 0) - dt); noteT = max(0, noteT - dt);
    if (C.slow) { C.slow.t -= dt; if (C.slow.t <= 0) endSlow(); }
    if (C.health < 100 && st.mode !== 'out' && st.time - C.last > 3.5) C.health = min(100, C.health + 24 * dt);
    if (!['dodge', 'hurt', 'floored', 'out'].includes(st.mode)) C.dodge = null; };
  const hud = () => { fill.style.transform = `scaleX(${C.health / 100})`; bar.style.opacity = C.health < 99.5 ? 1 : 0; bar.classList.toggle('low', C.health < 35); bar.setAttribute('aria-valuenow', Math.round(C.health)); note.style.opacity = noteT > 0 ? 1 : 0; };
  ctx.button('dodge', 'L', 'Dodge', down => down && dodge());
  const mod = { C, dodge, reset, step: (dt, i) => Object.assign(inp, i), draw: hud, key: (code, down) => { if (code === 'KeyL' && down) { dodge(); return true; } return false; }, blur: endSlow };
  mod.tests = makeTests(ctx, mod);
  return mod;
}
