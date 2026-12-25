// The thief and his bike, both made from what the game has already loaded: the motorbike out of the traffic (its painted-on rider taken off,
// sharing its vertices, textures and materials) and a second, plain rider built on the hero's low-detail body and skeleton.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeRig, pose } from '/web/anim.js';
const { sin, cos, abs, max, min, round, sqrt, PI, exp, atan2, hypot } = Math;

// vertex clustering: every vertex in one small cell (and facing the same way, and on the same bit of texture) becomes one of them
function cluster(P, N, UV, tris, cell, extra, uvN = 24, coarse = false) {
  const rep = new Map(), map = new Map(), of = i => { let r = map.get(i); if (r !== undefined) return r; const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ax = abs(nx), ay = abs(ny), az = abs(nz), oct = coarse ? (nz > 0 ? 4 : 5) : ax > ay && ax > az ? (nx > 0 ? 0 : 1) : ay > az ? (ny > 0 ? 2 : 3) : (nz > 0 ? 4 : 5);
    const k = `${round(P.getX(i) / cell)},${round(P.getY(i) / cell)},${round(P.getZ(i) / cell)},${oct}${UV ? `,${round(UV.getX(i) * uvN)},${round(UV.getY(i) * uvN)}` : ''}${extra ? ',' + extra(i) : ''}`; r = rep.get(k); if (r === undefined) rep.set(k, r = i); map.set(i, r); return r; };
  const out = [], seen = new Set();
  for (let t = 0; t < tris.length; t += 3) { const a = of(tris[t]), b = of(tris[t + 1]), c = of(tris[t + 2]); if (a === b || b === c || a === c) continue; const k = a < b ? (a < c ? `${a},${b},${c}` : `${c},${a},${b}`) : (b < c ? `${b},${c},${a}` : `${c},${a},${b}`); if (seen.has(k)) continue; seen.add(k); out.push(a, b, c); }
  return out;
}
const allTris = g => g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, i) => i);

// ---------- the bike
// the rider is part of the model's "interior": split that range into its pieces and drop the ones that are him
function withoutRider(g, start, count) {
  const P = g.attributes.position, tris = allTris(g); if (tris.length / 3 < start + count) return tris;
  const key = i => `${round(P.getX(i) * 1000)},${round(P.getY(i) * 1000)},${round(P.getZ(i) * 1000)}`, up = new Map(), find = k => { while (up.get(k) !== k) { up.set(k, up.get(up.get(k))); k = up.get(k); } return k; };
  for (let t = start * 3; t < (start + count) * 3; t++) { const k = key(tris[t]); if (!up.has(k)) up.set(k, k); }
  for (let t = start * 3; t < (start + count) * 3; t += 3) for (let j = 1; j < 3; j++) { const a = find(key(tris[t])), b = find(key(tris[t + j])); if (a !== b) up.set(a, b); }
  const box = new Map(); for (let t = start * 3; t < (start + count) * 3; t++) { const r = find(key(tris[t])), i = tris[t]; let b = box.get(r); if (!b) box.set(r, b = new THREE.Box3()); b.expandByPoint(new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i))); }
  const rider = b => b.max.y > 1.15 || b.max.y < .45 || b.max.y - b.min.y > .4 || b.min.y > .9 && b.max.y < 1 && b.min.z > .04 && b.max.z < .25;
  const out = []; for (let t = 0; t < tris.length; t += 3) if (t < start * 3 || t >= (start + count) * 3 || !rider(box.get(find(key(tris[t]))))) out.push(tris[t], tris[t + 1], tris[t + 2]);
  return out;
}
const share = (g, index, inst) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) if (!/^a(Tint|Var|State)$/.test(k)) o.setAttribute(k, g.attributes[k]); o.setIndex(index); for (const [k, v] of Object.entries(inst)) o.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), 3).setUsage(THREE.DynamicDrawUsage)); o.computeBoundingSphere(); return o; };

export function makeBike(scene, city) {
  const M = city.parts.cars?.models.find(m => m.id === 'motorbike'); if (!M?.textured) return null;
  const near = M.levels[0], far = M.levels[1] || near, mats = M.tex;
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean); root.visible = false; root.name = 'thief-bike'; scene.add(root);
  const nb = near.body, fb = far.body, ni = withoutRider(nb, 18570, 6942), fi = far === near ? ni : withoutRider(fb, 776, 650);
  const inst = { aTint: [.11, .12, .15], aVar: [.12, .05, .37], aState: [0, 0, 0] };
  const mk = (g, mat, name, n = 1) => { const m = new THREE.InstancedMesh(g, mat, n); m.name = name; m.frustumCulled = false; m.receiveShadow = true; for (let i = 0; i < n; i++) m.setMatrixAt(i, new THREE.Matrix4()); lean.add(m); return m; };
  const body = mk(share(nb, cluster(nb.attributes.position, nb.attributes.normal, nb.attributes.uv, ni, .037, null, 8), inst), mats.body, 'thief-bike-body'); body.castShadow = true;
  const body2 = mk(share(fb, fi, inst), mats.body, 'thief-bike-far'); body2.visible = false;
  const lamps = near.lamps ? mk(share(near.lamps, allTris(near.lamps), { aState: [0, 0, 0] }), mats.lamps, 'thief-bike-lamps') : null; if (lamps) lamps.renderOrder = 3;
  const wg = M.wheelGeo, wheels = mk(share(wg, cluster(wg.attributes.position, wg.attributes.normal, wg.attributes.uv, allTris(wg), .033, null, 8), { aTint: [1, 1, 1, 1, 1, 1], aVar: [.3, 0, .2, .3, 0, .2], aState: [0, 0, 0, 0, 0, 0] }), M.wheelMat, 'thief-bike-wheels', 2);
  const W = M.wheels, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  let last = -1, isFar = false;
  return {
    root, lean, tris: { near: body.geometry.index.count / 3 + 2 * wheels.geometry.index.count / 3 + (lamps ? near.lamps.attributes.position.count / 3 : 0), far: fi.length / 3 },
    show(on) { root.visible = on; },
    // st = { x, y, z, yaw, roll, pitch, steer, spin, brake }
    set(st, camDist) {
      root.position.set(st.x, st.y, st.z); root.rotation.y = st.yaw; lean.rotation.set(st.pitch || 0, 0, st.roll || 0, 'ZXY');
      isFar = camDist > (isFar ? 30 : 36); body.visible = !isFar; body2.visible = isFar; if (lamps) lamps.visible = !isFar;
      for (let i = 0; i < 2; i++) { const w = W[i]; e.set(st.spin, 0, 0); q.setFromEuler(e); e.set(0, w.steer ? st.steer : 0, 0); q2.setFromEuler(e).multiply(q); m4.compose(p.set(w.x, w.y, w.z), q2, sc); wheels.setMatrixAt(i, m4); }
      wheels.instanceMatrix.needsUpdate = true;
      const b = round(st.brake * 20) / 20; if (b !== last) { last = b; for (const o of [body, body2, lamps]) if (o) { const a = o.geometry.attributes.aState; a.array[0] = b; a.needsUpdate = true; } }
    }
  };
}

// ---------- the rider
const col = h => new THREE.Color(h);
const PAINT = { jacket: [col(0x8e2b1f), .55, 0], trim: [col(0x1c1a19), .6, 0], jeans: [col(0x2a3a52), .85, 0], glove: [col(0x151312), .45, 0], shoe: [col(0x2a211b), .55, 0], sole: [col(0x0c0b0a), .8, 0], scarf: [col(0xd9a21c), .8, 0], helmet: [col(0xd8d3c6), .2, .15], visor: [col(0x05070a), .06, .6], belt: [col(0x17120e), .4, .1], bag: [col(0x1f7a3c), .5, 0], strap: [col(0x14100c), .6, 0], metal: [col(0xb8aa84), .3, .9] };
// colour, roughness and metalness per vertex; a little weave and wear from noise so that cloth does not look like plastic
function clothMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aRm; varying vec2 vRm; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm = aRm; vO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vRm; varying vec3 vO;
float th(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float tn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(th(i), th(i + vec3(1,0,0)), f.x), mix(th(i + vec3(0,1,0)), th(i + vec3(1,1,0)), f.x), f.y), mix(mix(th(i + vec3(0,0,1)), th(i + vec3(1,0,1)), f.x), mix(th(i + vec3(0,1,1)), th(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ float cl = smoothstep(.45, .6, vRm.x), fold = tn(vO * vec3(9., 22., 9.)), grain = tn(vO * 260.); diffuseColor.rgb *= 1. + cl * ((fold - .5) * .45 + (grain - .5) * .35) + (1. - cl) * (tn(vO * 40.) - .5) * .08; }')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRm.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRm.y;');
  };
  m.customProgramCacheKey = () => 'thief-cloth'; return m;
}
// paint a geometry and bind all of it to one bone
function part(g, paint, bone) {
  if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 3), rm = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), P = g.attributes.position;
  for (let i = 0; i < n; i++) { const p = typeof paint === 'function' ? paint(P.getX(i), P.getY(i), P.getZ(i)) : paint; p[0].toArray(c, i * 3); rm[i * 2] = p[1]; rm[i * 2 + 1] = p[2]; si[i * 4] = bone; sw[i * 4] = 1; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aRm', new THREE.BufferAttribute(rm, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g;
}
// the body: the hero's own low meshes (read, never changed), thinned, puffed out like clothing and painted by the bone that moves each vertex
const ss01 = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
// cloth hides muscle: relax the surface (welded by position) and take fresh normals from it
function smooth(P, N, tris, free) {
  const ids = new Map(), of = new Map(), V = [], near = [];
  for (const i of tris) { if (of.has(i)) continue; const k = `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`; let w = ids.get(k); if (w === undefined) { w = V.length; ids.set(k, w); V.push({ p: new THREE.Vector3().fromBufferAttribute(P, i), n: new THREE.Vector3(), o: new THREE.Vector3().fromBufferAttribute(N, i), move: free(i) }); near.push(new Set()); } of.set(i, w); }
  for (let t = 0; t < tris.length; t += 3) for (let k = 0; k < 3; k++) { const a = of.get(tris[t + k]), b = of.get(tris[t + (k + 1) % 3]); if (a !== b) { near[a].add(b); near[b].add(a); } }
  const m = new THREE.Vector3();
  for (let it = 0; it < 8; it++) { const next = V.map((v, i) => { if (!v.move || near[i].size < 3) return v.p; m.set(0, 0, 0); for (const j of near[i]) m.add(V[j].p); return v.p.clone().lerp(m.divideScalar(near[i].size), it % 2 ? -.35 : .62); }); V.forEach((v, i) => v.p = next[i]); }
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let t = 0; t < tris.length; t += 3) { const [x, y, z] = [0, 1, 2].map(k => V[of.get(tris[t + k])]); a.subVectors(y.p, x.p); b.subVectors(z.p, x.p); a.cross(b); x.n.add(a); y.n.add(a); z.n.add(a); }
  for (const v of V) { v.n.normalize(); if (v.n.dot(v.o) < 0) v.n.copy(v.o); }
  const out = new Map(); for (const [i, w] of of) { const v = V[w]; out.set(i, [v.p.x, v.p.y, v.p.z, v.n.x, v.n.y, v.n.z]); } return out;
}
function bodyGeo(hero, names) {
  const parts = [], eyeY = hero.info.eye[1]; let last = null;
  for (const o of hero.root.children) {
    if (!o.isSkinnedMesh) continue; if (o.name !== 'shadow') { last = o.name; continue; }
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
    const main = i => { let b = SI.getX(i), w = SW.getX(i); if (SW.getY(i) > w) { b = SI.getY(i); w = SW.getY(i); } if (SW.getZ(i) > w) { b = SI.getZ(i); w = SW.getZ(i); } if (SW.getW(i) > w) b = SI.getW(i); return b; };
    let tris = allTris(g); if (last === 'mask') { const k = []; for (let t = 0; t < tris.length; t += 3) if (P.getY(tris[t]) < eyeY - .09 && P.getY(tris[t + 1]) < eyeY - .09 && P.getY(tris[t + 2]) < eyeY - .09) k.push(tris[t], tris[t + 1], tris[t + 2]); tris = k; }
    tris = cluster(P, N, null, tris, last === 'boots' ? .032 : .040, main);
    { const inside = i => { const y = P.getY(i); if (y < 1.06 || y > 1.47) return false; const [w, d, zc] = shellAt(y); return hypot(P.getX(i) / (w * .96), (P.getZ(i) - zc) / (d * .96)) < 1; }, k = []; for (let t = 0; t < tris.length; t += 3) if (!(inside(tris[t]) && inside(tris[t + 1]) && inside(tris[t + 2]))) k.push(tris[t], tris[t + 1], tris[t + 2]); tris = k; }
    const soft = smooth(P, N, tris, i => !/wrist|finger|metacarpal|foot|toe/.test(names[main(i)]));
    const map = new Map(), pos = [], nor = [], c = [], rm = [], si = [], sw = [], idx = [];
    for (const i of tris) {
      let j = map.get(i);
      if (j === undefined) { j = map.size; map.set(i, j); const bn = names[main(i)], x = P.getX(i), y = P.getY(i), z = P.getZ(i), [, , , nx, ny, nz] = soft.get(i); let [sx, sy, sz] = soft.get(i);
        let p = PAINT.jacket, puff = .024;
        if (/wrist|finger|metacarpal|lowerarm02/.test(bn) && !(bn[0] === 'l' && abs(x) < .46)) { p = PAINT.glove; puff = .004; }
        else if (/foot|toe/.test(bn) || last === 'boots' && y < .13) { p = y < .03 ? PAINT.sole : PAINT.shoe; puff = .012; }
        else if (/upperleg|lowerleg|pelvis/.test(bn) || /root|spine05/.test(bn) && y < 1.03) { p = PAINT.jeans; puff = .012; }
        else if (y > 1.555 && abs(x) < .1) { p = PAINT.scarf; puff = .022; }
        else if (/root|spine0[45]/.test(bn) && y < 1.09) { p = PAINT.belt; puff = .014; }
        else if (z > .02 && abs(x) < .009 && y < 1.55) p = PAINT.metal;                                       // zip
        else if ( /lowerarm/.test(bn) && abs(x) > .46) p = PAINT.trim;   // chest band, hem and cuffs
        if (p !== PAINT.glove && sy > 1.05 && sy < 1.48 && abs(sx) < .17 && /spine|breast|root|clavicle/.test(bn)) { const [w, d, zc] = shellAt(sy), r = hypot(sx / w, (sz - zc) / d); if (r > .9) { const f = .9 / r; sx *= f; sz = zc + (sz - zc) * f; } puff = 0; }
        pos.push(sx + nx * puff, sy + ny * puff, sz + nz * puff); nor.push(nx, ny, nz); p[0].toArray(c, c.length); rm.push(p[1], p[2]); for (const a of [SI.getX(i), SI.getY(i), SI.getZ(i), SI.getW(i)]) si.push(a); sw.push(SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i)); }
      idx.push(j);
    }
    const out = new THREE.BufferGeometry(), A = (k, a, n, T = Float32Array) => out.setAttribute(k, new THREE.BufferAttribute(new T(a), n)); A('position', pos, 3); A('normal', nor, 3); A('color', c, 3); A('aRm', rm, 2); A('skinIndex', si, 4, Uint16Array); A('skinWeight', sw, 4); out.setIndex(idx); parts.push(out.toNonIndexed());
  }
  return parts;
}
// the jacket itself: a loose shell round the trunk, weighted up the spine
const SHELL = [[1.015, .17, .13, .025], [1.07, .17, .128, .026], [1.16, .166, .13, .036], [1.27, .18, .142, .036], [1.36, .207, .152, .04], [1.43, .214, .15, .036], [1.49, .175, .122, .028], [1.535, .09, .086, .012], [1.565, .072, .07, .006]];
function shellAt(y) { let i = 0; while (i < SHELL.length - 2 && SHELL[i + 1][0] < y) i++; const a = SHELL[i], b = SHELL[i + 1], k = max(0, min(1, (y - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * k); }
function jacketGeo(bones) {
  const spine = bones.map((b, i) => [b, i]).filter(([b]) => /^spine0/.test(b.name)).sort((p, q) => p[0].userData.rest.y - q[0].userData.rest.y), SEG = 28;
  const pos = [], c = [], rm = [], si = [], sw = [], idx = [];
  SHELL.forEach(([y, w, d, zc], r) => {
    let j = 0; while (j < spine.length - 2 && spine[j + 1][0].userData.rest.y < y) j++; const y0 = spine[j][0].userData.rest.y, y1 = spine[j + 1][0].userData.rest.y, k = max(0, min(1, (y - y0) / (y1 - y0)));
    for (let a = 0; a <= SEG; a++) {
      const an = a / SEG * PI * 2, x = sin(an) * w, z = zc + cos(an) * d; pos.push(x, y, z);
      const front = cos(an) > 0, p = r === 0 || r === SHELL.length - 1 ? PAINT.belt : front && (a === 0 || a === SEG) ? PAINT.metal : r === 1 || front && (a === 1 || a === SEG - 1) ? PAINT.trim : PAINT.jacket;
      p[0].toArray(c, c.length); rm.push(p[1], p[2]); si.push(spine[j][1], spine[j + 1][1], 0, 0); sw.push(1 - k, k, 0, 0);
    }
  });
  for (let r = 0; r < SHELL.length - 1; r++) for (let a = 0; a < SEG; a++) { const i = r * (SEG + 1) + a, j = i + SEG + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); }
  const g = new THREE.BufferGeometry(), A = (k, v, n, T = Float32Array) => g.setAttribute(k, new THREE.BufferAttribute(new T(v), n)); A('position', pos, 3); A('color', c, 3); A('aRm', rm, 2); A('skinIndex', si, 4, Uint16Array); A('skinWeight', sw, 4); g.setIndex(idx); g.computeVertexNormals();
  const out = g.toNonIndexed(); out.setAttribute('normal', out.attributes.normal); return out;
}
// a full-face helmet: a shaped shell with a chin, a dark visor band and a rim
function helmetGeo(eyeY, bone) {
  const g = new THREE.SphereGeometry(1, 28, 18), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (z > 0 && y < -.25) z *= 1 + .12 * min(1, (-.25 - y) * 3);             // the chin bar stands out
    if (y < -.62) y = -.62 - (y + .62) * .1;                                     // open below
    if (z < -.3 && y > 0) z *= 1.04;
    const visor = z > .35 && y > -.2 && y < .3 ? .965 : 1;
    P.setXYZ(i, x * .128 * visor, y * .14 * visor, z * .152 * visor);
  }
  g.computeVertexNormals();
  return part(g.translate(0, eyeY - .004, .032), (x, y, z) => { const dy = y - eyeY, dz = z - .032; return dz > .05 && dy > -.032 && dy < .038 ? PAINT.visor : dz > .03 && dy > -.046 && dy < .05 || dy < -.078 ? PAINT.strap : abs(x) < .018 && dy > .06 ? PAINT.scarf : PAINT.helmet; }, bone);
}
// the stolen bag: a soft leather holdall with a flap, a buckle and a strap
export function bagGeo() {
  const soft = (w, h, d, seg, k) => { const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / (w / 2), y = P.getY(i) / (h / 2), z = P.getZ(i) / (d / 2); const r = 1 - k * (x * x * y * y + y * y * z * z + x * x * z * z) / 3, b = 1 + .12 * (1 - x * x) * (1 - y * y); P.setXYZ(i, x * w / 2 * r, y * h / 2 * r * (1 - .06 * x * x), z * d / 2 * r * b); } g.computeVertexNormals(); return g; };
  const strap = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 12, r, 5);
  const list = [part(soft(.34, .28, .17, 5, .45), PAINT.bag, 0), part(soft(.345, .12, .178, 4, .4).translate(0, .085, 0), [col(0x2f9a50), .45, 0], 0),
    part(strap([[-.12, .12, .02], [-.08, .23, .03], [.08, .23, .03], [.12, .12, .02]], .014), PAINT.strap, 0), part(new THREE.BoxGeometry(.05, .04, .016).translate(0, .025, -.094), PAINT.metal, 0), part(new THREE.BoxGeometry(.05, .04, .016).translate(0, .025, .094), PAINT.metal, 0),
    part(new THREE.BoxGeometry(.026, .22, .006).translate(-.085, .0, -.091), PAINT.strap, 0), part(new THREE.BoxGeometry(.026, .22, .006).translate(.085, .0, -.091), PAINT.strap, 0)];
  const g = mergeGeometries(list, false); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g;
}

export function makeRider(scene, hero) {
  const src = hero.root.children.find(o => o.isSkinnedMesh).skeleton.bones, names = src.map(b => b.name);
  const root = new THREE.Group(), turn = new THREE.Group(); root.add(turn); root.visible = false; root.name = 'thief-rider'; scene.add(root);
  const bones = src.map(b => { const o = new THREE.Bone(); o.name = b.name; o.userData.rest = b.userData.rest; return o; }), bone = Object.fromEntries(bones.map(o => [o.name, o]));
  src.forEach((b, i) => { const o = bones[i]; o.position.copy(b.userData.rest); if (b.parent?.isBone) { o.position.sub(b.parent.userData.rest); bone[b.parent.name].add(o); } else turn.add(o); });
  // two extra bones carry the loose end of the scarf
  const neck = bone.neck01, S = []; { let at = neck, from = neck.userData.rest; for (const [y, z] of [[1.585, -.075], [1.57, -.21]]) { const o = new THREE.Bone(), rest = new THREE.Vector3(-.035, y, z); o.name = 'scarf' + S.length; o.userData.rest = rest; o.position.copy(rest).sub(from); at.add(o); at = o; from = rest; S.push(o); bones.push(o); } }
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones), bi = n => bones.findIndex(b => b.name === n), tail = (z0, len, b, w) => part(new THREE.BoxGeometry(w, .016, len, 1, 1, 3).translate(-.035, b === 'scarf0' ? 1.585 : 1.57, z0 - len / 2), PAINT.scarf, bi(b));
  const geo = mergeGeometries([...bodyGeo(hero, names), jacketGeo(bones), helmetGeo(hero.info.eye[1], bi('head')), tail(-.07, .13, 'scarf0', .066), tail(-.19, .15, 'scarf1', .046),
    part(new THREE.TorusGeometry(.066, .027, 6, 16).rotateX(PI / 2 + .18).translate(0, 1.585, .012), PAINT.scarf, bi('neck01')), part(new THREE.TorusGeometry(.128, .018, 5, 20).rotateX(PI / 2).scale(1, 1, 1.12).translate(0, 1.03, -.012), PAINT.belt, bi('spine05'))], false);
  const mesh = new THREE.SkinnedMesh(geo, clothMat()); mesh.name = 'thief'; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; turn.add(mesh); mesh.bind(skeleton, new THREE.Matrix4());
  const rig = makeRig({ bone, root: turn });
  const bag = new THREE.Mesh(bagGeo(), mesh.material); bag.name = 'thief-bag'; bag.castShadow = true; bag.visible = false; scene.add(bag);
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), off = new THREE.Vector3();
  return {
    root, turn, rig, bone, bag, tris: geo.attributes.position.count / 3,
    apply: p => rig.apply(p),
    // a tumble or a lean of the whole body about a point c metres up
    spin(an, roll, c) { turn.rotation.set(an, 0, roll, 'ZXY'); turn.position.set(sin(roll) * c, c - cos(an) * cos(roll) * c, -sin(an) * c); },
    flutter(t, speed) { const k = min(1, speed / 9); neck.updateWorldMatrix(true, false); const lean = Math.asin(Math.max(-1, Math.min(1, -neck.matrixWorld.elements[9] / Math.hypot(neck.matrixWorld.elements[8], neck.matrixWorld.elements[9], neck.matrixWorld.elements[10])))); S[0].rotation.set(-(lean + 1.05 * (1 - k) + .2 * k) + .1 * sin(t * 17) * k, .25 * sin(t * 11) * k, 0); S[1].rotation.set(-.35 * (1 - k) + .28 * sin(t * 17 - 1.6) * k, .35 * sin(t * 11 - 1.2) * k, 0); },
    // hang the bag on somebody's back (bone = an upper spine bone), or leave it where it is
    wear(b, back = .2, up = .0) { b.updateWorldMatrix(true, false); b.matrixWorld.decompose(v, q, off); bag.position.copy(off.set(0, up, -back).applyQuaternion(q)).add(v); bag.quaternion.copy(q); }
  };
}
export { pose };
