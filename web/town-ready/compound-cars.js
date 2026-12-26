// The residents' cars: some stand on the villa drives, three come in from newc through the gate, wait for the arm, go round the ring
// to a villa, stay, and leave again. A small path follower of our own (cars-sim is not touched).
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './newcairo-geo.js';
import { Y, ringAt, E } from './compound-kit.js';

const PAINT = [0x0b0c0e, 0xdcdddc, 0x50545a, 0x0e1c40, 0x44090f, 0x9a9da2];
// where a villa's drive is: the same dice as newcairo-compound.js (the first throw mirrors the house)
function drive(cx, cz, nz, seed, type) { const m = rng(seed)() < .5 ? -1 : 1, u = (type === 1 ? 4.1 : 4.3) * m, t = [nz, 0], w = 6.9; return { x: cx + t[0] * u, z: cz + nz * w, yaw: nz > 0 ? Math.PI : 0 }; }   // nose to the house
function drives() { const out = []; let i = 0; for (const x of [214, 232, 250, 268, 286]) { for (const [z, nz, seed, type] of [[-50.5, -1, 101 + i * 74, i % 3], [-145.5, 1, 138 + i * 74, (i + 1) % 3]]) if (type) out.push({ ...drive(x, z, nz, seed, type), vx: x, south: nz < 0 }); i++; } return out; }

const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .25 });
// a model baked down to four surfaces (paint, glass, what is textured from the model's own picture, and the plain lamps and
// plate in vertex colours), and its wheel to one
function bake(root) {
  const lists = { paint: [], glass: [], tex: [], rest: [] }, mats = {}; root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; const m = o.material, k = m.name === 'paint' ? 'paint' : m.name === 'glass' ? 'glass' : m.map ? 'tex' : 'rest'; mats[k] ||= m;
    let src = o.geometry.clone(); if (src.index) src = src.toNonIndexed(); const g = new THREE.BufferGeometry(), n = src.attributes.position.count;
    const copy = (name, size) => { const a = src.attributes[name], out = new Float32Array(n * size); for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) out[i * size + j] = a ? a.getComponent(i, j) : 1; g.setAttribute(name, new THREE.BufferAttribute(out, size)); };
    copy('position', 3); copy('normal', 3); if (k === 'paint' || k === 'tex') { copy('uv', 2); copy('color', src.attributes.color?.itemSize || 3); } g.applyMatrix4(o.matrixWorld);
    if (k === 'rest') { const c = new THREE.Color(m.name === 'plate' ? 0xd8dad4 : m.color.getHex()), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    lists[k].push(g); });
  const out = {}; for (const k in lists) if (lists[k].length) out[k] = { geo: mergeGeometries(lists[k]), mat: k === 'rest' ? bodyMat : mats[k] };
  return out;
}
async function loadModel(n) {
  const L = new GLTFLoader(), info = await fetch(`/web/city/models/${n}.json`).then(r => r.json()), out = { info };
  for (const [key, suffix] of [['near', ''], ['far', '-far']]) { const s = (await L.loadAsync(`/web/city/models/${n}${suffix}.glb`)).scene; s.updateMatrixWorld(true); const wheel = s.getObjectByName('wheel'); wheel.removeFromParent(); wheel.position.set(0, 0, 0);
    out[key] = { body: bake(s), wheel: bake(wheel).tex }; }
  return out;
}

export async function makeCars(group, solid, gate, ctx, people) {
  const M = await Promise.all(['suv', 'exec', 'crossover', 'coupe'].map(loadModel)), all = drives();
  const paints = new Map(), paintMat = (src, hex) => { let m = paints.get(hex); if (!m) { m = src.clone(); m.color.setHex(hex); paints.set(hex, m); } return m; };
  // the moving cars have glass he can see through, so that there is somebody at the wheel
  let seeThrough = null; const clear = src => seeThrough || (seeThrough = Object.assign(src.clone(), { transparent: true, opacity: .42, depthWrite: false }));
  const car = (mi, paint, open) => { const { info, near, far } = M[mi], g = new THREE.Group(), wheels = [], lods = [];
    for (const [L, src] of [[0, near], [1, far]]) { const lod = new THREE.Group(); lod.visible = L === 1; g.add(lod); lods.push(lod);
      for (const k in src.body) { const b = src.body[k], m = new THREE.Mesh(b.geo, k === 'paint' ? paintMat(b.mat, paint) : k === 'glass' && open && !L ? clear(b.mat) : b.mat); m.castShadow = k === 'paint'; m.receiveShadow = true; m.userData.kind = k; lod.add(m); }
      for (const w of info.wheels) { const piv = new THREE.Group(), t = new THREE.Group(), c = new THREE.Mesh(src.wheel.geo, src.wheel.mat); piv.position.set(w.x, w.y, w.z); t.rotation.y = w.x < 0 ? Math.PI : 0; t.add(c); piv.add(t); lod.add(piv); wheels.push({ p: piv, c, w }); } }
    return { g, wheels, lods, info, hx: info.width / 2, hz: info.length / 2 }; };
  // ---- parked: the light models, all of them merged: one mesh per paint, one for glass, one for the rest
  const taken = new Set(), movers = [], free = all.filter(d => d.vx >= 232 && d.vx <= 268);
  const homes = free.slice(0, 3); for (const h of homes) taken.add(h);
  const parked = all.filter(d => !taken.has(d)).map((d, i) => ({ ...d, mi: (i * 3 + 1) % 4, paint: PAINT[(i * 5 + 2) % 6] }));
  parked.push({ x: 295, z: -52, yaw: -Math.PI / 2, mi: 3, paint: PAINT[4] });
  const buckets = new Map();
  for (const p of parked) { const c = car(p.mi, p.paint); c.g.position.set(p.x, Y, p.z); c.g.rotation.y = p.yaw; c.g.updateMatrixWorld(true); solid.add(p.x, p.z, c.hx, c.hz, Y, Y + 1.5, p.yaw);
    c.lods[1].traverse(o => { if (!o.isMesh) return; let geo = o.geometry.clone().applyMatrix4(o.matrixWorld); const key = o.material.uuid; (buckets.get(key) || buckets.set(key, { mat: o.material, list: [], cast: o.userData.kind === 'paint' }).get(key)).list.push(geo); }); }
  for (const b of buckets.values()) { const g = mergeGeometries(b.list); if (!g) continue; const m = new THREE.Mesh(g, b.mat); m.name = 'compound-parked'; m.castShadow = b.cast; m.receiveShadow = true; group.add(m); }
  // a soft patch of shade under every car, so that it stands on the ground
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const cg = cv.getContext('2d'); cg.filter = 'blur(7px)'; cg.fillStyle = 'rgba(0,0,0,.62)'; cg.fillRect(12, 14, 40, 100);
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), parked.length + 3); blobs.name = 'compound-car-shade'; blobs.frustumCulled = false; group.add(blobs);
  const bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), shade = (i, x, z, yaw, w, l, on = true) => { bm.compose(new THREE.Vector3(x, Y + .006, z), bq.setFromAxisAngle(up, yaw), new THREE.Vector3(on ? w * 1.45 : 0, 1, on ? l * 1.28 : 0)); blobs.setMatrixAt(i, bm); blobs.instanceMatrix.needsUpdate = true; };
  parked.forEach((p, i) => { const inf = M[p.mi].info; shade(i, p.x, p.z, p.yaw, inf.width, inf.length); });
  // ---- movers
  const ENTER = -96.3, LEAVE = -87.7;
  const route = (h, i) => {
    // from newc through the entry lane to the ring, round it, and straight up the drive
    const a = Math.acos((h.x - E.x) / (E.rx - 1.6)) * (h.south ? 1 : -1), arc = (a0, a1) => Array.from({ length: 25 }, (_, k) => ringAt(a0 + (a1 - a0) * k / 24, -1.6));
    const turnIn = [h.x, ringAt(a, -1.6)[1] + (h.south ? 1.6 : -1.6)];
    const inbound = [[318.1, -128], [318.1, -101], [316.6, -97.2], [313.5, ENTER], [309, ENTER], [298, ENTER], [291.5, -96.5], ...arc(h.south ? .08 : -.05, a), turnIn, [h.x, h.z]];
    const back = [[h.x, h.z], turnIn, ...arc(a, h.south ? .14 : -.12), [291.5, -89.5], [298, LEAVE], [309, LEAVE], [313.4, LEAVE], [316.8, -86.8], [318.1, -84.2], [318.1, -79], [318.1, -46]];   // into the near lane, whose cars drive towards +z
    return { inbound, back: back };
  };
  homes.forEach((h, i) => { const c = car([0, 1, 2][i], PAINT[[0, 3, 1][i]], true); c.g.name = 'compound-car'; group.add(c.g); const box = solid.add(0, 0, c.hx, c.hz, Y, Y + 1.5);
    movers.push({ ...c, box, h, r: route(h, i), path: null, at: 0, s: 0, v: 0, x: 0, z: 0, yaw: 0, state: 'home', t: [9, 45, 80][i], steer: 0, roll: 0, gear: 1 }); });
  const place = m => { shade(parked.length + movers.indexOf(m), m.x, m.z, m.yaw, m.info.width, m.info.length); m.g.position.set(m.x, Y, m.z); m.g.rotation.y = m.yaw; m.box.x = m.x; m.box.z = m.z; m.box.yaw = m.yaw; };
  for (const m of movers) { m.x = m.h.x; m.z = m.h.z; m.yaw = m.h.yaw; place(m); }
  const seen = (x, z, hero) => { const d = Math.hypot(x - hero.x, z - hero.z); return d < 90 && people.inView(x, z, 3); };
  const start = (m, path, reverse) => { m.path = path; m.at = 1; m.v = 0; m.reverse = reverse; };
  // is anything just ahead of him: the hero, a person of the compound, another car, the city's traffic
  // another car ahead, by its whole length and width as seen along the way this one is going: centres alone let them sink into each other
  const nearCar = (m, o, dx, dz) => { const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), ex = o.x - m.x, ez = o.z - m.z, f = ex * dx + ez * dz, side = Math.abs(ex * dz - ez * dx), along = Math.min(1, Math.abs(sn * dx + cs * dz)), rf = along * o.hz + (1 - along) * o.hx + (along < .9 ? o.hx * .5 : 0), rs = along * o.hx + Math.sqrt(1 - along * along) * o.hz;
    return f > 0 && f - rf < m.hz + 1.3 + m.v * .9 + m.v * m.v / 12 && side < m.hx + rs + .15; };
  // one resident's car at a time drives inside the walls, the others wait at home: the ring lane serves both directions
  const busy = m => movers.some(o => o !== m && (o.state === 'coming' || o.state === 'leaving' && o.x < 314));
  const blockedAhead = (m, dx, dz, hero) => { const near = o => nearCar(m, o, dx, dz); const chk = (x, z, r) => { const ex = x - m.x, ez = z - m.z, f = ex * dx + ez * dz, side = Math.abs(ex * dz - ez * dx); return f > m.hz * .5 && f < m.hz + 1.2 + m.v * .9 + r && side < m.hx + r; };
    if (Math.abs(hero.y) < 2 && chk(hero.x, hero.z, .45)) return true; for (const p of people.list) if (p.vis && !p.car && p.post !== 'cart' && chk(p.x, p.z, .35)) return true;
    const k = people.cart; if (k && near({ x: k.x, z: k.z, yaw: k.yaw, hx: .65, hz: 1.2 })) return true;
    for (const o of movers) if (o !== m && o.state !== 'away' && near(o)) return true;
    const dyn = ctx.city.parts.cars?.dynamic || []; for (const o of dyn) { if (!o.h || Math.abs(o.x - m.x) > 16 || Math.abs(o.z - m.z) > 16) continue; if (m.x > 314.8 && !o.vx && !o.vz && Math.abs(o.x - 318.1) > 1.8 && Math.abs(o.x - 318.1) < 2.6) continue; if (!(m.ghost > 0 && o.z < m.z - 1) && near(o)) return 'traffic'; }
    // out of the gate he joins the near lane: only into a gap
    if (m.state === 'leaving' && m.x > 311 && m.x < 314.2) {
      for (const o of dyn) if (o.h && Math.abs(o.x - 318.1) < 1.6 && Math.abs(o.y || 0) < 2.5 && o.z > -118 && o.z < -76 && (o.vz > .6 || o.z > -94)) return 'traffic'; }
    return false; };
  // what the city's traffic sees of a resident's car on the road: three rounds, moving
  const points = [], tell = () => { const O = ctx.city.parts.cars?.obstacles; if (!O) return; let n = 0;
    for (const m of movers) if (m.state !== 'away' && m.state !== 'home' && m.x > 312) for (const k of [-1, 0, 1]) { const p = points[n] ||= { y: 0, r: 1 }, sn = Math.sin(m.yaw), cs = Math.cos(m.yaw), l = k * (m.hz - .95); p.x = m.x + sn * l; p.z = m.z + cs * l; p.vx = sn * m.v; p.vz = cs * m.v; p.r = m.hx; if (!p.in) { p.in = true; O.push(p); } n++; }
    for (; n < points.length; n++) points[n].x = points[n].z = 1e5; };
  const clearRoad = () => !(ctx.city.parts.cars?.dynamic || []).some(o => o.h && Math.abs(o.x - 318.1) < 1.6 && Math.abs(o.z + 128) < 14);
  function step(dt, hero) {
    tell();
    for (const m of movers) {
      m.t -= dt;
      { const near = Math.hypot(m.x - hero.x, m.z - hero.z) < 24; m.lods[0].visible = near; m.lods[1].visible = !near; }
      if (m.state === 'home') { if (m.t <= 0 && !busy(m)) { m.state = 'leaving'; m.phase = 'back'; start(m, m.r.back, true); } }
      else if (m.state === 'away') { if (m.t <= 0 && !busy(m) && !seen(318, -128, hero) && clearRoad()) { m.state = 'coming'; m.x = 318.1; m.z = -128; m.yaw = 0; m.g.visible = m.box.on = true; start(m, m.r.inbound, false); } continue; }
      if (!m.path) continue;
      const [tx, tz] = m.path[m.at], ex = tx - m.x, ez = tz - m.z, d = Math.hypot(ex, ez);
      // the first leg out of a drive is driven backwards
      const rev = m.reverse && m.at === 1, dx = d > 1e-4 ? ex / d : 0, dz = d > 1e-4 ? ez / d : 1;
      const arm = gate.arms[m.state === 'coming' ? 0 : 1], toGate = m.state === 'coming' ? m.x - 308.4 : 304.8 - m.x, atGate = Math.abs(m.z - (m.state === 'coming' ? ENTER : LEAVE)) < 1.5 && toGate > 0 && toGate < 7 + m.hz;
      let want = m.path.length - m.at < 3 && m.state === 'coming' || m.at < 3 && m.state === 'leaving' ? 1.6 : m.x > 311 ? 5 : 3.4;
      if (atGate) { if (!m.asked) { m.asked = true; m.wait = 1.6 + Math.random(); } m.wait -= dt; if (m.wait <= 0) arm.req = true; if (arm.k < .95) want = Math.min(want, Math.max(0, (toGate - m.hz - .4) * .8)); else want = 2.4; }
      else if (m.asked) { if (Math.abs(m.x - 306.6) < m.hz + 2.4) arm.req = true; else m.asked = false; }
      // he, a neighbour or a car in the way: stop, and wait for as long as it takes
      const why = blockedAhead(m, dx, dz, hero); if (why) want = 0;
      // he and a city car waiting for each other: after a while he goes on past one that is behind him in the lane (never into one ahead)
      m.ghost = Math.max(0, (m.ghost || 0) - dt); m.jam = why === 'traffic' && m.v < .05 && m.x > 314.8 && m.x < 317.5 ? (m.jam || 0) + dt : 0; if (m.jam > 10) { m.jam = 0; m.ghost = 5; } m.waited = m.v > 1.5 ? 0 : (m.waited || 0) + (want === 0 ? dt : 0);
      m.v += Math.max(-7 * dt, Math.min(1.6 * dt, want - m.v)); if (m.v < 0) m.v = 0;
      const go = Math.min(d, m.v * dt); m.x += dx * go; m.z += dz * go;
      const head = rev ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz); let dy = Math.atan2(Math.sin(head - m.yaw), Math.cos(head - m.yaw)); if (go > 1e-4) { const turn = Math.max(-1, Math.min(1, dy)) * Math.min(1, go * 1.1); m.yaw += turn; m.steer += (Math.max(-.5, Math.min(.5, dy)) - m.steer) * Math.min(1, dt * 6); }
      m.roll += go / .34 * (rev ? -1 : 1); for (const w of m.wheels) { if (w.w.z > 0) w.p.rotation.y = m.steer * (rev ? -1 : 1); w.c.rotation.x = m.roll * (w.w.x < 0 ? -1 : 1); }
      place(m);
      if (d - go < (m.at === m.path.length - 1 ? .08 : .9)) { m.at++; if (m.at >= m.path.length) { m.path = null; m.v = 0;
            if (m.state === 'coming') { m.state = 'home'; m.yaw = m.h.yaw; m.t = 50 + Math.random() * 60; place(m); }
            else { m.state = 'away'; m.t = 20 + Math.random() * 30; if (!seen(m.x, m.z, hero)) { m.g.visible = m.box.on = false; } else m.t = 6; m.g.visible = m.box.on = false; shade(parked.length + movers.indexOf(m), 0, 0, 0, 0, 0, false); } } }
    }
  }
  return { movers, step, parked };
}
