// His microbus seen from outside: the city's own microbus with a door that slides, its wheels and plates, and the marks of every knock.
import * as THREE from 'three';
const T = `../../${globalThis.KH_TOWN}`;
const { makeTexMaterials } = await import(`${T}/cars-textured.js`);
const SIZES = { aTint: 3, aVar: 3, aState: 3, aOpen: 1 };
const { min, max, hypot, abs, sign } = Math;

// the model has no separate sliding door: cut the panel out of its right side and mark it as one
function cutDoor(src, z0, z1, y0, y1, x0) {
  const names = Object.keys(src.attributes).filter(n => !SIZES[n]), A = names.map(n => src.attributes[n]), out = names.map(() => []), door = names.indexOf('aDoor'), P = names.indexOf('position');
  const vert = i => A.map(a => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)));
  const mix = (a, b, t) => a.map((v, n) => v.map((c, k) => c + (b[n][k] - c) * t));
  const clip = (poly, ax, lim, below) => { const inside = [], outside = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = a[P][ax] - lim, db = b[P][ax] - lim, ia = below ? da <= 0 : da >= 0, ib = below ? db <= 0 : db >= 0; (ia ? inside : outside).push(a); if (ia !== ib) { const m = mix(a, b, da / (da - db)); inside.push(m); outside.push(m); } } return [inside, outside]; };
  const emit = (poly, isDoor) => { for (let i = 1; i + 1 < poly.length; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) v.forEach((c, n) => out[n].push(...(n === door ? [isDoor ? 1 : 0] : c))); };
  const count = src.index ? src.index.count : src.attributes.position.count;
  for (let t = 0; t < count; t += 3) { let poly = [0, 1, 2].map(k => vert(src.index ? src.index.getX(t + k) : t + k));
    for (const [ax, lim, below] of [[0, x0, true], [2, z0, false], [2, z1, true], [1, y0, false], [1, y1, true]]) { const [i, o] = clip(poly, ax, lim, below); if (o.length >= 3) emit(o, false); poly = i; if (poly.length < 3) break; }
    if (poly.length >= 3) emit(poly, true); }
  const g = new THREE.BufferGeometry(); names.forEach((n, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(out[k], A[k].itemSize))); return g;
}

const scratchTex = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 60); grd.addColorStop(0, 'rgba(30,26,22,.55)'); grd.addColorStop(1, 'rgba(30,26,22,0)'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) { const x = 20 + r() * 70, y = 34 + r() * 60, len = 14 + r() * 46; g.strokeStyle = i % 3 ? 'rgba(235,232,222,.85)' : 'rgba(60,50,44,.9)'; g.lineWidth = .6 + r() * 1.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y - 3 + r() * 6, x + len, y - 4 + r() * 8); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function makeVan(parent, cars) {
  const M = cars.models.find(m => m.id === 'microbus'), group = new THREE.Group(); group.name = 'shift-van'; parent.add(group);
  const body = new THREE.Group(); group.add(body);                    // everything that leans on the springs
  const mats = makeTexMaterials({ paint: M.tex.body, sign: null }, .1, { x: -.13, z: -.95 }), L = M.levels[0], box = [-.4, .82, .46, 1.74, -.68];
  const inst = (geo, mat, cast) => { const g = new THREE.BufferGeometry(); g.index = geo.index ? geo.index.clone() : null; for (const k in geo.attributes) if (!SIZES[k] && k !== 'pIdx') g.setAttribute(k, geo.attributes[k].clone());
    for (const k in SIZES) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(SIZES[k]), SIZES[k]));
    const m = new THREE.InstancedMesh(g, mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; body.add(m);
    g.attributes.aTint.array.set([1, 1, 1]); g.attributes.aVar.array.set([.45, .2, 2.4]); return m; };
  const shell = inst(cutDoor(L.body, ...box), mats.body, true), glass = inst(cutDoor(L.glass, ...box), mats.glass, false), lamps = L.lamps && inst(L.lamps, M.tex.lamps, false); glass.renderOrder = 2;
  const src = n => cars.group.children.find(o => o.name === n);
  const plateSrc = src('plates');
  if (plateSrc) { const g = new THREE.BufferGeometry(); g.index = plateSrc.geometry.index; for (const k in plateSrc.geometry.attributes) if (k !== 'pIdx') g.setAttribute(k, plateSrc.geometry.attributes[k]); g.setAttribute('pIdx', new THREE.InstancedBufferAttribute(new Float32Array([1, 1]), 1));
    const plates = new THREE.InstancedMesh(g, plateSrc.material, M.plates.length); M.plates.forEach((p, i) => plates.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry), new THREE.Vector3(p.w, p.h, 1)))); plates.frustumCulled = false; body.add(plates); }
  const wheels = new THREE.InstancedMesh(M.wheelGeo, M.wheelMat, M.wheels.length); wheels.frustumCulled = false; wheels.castShadow = true; group.add(wheels);
  const blobSrc = src('blobs'); if (blobSrc) { const b = new THREE.Mesh(blobSrc.geometry, blobSrc.material); b.scale.set(M.hx * 2.5, 1, M.hz * 2.2); b.position.y = .03; b.renderOrder = 1; group.add(b); }
  // ---- marks of knocks
  const MARKS = 18, marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: scratchTex(), transparent: true, depthWrite: false, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MARKS);
  marks.count = 0; marks.frustumCulled = false; marks.visible = false; marks.renderOrder = 3; body.add(marks);
  const ray = new THREE.Raycaster(), probe = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  let dents = 0, roll = 0;
  // at = local point on the body's outline, (nx, nz) = local direction of the push, v = how hard (m/s)
  function dent(at, nx, nz, v) {
    if (v < 2.2) return false;
    const geo = shell.geometry, pos = geo.attributes.position, depth = min(.14, .022 * v), R = .42 + min(.3, v * .03), y = .72 + ((dents * 37) % 5) * .07, along = (((dents * 53) % 9) - 4) * .08;
    const side = abs(at.lx) > .1, cx = side ? at.lx : along * 4, cz = side ? at.lz + along * 3 : at.lz;
    // the outline point actually on the skin: look for it from outside
    probe.geometry = geo; geo.computeBoundingSphere(); const from = new THREE.Vector3(cx - nx * 1.5, y, cz - nz * 1.5), dir = new THREE.Vector3(nx, 0, nz).normalize(); ray.set(from, dir); ray.far = 3;
    const hit = ray.intersectObject(probe, false)[0]; if (!hit) return false;
    const P = hit.point;
    for (let i = 0; i < pos.count; i++) { const dx = pos.getX(i) - P.x, dy = pos.getY(i) - P.y, dz = pos.getZ(i) - P.z, d = hypot(dx, dy * 1.4, dz); if (d >= R) continue;
      const k = 1 - d / R, w = k * k * (3 - 2 * k), rough = 1 + .35 * Math.sin(dx * 31 + dy * 23) * Math.sin(dz * 29 + dy * 17);
      pos.setXYZ(i, pos.getX(i) + dir.x * depth * w * rough, pos.getY(i), pos.getZ(i) + dir.z * depth * w * rough); }
    pos.needsUpdate = true; geo.computeVertexNormals();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().negate()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ((dents * 29) % 7 - 3) * .12));
    const i = dents % MARKS, size = .3 + min(.4, v * .04);
    marks.setMatrixAt(i, new THREE.Matrix4().compose(P.clone().addScaledVector(dir, depth * .9).addScaledVector(dir, -.012), q, new THREE.Vector3(size * 1.3, size, 1)));
    marks.count = min(MARKS, dents + 1); marks.visible = true; marks.instanceMatrix.needsUpdate = true; dents++;
    return true;
  }
  // headlights on the road and the light in the cabin, seen only after dark
  const pool = (w, h, draw) => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); return new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); };
  const beam = pool(5.6, 9, g => { for (const x of [42, 86]) { const r = g.createRadialGradient(x, 74, 2, x, 64, 56); r.addColorStop(0, 'rgba(255,238,190,.75)'); r.addColorStop(.55, 'rgba(255,225,165,.22)'); r.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = r; g.beginPath(); g.ellipse(x, 66, 34, 60, 0, 0, 7); g.fill(); } });
  beam.position.set(0, .06, M.hz + 4.6); beam.visible = false; group.add(beam);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(.5, .03, .14), new THREE.MeshBasicMaterial({ color: 0x9a968a, toneMapped: false })); lamp.name = 'shift-cab'; lamp.position.set(0, 1.93, -.35); body.add(lamp);
  const lit = new Set();
  function lights(night) {
    beam.visible = night > .05; beam.material.opacity = night * .7; lamp.material.color.setRGB(.55 + night * .9, .53 + night * .8, .48 + night * .55);
    if (Math.abs(night - (lit.last ?? 0)) < .02) return; lit.last = night;
    body.traverse(o => { if (o.name === 'shift-cab') o.traverse(c => { const m = c.material; if (m?.isMeshStandardMaterial && !Array.isArray(m)) { m.userData.em ??= [m.emissive.clone(), m.emissiveIntensity, m.emissiveMap]; const [e, i, map] = m.userData.em; if (night > .05 && !map) { m.emissive.copy(m.color).multiplyScalar(.16 * night).add(e); m.emissiveIntensity = 1; } else { m.emissive.copy(e); m.emissiveIntensity = i; } } }); });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  function pose(p, dt, door = 0, braking = false) {
    const night = globalThis.KH_TIME?.night || 0; lights(night);
    group.position.set(p.x, p.y, p.z); group.rotation.set(0, p.yaw, 0);
    body.rotation.set(p.pitch, 0, p.roll, 'YXZ'); body.position.y = .012 * Math.sin(roll * 2.3) * min(1, abs(p.vf) / 6);
    for (const m of [shell, glass]) { m.geometry.attributes.aOpen.array[0] = door; m.geometry.attributes.aOpen.needsUpdate = true; }
    for (const m of [shell, glass, lamps]) if (m) { const s = m.geometry.attributes.aState; s.array[0] = braking ? 1 : night * .4; s.array[1] = night > .05 ? Math.max(.5, night) : .5; s.needsUpdate = true; }
    roll += p.vf * dt;
    M.wheels.forEach((w, i) => { const flip = w.x < 0; e.set((flip ? -1 : 1) * roll / w.r, 0, 0); q.setFromEuler(e); e.set(0, (w.steer ? p.steer : 0) + (flip ? Math.PI : 0), 0); q2.setFromEuler(e); q2.multiply(q); m4.compose(p3.set(w.x, w.y, w.z), q2, s3.set(w.sx, w.sy, w.sz)); wheels.setMatrixAt(i, m4); });
    wheels.instanceMatrix.needsUpdate = true;
  }
  return { group, body, pose, dent, set outside(v) { wheels.visible = v; for (const c of body.children) if (c.name !== 'shift-cab') c.visible = v && c.count !== 0; }, get dents() { return dents; } };
}
