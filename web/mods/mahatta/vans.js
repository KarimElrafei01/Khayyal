// The vans, drawn with the city's own models, textures and materials (cars.js): full detail only close by, the light version beyond.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
// the town files of the city in use (game.js sets KH_TOWN before the mods load; node tests have none)
const T = `../../${globalThis.KH_TOWN || 'town'}`;
const { makeTexMaterials } = await import(`${T}/cars-textured.js`);
// the same bodies as in the street, sitting: seen through the windows from close by
const { makeCrowdMeshes, playClip, newPerson } = await import(`${T}/people-render.js`);
const { makeLook } = await import(`${T}/people-looks.js`);
const RIDE_MEN = ['man_shirt', 'man_tee', 'man_polo', 'man_jacket', 'man_sweater', 'man_gala', 'man_gala2'], RIDE_WOMEN = ['woman_abaya', 'woman_dress', 'woman_older', 'woman_tunic', 'girl_long'];
import { SPEC, toWorld } from './drive.js';
const NEAR = 24, MAXNEAR = 5, CAP = 30, TYPES = ['microbus', 'highvan', 'minivan', 'longvan', 'minibus'];
const SIZES = { aTint: 3, aVar: 3, aState: 3, aOpen: 1 };

// the microbus model has no separate sliding door: cut the panel out of its right side and mark it as one
function cutDoor(src, z0, z1, y0, y1, x0) {
  const names = Object.keys(src.attributes).filter(n => !SIZES[n]), A = names.map(n => src.attributes[n]), out = names.map(() => []), door = names.indexOf('aDoor'), P = names.indexOf('position');
  const vert = i => A.map(a => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)));
  const mix = (a, b, t) => a.map((v, n) => v.map((c, k) => c + (b[n][k] - c) * t));
  const clip = (poly, ax, lim, keepBelow) => { const inside = [], outside = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = a[P][ax] - lim, db = b[P][ax] - lim, ia = keepBelow ? da <= 0 : da >= 0, ib = keepBelow ? db <= 0 : db >= 0; (ia ? inside : outside).push(a); if (ia !== ib) { const m = mix(a, b, da / (da - db)); inside.push(m); outside.push(m); } } return [inside, outside]; };
  const emit = (poly, isDoor) => { for (let i = 1; i + 1 < poly.length; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) v.forEach((c, n) => out[n].push(...(n === door ? [isDoor ? 1 : 0] : c))); };
  const count = src.index ? src.index.count : src.attributes.position.count;
  for (let t = 0; t < count; t += 3) { let poly = [0, 1, 2].map(k => vert(src.index ? src.index.getX(t + k) : t + k));
    for (const [ax, lim, below] of [[0, x0, true], [2, z0, false], [2, z1, true], [1, y0, false], [1, y1, true]]) { const [i, o] = clip(poly, ax, lim, below); if (o.length >= 3) emit(o, false); poly = i; if (poly.length < 3) break; }
    if (poly.length >= 3) emit(poly, true); }
  const g = new THREE.BufferGeometry(); names.forEach((n, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(out[k], A[k].itemSize))); return g;
}

export function makeVans(parent, cars, assets) {
  const group = new THREE.Group(); group.name = 'maw2af-vans'; parent.add(group);
  const models = Object.fromEntries(cars.models.map(m => [m.id, m])), meshes = {};
  const inst = (geo, mat, cap, name, cast, attrs = []) => {
    const g = new THREE.BufferGeometry(); g.index = geo.index; for (const k in geo.attributes) if (!SIZES[k] && k !== 'pIdx') g.setAttribute(k, geo.attributes[k]);
    for (const k of attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(cap * SIZES[k]), SIZES[k]).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.InstancedMesh(g, mat, cap); m.name = name; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; };
  for (const id of TYPES) {
    const M = models[id]; if (!M?.tex) continue; let mats = M.tex, near = M.levels[0]; const far = M.levels[1] || near;
    if (id === 'microbus') { mats = makeTexMaterials({ paint: M.tex.body, sign: null }, .1, { x: -.13, z: -.95 }); const box = [-.4, .82, .46, 1.74, -.68]; near = { ...near, body: cutDoor(near.body, ...box), glass: cutDoor(near.glass, ...box) }; }
    const T = meshes[id] = { M, near: {}, far: {} };
    T.near.body = inst(near.body, mats.body, CAP, id + '-body', true, ['aTint', 'aVar', 'aState', 'aOpen']);
    if (near.lamps) T.near.lamps = inst(near.lamps, M.tex.lamps, CAP, id + '-lamps', false, ['aState']);
    if (near.sign && M.tex.sign) T.near.sign = inst(near.sign, M.tex.sign, CAP, id + '-sign', false);
    if (near.glass) { T.near.glass = inst(near.glass, mats.glass, CAP, id + '-glass', false, ['aOpen']); T.near.glass.renderOrder = 2; }
    T.far.body = inst(far.body, M.tex.body, CAP, id + '-far', false, ['aTint', 'aVar', 'aState', 'aOpen']);
    T.nw = inst(M.wheelGeo, M.wheelMat, MAXNEAR * 4 + 4, id + '-wheels', false); T.fw = inst(M.wheelGeoFar || M.wheelGeo, M.wheelMat, CAP * 4, id + '-wheels-far', false);
  }
  // plates and the soft shadow under each body: the city's own materials
  const src = n => cars.group.children.find(o => o.name === n);
  const plateSrc = src('plates'), blobSrc = src('blobs');
  const plates = inst(plateSrc.geometry, plateSrc.material, CAP * 2, 'maw2af-plates', false); plates.geometry.setAttribute('pIdx', new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 1).setUsage(THREE.DynamicDrawUsage));
  const blobs = inst(blobSrc.geometry, blobSrc.material, CAP, 'maw2af-blobs', false); blobs.receiveShadow = false; blobs.renderOrder = 1;

  const base = new THREE.Matrix4(), wm = new THREE.Matrix4(), loc = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  // the people inside, seen through the windows: shoulders, a head, hair or a scarf
  const seatsOf = {}; const rows = (id, y, zs, xs, fx, fz) => { const L = [[fx, fz]]; for (const z of zs) for (const x of xs) L.push([x, z]); seatsOf[id] = L.map(([x, z]) => [x, y, z]); };
  rows('microbus', 1.2, [-1.35, -.5, .35], [-.5, 0, .5], -.42, 1.18); rows('highvan', 1.5, [-1.85, -1.05, -.25, .55], [-.55, 0, .55], -.5, 1.3); rows('minivan', 1.34, [-.95, -.25], [-.34, .34], -.34, .55); rows('longvan', 1.55, [-1.9, -1.1, -.3, .5], [-.58, 0, .58], -.52, 1.3); rows('minibus', 1.9, [-2.4, -1.6, -.8, 0, .8, 1.6], [-.72, -.3, .72], -.3, 2.4);
  const bust = (geo, n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .85 }), 80); m.name = 'maw2af-' + n; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.count = 0; m.visible = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); group.add(m); return m; };
  const lathe = pts => new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(a[0], a[1])), 12);
  const torso = bust(lathe([[.001, -.58], [.14, -.56], [.155, -.36], [.185, -.24], [.172, -.19], [.11, -.155], [.052, -.135]]).scale(1.3, 1, .72), 'torsos');
  // head and neck in one piece, with eyes and a mouth
  const inked = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(c); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const skull = mergeGeometries([inked(new THREE.SphereGeometry(.096, 14, 12).scale(.9, 1.16, 1).translate(0, .025, 0), 1), inked(new THREE.CylinderGeometry(.043, .05, .11, 10).translate(0, -.105, -.008), 1),
    inked(new THREE.SphereGeometry(.011, 6, 4).translate(-.03, .04, .087), .12), inked(new THREE.SphereGeometry(.011, 6, 4).translate(.03, .04, .087), .12), inked(new THREE.BoxGeometry(.034, .007, .008).translate(0, -.035, .088), .4), inked(new THREE.BoxGeometry(.016, .032, .02).translate(0, .008, .094), 1)]);
  const head = bust(skull, 'heads'); head.material.vertexColors = true;
  const hair = bust(new THREE.SphereGeometry(.104, 14, 10, 0, Math.PI * 2, 0, Math.PI * .54).scale(.94, 1.12, 1.04).rotateX(-.45).translate(0, .042, -.006), 'hair');
  const scarf = bust(lathe([[.2, -.22], [.11, -.13], [.085, -.05], [.108, .06], [.092, .135], [.045, .17], [.001, .178]]).scale(1, 1, .96).translate(0, 0, -.024), 'scarves');
  const SKIN = [0xb98560, 0xa87350, 0xc99a72, 0x946040], SHIRT = [0x5b6b86, 0x8a4a40, 0xd8d2c4, 0x3f4a3c, 0x2f2f35, 0x9a8a68, 0x6c8aa0], HAIR = [0x17100c, 0x2a1b12, 0x111111, 0x6a645e], VEIL = [0x34343c, 0x34466a, 0x7a3a46, 0x7a7e56, 0xe6dcc8, 0x3a7a7a];
  const put = (m, mat, hex) => { if (m.count >= 80) return; m.instanceMatrix.array.set(mat.elements, m.count * 16); m.setColorAt(m.count, col.setHex(hex)); m.count++; };
  function busts(v, d) {
    const L = seatsOf[v.type]; if (!L) return;
    for (let i = 0; i < L.length; i++) { const driver = i === 0; if (driver ? !v.driverIn || v.mode === 'static' : !v.full[i - 1]) continue;
      const h = (v.id * 7919 + i * 131) % 997, woman = !driver && h % 5 < 2, [x, y, z] = L[i];
      if (crowd && d < 30) { const r = rider(v.id * 32 + i, i, woman); e.set(0, v.yaw, 0); q.setFromEuler(e); base.compose(p.set(v.x, 0, v.z), q, one); P3.set(x, y - .8, z - .04).applyMatrix4(base); r.x = P3.x; r.y = P3.y; r.z = P3.z; r.yaw = v.yaw; r.vis = true; r.seen = beat; continue; }
      e.set(0, v.yaw, 0); q.setFromEuler(e); base.compose(p.set(v.x, 0, v.z), q, one); e.set(0, ((h % 7) - 3) * .09, 0); q2.setFromEuler(e); loc.compose(p.set(x, y + .07 + ((h % 11) - 5) * .006, z), q2, one); loc.premultiply(base);
      put(torso, loc, woman ? VEIL[(h >> 2) % VEIL.length] : SHIRT[h % SHIRT.length]); put(head, loc, SKIN[h % SKIN.length]); woman ? put(scarf, loc, VEIL[(h >> 2) % VEIL.length]) : put(hair, loc, HAIR[(h >> 3) % HAIR.length]); }
  }
  const riders = [], crowd = assets && makeCrowdMeshes(group, assets, riders, { lodDist: 9, farDist: 40, own: true }), aboard = new Map();
  if (crowd) crowd.blobs.visible = false;
  let beat = 0;
  const seeded = n => () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
  function rider(key, seat, woman) {
    let a = aboard.get(key); if (a) return a;
    const rnd = seeded(key * 37 + seat * 911 + 5), list = (woman ? RIDE_WOMEN : RIDE_MEN).filter(n => assets.names.includes(n)), name = list[(key + Math.floor(key / 32) * 2) % list.length], look = makeLook(name, rnd);
    a = newPerson(assets, assets.names.indexOf(name), look, { rate: 1 }); playClip(assets, a, 'sit', rnd(), 0); a.woman = woman; riders.push(a); for (const r of crowd.recs) if (r.arch === a.arch) r.people.push(a); aboard.set(key, a); return a;
  }
  const leave = (key, a) => { aboard.delete(key); riders.splice(riders.indexOf(a), 1); for (const r of crowd.recs) { const i = r.people.indexOf(a); if (i >= 0) r.people.splice(i, 1); } };
  const P3 = new THREE.Vector3();
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere(), order = [], stats = { near: 0, far: 0 };
  let last = 0;
  function draw(vans, cam, time) {
    const dt = Math.min(.05, Math.max(0, time - last)); last = time; beat++;
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
    for (const id in meshes) { const T = meshes[id]; for (const m of [...Object.values(T.near), T.far.body, T.nw, T.fw]) m.count = 0; }
    plates.count = blobs.count = 0; torso.count = head.count = hair.count = scarf.count = 0; stats.near = stats.far = 0;
    order.length = 0;
    for (const v of vans) { if (!meshes[v.type]) continue; ball.center.set(v.x, 1, v.z); ball.radius = v.spec.hz + 1; const seen = frustum.intersectsSphere(ball), d = Math.hypot(v.x - cam.position.x, v.z - cam.position.z); if (d > 135 || !seen && d > 22) continue; order.push([seen ? d : d + 200, d, v]); }
    order.sort((a, b) => a[0] - b[0]);
    for (const [, d, v] of order) {
      const T = meshes[v.type], M = T.M, isNear = d < NEAR + (v.wasNear ? 2 : 0) && stats.near < MAXNEAR; v.wasNear = isNear; const L = isNear ? T.near : T.far; isNear ? stats.near++ : stats.far++;
      const pitch = -(v.pitch || 0), lift = v.path && v.v > .4 ? Math.sin(time * 9 + v.id) * .004 : 0;
      e.set(pitch, v.yaw, 0); q.setFromEuler(e); base.compose(p.set(v.x, lift, v.z), q, one);
      const on = v.mode !== 'static', tail = on && v.brake ? 1 : 0, head = v.path ? .55 : 0, blink = v.hooted && time - v.hooted < 1.2 ? Math.floor(time * 6) % 2 : 0;
      for (const k in L) { const m = L[k], at = m.geometry.attributes, i = m.count++; m.instanceMatrix.array.set(base.elements, i * 16);
        if (at.aOpen) at.aOpen.array[i] = v.door;
        if (at.aState) { at.aState.array[i * 3] = tail; at.aState.array[i * 3 + 1] = head; at.aState.array[i * 3 + 2] = blink; }
        if (at.aTint) { if (M.repaint) { col.setHex(v.paint); at.aTint.array.set([col.r, col.g, col.b], i * 3); } else { const j = .95 + v.seed * .08; at.aTint.array.set([j, j, j], i * 3); } at.aVar.array.set([v.dirt, v.seed * .5, v.seed + (v.path ? 0 : 2)], i * 3); } }
      const W = isNear ? T.nw : T.fw; wm.compose(p.set(v.x, 0, v.z), q.setFromEuler(e.set(0, v.yaw, 0)), one);
      for (const w of M.wheels) { if (W.count >= W.instanceMatrix.count) break; const flip = w.x < 0, spin = (flip ? -1 : 1) * v.roll / w.r; e.set(spin, 0, 0); q.setFromEuler(e); e.set(0, (w.steer ? v.steer : 0) + (flip ? Math.PI : 0), 0); q2.setFromEuler(e); q2.multiply(q); loc.compose(p.set(w.x, w.y, w.z), q2, s.set(w.sx, w.sy, w.sz)); loc.premultiply(wm); W.instanceMatrix.array.set(loc.elements, W.count++ * 16); }
      if (d < 45) for (let k = 0; k < M.plates.length && plates.count < CAP * 2; k++) { const pl = M.plates[k]; e.set(0, pl.ry, 0); q.setFromEuler(e); loc.compose(p.set(pl.x, pl.y, pl.z), q, s.set(pl.w, pl.h, 1)); loc.premultiply(base); plates.geometry.attributes.pIdx.array[plates.count] = (v.id * 3 + k) % 4; plates.instanceMatrix.array.set(loc.elements, plates.count++ * 16); }
      e.set(0, v.yaw, 0); q.setFromEuler(e); loc.compose(p.set(v.x, .03, v.z), q, s.set(M.hx * 2.5, 1, M.hz * 2.2)); blobs.instanceMatrix.array.set(loc.elements, blobs.count++ * 16);
      if (d < 45) busts(v, d);
    }
    for (const [key, r] of aboard) { if (r.seen !== beat) { if (beat - r.seen > 120) leave(key, r); else r.vis = false; continue; } const c = r.info; r.fr = (r.fr + dt * c.n / c.dur) % c.n; }
    group.traverse(o => { if (!o.isInstancedMesh || o === crowd?.blobs) return; o.visible = o.count > 0; if (!o.count) return; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; for (const k in SIZES) if (o.geometry.attributes[k]) o.geometry.attributes[k].needsUpdate = true; });
    plates.geometry.attributes.pIdx.needsUpdate = true;
  }
  return { group, draw, stats, riders };
}
