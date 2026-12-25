// Cairo street traffic: instanced vehicles (per part, per type), lane traffic with signals, parked cars, dynamic boxes for the hero.
// Bodies come from web/city/models/<type>.glb (+ <type>.json, optional <type>-far.glb); a procedural stand-in is used per type when the file is missing.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAIN, CROSS } from './plan.js';
import { Soup, emitGrid, rgb, clamp } from './cars-util.js';
import { dustCol } from './cars-models.js';
import * as M from './cars-types.js';
import { isTextured, parseTextured, makeTexMaterials } from './cars-textured.js';

const TYPES = [
  { id: 'oldtaxi', build: M.oldTaxi }, { id: 'newtaxi', build: M.newTaxi }, { id: 'saloon', build: M.saloon }, { id: 'hatch', build: M.hatch },
  { id: 'microbus', build: M.microbus }, { id: 'pickup', build: M.pickup }, { id: 'tuktuk', build: M.tuktuk }, { id: 'motorbike', build: M.moto }
];
const TI = Object.fromEntries(TYPES.map((t, i) => [t.id, i]));
const PAL = {
  oldtaxi: [[0x16233f, 0xe4e1d6], [0x1a2a52, 0xe9e6dc], [0x131d36, 0xdedbd0], [0x1d2b49, 0xe6e2d4]],
  newtaxi: [[0xe6e6e2], [0xdcdcd6], [0xeceae4], [0xd8d8d2]],
  saloon: [[0x7c2d2a], [0x2f4a62], [0x8d8a7e], [0x3c4640], [0xb9b4a4], [0x5a6c58], [0x1f1f21], [0x9a9da0], [0x5b3c2a], [0x6a5a3a], [0x8a8f96]],
  hatch: [[0xb23a2e], [0xb9b4a4], [0x3f5f7c], [0x9a9da0], [0x6a7a56], [0xd4c9a4], [0x2b2b2d], [0x7e3b52]],
  microbus: [[0x2f6aa0, 0xe9e8e2], [0x3a79b0, 0xe9e8e2], [0x2f6aa0, 0xe2e0d6], [0x2c5d8a, 0xe9e8e2], [0x4a7e5e, 0xe4e2d8]],
  pickup: [[0xe2e0d8], [0x7f9ab0], [0x6f8566], [0xb4a47c], [0x8e3b2f]],
  tuktuk: [[0x141414, 0xe4b520], [0x16201a, 0xe0b122], [0x141414, 0xdcae1e]],
  motorbike: [[0xa51f1f], [0x1f3f8a], [0x202020], [0x8a8d92], [0x2f6a3a]]
};
const ORANGE_PLATE = new Set(['oldtaxi', 'newtaxi', 'microbus', 'tuktuk']);

// ---------- materials ----------
const GLSL_NOISE = `
float h31(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float gDust = 0.;`;
// kind: 'paint' | 'detail' | 'wheel'
function makeShaded(mat, kind, baseRough) {
  mat.onBeforeCompile = sh => {
    const lamps = kind === 'detail', paint = kind === 'paint';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aux;\nvarying vec3 vAux;\nvarying vec3 vOP;' + (lamps ? '\nattribute vec3 aState;\nvarying vec3 vSt;' : '') + (paint ? '\nattribute vec3 aVar;\nvarying vec3 vVar;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; vOP = position;' + (lamps ? '\nvSt = aState;' : '') + (paint ? '\nvVar = aVar;' : ''));
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAux;\nvarying vec3 vOP;' + (lamps ? '\nvarying vec3 vSt;' : '') + (paint ? '\nvarying vec3 vVar;' : '') + GLSL_NOISE);
    if (paint) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { float n1 = vn(vOP * 2.6 + vVar.z * 17.), n2 = vn(vOP * 21.), up = smoothstep(.85, 1.5, vOP.y);
        float dust = vVar.x * (smoothstep(.85, .05, vOP.y) * (.5 + .35 * n1) + .035 * n2) + vVar.x * .06 * up * n1; gDust = clamp(dust, 0., .85);
        vec3 dustC = vec3(.42, .35, .25) * (.85 + .25 * n2); diffuseColor.rgb = mix(diffuseColor.rgb, dustC, gDust * .6);
        float lum = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(lum), vec3(.5, .45, .37), .25) * 1.2, vVar.y * up * (.5 + .5 * n1)); }`);
    else if (kind === 'detail') f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { if (vAux.y > .5) { float p = vn(vOP * 110.), q = vn(vOP * 17.); diffuseColor.rgb *= .86 + .22 * p * q; } else if (vAux.z > .8) diffuseColor.rgb *= .8 + .4 * vn(vOP * 45.); }`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor *= vAux.z / ${baseRough.toFixed(2)};` + (paint ? '\nroughnessFactor = clamp(roughnessFactor + gDust * .35 + (vn(vOP * 5.) - .5) * .2, .12, 1.);' : '') + (kind === 'detail' ? '\nif (vAux.y > .5) roughnessFactor = clamp(roughnessFactor + (vn(vOP * 110.) - .4) * .35, .08, .8);' : ''));
    f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vAux.y;');
    if (paint) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1. - gDust * .85; material.clearcoatRoughness = clamp(material.clearcoatRoughness + gDust * .35 + (vn(vOP * 9.) - .5) * .1, .04, 1.);');
    if (lamps) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float L = vAux.x; vec3 e = vec3(0.); float core = .55 + .9 * pow(clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.);
        if (L > .5 && L < 1.5) e = vec3(1., .92, .72) * (.18 + vSt.y * 2.6) * core;
        else if (L > 1.5 && L < 2.5) e = vec3(1., .035, .015) * (.5 + vSt.x * 3.6) * core + vec3(1., .5, .3) * vSt.x * .5 * pow(core, 3.);
        else if (L > 2.5 && L < 3.5) e = vec3(1., .5, .04) * (.22 + vSt.z * 3.2) * core;
        else if (L > 3.5) e = vec3(1., .72, .16) * .9;
        totalEmissiveRadiance += e; }`);
    sh.fragmentShader = f;
  };
  return mat;
}
function makeMaterials() {
  const body = makeShaded(new THREE.MeshPhysicalMaterial({ vertexColors: true, color: 0xffffff, roughness: .5, metalness: 0, clearcoat: 1, clearcoatRoughness: .14, side: THREE.DoubleSide }), 'paint', .5);
  const detail = makeShaded(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .2, side: THREE.DoubleSide }), 'detail', .5);
  const wheel = makeShaded(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: .1, side: THREE.DoubleSide }), 'wheel', .8);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1b2427, roughness: .04, metalness: 0, transparent: true, opacity: .5, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide });
  glass.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;' + GLSL_NOISE)
      .replace('#include <opaque_fragment>', '{ float fr = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 3.); float ds = clamp(vn(vOP * 23.) * .6 + vn(vOP * 4.) * .5 - .25, 0., 1.) * .16; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .3, .24), ds * 1.5); diffuseColor.a = mix(.42, .92, fr) + ds * .5; }\n#include <opaque_fragment>');
  };
  return { body, detail, wheel, glass };
}

// ---------- stand-in wheel (unit radius, unit width along x) ----------
function wheelGeometry(alloy) {
  const segs = alloy ? 15 : 12, soup = new Soup();
  const T = rgb(0x151515), SW = rgb(0x1c1c1c), RIM = alloy ? rgb(0x8d9094) : rgb(0xa5a39a), DKR = rgb(0x1a1a1c), HUB = rgb(0xb8b9bb);
  const tyre = [[.62, .48, SW], [.82, .5, SW], [1, .22, T], [1, -.22, T], [.82, -.5, SW], [.62, -.48, SW]];
  const face = s => [[.62, .44 * s, RIM], [.5, .36 * s, alloy ? DKR : RIM], [.2, .42 * s, HUB], [0, .44 * s, HUB]];
  const ringsOf = prof => { const R = []; for (let k = 0; k <= segs; k++) { const th = k / segs * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); R.push(prof.map(p => { let col = p[2]; if (alloy && p[0] > .3 && p[0] < .6 && Math.abs(p[1]) > .3) col = Math.sin(th * 5) > -.1 ? rgb(0x9a9ca0) : DKR; return { 0: p[1], 1: p[0] * c, 2: p[0] * s, col }; })); } return R; };
  for (const prof of [tyre, face(1), face(-1)]) emitGrid(soup, ringsOf(prof), { wrap: false, col: p => p.col, aux: () => [0, .15, .85] });
  return soup.geometry(.7);
}

// ---------- GLB loading ----------
const MATKEYS = ['paint2', 'paint', 'glass', 'chrome', 'rubber', 'dark', 'interior', 'head', 'tail', 'indicator', 'plate', 'sign'];
const keyOf = n => { n = (n || '').toLowerCase().replace(/[^a-z0-9]/g, ' ').trim(); if (/^wheel/.test(n)) return 'wheel'; for (const k of MATKEYS) if (n.startsWith(k)) return k; return null; };
const AUXOF = { chrome: [0, 1, .15], rubber: [0, 0, .85], dark: [0, 0, .6], interior: [0, 0, .92], head: [1, 0, .08], tail: [2, 0, .1], indicator: [3, 0, .12], sign: [4, 0, .3], paint: [0, 0, .5], paint2: [0, 0, .5] };
const DEFCOL = { chrome: [.75, .76, .78], rubber: [.02, .02, .02], dark: [.02, .02, .022], interior: [.05, .045, .04], head: [.85, .8, .65], tail: [.45, .03, .02], indicator: [.7, .35, .04], sign: [.75, .55, .06] };
function bake(geo, matrix, color, aux, keepUV) {
  let g = geo.clone(); g.applyMatrix4(matrix); if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(keepUV && k === 'uv')) g.deleteAttribute(k);
  const n = g.attributes.position.count, c = new Float32Array(n * 3), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = color[0]; c[i * 3 + 1] = color[1]; c[i * 3 + 2] = color[2]; a[i * 3] = aux[0]; a[i * 3 + 1] = aux[1]; a[i * 3 + 2] = aux[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aux', new THREE.BufferAttribute(a, 3)); return g;
}
function parseGLB(gltf) {
  const root = gltf.scene; root.updateMatrixWorld(true);
  const bins = { paint: [], paint2: [], glass: [], detail: [], wheel: [] }, plates = [], maps = {}; let wheelNode = null;
  root.traverse(o => { if (!wheelNode && keyOf(o.name) === 'wheel') wheelNode = o; });
  const keyFor = o => { let k = null; for (let p = o; p && p !== root && !k; p = p.parent) k = keyOf(p.name); if (!k) { const ms = Array.isArray(o.material) ? o.material[0] : o.material; k = keyOf(ms && ms.name); } return k; };
  const inv = wheelNode ? wheelNode.matrixWorld.clone().invert() : null;
  root.traverse(o => {
    if (!o.isMesh) return;
    const key = keyFor(o), ms = Array.isArray(o.material) ? o.material[0] : o.material, mc = ms && ms.color ? [ms.color.r, ms.color.g, ms.color.b] : null;
    let underWheel = false; for (let p = o; p; p = p.parent) if (p === wheelNode) underWheel = true;
    if (underWheel) { const kk = key && key !== 'wheel' ? key : (mc && mc[0] + mc[1] + mc[2] > .5 ? 'chrome' : 'rubber'); bins.wheel.push(bake(o.geometry, inv.clone().multiply(o.matrixWorld), mc && (kk === 'chrome' || kk === 'dark') ? mc : DEFCOL[kk] || mc || [.05, .05, .05], AUXOF[kk] || [0, 0, .8])); return; }
    if (key === 'plate') { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); plates.push({ x: c.x, y: c.y, z: c.z + Math.sign(c.z || 1) * .004, ry: c.z >= 0 ? 0 : Math.PI, w: Math.max(s.x, .2), h: Math.max(s.y, .08) }); return; }
    if (key === 'paint' || key === 'paint2') { bins[key].push(bake(o.geometry, o.matrixWorld, [1, 1, 1], AUXOF[key], true)); if (ms && (ms.normalMap || ms.roughnessMap || ms.aoMap)) maps[key] = ms; }
    else if (key === 'glass') { let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); bins.glass.push(g); }
    else { const kk = key || 'dark'; bins.detail.push(bake(o.geometry, o.matrixWorld, (kk === 'chrome' || kk === 'interior' || kk === 'dark' || kk === 'rubber') && mc ? mc : DEFCOL[kk] || mc || [.05, .05, .05], AUXOF[kk] || [0, 0, .6])); }
  });
  const merge = a => { if (!a.length) return null; if (!a.every(g => g.attributes.uv)) for (const g of a) g.deleteAttribute('uv'); return mergeGeometries(a, false); };
  return { body: merge(bins.paint), accent: merge(bins.paint2), glass: merge(bins.glass), detail: merge(bins.detail), wheelGeo: merge(bins.wheel), plates, maps };
}
async function tryLoad(url, files) {
  try { let buf; if (files && files[url]) buf = files[url]; else { const r = await fetch(url); if (!r.ok) return null; buf = await r.arrayBuffer(); } if (buf.byteLength < 12 || new TextDecoder().decode(buf.slice(0, 4)) !== 'glTF') return null; return await new Promise((res, rej) => new GLTFLoader().parse(buf, url.slice(0, url.lastIndexOf('/') + 1), res, rej)); } catch { return null; }
}
async function tryJSON(url, files) { try { if (files && files[url]) return files[url]; const r = await fetch(url); if (!r.ok) return null; return await r.json(); } catch { return null; } }

async function loadType(t, rnd, base, files) {
  const glb = await tryLoad(base + t.id + '.glb', files), js = glb ? await tryJSON(base + t.id + '.json', files) : null;
  if (glb && js && js.wheels && js.wheels.length && isTextured(glb)) {
    const near = parseTextured(glb), far0 = await tryLoad(base + t.id + '-far.glb', files), far = far0 ? parseTextured(far0, true) : null, wr = js.wheelRadius || .3;
    const texMats = makeTexMaterials({ paint: near.mats.paint, sign: near.mats.sign }, js.wear ?? .1);
    return {
      id: t.id, source: 'glb-textured', repaint: !!js.tint, tex: texMats, levels: [near, far].filter(Boolean), wheelGeo: near.wheelGeo, wheelGeoFar: far && far.wheelGeo, wheelMat: texMats.body,
      wheels: js.wheels.map(w => ({ x: w.x, y: w.y ?? wr, z: w.z, steer: !!w.steer, r: wr, sx: 1, sy: 1, sz: 1 })),
      plates: near.plates.length ? near.plates : [{ x: 0, y: .5, z: js.length / 2 + .01, ry: 0, w: .5, h: .22 }, { x: 0, y: .6, z: -js.length / 2 - .01, ry: Math.PI, w: .5, h: .22 }],
      plateImage: near.mats.plateImage, hx: js.width / 2, hz: js.length / 2, h: js.height, wheelR: wr, textured: true
    };
  }
  if (glb && js && js.wheels && js.wheels.length) {
    const near = parseGLB(glb), far0 = await tryLoad(base + t.id + '-far.glb', files), far = far0 ? parseGLB(far0) : null, wr = js.wheelRadius || .3, own = !!near.wheelGeo;
    return {
      id: t.id, source: 'glb', levels: [near, far].filter(Boolean), wheelGeo: near.wheelGeo || wheelGeometry(false),
      wheels: js.wheels.map(w => ({ x: w.x, y: w.y ?? wr, z: w.z, steer: !!w.steer, r: wr, sx: own ? 1 : (js.wheelWidth || .18), sy: own ? 1 : wr, sz: own ? 1 : wr })),
      plates: near.plates.length ? near.plates : [{ x: 0, y: .5, z: js.length / 2 + .01, ry: 0, w: .5, h: .12 }, { x: 0, y: .6, z: -js.length / 2 - .01, ry: Math.PI, w: .5, h: .12 }],
      hx: js.width / 2, hz: js.length / 2, h: js.height, wheelR: wr
    };
  }
  const m = t.build(rnd), alloy = m.S.wheels[0].alloy;
  const far = { body: m.body, accent: m.accent, maps: {} };
  if (m.glass) { const g = m.glass.clone(), n = g.attributes.position.count, col = g.attributes.color.array, ax = g.attributes.aux.array; for (let i = 0; i < n; i++) { col[i * 3] = .02; col[i * 3 + 1] = .03; col[i * 3 + 2] = .035; ax[i * 3 + 2] = .12; } far.body = m.body ? mergeGeometries([m.body, g], false) : g; }
  return { id: t.id, source: 'standin', levels: [{ body: m.body, accent: m.accent, glass: m.glass, detail: m.detail, maps: {} }, far], wheelGeo: wheelGeometry(!!alloy), wheels: m.S.wheels.map(w => ({ x: w.x, y: w.r, z: w.z, steer: !!w.steer, r: w.r, sx: w.w, sy: w.r, sz: w.r })), plates: m.plates.map(p => ({ ...p, h: p.w / 2.2 })), hx: m.hx, hz: m.hz, h: m.h, wheelR: m.S.wheels[0].r };
}

// ---------- plates, blob ----------
function plateTexture(img) {
  const CW = 512, CH = 232, c = document.createElement('canvas'); c.width = CW * 4; c.height = CH * 2; const g = c.getContext('2d');
  const digits = '٠١٢٣٤٥٦٧٨٩', num = n => String(n).split('').map(d => digits[+d]).join(''), FONT = 'bold 118px "Geeza Pro","Al Nile","Baghdad",Arial';
  const cells = [['o', 76241], ['o', 83916], ['o', 50378], ['o', 91527], ['b', 4812], ['b', 7305], ['b', 2961], ['b', 6540]];
  let seed = 7; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  cells.forEach(([kind, n], i) => {
    const x0 = (i % 4) * CW, y0 = Math.floor(i / 4) * CH; g.save(); g.translate(x0, y0); g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
    if (kind === 'o' && img) {
      g.drawImage(img, 0, 0, CW, CH);
      g.fillStyle = '#d4521a'; g.fillRect(14, 88, CW - 28, 130); // blank the painted numerals, then add this plate's own
      for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(${rr() < .5 ? '60,30,15' : '230,120,60'},${.1 + rr() * .25})`; g.fillRect(14 + rr() * (CW - 28), 88 + rr() * 130, 1 + rr() * 4, 1 + rr() * 3); }
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(28,20,16,.92)'; g.font = FONT; g.fillText(num(n), CW / 2, 152);
    } else {
      g.fillStyle = kind === 'o' ? '#d9702a' : '#dedbd2'; g.fillRect(0, 0, CW, CH);
      for (let k = 0; k < 140; k++) { g.fillStyle = `rgba(70,55,40,${.04 + rr() * .1})`; g.fillRect(rr() * CW, rr() * CH, 2 + rr() * 8, 1 + rr() * 3); }
      if (kind === 'b') { g.fillStyle = '#1b4f9c'; g.fillRect(0, 0, CW, 64); }
      g.strokeStyle = '#151515'; g.lineWidth = 8; g.strokeRect(8, 8, CW - 16, CH - 16);
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = kind === 'b' ? '#fff' : '#151515'; g.font = 'bold 52px "Geeza Pro","Al Nile",Arial'; g.fillText(kind === 'b' ? 'مصر' : 'أجرة', CW / 2, 36);
      g.fillStyle = '#151515'; g.font = FONT; g.fillText(num(n), CW / 2, 150);
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 8, 64, 64, 62); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.5, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SIG = { period: 32, main: [0, 13], cross: [16, 29] };

export async function makeCars(scene, opts = {}) {
  const rnd = mulberry(opts.seed ?? 20241);
  const group = new THREE.Group(); group.name = 'cars'; scene.add(group);
  const mats = makeMaterials();
  const base = opts.modelsUrl || new URL('./models/', import.meta.url).href;
  const models = [];
  for (const t of TYPES) models.push(await loadType(t, rnd, opts.useModels === false ? 'about:blank/' : base, opts.files));
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTexture((models.find(m => m.plateImage) || {}).plateImage), roughness: .55, metalness: .1, side: THREE.DoubleSide });
  plateMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float pIdx;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((vMapUv.x + mod(pIdx, 4.)) / 4., (vMapUv.y + (1. - floor(pIdx / 4.))) / 2.);'); };

  // ---------- vehicles ----------
  const V = [], moving = [], parked = [];
  const newV = (ti, mode) => {
    const m = models[ti], id = m.id, pal = PAL[id], p = pal[Math.floor(rnd() * pal.length)], orange = ORANGE_PLATE.has(id);
    const pl = () => orange ? Math.floor(rnd() * 4) : 4 + Math.floor(rnd() * 4);
    const v = { ti, id, mode, m, hz: m.hz, hx: m.hx, h: m.h, col: p[0], acc: p[1] ?? p[0], x: 0, z: 0, yaw: 0, sp: 0, v0: 8, a: 0, wob: rnd() * 6.28, wob2: rnd() * 6.28, wa: .1 + rnd() * .14, spin: 0, steer: 0, steerT: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, bounce: 0, bounceV: 0, brake: 0, alarm: 0, honkCd: 2 + rnd() * 8, waitT: 0, brakeCd: 0, vx: 0, vz: 0, latOff: 0, visible: true, plate: [pl(), pl()], prevYaw: undefined, dirt: .25 + rnd() * .75, fade: rnd() < .5 ? rnd() * .8 : rnd() * .25, seed: rnd(), jit: [(rnd() - .5) * .1, (rnd() - .5) * .08, (rnd() - .5) * .06], tint: [1 + (rnd() - .5) * .1, 1 + (rnd() - .5) * .1, 1 + (rnd() - .5) * .1], lampOn: rnd() < .4 ? 1 : 0 };
    V.push(v); return v;
  };
  const LANES = [{ road: 0, dir: 1, c: MAIN.lanes[0].x, L: 320, o: -160 }, { road: 0, dir: -1, c: MAIN.lanes[1].x, L: 320, o: 160 }, { road: 1, dir: 1, c: CROSS.lanes[0].z, L: 210, o: -105 }, { road: 1, dir: -1, c: CROSS.lanes[1].z, L: 210, o: 105 }];
  const mixMove = [['oldtaxi', 5], ['newtaxi', 4], ['saloon', 5], ['hatch', 3], ['microbus', 3], ['pickup', 2], ['tuktuk', 2], ['motorbike', 2]];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const seq = []; for (const [id, n] of mixMove) for (let i = 0; i < n; i++) seq.push(TI[id]); shuffle(seq);
  let si = 0; const counts = [6, 6, 5, 5];
  LANES.forEach((ln, li) => {
    ln.cars = []; const n = counts[li], gapL = ln.L / n;
    for (let i = 0; i < n; i++) {
      const v = newV(seq[si++], 1); v.lane = li; v.p = (i * gapL + rnd() * gapL * .5 + [0, 30, 40, 10][li]) % ln.L; v.v0 = ln.road ? 6 + rnd() * 3 : 7 + rnd() * 4;
      if (v.id === 'tuktuk') v.v0 = 5 + rnd() * 1.5; if (v.id === 'motorbike') v.v0 += 1.5; if (v.id === 'microbus') v.v0 += 1;
      v.sp = v.v0 * .6; ln.cars.push(v); moving.push(v);
    }
    ln.cars.sort((a, b) => a.p - b.p);
  });
  const parkMix = [['oldtaxi', 5], ['newtaxi', 2], ['saloon', 8], ['hatch', 5], ['microbus', 2], ['pickup', 2], ['tuktuk', 1], ['motorbike', 1]];
  const pseq = []; for (const [id, n] of parkMix) for (let i = 0; i < n; i++) pseq.push(TI[id]); shuffle(pseq);
  let pi = 0;
  for (const side of [0, 1]) {
    const px = MAIN.park[side]; let z = -138 + rnd() * 6;
    for (let k = 0; k < 13; k++) {
      const v = newV(pseq[pi++], 0), moto = v.id === 'motorbike', len = v.hz * 2 * (moto ? .6 : 1); let zc = z + len / 2;
      for (let r = 0; r < 2; r++) {
        if (Math.abs(zc - CROSS.z) < CROSS.road + 5 + v.hz) zc = CROSS.z + CROSS.road + 5 + v.hz + .2;
        if (side === 0 && Math.abs(zc) < 6 + v.hz) zc = 6 + v.hz + .2;
      }
      v.x = px + (rnd() - .5) * .3 * (moto ? 3 : 1); v.z = zc; v.yaw = (side === 0 ? 0 : Math.PI) + (rnd() - .5) * .1; v.steerT = (rnd() - .5) * .3;
      if (moto) { v.x = px + (side === 0 ? -.4 : .4); v.yaw += (rnd() - .5) * .5; }
      z = zc + len / 2 + 2.5 + rnd() * (rnd() < .3 ? 14 : 6); parked.push(v);
    }
  }
  const dynV = [...moving, ...parked];
  for (const d of opts.display || []) { const ti = typeof d.type === 'number' ? d.type : TI[d.type], v = newV(ti, 2), pal = PAL[v.id][d.pal ?? 0]; v.col = d.col ?? pal[0]; v.acc = d.acc ?? pal[1] ?? pal[0]; v.x = d.x; v.z = d.z; v.yaw = d.yaw || 0; v.steerT = d.steer || 0; if (d.dirt !== undefined) v.dirt = d.dirt; if (d.fade !== undefined) v.fade = d.fade; }
  const dynamic = dynV.map(v => ({ x: v.x, z: v.z, yaw: v.yaw, hx: v.hx, hz: v.hz, h: v.h, vx: 0, vz: 0, type: v.id }));
  dynV.forEach((v, i) => { v.dyn = i; });

  // ---------- instanced meshes (per type, per LOD level: paint, paint2, detail, glass; plus wheels) ----------
  const per = TYPES.map(() => 0); for (const v of V) per[v.ti]++;
  const castShadow = opts.shadows !== false;
  const meshes = models.map((m, ti) => {
    const cap = per[ti];
    const levels = m.levels.map((lv, li) => {
      if (lv.tex) {
        const o = {}, I = n => new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage);
        const mkT = (geo, mat, name, shadow, attrs) => { const g = li > 0 ? geo.clone() : geo; for (const [k, n] of attrs) g.setAttribute(k, I(n)); const im = new THREE.InstancedMesh(g, mat, cap); im.name = `${m.id}-${li}-${name}`; im.frustumCulled = false; im.castShadow = castShadow && shadow && li === 0; im.receiveShadow = true; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(im); return im; };
        if (lv.body) o.body = mkT(lv.body, m.tex.body, 'body', true, [['aTint', 3], ['aVar', 3], ['aState', 3]]);
        if (lv.lamps) { o.lamps = mkT(lv.lamps, m.tex.lamps, 'lamps', false, [['aState', 3]]); o.lamps.renderOrder = 3; }
        if (lv.sign && m.tex.sign) o.sign = mkT(lv.sign, m.tex.sign, 'sign', false, []);
        if (lv.glass) { o.glass = mkT(lv.glass, m.tex.glass, 'glass', false, []); o.glass.renderOrder = 2; }
        o.parts = ['body', 'lamps', 'sign', 'glass'].filter(k => o[k]); o.n = 0; o.src = lv; o.tex = true; return o;
      }
      const o = {}, mk = (geo, mat, name, color, shadow) => {
        if (li > 0 && color) geo = geo.clone();
        const im = new THREE.InstancedMesh(geo, mat, cap); im.name = `${m.id}-${li}-${name}`; im.frustumCulled = false; im.castShadow = castShadow && shadow && li === 0; im.receiveShadow = true; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (color) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage)); }
        group.add(im); return im;
      };
      const paintMat = k => { const ms = lv.maps && lv.maps[k]; if (!ms) return mats.body; const c = mats.body.clone(); c.onBeforeCompile = mats.body.onBeforeCompile; c.normalMap = ms.normalMap; c.roughnessMap = ms.roughnessMap; c.aoMap = ms.aoMap; c.customProgramCacheKey = () => 'paintmaps'; return c; };
      if (lv.body) o.body = mk(lv.body, paintMat('paint'), 'paint', true, true);
      if (lv.accent) o.accent = mk(lv.accent, paintMat('paint2'), 'paint2', true, true);
      if (lv.detail) { o.detail = mk(lv.detail, mats.detail, 'detail', false, false); lv.detail.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage)); }
      if (lv.glass) { o.glass = mk(lv.glass, mats.glass, 'glass', false, false); o.glass.renderOrder = 2; }
      o.parts = ['body', 'accent', 'detail', 'glass'].filter(k => o[k]); o.n = 0; o.src = lv; return o;
    });
    const wim = new THREE.InstancedMesh(m.wheelGeo, m.wheelMat || mats.wheel, Math.max(1, cap * m.wheels.length)); wim.name = m.id + '-wheels'; wim.frustumCulled = false; wim.castShadow = false; wim.receiveShadow = true; wim.count = 0; wim.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(wim);
    let wimF = null; if (m.wheelGeoFar) { wimF = new THREE.InstancedMesh(m.wheelGeoFar, m.wheelMat, Math.max(1, cap * m.wheels.length)); wimF.name = m.id + '-wheels-far'; wimF.frustumCulled = false; wimF.castShadow = false; wimF.receiveShadow = true; wimF.count = 0; wimF.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(wimF); }
    return { levels, wheels: wim, wheelsFar: wimF, wn: 0, wnF: 0 };
  });
  const nP = V.reduce((a, v) => a + v.m.plates.length, 0);
  const plates = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), plateMat, Math.max(1, nP)); plates.name = 'plates'; plates.frustumCulled = false; plates.count = 0; plates.geometry.setAttribute('pIdx', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, nP)), 1).setUsage(THREE.DynamicDrawUsage)); plates.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(plates);
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: .85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat, V.length); blobs.name = 'blobs'; blobs.frustumCulled = false; blobs.count = 0; blobs.renderOrder = 1; blobs.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(blobs);

  const _base = new THREE.Matrix4(), _wm = new THREE.Matrix4(), _loc = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _c = new THREE.Color(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  const stats = { vehicles: V.length, moving: moving.length, parked: parked.length, visible: 0, sources: Object.fromEntries(models.map(m => [m.id, m.source])) };
  const self = { group, colliders: [], dynamic, stats, onHonk: null, onBrake: null, models, night: opts.night ?? 0 };
  const signal = t => { const c = ((t % SIG.period) + SIG.period) % SIG.period; return c >= SIG.main[0] && c < SIG.main[1] ? 'main' : c >= SIG.cross[0] && c < SIG.cross[1] ? 'cross' : 'none'; };
  self.signal = signal;
  self.bump = (i, ix, iz) => { const v = dynV[i]; if (!v) return; const c = Math.cos(v.yaw), s = Math.sin(v.yaw), lx = ix * c - iz * s, lz = ix * s + iz * c; v.rollV += clamp(lx * .22, -.6, .6); v.pitchV += clamp(lz * .22, -.6, .6); v.bounceV -= clamp(Math.hypot(ix, iz) * .05, 0, .5); v.alarm = 3; };
  const stopP = [37.5 + 160, 160 - 48.5, 97.5, 97.5];

  function stepMoving(dt, time, hero) {
    const sig = signal(time);
    for (let li = 0; li < 4; li++) {
      const ln = LANES[li], cars = ln.cars, n = cars.length, green = sig === (ln.road ? 'cross' : 'main');
      for (let i = 0; i < n; i++) {
        const v = cars[i], ld = cars[(i + 1) % n]; let gap = 1e9, dv = 0;
        if (n > 1) { let d = ld.p - v.p; if (d <= 0) d += ln.L; gap = d - v.hz - ld.hz; dv = v.sp - ld.sp; }
        const toLine = stopP[li] - v.p - v.hz - .3;
        if (!green && toLine > -.5 && toLine < 90) { const stopDist = v.sp * v.sp / (2 * 4.5); if (toLine > stopDist * .7 || v.sp < 1.5) if (toLine < gap) { gap = Math.max(.01, toLine); dv = v.sp; } }
        let blocked = false;
        if (hero) {
          const hl = ln.road ? hero.z : hero.x, hp = ln.road ? hero.x : hero.z, lat = Math.abs(hl - ln.c - v.latOff), along = ln.dir * (hp - (ln.o + ln.dir * v.p));
          if (lat < v.hx + .55 && along > 0 && along < 40) { const g2 = along - v.hz - .45, hv = ln.dir * (ln.road ? hero.vx : hero.vz); if (g2 < gap) { gap = Math.max(.01, g2); dv = v.sp - Math.max(0, hv || 0); if (g2 < 14) blocked = true; } }
        }
        const s0 = 2.4, T = 1.1, ac = 2.0, b = 3.2, vr = v.sp / v.v0, sStar = s0 + Math.max(0, v.sp * T + v.sp * dv / (2 * Math.sqrt(ac * b)));
        let a = ac * (1 - vr * vr * vr * vr - (gap < 1e8 ? (sStar / Math.max(gap, .05)) ** 2 : 0)); a = clamp(a, -7, ac);
        v.a += (a - v.a) * Math.min(1, dt * 6); v.sp = Math.max(0, v.sp + v.a * dt); if (v.sp < .02 && a < 0) v.sp = 0;
        v.p += v.sp * dt; if (v.p >= ln.L) v.p -= ln.L;
        if (blocked && v.sp < .6) { v.waitT += dt; v.honkCd -= dt; if (v.waitT > 1.3 && v.honkCd <= 0) { v.honkCd = 3.2 + rnd() * 1.5; self.onHonk && self.onHonk(v.x, v.z, v.id); } } else { v.waitT = 0; v.honkCd = Math.max(v.honkCd - dt * .25, 0); if (v.honkCd <= 0 && !blocked) v.honkCd = 12 + rnd() * 25; }
        const bt = clamp((-v.a - .25) / 1.6, 0, 1) + (v.sp < .3 && !green && toLine < 6 ? 1 : 0); v.brake += (clamp(bt, 0, 1) - v.brake) * Math.min(1, dt * 10);
        v.brakeCd -= dt; if (v.a < -3.2 && v.sp > 2 && v.brakeCd <= 0) { v.brakeCd = 3; self.onBrake && self.onBrake(v.x, v.z, v.id); }
        const k1 = .21, k2 = .07, A1 = v.wa, A2 = v.wa * .6;
        const lat = A1 * Math.sin(v.p * k1 + v.wob) + A2 * Math.sin(v.p * k2 + v.wob2), latV = (A1 * k1 * Math.cos(v.p * k1 + v.wob) + A2 * k2 * Math.cos(v.p * k2 + v.wob2)) * v.sp;
        v.latOff = lat; const along = ln.o + ln.dir * v.p; let vx, vz;
        if (ln.road === 0) { v.x = ln.c + lat; v.z = along; vx = latV; vz = ln.dir * Math.max(v.sp, 2); } else { v.z = ln.c + lat; v.x = along; vz = latV; vx = ln.dir * Math.max(v.sp, 2); }
        v.yaw = Math.atan2(vx, vz); const sc = v.sp / Math.max(v.sp, 2); v.vx = vx * sc; v.vz = vz * sc;
        v.visible = ln.road === 0 ? Math.abs(v.z) < 150 : Math.abs(v.x) < 95;
      }
    }
  }

  const FAR2 = 55 * 55, FAR2T = 32 * 32, R2 = 175 * 175;
  function update(dt, time, hero) {
    dt = Math.min(dt, .05); if (dt <= 0) return;
    stepMoving(dt, time, hero);
    for (const v of V) {
      if (v.mode === 1) {
        let dy = v.prevYaw === undefined ? 0 : v.yaw - v.prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); v.prevYaw = v.yaw;
        v.steerT = clamp(Math.atan2((dy / dt) * 2.5, Math.max(v.sp, 1.5)), -.5, .5); v.spin += v.sp * dt;
      }
      v.steer += (v.steerT - v.steer) * Math.min(1, dt * 8);
      const target = v.mode === 1 ? clamp(-v.a * .0045, -.018, .018) : 0;
      v.pitchV += (90 * (target - v.pitch) - 9 * v.pitchV) * dt; v.pitch += v.pitchV * dt;
      v.rollV += (110 * -v.roll - 8 * v.rollV) * dt; v.roll += v.rollV * dt;
      v.bounceV += (140 * -v.bounce - 10 * v.bounceV) * dt; v.bounce += v.bounceV * dt;
      if (v.alarm > 0) v.alarm -= dt;
    }
    for (const v of dynV) { const d = dynamic[v.dyn]; d.x = v.x; d.z = v.z; d.yaw = v.yaw; d.vx = v.vx; d.vz = v.vz; }
    const hx = hero ? hero.x : 0, hz = hero ? hero.z : 0;
    for (const mm of meshes) { for (const lv of mm.levels) lv.n = 0; mm.wn = 0; mm.wnF = 0; }
    let pc = 0, bc = 0, vis = 0;
    for (const v of V) {
      if (v.mode === 1 && !v.visible) continue;
      const dx = v.x - hx, dz = v.z - hz, d2 = dx * dx + dz * dz; if (d2 > R2) continue; vis++;
      const mm = meshes[v.ti], m = v.m, isFar = mm.levels.length > 1 && d2 > (m.textured ? FAR2T : FAR2), lv = isFar ? mm.levels[1] : mm.levels[0], slot = lv.n++, wmesh = isFar && mm.wheelsFar ? mm.wheelsFar : mm.wheels;
      _e.set(v.pitch, v.yaw, v.roll, 'YXZ'); _q.setFromEuler(_e); _base.compose(_p.set(v.x, v.bounce, v.z), _q, _s.set(1, 1, 1));
      for (const k of lv.parts) lv[k].instanceMatrix.array.set(_base.elements, slot * 16);
      const blink = v.alarm > 0 ? Math.floor(time * 3.6) % 2 : 0, hl = v.mode === 0 ? 0 : Math.max(v.lampOn * .55, self.night); // parked: lights off
      if (lv.tex) {
        const b = lv.body.geometry.attributes; if (m.repaint) { _c.setHex(v.col).offsetHSL(v.jit[0] * .3, v.jit[1], v.jit[2]); b.aTint.array[slot * 3] = _c.r; b.aTint.array[slot * 3 + 1] = _c.g; b.aTint.array[slot * 3 + 2] = _c.b; } else { b.aTint.array[slot * 3] = v.tint[0]; b.aTint.array[slot * 3 + 1] = v.tint[1]; b.aTint.array[slot * 3 + 2] = v.tint[2]; }
        b.aVar.array[slot * 3] = v.dirt; b.aVar.array[slot * 3 + 1] = v.fade; b.aVar.array[slot * 3 + 2] = v.seed; const st = b.aState.array; st[slot * 3] = v.brake; st[slot * 3 + 1] = hl; st[slot * 3 + 2] = blink;
        if (lv.lamps) { const s2 = lv.lamps.geometry.attributes.aState.array; s2[slot * 3] = v.brake; s2[slot * 3 + 1] = hl; s2[slot * 3 + 2] = blink; }
      } else {
        _c.setHex(v.col).offsetHSL(v.jit[0] * .3, v.jit[1], v.jit[2]); if (lv.body) lv.body.setColorAt(slot, _c); if (lv.accent) { _c.setHex(v.acc).offsetHSL(0, v.jit[1] * .5, v.jit[2]); lv.accent.setColorAt(slot, _c); }
        for (const k of ['body', 'accent']) if (lv[k]) { const a = lv[k].geometry.attributes.aVar.array; a[slot * 3] = v.dirt; a[slot * 3 + 1] = v.fade; a[slot * 3 + 2] = v.seed; }
        if (lv.detail) { const st = lv.detail.geometry.attributes.aState.array; st[slot * 3] = v.brake; st[slot * 3 + 1] = hl; st[slot * 3 + 2] = blink; }
      }
      _e.set(0, v.yaw, 0, 'YXZ'); _q.setFromEuler(_e); _wm.compose(_p.set(v.x, 0, v.z), _q, _s.set(1, 1, 1));
      for (const w of m.wheels) {
        const flip = w.x < 0, spin = (flip ? -1 : 1) * v.spin / w.r;
        _e.set(spin, 0, 0, 'YXZ'); _q.setFromEuler(_e); _e.set(0, (w.steer ? v.steer : 0) + (flip ? Math.PI : 0), 0, 'YXZ'); _q2.setFromEuler(_e); _q2.multiply(_q);
        _loc.compose(_p.set(w.x, w.y, w.z), _q2, _s.set(w.sx, w.sy, w.sz)); _loc.premultiply(_wm); wmesh.instanceMatrix.array.set(_loc.elements, (wmesh === mm.wheels ? mm.wn++ : mm.wnF++) * 16);
      }
      for (let k = 0; k < m.plates.length; k++) { const p = m.plates[k]; _e.set(0, p.ry, 0, 'YXZ'); _q.setFromEuler(_e); _loc.compose(_p.set(p.x, p.y, p.z), _q, _s.set(p.w, p.h, 1)); _loc.premultiply(_base); plates.instanceMatrix.array.set(_loc.elements, pc * 16); plates.geometry.attributes.pIdx.array[pc++] = v.plate[k % 2]; }
      _e.set(0, v.yaw, 0, 'YXZ'); _q.setFromEuler(_e); _loc.compose(_p.set(v.x, .03, v.z), _q, _s.set(m.hx * 2.5, 1, m.hz * 2.2)); blobs.instanceMatrix.array.set(_loc.elements, bc++ * 16);
    }
    for (const mm of meshes) {
      for (const lv of mm.levels) for (const k of lv.parts) { const im = lv[k], at = im.geometry.attributes; im.count = lv.n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) { im.instanceColor.needsUpdate = true; at.aVar.needsUpdate = true; } if (at.aState) at.aState.needsUpdate = true; if (at.aTint) { at.aTint.needsUpdate = true; at.aVar.needsUpdate = true; } }
      mm.wheels.count = mm.wn; mm.wheels.instanceMatrix.needsUpdate = true; if (mm.wheelsFar) { mm.wheelsFar.count = mm.wnF; mm.wheelsFar.instanceMatrix.needsUpdate = true; }
    }
    plates.count = pc; plates.instanceMatrix.needsUpdate = true; plates.geometry.attributes.pIdx.needsUpdate = true; blobs.count = bc; blobs.instanceMatrix.needsUpdate = true;
    stats.visible = vis;
  }
  self.update = update;
  update(.016, 0, { x: 0, z: 0, vx: 0, vz: 0 });
  return self;
}
export { TYPES, TI };
