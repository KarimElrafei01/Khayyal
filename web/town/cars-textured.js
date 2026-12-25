// Textured GLB vehicles: parse a model whose materials share one texture set (colour atlas, surface = clearcoat/roughness/metalness, normal),
// merge it into a few instanced meshes and build the shared materials (wear stays in the textures; only small per-vehicle variation is added).
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';

export const GLSL_NOISE = `
float h31(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float gDust = 0.; float gLit = 0.;`;

const BODYKEYS = new Set(['paint', 'paint2', 'chrome', 'rubber', 'dark', 'interior']);
const LAMPTAG = { head: 1, tail: 2, indicator: 3 };
const isDoor = o => { for (let p = o; p; p = p.parent) if (/^door/i.test(p.name || '')) return true; return false; }; // the sliding door of the passenger vans: parts named door_paint, door_glass ...
const keyOf = n => { n = (n || '').toLowerCase().replace(/^door[_ .-]*/, '').replace(/[^a-z0-9]/g, ' ').trim(); if (/^wheel/.test(n)) return 'wheel'; for (const k of ['paint2', 'paint', 'glass', 'chrome', 'rubber', 'dark', 'interior', 'head', 'tail', 'indicator', 'plate', 'sign']) if (n.startsWith(k)) return k; return null; };
export const isTextured = gltf => { let found = false; gltf.scene.traverse(o => { if (o.isMesh && keyOf(o.name) === 'paint' && o.material && o.material.map) found = true; }); return found; };

// copy a mesh geometry into world (or wheel-local) space with the attribute set position, normal, uv, color(3 or 4), aux
function bake(mesh, matrix, { color, rgba, aux }) {
  let g = mesh.geometry.clone(); g.applyMatrix4(matrix); if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, src = g.attributes.color, cs = rgba ? 4 : 3, c = new Float32Array(n * cs), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    if (color) { c[i * cs] = color[0]; c[i * cs + 1] = color[1]; c[i * cs + 2] = color[2]; if (rgba) c[i * cs + 3] = color[3] ?? 1; }
    else { c[i * cs] = src ? src.getX(i) : 1; c[i * cs + 1] = src ? src.getY(i) : 1; c[i * cs + 2] = src ? src.getZ(i) : 1; if (rgba) c[i * cs + 3] = src && src.itemSize === 4 ? src.getW(i) : 1; }
    a[i * 3] = aux[0]; a[i * 3 + 1] = aux[1]; a[i * 3 + 2] = aux[2];
  }
  const out = new THREE.BufferGeometry(), door = new Float32Array(n); if (isDoor(mesh)) door.fill(1); out.setAttribute('aDoor', new THREE.BufferAttribute(door, 1));
  out.setAttribute('position', g.attributes.position); out.setAttribute('normal', g.attributes.normal);
  out.setAttribute('uv', g.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  out.setAttribute('color', new THREE.BufferAttribute(c, cs)); out.setAttribute('aux', new THREE.BufferAttribute(a, 3));
  return out;
}
const merge = a => a.length ? mergeGeometries(a, false) : null;

// split a plate mesh into its quads (connected components) and describe each one: centre, facing, size
function plateQuads(mesh) {
  let g = mesh.geometry.clone(); g.applyMatrix4(mesh.matrixWorld); if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, n = p.count, key = i => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  const parent = new Map(), find = k => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
  for (let i = 0; i < n; i++) { const k = key(i); if (!parent.has(k)) parent.set(k, k); }
  for (let t = 0; t < n; t += 3) for (let j = 1; j < 3; j++) { const a = find(key(t)), b = find(key(t + j)); if (a !== b) parent.set(a, b); }
  const comps = new Map();
  for (let t = 0; t < n; t += 3) { const r = find(key(t)); if (!comps.has(r)) comps.set(r, { pts: [], nx: 0, nz: 0 }); const c = comps.get(r); const A = new THREE.Vector3().fromBufferAttribute(p, t), B = new THREE.Vector3().fromBufferAttribute(p, t + 1), C = new THREE.Vector3().fromBufferAttribute(p, t + 2); const nn = B.clone().sub(A).cross(C.clone().sub(A)); c.nx += nn.x; c.nz += nn.z; c.pts.push(A, B, C); }
  const out = [];
  for (const c of comps.values()) {
    const box = new THREE.Box3().setFromPoints(c.pts), ctr = box.getCenter(new THREE.Vector3()), front = ctr.z >= 0;
    out.push({ x: ctr.x, y: ctr.y, z: (front ? box.max.z : box.min.z) + (front ? .003 : -.003), ry: front ? 0 : Math.PI, w: box.max.x - box.min.x, h: box.max.y - box.min.y });
  }
  return out;
}

export function parseTextured(gltf, far = false) {
  const root = gltf.scene; root.updateMatrixWorld(true);
  let wheelNode = null; root.traverse(o => { if (!wheelNode && keyOf(o.name) === 'wheel' && !o.isMesh) wheelNode = o; });
  const inv = wheelNode ? wheelNode.matrixWorld.clone().invert() : null;
  const bins = { body: [], glass: [], lamps: [], sign: [], wheel: [] }, plates = []; let mats = {};
  root.traverse(o => {
    if (!o.isMesh) return; let key = null; for (let p = o; p && p !== root && !key; p = p.parent) key = keyOf(p.name); if (!key) key = keyOf(o.material && o.material.name);
    const ms = Array.isArray(o.material) ? o.material[0] : o.material;
    let under = false; for (let p = o; p; p = p.parent) if (p === wheelNode) under = true;
    if (under) { bins.wheel.push(bake(o, inv.clone().multiply(o.matrixWorld), { aux: [0, 0, 0] })); return; }
    if (key === 'plate') { plates.push(...plateQuads(o)); if (ms.map) mats.plateImage = ms.map.image; return; }
    if (key === 'glass') { const g = bake(o, o.matrixWorld, { rgba: true, aux: [0, 0, 0] }); bins.glass.push(g); return; }
    if (key === 'sign') { if (far) { bins.body.push(bake(o, o.matrixWorld, { color: [.9, .62, .08], aux: [0, 4, 1] })); } else { bins.sign.push(bake(o, o.matrixWorld, { color: [1, 1, 1], aux: [0, 0, 0] })); mats.sign = ms; } return; }
    if (LAMPTAG[key]) {
      const col = [ms.color.r, ms.color.g, ms.color.b, ms.transparent ? ms.opacity : 1], noMap = ms.map ? 0 : 1;
      if (far) bins.body.push(bake(o, o.matrixWorld, { color: col, aux: [0, LAMPTAG[key], noMap] })); else bins.lamps.push(bake(o, o.matrixWorld, { color: col, rgba: true, aux: [0, LAMPTAG[key], noMap] }));
      return;
    }
    if (BODYKEYS.has(key)) { if (key === 'paint' || key === 'paint2') { if (!mats.paint) mats.paint = ms; } bins.body.push(bake(o, o.matrixWorld, { aux: [key === 'paint' || key === 'paint2' ? 1 : 0, 0, 0] })); return; }
    bins.body.push(bake(o, o.matrixWorld, { aux: [0, 0, 0] }));
  });
  return { tex: true, body: merge(bins.body), glass: merge(bins.glass), lamps: merge(bins.lamps), sign: merge(bins.sign), wheelGeo: merge(bins.wheel), plates, mats };
}

// ---------- materials ----------
const STATE_VERT = `attribute vec3 aux; varying vec3 vAux; varying vec3 vOP; attribute vec3 aState; varying vec3 vSt; attribute vec3 aTint; varying vec3 vTint; attribute vec3 aVar; varying vec3 vVar;`;
const STATE_FRAG = `varying vec3 vAux; varying vec3 vOP; varying vec3 vSt; varying vec3 vTint; varying vec3 vVar;`;
// wear: how much procedural dust is added on top of the baked wear (kept small)
export function makeTexMaterials(src, wear = .3, door = null) {
  const doorV = `vec3 dOff = aDoor * aOpen * vec3(${door ? (+door.x).toFixed(3) : '0.'}, 0., ${door ? (+door.z).toFixed(3) : '0.'});`;
  const m = src.paint, tune = t => { if (t) t.anisotropy = 8; return t; };
  const body = new THREE.MeshPhysicalMaterial({ map: tune(m.map), normalMap: tune(m.normalMap), roughnessMap: tune(m.roughnessMap), metalnessMap: tune(m.metalnessMap), clearcoatMap: tune(m.clearcoatMap), vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .07, side: THREE.DoubleSide });
  if (m.normalScale) body.normalScale.copy(m.normalScale);
  const emis = `
    { float L = vAux.y; vec3 e = vec3(0.); float core = .55 + .9 * pow(clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.);
      if (L > .5 && L < 1.5) { e = vec3(1., .92, .72) * (.03 + vSt.y * 2.4) * core; gLit = vSt.y; }
      else if (L > 1.5 && L < 2.5) { e = vec3(1., .035, .015) * (.05 + vSt.x * 3.6) * core + vec3(1., .5, .3) * vSt.x * .4 * pow(core, 3.); gLit = vSt.x; }
      else if (L > 2.5 && L < 3.5) { e = vec3(1., .5, .04) * (.05 + vSt.z * 3.2) * core; gLit = vSt.z; }
      else if (L > 3.5) e = vec3(1., .72, .16) * .35;
      totalEmissiveRadiance += e; }`;
  const patch = (mat, { lamp = false, paint = false } = {}) => {
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + STATE_VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; vOP = position; vSt = aState; vTint = aTint; vVar = aVar; if (aux.z < -.5 && aVar.z > 1.5) transformed = vec3(0.);');
      let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + STATE_FRAG + GLSL_NOISE);
      f = f.replace('#include <map_fragment>', '{ vec4 sd = texture2D(map, vMapUv); diffuseColor *= mix(sd, vec4(1.), clamp(vAux.z, 0., 1.)); }');
      if (paint) f = f.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(1.), vTint, vAux.x);
        { float n1 = vn(vOP * 2.6 + vVar.z * 17.), n2 = vn(vOP * 21.);
          float dust = vVar.x * (smoothstep(.7, .05, vOP.y) * (.45 + .4 * n1) + .04 * n2); gDust = clamp(dust, 0., .7) * ${wear.toFixed(2)};
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .34, .25) * (.85 + .25 * n2), gDust * .55); }`);
      if (paint) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gDust * .35, .05, 1.);');
      if (paint) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= vAux.x * (1. - gDust * .6);');
      f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emis);
      if (lamp) f = f.replace('#include <opaque_fragment>', 'if (vAux.y > .5) diffuseColor.a = mix(diffuseColor.a, 1., clamp(gLit * 1.2, 0., 1.) * .85);\n#include <opaque_fragment>');
      sh.fragmentShader = f;
    };
    return mat;
  };
  patch(body, { paint: true }); if (door) { const prev = body.onBeforeCompile; body.onBeforeCompile = sh => { prev(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDoor; attribute float aOpen;').replace('#include <begin_vertex>', doorV + '\n#include <begin_vertex>\ntransformed += dOff;'); }; body.customProgramCacheKey = () => 'vandoor' + wear + door.x + door.z; }
  const lamps = patch(new THREE.MeshPhysicalMaterial({ map: tune(m.map), normalMap: tune(m.normalMap), vertexColors: true, roughness: .12, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, transparent: true, depthWrite: false, side: THREE.DoubleSide }), { lamp: true });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: .05, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.5, side: THREE.FrontSide });
  glass.onBeforeCompile = sh => { if (door) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDoor; attribute float aOpen;').replace('#include <begin_vertex>', doorV + '\n#include <begin_vertex>\ntransformed += dOff;'); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '{ float fr = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 3.); diffuseColor.a = clamp(diffuseColor.a * (.9 + .5 * fr) + fr * .3, 0., 1.); }\n#include <opaque_fragment>'); };
  if (door) glass.customProgramCacheKey = () => 'vandoorglass' + door.x + door.z;
  let sign = null;
  if (src.sign) { sign = new THREE.MeshStandardMaterial({ map: tune(src.sign.map), emissiveMap: tune(src.sign.emissiveMap), emissive: src.sign.emissive.clone(), roughness: .42, metalness: 0 }); }
  return { body, lamps, glass, sign };
}
