// The flyover (6th of October style): the raised road along DECK in plan.js, its ramps, girder, piers, parapets, lamps, road signs and billboards.
// makeFlyover(opts) -> { group, colliders, chunks, lampPositions, update, stats }. The top of the road is exactly deckY(x); its colliders never include it.
// Two meshes per 48 m chunk: "struct" (all concrete, asphalt and steel, one material) and "print" (billboard ads and signs, one atlas).
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { DECK, RIVER, LOTS, heightOf, deckY } from './plan.js';
import { makeRoadCanvas, makeConcreteCanvas, makeAtlas } from './flyover-tex.js';

const PARTS = new URL('../parts/flyover/', import.meta.url).href, TEX = new URL('../city/tex/', import.meta.url).href;
const Z = DECK.z, H = DECK.h, T = DECK.thick, HALF = DECK.half, IN = 7.2, CH = 48, XA = DECK.down0, XB = DECK.up0;
const K = { road: 0, conc: 1, steel: 2, galv: 3, lamp: 4, wet: 5 };
const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const COL = { conc: C(0xd2c8b8), soffit: C(0x8d867c), coping: C(0xded5c4), pier: C(0xc4baa9), rail: C(0x39443f), dark: C(0x26282a), galv: C(0x8b8d8a), paint: C(0x3b3f43), board: C(0x55585a), yellow: C(0xb48a22), black: C(0x1a1a1a), rubber: C(0x141414), rust: C(0x6e4a30), block: C(0x9d8f7c), lamp: C(0xffc878), pipe: C(0x6d6a63) };
const yAt = x => (x <= XA || x >= XB ? 0 : deckY(x));
// where the ramps are too low to walk under (underside below 2.2 m) they stand on solid walls
const solve = (lo, hi, v) => { const up = yAt(hi) > yAt(lo); for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if ((yAt(m) < v) === up) lo = m; else hi = m; } return (lo + hi) / 2; };
const WALL_W = solve(XA, DECK.down1, 3.5), WALL_E = solve(DECK.up1, XB, 3.5);
const RIVER_PIERS = [-166, -189, -212, -235, -258, -281]; // the same spacing as the old bridge, so boats and weeds already miss them
const LAND_PIERS = [-332, -306, -136, -112, -86, -60, -34, -8, 18, 44, 70, 96].filter(x => x > WALL_W + 3 && x < WALL_E - 3);
const PIER_XS = [...RIVER_PIERS, ...LAND_PIERS];

// ---------------------------------------------------------------- geometry builder
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
// (a plain loop: TypedArray.from with a mapping function is several times slower)
const pack = (T, a, k) => { const o = new T(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.round(a[i] * k); return o; };
let boxN = 0; // every box a hair different, so faces that meet in one plane do not flicker
class Mesh_ {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.k = []; this.i = []; this.v = 0; }
  vert(p, n, col, k, u, v) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); this.k.push(k); this.uv.push(u, v); return this.v++; }
  // a flat quad, corners in order around it; `out` says which side is the front
  quad(P, out, col, k, uv, cols) {
    _a.set(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]); _b.set(P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]); _n.crossVectors(_a, _b);
    if (_n.lengthSq() < 1e-10) { _b.set(P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]); _n.crossVectors(_a, _b); }
    _n.normalize(); const flip = _n.x * out[0] + _n.y * out[1] + _n.z * out[2] < 0; if (flip) _n.negate(); const n = [_n.x, _n.y, _n.z], s = this.v;
    for (let j = 0; j < 4; j++) this.vert(P[j], n, cols ? cols[j] : col, k, uv ? uv[j][0] : 0, uv ? uv[j][1] : 0);
    if (flip) this.i.push(s, s + 2, s + 1, s, s + 3, s + 2); else this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  // box centred at c with half axes ax, ay, az (vectors)
  obox(c, ax, ay, az, col, k = K.steel, skip = '') {
    const P = (i, j, l) => [c[0] + ax[0] * i + ay[0] * j + az[0] * l, c[1] + ax[1] * i + ay[1] * j + az[1] * l, c[2] + ax[2] * i + ay[2] * j + az[2] * l];
    const neg = v => [-v[0], -v[1], -v[2]];
    if (!skip.includes('X')) this.quad([P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1)], ax, col, k);
    if (!skip.includes('x')) this.quad([P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), P(-1, -1, 1)], neg(ax), col, k);
    if (!skip.includes('Y')) this.quad([P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1)], ay, col, k);
    if (!skip.includes('y')) this.quad([P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], neg(ay), col, k);
    if (!skip.includes('Z')) this.quad([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], az, col, k);
    if (!skip.includes('z')) this.quad([P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1)], neg(az), col, k);
  }
  box(x, y, z, sx, sy, sz, col, k = K.steel, yaw = 0, skip = '') { const j = (boxN = (boxN + 1) % 11) * .0006; sx += j; sy += j; sz += j; const s = Math.sin(yaw), c = Math.cos(yaw); this.obox([x, y, z], [c * sx / 2, 0, -s * sx / 2], [0, sy / 2, 0], [s * sz / 2, 0, c * sz / 2], col, k, skip); }
  // a square bar from p to q
  bar(p, q, t, col, k = K.steel, ends = false) {
    const d = _c.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = d.length(); if (L < 1e-4) return; d.divideScalar(L);
    const s = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = new THREE.Vector3().crossVectors(d, s).normalize(), v = new THREE.Vector3().crossVectors(d, u).normalize();
    this.obox([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [d.x * L / 2, d.y * L / 2, d.z * L / 2], [u.x * t / 2, u.y * t / 2, u.z * t / 2], [v.x * t / 2, v.y * t / 2, v.z * t / 2], col, k, ends ? '' : 'Xx');
  }
  // upright tube (tapered), smooth
  cyl(x, z, y0, y1, r0, r1, seg, col, k = K.steel, cap = true) {
    const s = this.v;
    for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); this.vert([x + c * r0, y0, z + q * r0], [c, 0, q], col, k, 0, 0); this.vert([x + c * r1, y1, z + q * r1], [c, 0, q], col, k, 0, 0); }
    for (let j = 0; j < seg; j++) { const a = s + j * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    if (cap) { const m = this.vert([x, y1, z], [0, 1, 0], col, k, 0, 0), t = this.v; for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; this.vert([x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1], [0, 1, 0], col, k, 0, 0); } for (let j = 0; j < seg; j++) this.i.push(m, t + j + 1, t + j); }
  }
  // an extruded plan polygon (convex, any order around), y0..y1, optionally narrower at the bottom
  prism(pts, y0, y1, col, k, o = {}) {
    let cx = 0, cz = 0; for (const p of pts) { cx += p[0] / pts.length; cz += p[1] / pts.length; }
    const low = o.low ?? pts, n = pts.length;
    for (let j = 0; j < n; j++) { const a = pts[j], b = pts[(j + 1) % n], la = low[j], lb = low[(j + 1) % n], out = [(a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - cz]; this.quad([[la[0], y0, la[1]], [lb[0], y0, lb[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], out, col, k); }
    for (const [ring, y, up] of [[pts, y1, 1], [low, y0, -1]]) { if (up < 0 && !o.bottom) continue; const s = this.v; for (const p of ring) this.vert([p[0], y, p[1]], [0, up, 0], col, k, 0, 0);
      for (let j = 1; j < n - 1; j++) { const [a, b, c] = [ring[0], ring[j], ring[j + 1]], ny = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]); if (ny * up > 0) this.i.push(s, s + j, s + j + 1); else this.i.push(s, s + j + 1, s + j); } }
  }
  // a module from a .glb, placed by matrix m
  add(mod, m, sx = 1) {
    const e = m.elements, nm = new THREE.Matrix3().getNormalMatrix(m);
    for (const part of mod) { const s = this.v, P = part.pos, N = part.nor;
      for (let j = 0; j < P.length; j += 3) { const x = P[j], y = P[j + 1], z = P[j + 2]; _n.set(N[j], N[j + 1], N[j + 2]).applyMatrix3(nm).normalize();
        this.vert([e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]], [_n.x, _n.y, _n.z], part.col, part.k, 0, 0); }
      for (const j of part.idx) this.i.push(s + j); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(pack(Int8Array, this.n, 127), 3, true)); g.setAttribute('uv', f(this.uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(pack(Uint8Array, this.c, 255), 3, true)); g.setAttribute('aK', new THREE.BufferAttribute(Uint8Array.from(this.k), 1));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); for (const k in this) if (Array.isArray(this[k])) this[k] = []; return g; // the build lists are not needed any more
  }
}
// printed faces (ads, signs): position, normal, atlas uv, local uv and how much they glow
class Print {
  constructor() { this.p = []; this.n = []; this.uv = []; this.l = []; this.g = []; this.i = []; this.v = 0; }
  // face centred at c, facing n (horizontal), w x h, showing atlas cell `cell`; never mirrored: u runs to the viewer's right
  face(c, n, w, h, cell, glow, ripple = 0, sx = 1, sy = 1) {
    const r = [n[2], 0, -n[0]], s = this.v;
    for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) {
      const a = i / sx, b = j / sy, d = ripple * Math.sin(a * 31 + b * 3) * Math.sin(Math.PI * b) * Math.sin(Math.PI * a);
      this.p.push(c[0] + r[0] * (a - .5) * w + n[0] * d, c[1] + (b - .5) * h, c[2] + r[2] * (a - .5) * w + n[2] * d);
      const t = ripple * Math.cos(a * 31 + b * 3) * 6 * Math.sin(Math.PI * b), l = Math.hypot(1, t); this.n.push((n[0] - r[0] * t) / l, 0, (n[2] - r[2] * t) / l);
      this.uv.push(cell.u0 + (cell.u1 - cell.u0) * a, cell.v0 + (cell.v1 - cell.v0) * b); this.l.push(a, b); this.g.push(glow); this.v++; }
    for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) { const q = s + j * (sx + 1) + i; this.i.push(q, q + 1, q + sx + 2, q, q + sx + 2, q + sx + 1); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('aL', f(this.l, 2)); g.setAttribute('aG', f(this.g, 1)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.v * 3).fill(70), 3, true)); // only the river's mirror reads this
    g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox(); for (const k in this) if (Array.isArray(this[k])) this[k] = []; return g; // the build lists are not needed any more
  }
}

// ---------------------------------------------------------------- assets
async function loadModules() {
  const L = new GLTFLoader(), out = {};
  await Promise.all(['flood', 'catwalk', 'lattice', 'base', 'lamphead'].map(async name => {
    const g = await L.loadAsync(PARTS + name + '.glb'), parts = []; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), flat = geo.index ? geo.toNonIndexed() : geo; flat.computeVertexNormals();
      const lens = o.material.name === 'lens', col = lens ? COL.lamp : [o.material.color.r, o.material.color.g, o.material.color.b], k = lens ? K.lamp : o.material.name === 'galv' ? K.galv : K.steel;
      parts.push({ pos: flat.attributes.position.array, nor: flat.attributes.normal.array, idx: Array.from({ length: flat.attributes.position.count }, (_, i) => i), col, k }); });
    out[name] = parts;
  }));
  return out;
}
async function loadAds() {
  const list = await fetch(PARTS + 'ads.json').then(r => (r.ok ? r.json() : { ads: [] })).catch(() => ({ ads: [] }));
  const got = await Promise.all([...(list.ads || []), ...(list.own ? [list.own] : [])].map(f => new Promise(res => { const im = new Image(); im.onload = () => res({ img: im, a: im.naturalWidth / im.naturalHeight, name: f, own: f === list.own }); im.onerror = () => { console.warn('flyover: ad not loaded', f); res(null); }; im.src = PARTS + f; })));
  return got.filter(Boolean);
}
const tl = new THREE.TextureLoader();
const tex = async (f, srgb) => { const t = await tl.loadAsync(TEX + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
function canvasTex(c, repeat = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// ---------------------------------------------------------------- materials
function structMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; varying float vK; varying vec3 vW, vWN; varying vec2 vU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vU = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tAsph, tAsphN, tRoad, tConc, tConcN; varying float vK; varying vec3 vW, vWN; varying vec2 vU;
      float fRough, fMetal; vec3 fBump, fGlow;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      fRough = .9; fMetal = 0.; fBump = vec3(0.); fGlow = vec3(0.);
      vec3 an = abs(vWN);
      vec2 cu = an.y > .6 ? vW.xz : vec2(an.x > an.z ? vW.z : vW.x, vW.y);
      if (vK < .5) {
        vec3 a = texture2D(tAsph, vW.xz / 2.6).rgb; float big = texture2D(tAsph, vW.xz / 41.).g;
        vec3 base = a * (.55 + 1.9 * big);
        vec4 o = texture2D(tRoad, vU);
        diffuseColor.rgb = mix(base, o.rgb * (.55 + 1.6 * a.g), o.a);
        fRough = mix(.93, .72, o.a);
        vec3 n = texture2D(tAsphN, vW.xz / 2.6).xyz * 2. - 1.; fBump = vec3(n.x, 0., n.y) * .7 * (1. - o.a * .6);
      } else if (vK < 1.5 || vK > 4.5) {
        vec3 c = texture2D(tConc, cu / 6.).rgb;
        diffuseColor.rgb *= c;
        vec3 n = texture2D(tConcN, cu / 2.4).xyz * 2. - 1.;
        fBump = (an.y > .6 ? vec3(n.x, 0., n.y) : an.x > an.z ? vec3(0., n.y, n.x) : vec3(n.x, n.y, 0.)) * .55;
        if (vK > 4.5) { // standing in the river: wet below the line, a band of algae, a pale crust above it
          float h = vW.y - ${RIVER.y.toFixed(2)} + (c.g - .2) * .9;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.025, .045, .014) * (.4 + 3. * c.g), 1. - smoothstep(.22, .55, h));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .38, .30) * c * 2., smoothstep(.5, .6, h) * (1. - smoothstep(.66, .95, h)) * .6);
          fRough = mix(.22, .9, smoothstep(.15, .7, h));
        }
      } else if (vK < 3.5) {
        float g = texture2D(tConc, cu / 2.1 + .37).g;
        diffuseColor.rgb *= .45 + 1.7 * g;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .045, .02), smoothstep(.62, .9, texture2D(tConc, cu / 3.7).r * 2.2) * .5);
        fRough = vK < 2.5 ? .55 : .42; fMetal = vK < 2.5 ? .25 : .6;
      } else { fGlow = diffuseColor.rgb * 2.6; diffuseColor.rgb *= .5; fRough = .3; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(fBump, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += fGlow;');
  };
  m.customProgramCacheKey = () => 'flyover-struct';
  return m;
}
function printMaterial(atlas) {
  const m = new THREE.MeshStandardMaterial({ map: atlas, roughness: .5, metalness: 0, envMapIntensity: .5 , polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aL; attribute float aG; varying vec2 vL; varying float vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = aL; vG = aG;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vL; varying float vG;')
      .replace('#include <emissivemap_fragment>', `
      // the floodlights under the board: bright fans at the bottom that spread and fade upwards
      float fan = .5 + .5 * cos(vL.x * 6.2832 * 4.); fan = mix(pow(fan, 3.) * 1.3 + .45, .9, smoothstep(.0, .75, vL.y));
      totalEmissiveRadiance = diffuseColor.rgb * vG * fan * (1.15 - .5 * vL.y);`);
  };
  m.customProgramCacheKey = () => 'flyover-print';
  return m;
}

// ---------------------------------------------------------------- the part
export async function makeFlyover(opts = {}) {
  const T0 = performance.now();
  const [mod, ads, tAsph, tAsphN, conc, tConcN] = await Promise.all([loadModules(), loadAds(), tex('asphalt_color.jpg', true), tex('asphalt_normal.jpg'), new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = TEX + 'concrete_color.jpg'; }), tex('concrete_normal.jpg')]);
  const T1 = performance.now();
  const atlas = makeAtlas(ads);
  const U = { tAsph: { value: tAsph }, tAsphN: { value: tAsphN }, tRoad: { value: canvasTex(makeRoadCanvas()) }, tConc: { value: canvasTex(makeConcreteCanvas(conc)) }, tConcN: { value: tConcN } };
  const T2 = performance.now();
  const sm = structMaterial(U), atlasTex = canvasTex(atlas.canvas, false), pm = printMaterial(atlasTex);
  atlasTex.onUpdate = () => { atlasTex.onUpdate = null; atlas.canvas.width = atlas.canvas.height = 1; };

  const group = new THREE.Group(); group.name = 'flyover';
  const colliders = [], lampPositions = [], chunkMap = new Map(), stats = { ads: ads.length, boards: 0, faces: 0 };
  const chunk = x => { const i = Math.floor(Math.min(XB - 1, Math.max(XA, x)) / CH); let c = chunkMap.get(i); if (!c) chunkMap.set(i, c = { i, near: new Mesh_(), far: new Mesh_(), print: new Print() }); return c; };
  const col = (x0, x1, y0, y1, z0, z1) => colliders.push({ x0, x1, y0, y1, z0, z1 });
  const colC = (x, z, sx, sz, y0, y1) => col(x - sx / 2, x + sx / 2, y0, y1, z - sz / 2, z + sz / 2);

  // ====================================================== the deck: swept along x, so the road surface is deckY itself
  const stations = (a, b, step) => { const cut = [a, b, WALL_W, WALL_E, DECK.down1, DECK.up1]; for (let x = Math.ceil(a / step) * step; x < b; x += step) cut.push(x); for (let x = Math.ceil(a / CH) * CH; x < b; x += CH) cut.push(x); return [...new Set(cut.filter(x => x >= a && x <= b))].sort((p, q) => p - q).filter((x, i, l) => !i || x - l[i - 1] > 1e-3); };
  // one strip of the cross-section: from (u0, v0) to (u1, v1), v measured from the road surface
  const strip = (M, a, b, u0, v0, u1, v1, out, color, kind, uvf, color1) => M.quad([[a, yAt(a) + v0, Z + u0], [b, yAt(b) + v0, Z + u0], [b, yAt(b) + v1, Z + u1], [a, yAt(a) + v1, Z + u1]], out, color, kind, uvf && [uvf(a, u0), uvf(b, u0), uvf(b, u1), uvf(a, u1)], color1 && [color, color, color1, color1]);
  const roadUV = (x, u) => [x / 64, (u + HALF) / 15];
  const sweep = (step, near) => {
    const X = stations(XA, XB, step);
    for (let j = 0; j + 1 < X.length; j++) {
      const a = X[j], b = X[j + 1], xm = (a + b) / 2, M = chunk(xm)[near ? 'near' : 'far'], walled = xm < WALL_W || xm > WALL_E;
      strip(M, a, b, -IN, 0, IN, 0, [0, 1, 0], COL.conc, K.road, roadUV);
      for (const s of [-1, 1]) {
        strip(M, a, b, s * IN, 0, s * IN, .55, [0, 0, -s], COL.conc, K.conc);                      // inner face of the parapet
        strip(M, a, b, s * IN, .55, s * (HALF + .06), .55, [0, 1, 0], COL.coping, K.conc);          // coping
        strip(M, a, b, s * (HALF + .06), .55, s * (HALF + .06), .4, [0, 0, s], COL.coping, K.conc);
        if (near) strip(M, a, b, s * (HALF + .06), .4, s * HALF, .4, [0, -1, 0], COL.soffit, K.conc);
        strip(M, a, b, s * HALF, .4, s * HALF, -.38, [0, 0, s], COL.conc, K.conc);                  // the edge beam
        if (walled) { const ya = yAt(a), yb = yAt(b); if (Math.max(ya, yb) > .39) {
            M.quad([[a, -.02, Z + s * HALF], [b, -.02, Z + s * HALF], [b, Math.max(-.02, yb - .38), Z + s * HALF], [a, Math.max(-.02, ya - .38), Z + s * HALF]], [0, 0, s], COL.pier, K.conc);
          } } else {
          strip(M, a, b, s * HALF, -.38, s * 4.6, -.6, [0, -1, 0], COL.soffit, K.conc);             // wing of the box girder
          strip(M, a, b, s * 4.6, -.6, s * 4.05, -T, [0, -.3, s], COL.soffit, K.conc);              // web
        }
      }
      if (!walled) strip(M, a, b, -4.05, -T, 4.05, -T, [0, -1, 0], COL.soffit, K.conc);
    }
  };
  sweep(2, true); sweep(6, false);
  // the faces where the girder meets the solid ramps
  for (const [x, s] of [[WALL_W, 1], [WALL_E, -1]]) for (const M of [chunk(x).near, chunk(x).far]) M.quad([[x, -.02, Z - HALF], [x, -.02, Z + HALF], [x, yAt(x) - .38, Z + HALF], [x, yAt(x) - .38, Z - HALF]], [s, 0, 0], COL.pier, K.conc);

  // parapet railing, joints of the wall panels, the painted kerb
  for (let x = XA + 2; x < XB - 1; x += 2) {
    const M = chunk(x).near, y = yAt(x), y2 = yAt(Math.min(XB - .5, x + 2));
    for (const s of [-1, 1]) {
      const z = Z + s * 7.36;
      M.box(x, y + .83, z, .07, .56, .07, COL.rail, K.steel, 0, 'y'); M.box(x, y + .565, z, .16, .03, .14, COL.rust, K.steel, 0, 'y');
      if (x + 2 < XB - 1) { M.bar([x, y + 1.1, z], [x + 2, y2 + 1.1, z], .085, COL.rail); M.bar([x, y + .84, z], [x + 2, y2 + .84, z], .045, COL.rail); }
    }
  }
  for (let x = XA; x < XB; x += 2) { const F = chunk(x).far; for (const s of [-1, 1]) F.bar([x, yAt(x) + 1.05, Z + s * 7.36], [x + 2, yAt(x + 2) + 1.05, Z + s * 7.36], .1, COL.rail); }
  for (let x = XA + 6; x < XB - 4; x += 6) if (x < WALL_W || x > WALL_E) for (const s of [-1, 1]) if (yAt(x) > .7) chunk(x).near.box(x, (yAt(x) - .4) / 2, Z + s * (HALF + .012), .07, yAt(x) - .4, .02, COL.soffit, K.conc, 0, s > 0 ? 'z' : 'Z');
  // drain spouts under the edge, and expansion joints over every pier
  for (let x = XA + 30; x < XB - 20; x += 14) if (x > WALL_W && x < WALL_E) for (const s of [-1, 1]) { const M = chunk(x).near, y = yAt(x); M.cyl(x, Z + s * 6.9, y - .9, y - .42, .07, .07, 6, COL.pipe, K.galv); }
  for (const x of [...PIER_XS, WALL_W, WALL_E]) { const M = chunk(x).near, at = (d, v) => [x + d, yAt(x + d) + v, 0];
    for (const [d0, d1, v, color, kind] of [[-.11, -.035, .006, COL.paint, K.steel], [-.035, .035, .004, COL.black, K.steel], [.035, .11, .006, COL.paint, K.steel]]) { const a = at(d0, v), b = at(d1, v); M.quad([[a[0], a[1], Z - 6], [b[0], b[1], Z - 6], [b[0], b[1], Z + 6], [a[0], a[1], Z + 6]], [0, 1, 0], color, kind); }
    for (const s of [-1, 1]) M.box(x, yAt(x) + .2, Z + s * (HALF + .07), .05, .84, .02, COL.black, K.steel);
  }

  // ====================================================== colliders of deck, parapets and walls
  for (let x = XA; x < XB; x += 2) { const b = Math.min(XB, x + 2), lo = Math.min(yAt(x), yAt(b)), hi = Math.max(yAt(x), yAt(b));
    for (const s of [-1, 1]) col(x, b, lo - .3, hi + 1.12, Z + s * IN - (s < 0 ? .3 : 0), Z + s * IN + (s > 0 ? .3 : 0)); }
  for (let x = XA; x < XB; x += 3) { const b = Math.min(XB, x + 3); if (x >= WALL_W && b <= WALL_E) continue; const lo = Math.min(yAt(x), yAt(b)); if (lo > .15) col(x, b, 0, lo - .05, Z - HALF, Z + HALF); }
  for (let x = WALL_W; x < WALL_E; x += 6) { const b = Math.min(WALL_E, x + 6), lo = Math.min(yAt(x), yAt(b)); col(x, b, lo - T, lo - .05, Z - HALF, Z + HALF); }

  // ====================================================== piers
  const hex = (x, a, b, nose) => [[x - a, Z - b + nose], [x, Z - b], [x + a, Z - b + nose], [x + a, Z + b - nose], [x, Z + b], [x - a, Z + b - nose]];
  const round = (x, a, b) => { const p = []; for (const [s, from] of [[1, 0], [-1, Math.PI]]) for (let j = 0; j <= 5; j++) { const t = from + j / 5 * Math.PI; p.push([x + Math.cos(t) * a, Z + s * (b - a) + Math.sin(t) * a]); } return p; };
  for (const x of PIER_XS) {
    const wet = RIVER_PIERS.includes(x), c = chunk(x), M = c.near, under = yAt(x) - T, cap = Math.min(1.15, (under - .16) * .34), top = under - .16 - cap, y0 = wet ? -5.6 : 0, kind = wet ? K.wet : K.conc;
    const shaftB = wet ? 3.3 : 2.5, capB = 4.3;
    const shaft = wet ? hex(x, 1.1, shaftB, 1.3) : round(x, .95, shaftB);
    M.prism(shaft, y0, top, COL.pier, kind);
    const capTop = [[x - 1.3, Z - capB], [x + 1.3, Z - capB], [x + 1.3, Z + capB], [x - 1.3, Z + capB]], capLow = [[x - 1.05, Z - shaftB + .2], [x + 1.05, Z - shaftB + .2], [x + 1.05, Z + shaftB - .2], [x - 1.05, Z + shaftB - .2]];
    M.prism(capTop, top + cap * .55, top + cap, COL.coping, K.conc, { bottom: true });
    M.prism(capTop, top, top + cap * .55, COL.pier, K.conc, { low: capLow });
    for (const s of [-1, 1]) { M.box(x, under - .08, Z + s * 3.1, .8, .16, .7, COL.dark, K.steel); M.box(x, under - .14, Z + s * 3.1, 1.0, .05, .9, COL.rust, K.steel); }
    if (wet) { M.prism(hex(x, 1.75, 4.7, 2.0), -5.6, RIVER.y + .75, COL.pier, K.wet, { bottom: false }); M.prism(hex(x, 1.55, 4.4, 1.9), RIVER.y + .75, RIVER.y + 1.0, COL.coping, K.wet, { low: hex(x, 1.75, 4.7, 2.0) });
      for (let y = RIVER.y + 1.2; y < top; y += .42) { M.box(x + 1.13, y, Z + 1.4, .05, .05, .5, COL.rust, K.steel); } // iron rungs
      for (const s of [-1, 1]) M.cyl(x, Z + s * 4.3, RIVER.y + .9, RIVER.y + 1.25, .14, .1, 8, COL.dark); }
    else {
      M.prism(round(x, 1.15, shaftB + .2), 0, .42, COL.soffit, K.conc);
      for (const v of [2.4, 4.6]) if (v < top - .4) M.prism(round(x, .962, shaftB + .012), v, v + .035, COL.soffit, K.conc); // pour joints
      const px = x + .99, pz = Z - 1.1; M.cyl(px, pz, .3, top, .075, .075, 6, COL.pipe, K.galv, false); M.bar([px, top, pz], [px + .1, under, pz + .3], .13, COL.pipe, K.galv);
      for (let y = .9; y < top - .2; y += 1.4) M.box(px - .02, y, pz, .17, .06, .2, COL.rust, K.steel);
    }
    c.far.prism(wet ? hex(x, 1.1, shaftB, 1.3) : round(x, .95, shaftB).filter((_, i) => i % 2 === 0), y0, top, COL.pier, kind);
    c.far.prism(capTop, top, top + cap, COL.pier, K.conc, { low: capLow, bottom: true });
    if (wet) col(x - 1.75, x + 1.75, -5.6, under, Z - 4.7, Z + 4.7); else col(x - .98, x + .98, 0, under, Z - shaftB, Z + shaftB);
  }

  // under the deck on land: posters and stencils on the piers, old tyres and broken blocks
  let seed = 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  LAND_PIERS.forEach((x, i) => {
    const c = chunk(x), M = c.near, top = yAt(x) - T - .16 - Math.min(1.15, (yAt(x) - T - .16) * .34);
    for (const s of [-1, 1]) {
      const n = rnd() < .6 ? 1 + (rnd() * 3 | 0) : 0;
      for (let j = 0; j < n; j++) { const cell = atlas.posters[(rnd() * atlas.posters.length) | 0], w = .5 + rnd() * .2, y = 1.15 + rnd() * .5; if (y + w * .7 < top) c.print.face([x + s * (.958 + j * .002), y, Z - .5 + j * .66 + rnd() * .1], [s, 0, 0], w, w * cell.h / cell.w, cell, 0); }
    }
    if (top > 2.6) c.print.face([x - .958, 2.75, Z + .2], [-1, 0, 0], 1.0, .5, atlas.stencil[i % atlas.stencil.length], 0);
    if (i % 3 === 1) { const bx = x + 1.9, bz = Z + (rnd() - .5) * 5; for (let j = 0; j < 4; j++) { M.cyl(bx + (rnd() - .5) * .12, bz + (rnd() - .5) * .12, j * .2, j * .2 + .19, .36, .36, 10, COL.rubber, K.steel, false); M.cyl(bx, bz, j * .2 + .185, j * .2 + .19, .2, .2, 10, COL.black); } colC(bx, bz, .75, .75, 0, .8); }
    if (i % 3 === 2) { const bx = x - 2.2, bz = Z + (rnd() - .5) * 6; for (let j = 0; j < 9; j++) M.box(bx + (rnd() - .5) * 1.3, .15 + .08 + (j > 6 ? .15 : 0), bz + (rnd() - .5) * 1.1, .42, .16, .2, COL.block, K.conc, rnd() * 3); }
  });

  // ====================================================== lamp posts down the middle, some with banners
  const mtx = (x, y, z, yaw, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(sx, sy, sz));
  // modules reach towards -z: turn that to the direction (dx, dz)
  const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
  let bi = 0;
  for (let k = 0, x = -368; x < 140; k++, x += 32) {
    const y = yAt(x), c = chunk(x), M = c.near;
    M.prism([[x - .28, Z - .28], [x + .28, Z - .28], [x + .28, Z + .28], [x - .28, Z + .28]], y, y + .35, COL.coping, K.conc);
    M.cyl(x, Z, y + .35, y + 9.6, .17, .1, 8, COL.galv, K.galv); M.cyl(x, Z, y + .35, y + .5, .25, .22, 8, COL.paint);
    for (const s of [-1, 1]) { M.add(mod.lamphead, mtx(x, y + 9.55, Z, yawTo(0, s))); lampPositions.push({ x, y: y + 9.98, z: Z + s * 2.02 }); }
    c.far.cyl(x, Z, y, y + 9.6, .16, .1, 5, COL.galv, K.galv, false); for (const s of [-1, 1]) { c.far.bar([x, y + 9.6, Z], [x, y + 10.05, Z + s * 2], .12, COL.galv, K.galv); c.far.box(x, y + 9.98, Z + s * 2.02, .3, .1, .5, COL.lamp, K.lamp); }
    colC(x, Z, .56, .56, y, y + 9.6);
    if (k % 2) continue;
    for (const s of [-1, 1]) { // one for each direction, hung beside the post, facing the traffic that comes
      const cell = atlas.banners[bi++ % atlas.banners.length], a = cell.w / cell.h, h = Math.min(2.4, 1.3 / a), w = h * a, zc = Z + s * (.2 + w / 2), yc = y + 3.5 + h / 2;
      for (const v of [-h / 2 - .05, h / 2 + .05]) M.bar([x, yc + v, Z], [x, yc + v, zc + s * (w / 2 + .06)], .05, COL.galv, K.galv, true);
      M.box(x + s * .012, yc, zc, .012, h + .04, w + .04, COL.board);
      for (const f of [-1, 1]) c.print.face([x + s * .012 + f * .012, yc, zc], [f, 0, 0], w, h, cell, .05);
    }
  }

  // ====================================================== billboards
  // which ad goes where: every one is used before any is repeated, and a repeat goes as far as possible from its twin (the fog closes at 210 m)
  // our own one (`own` in ads.json) stays out of that round: it has fixed places, the first face at each of these x
  const ownI = ads.findIndex(a => a.own), own = atlas.ads[ownI], OWN = new Set([-22, -214]);
  const wide = atlas.ads.filter((a, i) => i !== ownI && a.w / a.h >= 1.2), big = wide.length ? wide : atlas.ads, used = big.map(() => []);
  stats.placed = [];
  const nextAd = x => {
    if (own && OWN.delete(x)) return own;
    let best = 0, score = -1e18;
    for (let k = 0; k < big.length; k++) { const i = (k * 7) % big.length, far = used[i].length ? Math.min(...used[i].map(v => Math.abs(v - x))) : 1000, v = far - used[i].length * 1e4; if (v > score) { score = v; best = i; } }
    used[best].push(x); stats.placed.push([best, x]); return big[best];
  };
  const sizeFor = (cell, W, Hm) => { const a = cell.w / cell.h; let w = W, h = w / a; if (h > Hm) { h = Hm; w = h * a; } return [w, h]; };
  // one face: vinyl stretched on a steel frame, with a catwalk and floodlights below
  const board = (c, center, n, w, h, cell, bare = false) => {
    const M = c.near, r = [n[2], 0, -n[0]], at = (a, v, d) => [center[0] + r[0] * a + n[0] * d, center[1] + v, center[2] + r[2] * a + n[2] * d];
    stats.faces++;
    c.print.face(at(0, 0, .04), n, w, h, cell, .3, .018, 24, 4);
    const half = (l, v, t) => [[r[0] * l, 0, r[2] * l], [0, v, 0], [n[0] * t, 0, n[2] * t]];
    M.obox(at(0, 0, -.04), ...half(w / 2 + .06, h / 2 + .06, .03), COL.board, K.steel);
    for (const v of [-1, 1]) M.obox(at(0, v * (h / 2 + .07), .02), ...half(w / 2 + .14, .075, .09), COL.paint, K.steel);
    for (const a of [-1, 1]) M.obox(at(a * (w / 2 + .07), 0, .02), ...half(.075, h / 2, .09), COL.paint, K.steel);
    for (let i = 0, k = Math.max(2, Math.round(w / 2.4)); i <= k; i++) { const a = -w / 2 + i * w / k; M.bar(at(a, -h / 2 - 1.2, -.16), at(a, h / 2, -.16), .14, COL.paint); if (i < k) M.bar(at(a, -h / 2, -.2), at(a + w / k, h / 2, -.2), .06, COL.paint); }
    for (const v of [-h / 2 + .3, 0, h / 2 - .3]) M.bar(at(-w / 2, v, -.15), at(w / 2, v, -.15), .09, COL.paint);
    if (bare) for (let a = -w / 2 + .2; a < w / 2; a += .42) M.obox(at(a, 0, -.082), ...half(.07, h / 2, .014), (a * 7 | 0) % 5 ? COL.galv : COL.rust, K.galv); // the back of a board with nothing behind it: corrugated sheet on the frame
    const k = Math.max(1, Math.round(w / 2)), len = w / k, yaw = Math.atan2(n[0], n[2]) + Math.PI, yb = -h / 2 - 1.2; // low enough that neither rail nor lamps cover the print
    // the module runs along its +x and reaches -z
    for (let i = 0; i < k; i++) { const p = at(w / 2 - i * len, yb, .08); M.add(mod.catwalk, mtx(p[0], p[1], p[2], yaw, len / 2)); }
    for (let i = 0, nl = Math.max(2, Math.round(w / 3.6)); i < nl; i++) { const p = at(-w / 2 + (i + .5) * w / nl, yb - .08, .5); M.add(mod.flood, mtx(p[0], p[1], p[2], yaw)); M.bar(at(-w / 2 + (i + .5) * w / nl, yb - .08, -.16), p, .05, COL.paint); }
    { c.far.obox(at(0, 0, -.03), ...half(w / 2 + .1, h / 2 + .1, .05), COL.board, K.steel); c.far.obox(at(0, -h / 2 - 1.18, .48), ...half(w / 2, .08, .4), COL.paint, K.steel); }
  };
  // a board on a mast beside the deck, a face for each direction
  const mast = (x, s, maxW, maxH, yaw, legs) => {
    const a = nextAd(x), b = nextAd(x), [wa, ha] = sizeFor(a, maxW, maxH), [wb, hb] = sizeFor(b, maxW, maxH), w = Math.max(wa, wb), h = Math.max(ha, hb);
    const nx = -Math.cos(yaw), nz = -s * Math.sin(yaw), z = Z + s * (HALF + 1.6 + w / 2 * Math.cos(yaw)), deck = yAt(x), bottom = deck + 3.1, yc = bottom + h / 2 + .2, c = chunk(x), M = c.near, wet = x < RIVER.x1 && x > RIVER.x0, gy = wet ? RIVER.y + .9 : 0;
    stats.boards++;
    board(c, [x + nx * .72, yc, z + nz * .72], [nx, 0, nz], wa, ha, a);
    board(c, [x - nx * .72, yc, z - nz * .72], [-nx, 0, -nz], wb, hb, b);
    const top = yc + h * .22, r = [nz, 0, -nx];
    if (wet) { for (const m of [M, c.far]) { m.cyl(x, z, -5.6, gy, 1.5, 1.35, 12, COL.pier, K.wet); } colC(x, z, 2.8, 2.8, -5.6, gy); }
    if (legs) { // two lattice masts
      for (const e of [-1, 1]) { const px = x + r[0] * e * w * .27, pz = z + r[2] * e * w * .27, y0 = gy, nSeg = Math.ceil((yc - y0) / 2), sh = (yc - y0) / (nSeg * 2);
        for (let i = 0; i < nSeg; i++) M.add(mod.lattice, mtx(px, y0 + i * 2 * sh, pz, Math.atan2(nx, nz), .95, sh, .95));
        M.box(px, y0 + .08, pz, 1.4, .16, 1.4, COL.rust, K.steel, Math.atan2(nx, nz));
        c.far.bar([px, y0, pz], [px, yc, pz], .7, COL.paint);
        colC(px, pz, 1.1, 1.1, y0, bottom - .5); }
      for (const v of [-h * .3, h * .3]) M.bar([x + r[0] * -w * .42, yc + v, z + r[2] * -w * .42], [x + r[0] * w * .42, yc + v, z + r[2] * w * .42], .28, COL.paint, K.steel, true);
    } else {
      const R0 = .46; M.cyl(x, z, gy, top, R0, R0 * .82, 12, COL.paint); M.add(mod.base, mtx(x, gy, z, 0)); c.far.cyl(x, z, gy, top, R0, R0 * .8, 6, COL.paint);
      for (const y of [gy + (yc - gy) * .35, gy + (yc - gy) * .68]) M.cyl(x, z, y, y + .14, R0 * 1.16, R0 * 1.16, 12, COL.dark);
      for (const v of [-h * .34, h * .22]) { M.bar([x - r[0] * w * .44, yc + v, z - r[2] * w * .44], [x + r[0] * w * .44, yc + v, z + r[2] * w * .44], .34, COL.paint, K.steel, true); for (const e of [-.4, -.14, .14, .4]) M.bar([x + r[0] * w * e - nx * .55, yc + v, z + r[2] * w * e - nz * .55], [x + r[0] * w * e + nx * .55, yc + v, z + r[2] * w * e + nz * .55], .12, COL.paint); }
      // ladder with a safety hoop
      const lx = x + r[0] * .62, lz = z + r[2] * .62;
      for (const e of [-.2, .2]) M.bar([lx + nx * e, gy + 2.2, lz + nz * e], [lx + nx * e, yc - h / 2 - 1.2, lz + nz * e], .045, COL.galv, K.galv);
      for (let y = gy + 2.3; y < yc - h / 2 - 1.2; y += .3) M.bar([lx - nx * .2, y, lz - nz * .2], [lx + nx * .2, y, lz + nz * .2], .025, COL.galv, K.galv);
      colC(x, z, 1.0, 1.0, gy, bottom - .5);
    }
  };
  // a board on a steel frame on the roof of the building beside the deck
  const roof = (x, s, maxW, maxH, yaw) => {
    const near = LOTS.filter(l => !l.pass && (s > 0 ? l.z0 >= Z + 6 && l.z0 < Z + 20 : l.z1 <= Z - 6 && l.z1 > Z - 20));
    const at = near.find(l => x >= l.x0 && x < l.x1); if (!at) return;
    const cell = nextAd(x), [w, h] = sizeFor(cell, maxW, maxH), nx = -Math.cos(yaw) * (s > 0 ? 1 : -1), nz = -s * Math.sin(yaw), r = [nz, 0, -nx];
    const z = s > 0 ? at.z0 + Math.abs(r[2]) * w / 2 + .5 : at.z1 - Math.abs(r[2]) * w / 2 - .5, span = Math.abs(r[0]) * w / 2;
    const roofY = Math.max(...near.filter(l => l.x1 > x - span && l.x0 < x + span).map(heightOf)), bottom = roofY + 1.8, yc = bottom + h / 2, c = chunk(x), M = c.near, base = heightOf(at) - 1.1;
    stats.boards++;
    board(c, [x, yc, z], [nx, 0, nz], w, h, cell, true);
    for (const e of [-.4, -.13, .13, .4]) {
      const px = x + r[0] * w * e, pz = z + r[2] * w * e, bx = px - nx * 2.4, bz = pz - nz * 2.4;
      M.bar([px - nx * .28, base, pz - nz * .28], [px - nx * .28, yc + h * .4, pz - nz * .28], .2, COL.paint);
      M.bar([bx, base, bz], [px - nx * .28, yc + h * .2, pz - nz * .28], .14, COL.rust); M.bar([bx, base, bz], [px - nx * .28, bottom - 1, pz - nz * .28], .1, COL.paint);
      c.far.bar([px - nx * .28, base, pz - nz * .28], [px - nx * .28, yc, pz - nz * .28], .2, COL.paint);
    }
    for (const v of [base + .3, (base + bottom) / 2]) M.bar([x - r[0] * w * .4 - nx * .28, v, z - r[2] * w * .4 - nz * .28], [x + r[0] * w * .4 - nx * .28, v, z + r[2] * w * .4 - nz * .28], .1, COL.paint);
  };
  // where the houses leave no room beside the deck: a board hung out over one carriageway from a mast at its edge (a face for each direction)
  const flag = (x, s, maxW, maxH) => {
    const cell = nextAd(x), back = nextAd(x), [wa, ha] = sizeFor(cell, maxW, maxH), [wb, hb] = sizeFor(back, maxW, maxH), w = Math.max(wa, wb), h = Math.max(ha, hb);
    const c = chunk(x), M = c.near, y = yAt(x), bottom = y + 5.8, yc = bottom + h / 2, south = s < 0, z = Z + s * (south ? HALF + .75 : 7.36), y0 = south ? 0 : y + .55, zc = Z + s * (7.0 - w / 2), top = yc + h * .2;
    stats.boards++;
    board(c, [x + .55, yc, zc], [1, 0, 0], wa, ha, cell); board(c, [x - .55, yc, zc], [-1, 0, 0], wb, hb, back);
    M.cyl(x, z, y0, top, south ? .4 : .24, south ? .34 : .22, 12, COL.paint); c.far.cyl(x, z, y0, top, .35, .3, 6, COL.paint);
    if (south) { M.add(mod.base, mtx(x, 0, z, 0)); colC(x, z, .8, .8, 0, bottom - .5); } else { M.box(x, y0 + .04, z, .8, .08, .3, COL.rust, K.steel); colC(x, z, .5, .3, y, bottom - .5); }
    for (const v of [yc - h * .3, yc + h * .2]) M.bar([x, v, z], [x, v, zc - s * w * .42], .3, COL.paint, K.steel, true);
    M.bar([x, bottom - 1.7, z], [x, yc - h * .3, z - s * 2.6], .18, COL.paint);
  };
  // one great board over the whole road on two columns
  const portal = (x, maxW, maxH) => {
    const cell = nextAd(x), back = nextAd(x), [wa, ha] = sizeFor(cell, maxW, maxH), [wb, hb] = sizeFor(back, maxW, maxH), h = Math.max(ha, hb), w = Math.max(wa, wb);
    const c = chunk(x), M = c.near, y = yAt(x), bottom = y + 6.0, yc = bottom + h / 2;
    stats.boards++;
    board(c, [x + .55, yc, Z], [1, 0, 0], wa, ha, cell); board(c, [x - .55, yc, Z], [-1, 0, 0], wb, hb, back);
    for (const s of [-1, 1]) { const z = Z + s * 7.36; M.cyl(x, z, y + .55, yc, .23, .2, 12, COL.paint); c.far.cyl(x, z, y + .55, yc, .24, .2, 6, COL.paint); M.box(x, y + .59, z, .8, .08, .3, COL.rust, K.steel); colC(x, z, .5, .3, y, bottom - .5);
      M.bar([x, bottom - 2.3, z], [x, bottom - 1.25, z - s * 1.3], .16, COL.paint); }
    for (const v of [bottom - 1.25, yc + h * .25]) { M.bar([x, v, Z - 7.36], [x, v, Z + 7.36], .3, COL.paint, K.steel, true); c.far.bar([x, v, Z - 7.36], [x, v, Z + 7.36], .3, COL.paint); }
  };
  flag(-84, -1, 8.4, 3.4); flag(18, 1, 8.4, 3.4); flag(92, -1, 7.8, 3.2); portal(-22, 13.6, 4.6);
  // beside the deck over the river and at its banks: +1 = the z+ side
  mast(-158, 1, 17, 6, .2, false); mast(-205, -1, 19, 6.5, .24, true); mast(-214, 1, 15, 5.2, .3, false); mast(-262, 1, 21, 7, .18, false); mast(-292, -1, 14, 4.8, .26, false); mast(-132, -1, 13.5, 4.8, .28, false); mast(-305, 1, 15, 5.2, .3, true);
  // on the roofs along the land parts
  roof(-62, 1, 15, 5.5, .75); roof(68, 1, 14, 5.2, .7); roof(-350, -1, 13, 4.8, .75);

  // ====================================================== gantries: green direction signs, and two that carry ads
  // span the whole deck; `panels`: what hangs where (u = across), facing the traffic on that side
  const gantry = (x, panels) => {
    const c = chunk(x), M = c.near, y = yAt(x), top = y + 7.55;
    for (const s of [-1, 1]) { const z = Z + s * 7.36;
      for (const e of [-.3, .3]) M.cyl(x + e, z, y + .55, top + .3, .1, .1, 8, COL.galv, K.galv);
      for (let v = y + 1.2; v < top; v += .9) { M.bar([x - .3, v, z], [x + .3, v + .9, z], .05, COL.galv, K.galv); }
      M.box(x, y + .58, z, .95, .06, .3, COL.rust, K.steel);
      c.far.bar([x, y + .55, z], [x, top + .3, z], .3, COL.galv, K.galv); colC(x, z, .85, .35, y, top); }
    for (const v of [top - .55, top + .15]) for (const e of [-.3, .3]) M.bar([x + e, v, Z - 7.36], [x + e, v, Z + 7.36], .09, COL.galv, K.galv, true);
    for (let u = -7.36, i = 0; u < 7.3; u += .92, i++) for (const e of [-.3, .3]) M.bar([x + e, top - .55 + (i % 2) * .7, Z + u], [x + e, top + .15 - (i % 2) * .7, Z + u + .92], .045, COL.galv, K.galv);
    c.far.bar([x, top - .2, Z - 7.36], [x, top - .2, Z + 7.36], .7, COL.galv, K.galv);
    for (const p of panels) {
      const f = p.u > 0 ? -1 : 1, zc = Z + p.u, yc = y + 5.35 + p.h / 2, fx = x + f * .42;
      M.box(fx - f * .035, yc, zc, .05, p.h + .06, p.w + .06, COL.galv, K.galv); c.far.box(fx - f * .035, yc, zc, .05, p.h, p.w, COL.board);
      for (const v of [-p.h * .3, p.h * .3]) M.bar([fx - f * .075, yc + v, zc - p.w / 2], [fx - f * .075, yc + v, zc + p.w / 2], .06, COL.galv, K.galv, true);
      for (const e of [-.35, .35]) M.bar([fx - f * .09, yc - p.h / 2, zc + e * p.w], [fx - f * .09, top + .15, zc + e * p.w], .09, COL.galv, K.galv);
      c.print.face([fx, yc, zc], [f, 0, 0], p.w, p.h, p.cell, p.glow, p.glow > .2 ? .012 : 0, p.glow > .2 ? 16 : 1, 1);
      if (p.glow > .2) for (const e of [-.3, .3]) M.add(mod.flood, mtx(fx - f * .1, yc - p.h / 2 - .38, zc + e * p.w, yawTo(f, 0), .7, .7, .7));
    }
  };
  const sign = (u, i) => ({ u, w: 5.8, h: 1.99, cell: atlas.signs[i], glow: .1 });
  // eastbound (z+ side) drives to the centre of town, westbound to Dokki and Mohandiseen
  gantry(-120, [sign(3.5, 0), sign(-3.5, 1)]); gantry(48, [sign(3.5, 2), sign(-3.5, 3)]); gantry(-322, [sign(3.5, 4), sign(-3.5, 5)]);
  const gad = (u, x) => { const cell = nextAd(x), [w, h] = sizeFor(cell, 6.6, 2.6); return { u, w, h, cell, glow: .3 }; };
  gantry(-246, [gad(3.6, -246)]);

  // ====================================================== meshes
  { let min = Infinity; for (let i = 0; i < stats.placed.length; i++) for (let j = 0; j < i; j++) if (stats.placed[i][0] === stats.placed[j][0]) min = Math.min(min, Math.abs(stats.placed[i][1] - stats.placed[j][1]));
    stats.adsShown = new Set(stats.placed.map(p => p[0])).size; stats.adFaces = stats.placed.length; stats.closestTwins = Math.round(min); delete stats.placed; }
  const chunks = [];
  for (const c of [...chunkMap.values()].sort((a, b) => a.i - b.i)) {
    const near = new THREE.Group(), far = new THREE.Group(); near.name = 'flyover-near ' + c.i; far.name = 'flyover-far ' + c.i; near.visible = far.visible = false;
    const box = new THREE.Box3(), mk = (parent, geo, mat, name, cast) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; parent.add(m); box.union(geo.boundingBox); return m; };
    mk(near, c.near.geometry(), sm, 'flyover-struct', true); mk(far, c.far.geometry(), sm, 'flyover-far', false);
    if (c.print.v) { const g = c.print.geometry(); mk(near, g, pm, 'flyover-print', false); mk(far, g, pm, 'flyover-print', false); }
    group.add(near, far); chunks.push({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, near, far });
  }
  const tri = g => g.index.count / 3;
  stats.nearTris = 0; stats.farTris = 0; for (const c of chunks) { c.near.children.forEach(m => (stats.nearTris += tri(m.geometry))); c.far.children.forEach(m => (stats.farTris += tri(m.geometry))); }
  stats.chunks = chunks.length; stats.colliders = colliders.length; stats.atlas = atlas.size; stats.loadMs = Math.round(T1 - T0); stats.buildMs = Math.round(performance.now() - T1); stats.texturesMs = Math.round(T2 - T1);
  return { group, colliders, chunks, lampPositions, update() {}, stats, walls: [WALL_W, WALL_E] };
}
