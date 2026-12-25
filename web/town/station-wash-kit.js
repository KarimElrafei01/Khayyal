// The car wash of the Fuel Up station: shared layout, uniforms, shader chunks and the geometry builder.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const Y = .15, X0 = 341, X1 = 355, Z0 = 43.4, Z1 = 48.25, MID = 45.8;
export const ARCH = [341.9, 342.9, 351.55, 352.7];          // pre-soak, foam, rinse, wax
export const CURTAIN_X = 344.25, BRUSH_A = 346.1, TOP_X = 348.35, BRUSH_B = 350.35, DRY_X = 354.05;
export const SLOTS = 8, BINS = 64;

export const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

const noise3 = () => { const n = 32, d = new Uint8Array(n * n * n), r = rng(1234567); for (let i = 0; i < d.length; i++) d[i] = r() * 256;
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
export const NZ = { value: noise3() };
// one set of uniforms for every material of the wash
export function makeUniforms() {
  const prof = new THREE.DataTexture(new Float32Array(BINS * SLOTS * 4), BINS, SLOTS, THREE.RGBAFormat, THREE.FloatType);
  prof.needsUpdate = true;
  return {
    uTime: { value: 0 }, uProf: { value: prof }, uEye: { value: new THREE.Vector4() }, uNz: NZ,
    uCars: { value: [new THREE.Vector4(), new THREE.Vector4()] },     // centre x, half length, profile row, present
    uOn: { value: new Float32Array(8) },                             // pre-soak, foam, brushes, rinse, wax, dryer
    uHero: { value: new THREE.Vector4() },                           // x, z, height, inside the wash
  };
}

export const NOISE = /* glsl */`
float wh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
uniform highp sampler3D uNz;
float wn(vec3 x){ vec3 i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return textureLod(uNz, (i + f + .5) / 32., 0.).r; }
`;
// the car under a point of the tunnel: top height and half width at x
export const CARFN = /* glsl */`
uniform sampler2D uProf; uniform vec4 uCars[2], uEye;
// 0 for what stands between the camera and him
float seeThrough(vec3 q){ if (uEye.w < .5) return 1.; vec3 h = uEye.xyz - cameraPosition, r = q - cameraPosition; float t = clamp(dot(r, h) / dot(h, h), 0., 1.);
  return max(smoothstep(.42 * uEye.w, .9 * uEye.w, length(r - h * t)), smoothstep(.93, 1.05, t)); }
vec2 carAt(float x){
  vec2 r = vec2(0.);
  for (int i = 0; i < 2; i++) { vec4 c = uCars[i]; if (c.w < .5) continue; float u = (x - c.x + c.y) / (2. * c.y); if (u < 0. || u > 1.) continue;
    float f = u * 63.; int a = int(f); r = max(r, mix(texelFetch(uProf, ivec2(a, int(c.z)), 0).xy, texelFetch(uProf, ivec2(min(a + 1, 63), int(c.z)), 0).xy, fract(f))); }
  return r;
}
`;
// what a wet surface at p mirrors in direction R: the LED tubes, the arches with their coloured strips, the bright ends
export const REFL = /* glsl */`
vec3 washRefl(vec3 p, vec3 R){
  vec3 c = vec3(0.);
  if (R.y > .03) { float t = (3.34 - p.y) / R.y; if (t > 0.) { vec3 h = p + R * t;
    float lz = min(abs(h.z - 43.82), abs(h.z - 47.83)), lx = abs(fract((h.x - 342.4) / 2.8 + .5) - .5) * 2.8;
    c += vec3(.75, .9, 1.) * 2.2 * smoothstep(.2, .03, lz) * smoothstep(.72, .55, lx) * step(341.3, h.x) * step(h.x, 354.6);
    c += vec3(.05, .055, .065) * step(341., h.x) * step(h.x, 355.) * step(abs(h.z - 45.8), 2.4); } }
  if (abs(R.x) > .05) for (int i = 0; i < 4; i++) { float ax = i == 0 ? 341.9 : i == 1 ? 342.9 : i == 2 ? 351.55 : 352.7;
    float t = (ax - p.x) / R.x; if (t <= 0.) continue; vec3 h = p + R * t; float dz = abs(h.z - 45.8);
    float d = h.y < 3.05 ? min(abs(dz - 1.93), max(abs(h.y - 3.05), dz - 1.93)) : abs(h.y - 3.05) + max(dz - 1.93, 0.);
    vec3 col = i == 0 ? vec3(.1, .55, 1.) : i == 1 ? vec3(1., .16, .55) : i == 2 ? vec3(.1, .7, 1.) : vec3(.6, .25, 1.);
    c += col * 1.5 * smoothstep(.11, .02, d) / (1. + t * .12); }
  return c;
}
`;

// ---- static geometry: everything solid is one mesh with one material. aS = roughness, metalness, type, parameter
export const T = { paint: 0, galv: 1, steel: 2, rubber: 3, tile: 4, sign: 5, lamp: 6, cloth: 7, roof: 8, state: 9, concrete: 10 };
export class Kit {
  constructor() { this.list = []; this.n = 0; }
  add(geo, o = {}, m) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    const n = g.attributes.position.count, c = new THREE.Color(o.color ?? 0xffffff), col = new Float32Array(n * 3), s = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); s.set([o.rough ?? .5, o.metal ?? 0, o.type ?? 0, o.param ?? 0], i * 4); }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
    g.morphAttributes = {}; g.clearGroups(); this.list.push(g); return g;
  }
  // a box by its bounds, with a small chamfer
  box(x0, x1, y0, y1, z0, z1, o = {}) {
    const e = (this.n++ % 13) * .0006, w = x1 - x0 + e, h = y1 - y0 + e, d = z1 - z0 + e, r = o.r ? Math.min(o.r, w / 2.5, h / 2.5, d / 2.5) : 0;
    const g = r > .002 ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return this.add(g, o);
  }
  cyl(a, b, r, o = {}, seg = 10, r2 = r) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(r2, r, L, seg, 1, !!o.open); g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z); return this.add(g, o);
  }
  // a pipe or hose through points; soft: a smooth curve, else straight runs with bends of radius `bend`
  tube(pts, r, o = {}, seg = 8, soft = false, bend = .18) {
    const V = pts.map(p => new THREE.Vector3(...p)); let curve;
    if (soft) curve = new THREE.CatmullRomCurve3(V, false, 'centripetal');
    else { curve = new THREE.CurvePath(); let at = V[0];
      for (let i = 1; i < V.length; i++) { const p = V[i];
        if (i === V.length - 1) { curve.add(new THREE.LineCurve3(at, p)); break; }
        const a = p.clone().sub(V[i - 1]), b = V[i + 1].clone().sub(p), k = Math.min(bend, a.length() / 2, b.length() / 2), p0 = p.clone().addScaledVector(a.normalize(), -k), p1 = p.clone().addScaledVector(b.normalize(), k);
        curve.add(new THREE.LineCurve3(at, p0)); curve.add(new THREE.QuadraticBezierCurve3(p0, p, p1)); at = p1; } }
    const len = curve.getLength(), n = soft ? Math.max(6, Math.round(len * 9)) : Math.max(4, V.length * 7);
    return this.add(new THREE.TubeGeometry(curve, n, r, seg, false), o);
  }
  bolt(x, y, z, n = [0, 1, 0], r = .014) { this.cyl([x, y, z], [x + n[0] * r, y + n[1] * r, z + n[2] * r], r, { color: 0x9ba0a6, rough: .35, metal: 1, type: T.steel }, 6); }
  model(mod, x, y, z, yaw = 0, s = 1, tint = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(s, s, s));
    for (const p of mod) this.add(p.geo, tint[p.name] || p.o, m);
  }
  geometry() { const g = mergeGeometries(this.list, false); this.list = []; g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
}

// the wash's own Sculta models (web/parts/station/wash-*.glb) as parts of the builder
export async function loadWashModels() {
  const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js'), L = new GLTFLoader(), out = {};
  const look = { gearbox: { color: 0x1c4a86, rough: .42, metal: .3 }, steel: { color: 0x9aa0a8, rough: .3, metal: 1, type: T.steel }, motor: { color: 0x2a2d33, rough: .48, metal: .5 },
    blower: { color: 0x1557b8, rough: .3, metal: .25 }, duct: { color: 0x0d0d0f, rough: .55, type: T.rubber }, brass: { color: 0xc59a4a, rough: .3, metal: 1, type: T.steel }, tip: { color: 0xaab0b8, rough: .25, metal: 1, type: T.steel } };
  await Promise.all(['gearmotor', 'blower', 'nozzle'].map(async n => {
    out[n] = [];
    try { const gl = await L.loadAsync(new URL(`../parts/station/wash-${n}.glb`, import.meta.url).href); gl.scene.updateMatrixWorld(true);
      gl.scene.traverse(o => { if (o.isMesh) out[n].push({ name: o.material.name, geo: o.geometry.clone().applyMatrix4(o.matrixWorld), o: look[o.material.name] || look.steel }); });
    } catch (e) { console.warn('wash model missing', n, String(e).slice(0, 100)); }
  }));
  return out;
}
