// The boats of the Nile: awwamat moored along the bank, rowing boats and furled feluccas between them, feluccas under sail and a motor launch.
// All hulls and all their levels of detail live in one BatchedMesh (one draw call, per-boat culling), window glass in a second one.
// Models: web/city/models/boat-*.glb and textures boat-color.webp / boat-surface.webp (built by work/town/boats/scripts, own work).
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { RIVER, LIGHT } from './plan.js';
import { waveAt, setHull, MAX_HULLS } from './river-shared.js';

const DIR = '/web/city/models/', MAST = 1.05, BUDGET = 150000, NEAR_D = 30, MID_D = 85, GONE = 270;
const WIND = { x: .45, z: -.89 };
// colour schemes of the painted boats: wall, trim
const SCHEMES = [[0xe6d8b4, 0x3f7a78], [0xa9c3c6, 0xece6d6], [0xd2a862, 0x3d6248], [0xcf9a84, 0x7c3b30], [0xe4e0d2, 0x36527c], [0x9fb59a, 0x8a4a2c]];

async function arrayTexture(url, size, layers, srgb) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const cv = new OffscreenCanvas(size, size), g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(size * size * 4 * layers);
  for (let i = 0; i < layers; i++) { g.drawImage(bmp, 0, i * size, size, size, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); }
  bmp.close();
  const t = new THREE.DataArrayTexture(data, size, size, layers);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

const VERT_HEAD = `attribute vec4 _col, _layer, _fx; uniform float uBoatTime; uniform vec3 uPal[12];
varying vec3 vCol; varying vec2 vTUv; varying vec4 vInfo; varying vec3 vObj;
vec4 boatState(){
  #ifdef USE_BATCHING_COLOR
    return getBatchingColor(getIndirectIndex(gl_DrawID));
  #else
    return vec4(0., 1., 0., 1.);
  #endif
}`;
const VERT_MOVE = `
  vec4 st = boatState();
  if (_fx.w > .5) transformed.x *= st.g;
  if (_fx.x != 0.) {
    #ifdef USE_BATCHING
      float ph = batchingMatrix[3].x * 1.7 + batchingMatrix[3].z * .9;
    #else
      float ph = 0.;
    #endif
    float a = uBoatTime * (_fx.w > .5 ? 6.3 : 1.9) + ph + position.z * 2.1 + position.y * (_fx.w > .5 ? 3.3 : .8);
    transformed += vec3(sin(a), sin(a * 1.31 + 1.) * .25, cos(a * .73) * .45) * _fx.x * (_fx.w > .5 ? .6 : 1.);
  }`;

function boatMaterial(tex, surf, time, sun, pal) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 0 });
  m.defines = { BOAT: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uBoatTime: time, uPal: { value: pal }, tBoat: { value: tex }, tSurf: { value: surf }, uSunW: sun });
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', '#include <batching_pars_vertex>\n' + VERT_HEAD)
      .replace('#include <color_vertex>', '')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n if (_fx.w > .5) objectNormal.yz *= boatState().g;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${VERT_MOVE}
        float slot = floor(_layer.x / 32.), lay = _layer.x - slot * 32.;
        vCol = _col.rgb * _col.rgb * 1.6;
        if (slot > .5) vCol *= uPal[int(st.r + .5) * 2 + int(slot) - 1];
        vTUv = uv; vInfo = vec4(lay, _fx.y, _fx.z, position.y); vObj = position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler2DArray tBoat, tSurf; uniform vec3 uSunW; varying vec3 vCol; varying vec2 vTUv; varying vec4 vInfo; varying vec3 vObj;`)
      .replace('#include <color_fragment>', `
        float lay = floor(vInfo.x + .5);
        vec4 tx = texture(tBoat, vec3(vTUv, lay)), sf = texture(tSurf, vec3(vTUv, lay));
        diffuseColor.rgb = vCol * tx.rgb;
        float wet = 0., alg = 0.;
        if (vInfo.z > .5) {
          float wob = .05 * sin(vObj.z * 3.1 + vObj.x * 2.3) + .03 * sin(vObj.z * 11.7 + vObj.x * 7.) + (tx.g - .5) * .09;
          float y = vInfo.w - wob;
          wet = 1. - smoothstep(.07, .2, y); alg = 1. - smoothstep(.02, .12, y);
          float line = smoothstep(.12, .17, y) * (1. - smoothstep(.19, .3, y));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .5, wet);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.028, .045, .012) * (.6 + tx.g), alg * .85);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .16, .10), line * .35);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(sf.b, .22, wet * .8), .06, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lay == 14. ? .35 : 0.;')
      .replace('#include <normal_fragment_maps>', `
        { vec2 nxy = sf.rg * 2. - 1.;
          vec3 p = -vViewPosition, q0 = dFdx(p), q1 = dFdy(p); vec2 st0 = dFdx(vTUv), st1 = dFdy(vTUv);
          vec3 q1perp = cross(q1, normal), q0perp = cross(normal, q0);
          vec3 T = q1perp * st0.x + q0perp * st1.x, B = q1perp * st0.y + q0perp * st1.y;
          float det = max(dot(T, T), dot(B, B)); float k = det == 0. ? 0. : inversesqrt(det) * faceDirection;
          normal = normalize(T * (nxy.x * k) + B * (nxy.y * k) + normal * sqrt(max(1. - dot(nxy, nxy), 0.))); }`)
      .replace('#include <emissivemap_fragment>', `
        if (lay == 13.) { totalEmissiveRadiance = diffuseColor.rgb * 1.7; diffuseColor.rgb *= .12; }
        if (vInfo.y > 0.) {
          vec3 sv = normalize((viewMatrix * vec4(uSunW, 0.)).xyz), ray = normalize(-vViewPosition);
          float thru = max(dot(-normal, sv), 0.) * .55 + pow(max(dot(ray, sv), 0.), 5.) * .8;
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .36) * thru * vInfo.y;
        }`);
  };
  return m;
}
function depthMaterial(time) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.uBoatTime = time; s.uniforms.uPal = { value: [] };
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>
      attribute vec4 _fx; uniform float uBoatTime;
      vec4 boatState(){
        #ifdef USE_BATCHING_COLOR
          return getBatchingColor(getIndirectIndex(gl_DrawID));
        #else
          return vec4(0., 1., 0., 1.);
        #endif
      }`).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MOVE); };
  return m;
}

// a closed course: two straight legs at cx +/- r between z0 and z1 and half circles at both ends; keeps right (southbound on the +x leg)
function course(cx, r, z0, z1, s, o) {
  const straight = z1 - z0, turn = Math.PI * r, L = 2 * (straight + turn); s = ((s % L) + L) % L;
  if (s < straight) { o.x = cx + r; o.z = z1 - s; o.yaw = Math.PI; return o; }
  s -= straight; if (s < turn) { const a = s / r; o.x = cx + r * Math.cos(a); o.z = z0 - r * Math.sin(a); o.yaw = Math.PI + a; return o; }
  s -= turn; if (s < straight) { o.x = cx - r; o.z = z0 + s; o.yaw = 0; return o; }
  s -= straight; const a = s / r; o.x = cx - r * Math.cos(a); o.z = z1 + r * Math.sin(a); o.yaw = a; return o;
}

// Everything is loaded while the module is imported, so makeBoats() itself is immediate (street-water.js calls it without waiting).
const NAMES = ['houseboat-a', 'houseboat-b', 'felucca', 'felucca-furled', 'sail', 'rowboat', 'launch'];
async function load() {
  const t0 = performance.now(), loader = new GLTFLoader();
  const [tex, surf, ...glbs] = await Promise.all([arrayTexture(DIR + 'boat-color.webp', 512, 16, true), arrayTexture(DIR + 'boat-surface.webp', 256, 16, false), ...NAMES.map(n => loader.loadAsync(DIR + 'boat-' + n + '.glb'))]);
  const models = {};
  NAMES.forEach((n, i) => { const m = models[n] = {}; glbs[i].scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry;
    for (const k in g.attributes) { const a = g.attributes[k]; if (!a.isInterleavedBufferAttribute) continue; const out = new a.data.array.constructor(a.count * a.itemSize); for (let v = 0; v < a.count; v++) for (let c = 0; c < a.itemSize; c++) out[v * a.itemSize + c] = a.data.array[v * a.data.stride + a.offset + c]; g.setAttribute(k, new THREE.BufferAttribute(out, a.itemSize, a.normalized)); }
    m[o.name] = g; }); });
  return { tex, surf, models, loadMs: Math.round(performance.now() - t0) };
}
const ASSETS = await load();
export let current = null; // the boats last made, for preview pages

export function makeBoats(group, { U } = {}) {
  const t0 = performance.now(), { tex, surf, models } = ASSETS;

  const time = { value: 0 }, sun = U?.uSun || { value: new THREE.Vector3(...LIGHT.sun).normalize() };
  const pal = []; for (const [w, t] of SCHEMES) pal.push(new THREE.Color(w), new THREE.Color(t));

  // ---------- who is where
  const boats = [];
  const add = o => { boats.push(Object.assign({ scheme: 0, x: 0, z: 0, yaw: 0, speed: 0, y: 0, vy: 0, pitch: 0, vp: 0, roll: 0, vr: 0, heel: 0, fill: 1, level: 2, seen: true, d: 0, ids: [-1, -1, -1], tris: [0, 0, 0] }, o)); return boats[boats.length - 1]; };
  // kind: half length, half width, draught, spring, damping, wave gain
  const HOUSE = { hl: 7.4, hw: 2.8, dr: .55, k: 3.5, c: 2.6, gain: .35, r: 10 }, FEL = { hl: 4.7, hw: 1.4, dr: .38, k: 14, c: 3.4, gain: 1.1, r: 9 }, ROW = { hl: 2.35, hw: .78, dr: .2, k: 30, c: 3.0, gain: 1.7, r: 3.6 }, LAUNCH = { hl: 4.2, hw: 1.35, dr: .34, k: 16, c: 4, gain: 1, r: 5 };
  [-108, -84, -46, -12, 14, 78, 108, 134].forEach((z, i) => add({ model: i % 2 ? 'houseboat-b' : 'houseboat-a', kind: HOUSE, x: -151.4, z, scheme: [0, 1, 3, 2, 4, 5, 1, 3][i] }));
  [[-150.4, -96, .06, 2], [-150.0, -29, -.1, 4], [-150.2, 1.0, .08, 0], [-149.4, 28, 3.2, 1], [-150.0, 93, -.05, 3], [-150.2, 121.5, 3.1, 5]].forEach(([x, z, yaw, scheme]) => add({ model: 'rowboat', kind: ROW, x, z, yaw, scheme }));
  add({ model: 'felucca-furled', kind: FEL, x: -150.6, z: -65, yaw: .03, scheme: 4 }); add({ model: 'felucca-furled', kind: FEL, x: -150.8, z: 61, yaw: 3.12, scheme: 3 });
  // the landing below the west quay
  [[-296.6, -34, .03, 0], [-297.2, -58, 3.2, 3], [-296.8, 6, .1, 2]].forEach(([x, z, yaw, scheme]) => add({ model: 'rowboat', kind: ROW, x, z, yaw, scheme }));
  add({ model: 'felucca-furled', kind: FEL, x: -296.2, z: -43, yaw: 3.1, scheme: 2 }); add({ model: 'felucca-furled', kind: FEL, x: -296.4, z: -105, yaw: .05, scheme: 5 });
  const sails = [];
  const felucca = (path, s0, speed, scheme) => { const b = add({ model: 'felucca', kind: FEL, path, s0, speed, scheme }); const sl = add({ model: 'sail', kind: FEL, of: b, scheme }); sails.push(sl); };
  const south = [-183, 13, -138, 8], north = [-183, 13, 78, 200];
  felucca(south, 100, 1.05, 4); felucca(south, 232.6, 1.05, 0); felucca(south, 365.2, 1.05, 2); felucca(north, 40, .95, 3); felucca(north, 203, .95, 1);
  add({ model: 'launch', kind: LAUNCH, path: [-235, 11.5, -200, 200], s0: 150, speed: 2.6, scheme: 1 });

  // ---------- one batch
  const geos = new Set(); for (const n in models) for (const k of ['near', 'mid', 'far']) geos.add(models[n][k]);
  let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count; }
  const mat = boatMaterial(tex, surf, time, sun, pal), mesh = new THREE.BatchedMesh(boats.length, nv, ni, mat);
  mesh.name = 'boats'; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.sortObjects = false; mesh.customDepthMaterial = depthMaterial(time);
  const gid = new Map(); for (const g of geos) { g.computeBoundingSphere(); g.computeBoundingBox(); gid.set(g, mesh.addGeometry(g)); }
  const color = new THREE.Color();
  for (const b of boats) { ['near', 'mid', 'far'].forEach((k, l) => { b.ids[l] = gid.get(models[b.model][k]); b.tris[l] = models[b.model][k].index.count / 3; }); b.i = mesh.addInstance(b.ids[2]); mesh.setColorAt(b.i, color.setRGB(b.scheme, 1, 0)); }
  group.add(mesh);
  // window glass of the near houseboats
  const panes = ['houseboat-a', 'houseboat-b'].map(n => models[n].glass), gm = new THREE.MeshStandardMaterial({ color: 0x24343a, roughness: .04, metalness: .1, transparent: true, opacity: .26, depthWrite: false, envMapIntensity: 3, side: THREE.DoubleSide });
  const houses = boats.filter(b => b.kind === HOUSE);
  const glass = new THREE.BatchedMesh(houses.length, panes.reduce((a, g) => a + g.attributes.position.count, 0), panes.reduce((a, g) => a + g.index.count, 0), gm);
  glass.name = 'boats-glass'; glass.frustumCulled = false; glass.sortObjects = false;
  const pid = panes.map(g => glass.addGeometry(g)); for (const b of houses) { b.pane = glass.addInstance(pid[b.model.endsWith('a') ? 0 : 1]); glass.setVisibleAt(b.pane, false); }
  group.add(glass);

  // stand-ins for the water's mirror (street-water.js adds what chunks[].far holds), on a layer no camera draws:
  // all moored boats merged into one vertex-coloured mesh, one mesh for each boat that travels
  const mirrored = new THREE.Group(); mirrored.name = 'boats-mirrored'; group.add(mirrored);
  const tint = b => new THREE.Color(b.model === 'sail' ? 0xffd9a4 : b.model.startsWith('felucca') ? 0x8a6a50 : b.model === 'launch' ? 0xc8c4bc : SCHEMES[b.scheme][0]).multiplyScalar(b.model === 'sail' ? 1 : .55);
  const standIn = (geo, mat) => { const p = new THREE.Mesh(geo, mat); p.layers.set(7); p.matrixAutoUpdate = false; p.matrixWorldAutoUpdate = false; mirrored.add(p); return p; };
  for (const b of boats) if (b.path || b.of) b.proxy = standIn(models[b.model].far, new THREE.MeshBasicMaterial({ color: tint(b), side: THREE.DoubleSide }));
  { const still = boats.filter(b => !b.path && !b.of), pos = [], nor = [], col = [], v = new THREE.Vector3(), m = new THREE.Matrix4();
    for (const b of still) { const g = models[b.model].far, P0 = g.attributes.position, N0 = g.attributes.normal, c = tint(b); m.makeRotationY(b.yaw).setPosition(b.x, RIVER.y, b.z);
      for (let k = 0; k < g.index.count; k++) { const i = g.index.getX(k); v.fromBufferAttribute(P0, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N0, i).transformDirection(m); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingSphere();
    standIn(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })).updateMatrixWorld(); }

  // ---------- level of detail within a triangle budget, nearest first; chosen for the main camera only
  const order = boats.slice(), F = new THREE.Frustum(), PM = new THREE.Matrix4(), S = new THREE.Sphere(), stats = { triangles: 0, near: 0, mid: 0, loadMs: 0 };
  const pick = cam => {
    PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.setFromProjectionMatrix(PM);
    const cx = cam.matrixWorld.elements[12], cy = cam.matrixWorld.elements[13], cz = cam.matrixWorld.elements[14];
    for (const b of order) { const o = b.of || b, dx = Math.max(0, Math.abs(cx - o.x) - o.kind.hw), dz = Math.max(0, Math.abs(cz - o.z) - o.kind.hl); b.d = Math.hypot(dx, dz, cy - RIVER.y - 2); S.center.set(o.x, RIVER.y + 3, o.z); S.radius = b.kind.r + (b.of ? 4 : 0); b.seen = b.d < GONE && F.intersectsSphere(S); }
    for (let i = 1; i < order.length; i++) { const b = order[i]; let j = i - 1; while (j >= 0 && order[j].d > b.d) { order[j + 1] = order[j]; j--; } order[j + 1] = b; }
    let total = 0; for (const b of order) if (b.seen) total += b.tris[2];
    stats.near = stats.mid = 0;
    for (const b of order) {
      let l = b.d < NEAR_D + (b.level === 0 ? 4 : 0) ? 0 : b.d < MID_D + (b.level === 1 ? 6 : 0) ? 1 : 2;
      if (b.seen) { while (l < 2 && total + b.tris[l] - b.tris[2] > BUDGET) l++; total += b.tris[l] - b.tris[2]; if (l === 0) stats.near++; else if (l === 1) stats.mid++; }
      if (mesh.getVisibleAt(b.i) !== b.d < GONE) mesh.setVisibleAt(b.i, b.d < GONE);
      if (mesh.getGeometryIdAt(b.i) !== b.ids[l]) mesh.setGeometryIdAt(b.i, b.ids[l]);
      b.level = l;
      if (b.pane !== undefined && glass.getVisibleAt(b.pane) !== (l === 0)) glass.setVisibleAt(b.pane, l === 0);
    }
    stats.triangles = total;
  };
  const draw = mesh.onBeforeRender;
  mesh.onBeforeRender = function (renderer, scene, camera, geometry, material, grp) { if (scene) pick(camera); draw.call(this, renderer, scene, camera, geometry, material, grp); };

  // ---------- floating and sailing
  const W = { y: 0, nx: 0, nz: 0 }, M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), C = { x: 0, z: 0, yaw: 0 };
  const hullBoats = boats.filter(b => !b.of), moving = hullBoats.filter(b => b.path), still = hullBoats.filter(b => !b.path);
  let last = -1e9, sortX = 1e9, sortZ = 1e9;
  const place = b => { if (b.proxy) { b.proxy.matrix.copy(M); b.proxy.matrixWorld.copy(M); } };
  function float(b, t, dt, snap) {
    const k = b.kind;
    if (b.path) { course(b.path[0], b.path[1], b.path[2], b.path[3], b.s0 + b.speed * t, C); b.x = C.x; b.z = C.z; b.yaw = C.yaw; }
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), hl = k.hl * .8, hw = k.hw * .85;
    waveAt(b.x + fx * hl, b.z + fz * hl, t, W); const bow = W.y; waveAt(b.x - fx * hl, b.z - fz * hl, t, W); const stern = W.y;
    waveAt(b.x + fz * hw, b.z - fx * hw, t, W); const port = W.y; waveAt(b.x - fz * hw, b.z + fx * hw, t, W); const star = W.y;
    waveAt(b.x, b.z, t, W);
    const ty = (bow + stern + port + star + W.y * 2) / 6 * k.gain, tp = -Math.atan2(bow - stern, hl * 2) * k.gain, tr = Math.atan2(port - star, hw * 2) * k.gain;
    if (snap) { b.y = ty; b.pitch = tp; b.roll = tr; b.vy = b.vp = b.vr = 0; }
    else for (let n = 0; n < 2; n++) { const h = dt / 2; b.vy += ((ty - b.y) * k.k - b.vy * k.c) * h; b.y += b.vy * h; b.vp += ((tp - b.pitch) * k.k - b.vp * k.c) * h; b.pitch += b.vp * h; b.vr += ((tr - b.roll) * k.k - b.vr * k.c) * h; b.roll += b.vr * h; }
    if (b.model === 'felucca') { const lx = WIND.x * fz - WIND.z * fx; b.fill = Math.max(-1, Math.min(1, lx * 2.6)); b.heel = -b.fill * (.075 - .04 * Math.max(0, -fz)) * (1 + .25 * Math.sin(t * .63 + b.s0)); }
    E.set(b.pitch, b.yaw, b.roll + b.heel); Q.setFromEuler(E); P.set(b.x, RIVER.y + b.y, b.z); M.compose(P, Q, ONE); mesh.setMatrixAt(b.i, M); place(b);
    if (b.pane !== undefined) glass.setMatrixAt(b.pane, M);
  }
  function update(t) {
    const snap = t < last || t - last > .5, dt = snap ? 0 : Math.min(.05, t - last); last = t; time.value = t;
    for (const b of hullBoats) float(b, t, dt, snap);
    for (const s of sails) { const b = s.of, down = Math.max(0, -Math.cos(b.yaw)), side = b.fill, breathe = 1 + .06 * Math.sin(t * 1.7 + b.s0) + .03 * Math.sin(t * 4.1 + b.s0 * 2);
      E.set(b.pitch, b.yaw, b.roll + b.heel); Q.setFromEuler(E); P.set(b.x, RIVER.y + b.y, b.z); M.compose(P, Q, ONE);
      M2.makeRotationY(-side * (.2 + .72 * down) + .02 * Math.sin(t * .9 + b.s0)); M2.setPosition(0, 0, MAST); M.multiply(M2); mesh.setMatrixAt(s.i, M); place(s);
      mesh.setColorAt(s.i, color.setRGB(s.scheme, (side < 0 ? -1 : 1) * Math.max(.12, Math.abs(side)) * breathe, 0)); }
  }
  // hulls for the water: the moving ones first, then the moored ones nearest the hero
  const byDist = (a, b) => Math.hypot(a.x - sortX, a.z - sortZ) - Math.hypot(b.x - sortX, b.z - sortZ);
  function hulls(hero) {
    if (hero && Math.hypot(hero.x - sortX, hero.z - sortZ) > 8) { sortX = hero.x; sortZ = hero.z; still.sort(byDist); }
    let n = 0;
    for (const b of moving) { if (n >= MAX_HULLS) break; setHull(n++, b.x, b.z, b.yaw, b.kind.hl, b.kind.hw, b.speed, b.kind.dr); }
    for (const b of still) { if (n >= MAX_HULLS) break; setHull(n++, b.x, b.z, b.yaw, b.kind.hl, b.kind.hw, 0, b.kind.dr); }
  }
  const step = (t, hero) => { update(t); hulls(hero); };
  step(0, { x: -141, z: 0 }); last = -1e9;

  const colliders = [];
  for (const b of houses) colliders.push({ x0: b.x - 2.8, x1: b.x + 2.8, z0: b.z - 7.5, z1: b.z + 7.5, y0: RIVER.y, y1: RIVER.y + 5.4 });
  stats.loadMs = ASSETS.loadMs; stats.makeMs = Math.round(performance.now() - t0);
  const chunks = [{ x0: RIVER.x0, x1: RIVER.x1, z0: -240, z1: 240, near: null, far: mirrored }];
  return current = { group: mesh, chunks, colliders, update: step, stats, boats, mesh };
}
