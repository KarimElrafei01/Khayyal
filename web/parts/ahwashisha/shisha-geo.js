// Loads the Sculta GLBs and gives each vertex its material (colour, texture layer, metal, roughness, glow) and tiling coordinates.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { toCreasedNormals, mergeGeometries, mergeVertices } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAYER } from './shisha-tex.js';

// col: tint over the texture; map: 'lathe' (around the upright axis: u turns, v metres*sv), 'flat' (from above), 'box'
const MAT = {
  nickel: { col: 0xc4bfb2, layer: LAYER.metal, metal: .95, rough: .30, map: 'lathe', ru: 1, sv: 6 },
  ribbed: { col: 0xbdb7a9, layer: LAYER.metal, metal: .95, rough: .26, map: 'lathe', ru: 1, sv: 6 },
  plate: { col: 0xc0bbae, layer: LAYER.plate, metal: .9, rough: .34, map: 'flat', sv: 1 / .21 },
  brass: { col: 0xc29544, layer: LAYER.metal, metal: .95, rough: .32, map: 'lathe', ru: 1, sv: 7 },
  iron: { col: 0x3b352f, layer: LAYER.iron, metal: .55, rough: .6, map: 'box', sv: 6 },
  tin: { col: 0x77736a, layer: LAYER.iron, metal: .7, rough: .55, map: 'box', sv: 5 },
  wood: { col: 0xffffff, layer: LAYER.wood, metal: 0, rough: .42, map: 'lathe', ru: 1, sv: 5 },
  dwood: { col: 0x70412a, layer: LAYER.wood, metal: 0, rough: .3, map: 'lathe', ru: 1, sv: 5 },
  band: { col: 0xd8a640, layer: LAYER.hose, metal: .15, rough: .7, map: 'lathe', ru: 3, sv: 30 },
  clay: { col: 0xffffff, layer: LAYER.clay, metal: 0, rough: .9, map: 'lathe', ru: 1, sv: 1 / .0815, v0: .691 },
  foil: { col: 0x9d9b94, layer: LAYER.foil, metal: .92, rough: .36, map: 'flat', sv: 1 / .088 },
  paper: { col: 0xffffff, layer: LAYER.paper, metal: 0, rough: .85, map: 'lathe', ru: 2, sv: 1 / .029, v0: .668 },
  tobacco: { col: 0xffffff, layer: LAYER.tobacco, metal: 0, rough: .75, map: 'box', sv: 16 },
  coal: { col: 0xffffff, layer: LAYER.coal, metal: 0, rough: .9, map: 'box', sv: 20, glow: 1 },
  ash: { col: 0xd8d4cc, layer: LAYER.smooth, metal: 0, rough: 1, map: 'box', sv: 20 },
  cloth: { col: 0x1d6b48, layer: LAYER.cloth, metal: 0, rough: .85, map: 'lathe', ru: 3, sv: 10 },
  plastic: { col: 0xe6e3d8, layer: LAYER.smooth, metal: 0, rough: .22, map: 'box', sv: 8 },
  rubber: { col: 0x2a2520, layer: LAYER.iron, metal: 0, rough: .8, map: 'box', sv: 14 },
  glass: { col: 0xffffff, layer: LAYER.smooth, metal: 0, rough: .05, map: 'lathe', ru: 1, sv: 1 / .2, v0: .02 },
  water: { col: 0xffffff, layer: LAYER.smooth, metal: 0, rough: .05, map: 'lathe', ru: 1, sv: 5 },
};

function dress(g, name) {
  const m = MAT[name] || MAT.iron, P = g.attributes.position, Nr = g.attributes.normal, n = P.count;
  const uv = new Float32Array(n * 2), col = new Float32Array(n * 3), am = new Float32Array(n * 4), c = new THREE.Color(m.col);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (m.map === 'lathe') { uv[i * 2] = (Math.atan2(x, z) / (Math.PI * 2) + .5) * m.ru; uv[i * 2 + 1] = (y - (m.v0 || 0)) * m.sv; }
    else if (m.map === 'flat') { uv[i * 2] = x * m.sv + .5; uv[i * 2 + 1] = z * m.sv + .5; }
    else {
      const ax = Math.abs(Nr.getX(i)), ay = Math.abs(Nr.getY(i)), az = Math.abs(Nr.getZ(i));
      uv[i * 2] = (ax > ay && ax > az ? z : x) * m.sv; uv[i * 2 + 1] = (ay > ax && ay > az ? z : y) * m.sv;
    }
    // glow: 1 = coal; below .5 = how much of the coals' light falls on it (the bed, the foil, the rim of the bowl)
    const lit = name === 'tobacco' || name === 'foil' || name === 'clay' ? .45 * Math.max(0, 1 - Math.hypot(Math.hypot(x, z) - .012, (y - .782) * 1.6) / .034) : 0;
    col.set([c.r, c.g, c.b], i * 3); am.set([m.layer, m.metal, m.rough, m.glow || lit], i * 4);
  }
  // triangles across the seam of a lathe mapping
  if (m.map === 'lathe' && !g.index) for (let t = 0; t < n; t += 3) {
    const a = uv[t * 2], b = uv[t * 2 + 2], d = uv[t * 2 + 4];
    if (Math.max(a, b, d) - Math.min(a, b, d) > m.ru / 2) for (let k = 0; k < 3; k++) if (uv[(t + k) * 2] < m.ru / 2) uv[(t + k) * 2] += m.ru;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aM', new THREE.BufferAttribute(am, 4));
  return g;
}

// smooth noise in space, for the broken charcoal
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
function n3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = v => v * v * (3 - 2 * v), a = f(x - i), b = f(y - j), c = f(z - k), l = (p, q, t) => p + (q - p) * t;
  const s = (dj, dk) => l(hash(i, j + dj, k + dk), hash(i + 1, j + dj, k + dk), a);
  return l(l(s(0, 0), s(1, 0), b), l(s(0, 1), s(1, 1), b), c);
}

// the stem's bulb gets its flutes, the charcoal its broken faces, the ma'assel, foil and clay their hand made shape
function deform(g, name) {
  const P = g.attributes.position;
  g.computeBoundingBox(); const C = g.boundingBox.getCenter(new THREE.Vector3()), S = g.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5), seed = hash(C.x * 931, C.y * 517, C.z * 733) * 50;
  const planes = [...Array(7)].map((_, i) => ({ n: new THREE.Vector3(hash(i, seed, 1) - .5, hash(i, seed, 2) - .5, hash(i, seed, 3) - .5).normalize(), d: .52 + hash(i, seed, 4) * .34 }));
  const q = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (name === 'ribbed') { const k = 1 + .085 * (Math.abs(Math.sin(Math.atan2(x, z) * 8)) - .6) * Math.max(0, 1 - Math.abs(y - .582) / .032); x *= k; z *= k; }
    else if (name === 'coal') {
      q.set((x - C.x) / S.x, (y - C.y) / S.y, (z - C.z) / S.z);
      const k = .85 + n3(q.x * 1.6 + seed, q.y * 1.6, q.z * 1.6) * .6 + (n3(q.x * 4 + seed, q.y * 4, q.z * 4) - .5) * .35; q.multiplyScalar(k);
      for (const p of planes) { const o = q.dot(p.n) - p.d; if (o > 0) q.addScaledVector(p.n, -o); }   // broken off flat
      x = C.x + q.x * S.x * 1.12; y = C.y + q.y * S.y * 1.12; z = C.z + q.z * S.z * 1.12;
    }
    else if (name === 'tobacco') { const n = n3(x * 260, y * 260, z * 260) - .5, m = n3(x * 620, y * 620, z * 620) - .5; y += n * .0036 + m * .0022; x += m * .0016; z += n * .0016; }
    else if (name === 'foil') { const n = n3(x * 300, y * 90, z * 300) - .5; y += n * .0018 + (n3(x * 800, 5, z * 800) - .5) * .0012; const k = 1 + (n3(Math.atan2(x, z) * 9, 3, 1) - .5) * .06 * Math.max(0, (.773 - y) / .01); x *= k; z *= k; }
    else if (name === 'clay' && y > .755) { const a = Math.atan2(x, z); y += Math.sin(a * 3 + 1) * .0011 + Math.sin(a * 7) * .0006; }
    P.setXYZ(i, x, y, z);
  }
}

// dirt stays in the necks of the turned stem: darker where the radius is small beside its neighbours
function grime(g) {
  const P = g.attributes.position, A = g.attributes.aM, C = g.attributes.color, B = .004, top = new Map();
  const r = i => Math.hypot(P.getX(i), P.getZ(i)), turned = i => A.getX(i) === LAYER.metal && r(i) < .05;
  for (let i = 0; i < P.count; i++) if (turned(i)) { const k = Math.round(P.getY(i) / B); top.set(k, Math.max(top.get(k) || 0, r(i))); }
  for (let i = 0; i < P.count; i++) if (turned(i)) {
    const k = Math.round(P.getY(i) / B); let m = 0; for (let j = -3; j <= 3; j++) m = Math.max(m, top.get(k + j) || 0);
    const d = 1 - Math.min(.55, Math.max(0, 1 - r(i) / m) * 1.15);
    C.setXYZ(i, C.getX(i) * d, C.getY(i) * d * .96, C.getZ(i) * d * .9);
  }
}

const BASE = new URL('./', import.meta.url).href;

// -> { solid, glass, water } (glass and water may be null), non indexed; solid is indexed
export async function loadPart(loader, name) {
  const gltf = await loader.loadAsync(BASE + 'shisha-' + name + '.glb'), bag = { solid: [], glass: [], water: [] };
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const mat = o.material.name; let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (['ribbed', 'coal', 'clay', 'tobacco', 'foil'].includes(mat)) { if (g.index) g = g.toNonIndexed(); deform(g, mat); }
    g = toCreasedNormals(g, mat === 'coal' ? .55 : mat === 'ribbed' || mat === 'tobacco' ? 1.1 : mat === 'foil' ? .45 : .75);
    bag[mat === 'glass' || mat === 'water' ? mat : 'solid'].push(dress(g, mat));
  });
  const one = a => a.length ? mergeVertices(mergeGeometries(a), 1e-5) : null;
  const solid = one(bag.solid); if (solid && /^(near|mid)$/.test(name)) grime(solid);
  return { solid, glass: one(bag.glass), water: one(bag.water) };
}

export async function loadAll() {
  const L = new GLTFLoader(), names = ['tongs'];
  for (const l of ['near', 'mid', 'far']) names.push(l, 'mouth-' + l, 'brazier-' + l, 'rack-' + l);
  const got = await Promise.all(names.map(n => loadPart(L, n)));
  return Object.fromEntries(names.map((n, i) => [n, got[i]]));
}
