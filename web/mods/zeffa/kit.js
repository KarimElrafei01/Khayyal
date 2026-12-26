// The zaffa's solid things: modelled in Sculta (work/life/zaffa/kit.sculta), three levels each. All the pieces of one thing are merged
// into one mesh with colour, roughness, metalness and surface kind per vertex, so one material and one draw per thing.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
const KIND = { wood: 1, darkwood: 1, cane: 1, brass: 2, gold: 2, silver: 2, iron: 2, skin: 3, velvet: 4, cord: 4, cottonwhite: 4, amber: 5, screen: 5 };

// The highest point of a surface along axis h above (u, v) in the other two, or null: what a ray straight down that axis would hit
// first, found by walking the triangles directly (three's ray cast costs some twenty times more, and froze the first wedding)
export function surfaceAt(geo, u, v, h) {
  const P = geo.attributes.position, A = P.isInterleavedBufferAttribute ? null : P.array, I = geo.index?.array, n = I ? I.length : P.count; let best = null;
  const at = (i, k) => A && !P.normalized ? A[i * P.itemSize + k] : P.getComponent(i, k), U = h === 0 ? 1 : 0, V = h === 2 ? 1 : 2;
  const a = (i, q) => I ? I[i + q] : i + q;
  for (let i = 0; i < n; i += 3) {
    const i0 = a(i, 0), i1 = a(i, 1), i2 = a(i, 2), x0 = at(i0, U) - u, x1 = at(i1, U) - u, x2 = at(i2, U) - u;
    if (x0 > 0 && x1 > 0 && x2 > 0 || x0 < 0 && x1 < 0 && x2 < 0) continue;
    const y0 = at(i0, V) - v, y1 = at(i1, V) - v, y2 = at(i2, V) - v;
    if (y0 > 0 && y1 > 0 && y2 > 0 || y0 < 0 && y1 < 0 && y2 < 0) continue;
    const w0 = x1 * y2 - x2 * y1, w1 = x2 * y0 - x0 * y2, w2 = x0 * y1 - x1 * y0, d = w0 + w1 + w2;
    if (d > -1e-12 && d < 1e-12 || !(w0 >= 0 && w1 >= 0 && w2 >= 0 || w0 <= 0 && w1 <= 0 && w2 <= 0)) continue;
    const z = (w0 * at(i0, h) + w1 * at(i1, h) + w2 * at(i2, h)) / d; if (best === null || z > best) best = z;
  }
  return best;
}

export function kitMaterial(night = { value: 0 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.25 });
  m.onBeforeCompile = s => {
    s.uniforms.zN = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM; varying vec3 vM, vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM; vO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vM, vO; uniform float zN; float zR = .5, zH = 0.;
float zh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float zn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(zh(i), zh(i + vec3(1,0,0)), f.x), mix(zh(i + vec3(0,1,0)), zh(i + vec3(1,1,0)), f.x), f.y), mix(mix(zh(i + vec3(0,0,1)), zh(i + vec3(1,0,1)), f.x), mix(zh(i + vec3(0,1,1)), zh(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 zbump(vec3 N, float h){ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - g); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ int k = int(vM.z + .5); vec3 p = vO; float fine = smoothstep(.006, .0012, length(fwidth(p))), big = zn(p * 9.), mid = zn(p * 41.); zR = vM.x;
  if (k == 1) { float g = zn(vec3(p.x * 90., p.y * 5., p.z * 90.) + zn(p * 6.) * 3.); diffuseColor.rgb *= .68 + .62 * g; zR += .18 * (g - .5); zH = (g - .5) * .0006 * fine; }
  else if (k == 2) { float t = smoothstep(.55, .85, big * .65 + mid * .35); diffuseColor.rgb *= 1. - .38 * t; zR += .22 * t + .06 * (mid - .5); zH = (zn(p * 130.) - .5) * .00018 * fine; }
  else if (k == 3) { float st = smoothstep(.35, .0, length(p.xz) - .03); diffuseColor.rgb *= .82 + .26 * big - .14 * st * mid; zR += .2 * (mid - .5); zH = (zn(p * 210.) - .5) * .0004 * fine; }
  else if (k == 4) { float w = zn(p * 320.); diffuseColor.rgb *= .84 + .3 * w * fine + .05 * big; zH = (w - .5) * .0007 * fine; zR = .92; }
  else { diffuseColor.rgb *= .9 + .18 * big; zR += .14 * (mid - .5); zH = (mid - .5) * .0002 * fine; } }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(zR, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = zbump(normal, zH);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (int(vM.z + .5) == 5) totalEmissiveRadiance += diffuseColor.rgb * (.35 + 1.4 * zN);');
  };
  m.userData.night = night; m.customProgramCacheKey = () => 'zaffa-kit';
  return m;
}

export async function loadKit(mat) {
  const g = await new GLTFLoader().loadAsync('/web/parts/zaffa/kit.glb'), parts = {};
  g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!o.isMesh) return; let n = o; while (n.parent && !n.name.includes('__')) n = n.parent; const name = n.name, m = /^([a-z]+)__[a-z]+?(?:_L([12]))?(?:_\d+)?$/.exec(name); if (!m) return;
    const src = o.geometry, ge = new THREE.BufferGeometry(); ge.setAttribute('position', src.attributes.position.clone()); ge.setAttribute('normal', src.attributes.normal.clone()); ge.setIndex(src.index.clone()); ge.applyMatrix4(o.matrixWorld);
    const count = ge.attributes.position.count, c = new Float32Array(count * 3), a = new Float32Array(count * 3), M = o.material, k = KIND[M.name] || 0;
    for (let i = 0; i < count; i++) { c.set([M.color.r, M.color.g, M.color.b], i * 3); a.set([M.roughness, M.metalness, k], i * 3); }
    ge.setAttribute('color', new THREE.BufferAttribute(c, 3)); ge.setAttribute('aM', new THREE.BufferAttribute(a, 3));
    ((parts[m[1]] ||= [[], [], []])[+(m[2] || 0)]).push(ge);
  });
  const geo = {}; for (const n in parts) geo[n] = parts[n].map(l => l.length ? mergeGeometries(l, false) : null);
  for (const n in geo) { geo[n][1] ||= geo[n][0]; geo[n][2] ||= geo[n][1]; }
  const make = (item, level = 0, shadow = true) => { const m = new THREE.Mesh(geo[item][level], mat); m.castShadow = shadow && level === 0; m.receiveShadow = true; m.name = 'zaffa-' + item; return m; };
  // near / middle / far as one object
  const lod = (item, near = 9, far = 28, shadow = false) => { const l = new THREE.LOD(); l.addLevel(make(item, 0, shadow), 0); l.addLevel(make(item, 1, false), near); l.addLevel(make(item, 2, false), far); return l; };
  const variants = {}, own = k => variants[k] ||= kitMaterial(mat.userData.night);
  const inst = (item, n, level = 1, shadow = false) => { const m = new THREE.InstancedMesh(geo[item][level], own(item === 'rose' ? 'tinted' : 'plain'), n); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.name = 'zaffa-' + item; return m; };
  // all the loose meshes under one object, merged per material: one draw for each instead of dozens
  const fuse = (group, shadow = false) => {
    group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), by = new Map(), gone = [];
    group.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.material === mat) return; let g = o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)); if (g.index) g = g.toNonIndexed(); for (const k in g.attributes) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); gone.push(o); });
    for (const o of gone) o.removeFromParent();
    const out = []; for (const [m, list] of by) { const x = new THREE.Mesh(mergeGeometries(list, false), m); x.castShadow = shadow; x.receiveShadow = true; group.add(x); out.push(x.geometry); }
    return out;
  };
  return { geo, mat, make, lod, inst, fuse, own };
}
