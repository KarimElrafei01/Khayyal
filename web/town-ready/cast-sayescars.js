// The few cars El Sayes looks after: the city's modern models (web/city/models), each on a path of its own along one parking row.
// A row's frame: u = metres along the road past the middle of the free place, w = metres out from the parking line towards the road's middle.
// All rows face +z, so x = row.x + w, z = row.z + u. Baking the model into a few surfaces is as compound-cars.js does it.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { LIVE } from './cars-net.js';
const { sin, cos, PI, max, min, abs, hypot, atan, atan2 } = Math;
const PAINT = [0x0b0c0e, 0xdcdddc, 0x50545a, 0x0e1c40, 0x44090f, 0x9a9da2];
const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .25 });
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
const loader = new GLTFLoader(), cache = {};
const loadModel = n => cache[n] ||= (async () => {
  const info = await fetch(`/web/city/models/${n}.json`).then(r => r.json()), out = { info, n };
  for (const [key, suffix] of [['near', ''], ['far', '-far']]) { const s = (await loader.loadAsync(`/web/city/models/${n}${suffix}.glb`)).scene; s.updateMatrixWorld(true); const wheel = s.getObjectByName('wheel'); wheel.removeFromParent(); wheel.position.set(0, 0, 0); out[key] = { body: bake(s), wheel: bake(wheel).tex }; }
  return out;
})();
export const loadModels = () => Promise.all(['suv', 'exec', 'crossover', 'coupe'].map(loadModel));

const paints = new Map(), paintMat = (src, hex) => { const k = src.uuid + hex; let m = paints.get(k); if (!m) { m = src.clone(); m.color.setHex(hex); paints.set(k, m); } return m; };
const lamp = new THREE.BoxGeometry(.16, .07, .03), amber = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, .85, .08) }), white = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.4) }), red = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .06, .03) });
let shadeMat = null;
function shadeTex() { if (shadeMat) return shadeMat; const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d'); g.filter = 'blur(7px)'; g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(12, 14, 40, 100); return shadeMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); }
function makeCar(M, paint) {
  const { info } = M, g = new THREE.Group(), wheels = [], lods = [];
  for (const [L, src] of [[0, M.near], [1, M.far]]) { const lod = new THREE.Group(); lod.visible = L === 0; g.add(lod); lods.push(lod);
    for (const k in src.body) { const b = src.body[k], m = new THREE.Mesh(b.geo, k === 'paint' ? paintMat(b.mat, paint) : b.mat); m.castShadow = k === 'paint' && L === 0; m.receiveShadow = true; lod.add(m); }
    for (const w of info.wheels) { const piv = new THREE.Group(), t = new THREE.Group(), c = new THREE.Mesh(src.wheel.geo, src.wheel.mat); piv.position.set(w.x, w.y, w.z); t.rotation.y = w.x < 0 ? PI : 0; t.add(c); piv.add(t); lod.add(piv); wheels.push({ p: piv, c, w }); } }
  const hx = info.width / 2, hz = info.length / 2, y = info.height * .52;
  const set = (mat, list) => list.map(([x, z]) => { const m = new THREE.Mesh(lamp, mat); m.position.set(x, y, z); m.visible = false; g.add(m); return m; });
  const lights = { right: set(amber, [[-hx + .2, hz - .06], [-hx + .2, -hz + .02]]), left: set(amber, [[hx - .2, hz - .06], [hx - .2, -hz + .02]]), back: set(white, [[hx - .45, -hz + .01], [-hx + .45, -hz + .01]]), brake: set(red, [[hx - .2, -hz + .015], [-hx + .2, -hz + .015]]) };
  for (const l of lights.brake) l.position.y = y + .1;
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(info.width * 1.45, info.length * 1.28).rotateX(-PI / 2), shadeTex()); shade.position.y = .012; g.add(shade);
  return { g, wheels, lods, info, hx, hz, lights };
}

/** do two boxes lying on the ground (centre, yaw, half width, half length) overlap */
export function touch(ax, az, ay, ahx, ahz, bx, bz, by, bhx, bhz) {
  const dx = bx - ax, dz = bz - az;
  for (const a of [ay, ay + PI / 2, by, by + PI / 2]) { const ux = sin(a), uz = cos(a), of = (yaw, hx, hz) => hz * abs(sin(yaw) * ux + cos(yaw) * uz) + hx * abs(cos(yaw) * ux - sin(yaw) * uz);
    if (abs(dx * ux + dz * uz) > of(ay, ahx, ahz) + of(by, bhx, bhz)) return false; }
  return true;
}
const sm = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };
/** one row's car. row = { x, z, w (width of the step out into the lane), lift (how far past the place it stops before reversing) } */
export function makeRowCar(ctx, group, row, models, rnd) {
  const { city } = ctx, points = [], box = { x: 1e5, z: 1e5, y: 0, yaw: 0, hx: 1, hz: 2.3, h: 0, vx: 0, vz: 0, type: 'saloon' };
  let car = null, clock = 0;
  const dyn = () => city.parts.cars?.dynamic, obst = () => city.parts.cars?.obstacles;
  const C = {
    state: 'none', u: 0, w: 0, v: 0, yaw: 0, x: 0, z: 0, held: null, blocked: false, get len() { return car ? car.info.length : 4.6; }, get wid() { return car ? car.info.width : 1.9; }, row,
    // w as a function of u: reversing in from (lift, W) to (0, 0); pulling out from (0, 0) to (7, W)
    wAt(u) { return C.state === 'out' ? row.w * sm((u + (row.back || .8)) / (row.out || 7)) : C.state === 'back' ? 0 : C.state === 'in' ? row.w : row.w * sm(u / row.lift); },
    make() { if (car) group.remove(car.g); car = makeCar(models[rnd() * models.length | 0], PAINT[rnd() * PAINT.length | 0]); group.add(car.g); box.hx = car.hx; box.hz = car.hz; box.h = car.info.height; const d = dyn(); if (d && !d.includes(box)) d.push(box); },
    /** where the car would be at u (in the state it is in) */
    pose(u) { const e = .25, w = C.wAt(u), slope = C.state === 'parked' || C.state === 'ready' ? 0 : (C.wAt(u + e) - C.wAt(u - e)) / (2 * e); return { x: row.x + w, z: row.z + u, yaw: atan(slope), w }; },
    /** the traffic's lane beside the place is empty: nothing standing in [near, far], nothing rolling towards it from `back` on */
    gap(near = -8.5, far = row.lift + 4.5, back = -32) {
      for (const b of dyn() || []) { if (b === box || !b.h || abs(b.y || 0) > 2) continue; const u = b.z - row.z, w = b.x - row.x; if (abs(w - row.w) > 2.2) continue;
        if (u + b.hz > near && u - b.hz < far) return false; if (hypot(b.vx || 0, b.vz || 0) > .6 && u > back && u < near && (b.vz || 0) > 0) return false; }
      return true; },
    park() { C.make(); C.state = 'parked'; C.u = 0; C.w = 0; C.yaw = 0; C.v = 0; C.x = row.x; C.z = row.z; },
    arrive(from = -52, seen = false) {
      if (!C.gap(from - 8, from + 11, from - 35)) return false;              // room to come on; what is further up it follows
      const view = city.parts.people?.inView; if (!seen && view && hypot(row.x + row.w - ctx.st.x, row.z + from - ctx.st.z) < 45 && view(row.x + row.w, row.z + from, 3)) return false;
      C.make(); C.state = 'in'; C.u = from; C.w = row.w; C.v = 5; C.yaw = 0; C.x = row.x + row.w; C.z = row.z + from; return true; },
    reverse() { C.state = 'rev'; C.u = row.lift; C.v = 0; },
    leave() { if (C.state !== 'parked') return; C.state = 'ready'; },
    pull() { C.state = 'back'; C.v = 0; C.waited = 0; },     // a little back first, for room to swing out
    gone() { C.state = 'none'; C.u = 0; if (car) car.g.visible = false; box.x = box.z = 1e5; box.h = 0; C.clear(); },
    clear() { const o = obst(); if (o) for (const p of points) { const i = o.indexOf(p); if (i >= 0) o.splice(i, 1); } points.length = 0; },
    /** what the city's traffic sees: three rounds down the body while it is out in the lane, and one a few metres behind
        it (where El Sayes holds the others back), so that nobody closes up into the room it needs */
    block() { const o = obst(); if (!o) return; const want = [], s = C.state;
      if (s !== 'none' && s !== 'parked' && C.w > .55) for (const k of [-1, 0, 1]) { const l = k * (C.len / 2 - .95); want.push([C.u + l * cos(C.yaw), C.w + l * sin(C.yaw), C.wid / 2, C.v * (s === 'rev' ? -1 : 1)]); }
      const behind = C.len / 2 + 5.2;
      if (s === 'in' || s === 'wait' || s === 'rev' && C.w > .3) want.push([min(C.u - behind, -behind), row.w, .9, s === 'in' && C.u < 0 ? C.v : 0]);
      else if ((s === 'out' || s === 'back') && C.u < 16) want.push([max(-behind, C.u - behind - 3), row.w, .9, 0]);
      while (points.length > want.length) { const p = points.pop(), i = o.indexOf(p); if (i >= 0) o.splice(i, 1); }
      want.forEach(([u, w, r, v], i) => { let p = points[i]; if (!p) { p = points[i] = { x: 0, y: 0, z: 0, r: 1, vx: 0, vz: 0 }; o.push(p); } p.x = row.x + w; p.z = row.z + u; p.r = r; p.vz = v; }); },
    /** is anything on the way it is about to take, going `dir` (+1 forwards, -1 backwards): the car's own outline, tried
        a little further on each time, against every box of the city's vehicles, the hero and people on foot */
    ahead(dir, reach = 1.4) {
      const hero = ctx.st, hx = C.wid / 2, hz = C.len / 2, W = LIVE.walkers || [], list = dyn() || [];
      const near = []; for (const b of list) if (b !== box && b.h && abs(b.y || 0) < 2 && abs(b.x - C.x) < 26 && abs(b.z - C.z) < 26) near.push(b);
      for (let d = .2; d < reach + .2; d += .4) {
        const p = C.pose(C.u + dir * d), sn = sin(p.yaw), cs = cos(p.yaw);
        const inside = (x, z, r) => { const ex = x - p.x, ez = z - p.z; return (ex * sn + ez * cs) * dir > hz * .3 && abs(ex * sn + ez * cs) < hz + r && abs(ex * cs - ez * sn) < hx + r; };
        if (abs(hero.base + hero.y) < 1.8 && inside(hero.x, hero.z, .4)) return 'hero';
        for (const q of W) if (inside(q.x, q.z, .25)) return 'walker';
        for (const b of near) {
          const sp = hypot(b.vx || 0, b.vz || 0), t = sp > .4 ? min(2.5, d / max(1.5, C.v)) : 0, bx = b.x + (b.vx || 0) * t, bz = b.z + (b.vz || 0) * t, m = sp > .4 ? .3 : .1;
          if (((bx - C.x) * sin(C.yaw) + (bz - C.z) * cos(C.yaw)) * dir < 0) continue;       // behind it: theirs to mind
          if (touch(p.x, p.z, p.yaw, hx + m, hz + m, bx, bz, b.yaw, b.hx, b.hz)) return 'car';
        }
      }
      return null; },
    step(dt, heroD) {
      clock += dt; if (!car) return;
      if (C.state === 'none') { car.g.visible = false; box.x = box.z = 1e5; box.h = 0; return; }
      let moved = 0, dir = 1; C.blocked = null;
      if (C.state === 'in') { // down the lane, slowing, to just past the place
        const left = row.lift - C.u; C.blocked = C.ahead(1, 1 + C.v * C.v / 8); const want = C.blocked ? 0 : min(6, max(.5, left * .8)); C.v += max(-9 * dt, min(2.5 * dt, want - C.v)); moved = min(left, C.v * dt); C.u += moved; if (left < .05) { C.state = 'wait'; C.v = 0; } }
      else if (C.state === 'rev') { // back into the place
        dir = -1; C.blocked = C.ahead(-1, .7); const go = C.held === null ? 1 : C.held ? 1 : 0, stop = C.held === null ? 0 : -1.6; const want = C.blocked || !go ? 0 : C.held === null ? min(1.5, max(.25, (C.u - stop) * 1.1)) : 1.25; C.v += max(-7 * dt, min(1.6 * dt, want - C.v)); moved = -min(max(0, C.u - stop), C.v * dt); C.u += moved; if (C.held === null && C.u < .03) { C.u = 0; C.state = 'parked'; C.v = 0; } }
      else if (C.state === 'back') { dir = -1; const left = C.u + (row.back || .8), stop = C.ahead(-1, .25); C.v = min(.7, C.v + dt); moved = -min(max(0, left), C.v * dt); C.u += moved; if (left < .02 || stop === 'car') { C.state = 'out'; C.v = 0; } else if (stop) { C.u -= moved; moved = 0; C.blocked = stop; } }
      else if (C.state === 'out') { // away: it waits short of the next junction until nobody is looking
        C.blocked = C.ahead(1, 1 + C.v * C.v / 8); const left = row.exit - C.u, want = C.blocked ? 0 : min(6.5, 1.1 + max(0, C.u) * .45, left * .9); C.v += max(-9 * dt, min(1.7 * dt, want - C.v)); moved = min(max(0, left), C.v * dt); C.u += moved;
        if (left < .6) { C.waited += dt; const view = city.parts.people?.inView; if (C.waited > 6 || heroD > 70 || view && !view(C.x, C.z, 3)) { C.gone(); return; } } }
      // where that puts it
      const w = C.wAt(C.u), e = .25, slope = C.state === 'parked' || C.state === 'ready' ? 0 : (C.wAt(C.u + e) - C.wAt(C.u - e)) / (2 * e), bend = (C.wAt(C.u + e) - 2 * w + C.wAt(C.u - e)) / (e * e);
      C.w = w; C.yaw = atan(slope); C.x = row.x + w; C.z = row.z + C.u;
      const g = car.g; g.visible = heroD < 120; g.position.set(C.x, 0, C.z); g.rotation.y = C.yaw; car.lods[0].visible = heroD < 34; car.lods[1].visible = heroD >= 34;
      const steer = max(-.6, min(.6, atan(bend * 2.7))) * (C.state === 'parked' || C.state === 'none' ? 0 : 1);
      for (const q of car.wheels) { q.c.rotation.x += (q.w.x < 0 ? -1 : 1) * moved / car.info.wheelRadius; q.p.rotation.y = q.w.steer ? steer : 0; }
      const blink = (clock * 1.6 % 1) < .55, L = car.lights;
      for (const l of L.right) l.visible = blink && (C.state === 'wait' || C.state === 'rev' || C.state === 'in' && C.u > -18);
      for (const l of L.left) l.visible = blink && (C.state === 'ready' || C.state === 'back' || C.state === 'out' && C.u < 12);
      for (const l of L.back) l.visible = C.state === 'rev' || C.state === 'back'; for (const l of L.brake) l.visible = C.state === 'wait' || C.state === 'rev' && C.v < .2 || C.state === 'in' && (C.blocked || row.lift - C.u < 4);
      box.x = C.x; box.z = C.z; box.y = 0; box.yaw = C.yaw; box.h = car.info.height; box.vx = sin(C.yaw) * C.v * dir; box.vz = cos(C.yaw) * C.v * dir;
      C.block();
    },
  };
  return C;
}
