// Ahwa baladi furniture. Models are built in Sculta and baked (work/life/furniture/) into web/parts/ahwa/furniture.{bin,json} + one 2048 atlas.
//
//   const F = await makeFurniture({ renderer });          // renderer optional (only for texture anisotropy)
//   const h = F.place('chair', { x, y, z, yaw, variant }); // yaw 0 = the sitter / front faces +z; y = floor (or surface) height
//   scene.add(F.build());                                  // once, after all place() calls (calling it again adds later places)
//   F.update(camera, dt);                                  // every frame: LODs, moving pieces, fan
//   h.set({ x, y, z, yaw });  h.hide(bool);                // a placed thing can still be moved
// F.kinds[kind] = { w, d, h, seat?, top?, variants } in metres. Seat height F.kinds.chair.seat, table top F.kinds['table-square'].top.
//
// F.domino.group : put it at the centre of a table top (position.set(x, floorY + F.kinds['table-square'].top, z)), add to the scene.
//     Player 0 sits on the +z side, player 1 on the -z side. Tiles 0..27, F.domino.value(i) -> [a,b].
//     deal(seed)  setGame({chain:[i..], hands:[[..],[..]], boneyard:[..]})  state  play(i, end 0|1, {time})
//     moveTile(i, {x,z,yaw,mode:'up'|'down'|'stand'}, {time})   F.domino.box(x, z, yaw) moves the wooden box.
// F.tawla.group  : same convention, board 0.53 x 0.50, players on +z (light) and -z (dark). Surface for dice and pieces inside.
//     setPosition({points:[24 of [player,count]|null], bar:[a,b], off:[a,b]})  position  movePiece(from, to, {time})  roll(a, b, {time})
//     Points 0..5 right half near +z (right to left), 6..11 left half near +z, 12..17 left half far, 18..23 right half far; from/to also 'bar', 'off'.
// F.makeDomino() / F.makeTawla() give further independent sets.
// F.tv     { group, screen, screenMaterial, setPicture(tex) }  wall set, origin on the wall at the screen centre, faces +z
// F.tvBig  { ... }                                             match-night set on its stand, origin on the floor, faces +z
//     The screen mesh has UVs 0..1 (u to the right, v up as seen by the viewer). Keep tex.colorSpace = SRGBColorSpace.
import * as THREE from 'three';

export const KINDS = {
  'chair': { w: .44, d: .46, h: .90, seat: .46, variants: 6 },        // 0,1 pressed seat, 2,3 cane, 4,5 slatted
  'table-round': { w: .60, d: .60, h: .70, top: .70, variants: 3 },    // 0,2 marble, 1 engraved brass
  'table-square': { w: .64, d: .64, h: .717, top: .717, variants: 3 }, // wood with a metal sheet top
  'tea': { w: .06, d: .06, h: .13, variants: 4 },                      // 0 full+mint, 1 half+mint, 2 empty, 3 full
  'coffee': { w: .22, d: .12, h: .10, variants: 2 },                   // 0 kanaka and cup, 1 cup
  'sugar': { w: .09, d: .09, h: .10, variants: 1 },
  'water': { w: .065, d: .065, h: .11, variants: 2 },
  'sahlab': { w: .07, d: .07, h: .15, variants: 2 },                   // 0 sahlab, 1 hommos el sham
  'ashtray': { w: .12, d: .12, h: .035, variants: 2 },
  'tray': { w: .37, d: .37, h: .13, variants: 3 },                     // dressed tray: 0 tea, 1 coffee, 2 used
  'domino-box': { w: .22, d: .07, h: .05, variants: 1 },
  'counter': { w: 2.6, d: .72, h: 1.05, variants: 1 },                 // the nasba: tiled front, boiler and glasses on top
  'shelves': { w: 2.2, d: .26, h: 1.5, variants: 1 },                  // wall unit behind the nasba; y = its bottom
  'mirror': { w: .9, d: .05, h: .68, variants: 1 },                    // wall things: origin on the wall, bottom edge
  'frame': { w: .46, d: .03, h: .34, variants: 6 },
  'wallfan': { w: .46, d: .30, h: .48, variants: 1 },                  // origin on the wall, at the bracket
  'bulb': { w: .10, d: .10, h: .55, variants: 2 },                     // hanging: origin at the ceiling end
  'radio': { w: .46, d: .18, h: .27, variants: 1 },
};
const BIG = { chair: 1, 'table-round': 1, 'table-square': 1, counter: 1, shelves: 1, mirror: 1, wallfan: 1 };
const DRINK = { tea: 1, coffee: 1, water: 1, sahlab: 1 };
const URL0 = new URL('../parts/ahwa/', import.meta.url).href;

const FILES = ['furniture-color.webp', 'furniture-normal.webp', 'furniture-rough.webp'];
// the files are fetched and the pictures decoded in a worker: on the main thread every chunk of the big file waits behind a frame
async function fetchAll(base, files) {
  const t0 = performance.timeOrigin + performance.now();
  const get = n => fetch(base + n).then(r => { if (!r.ok) throw new Error(n + ' ' + r.status); return r; });
  const picture = n => get(n).then(r => r.blob()).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  const [index, bin, ...img] = await Promise.all([get('furniture.json').then(r => r.json()), get('furniture.bin').then(r => r.arrayBuffer()), ...files.map(picture)]);
  return { index, bin, img, from: t0, to: performance.timeOrigin + performance.now() };
}
function inWorker() {
  return new Promise((done, fail) => {
    const src = URL.createObjectURL(new Blob([`const f = ${fetchAll}; onmessage = e => f(...e.data).then(r => postMessage(r, [r.bin, ...r.img]), x => postMessage({ error: String(x) }));`], { type: 'text/javascript' })), w = new Worker(src);
    const end = () => { w.terminate(); URL.revokeObjectURL(src); };
    w.onmessage = e => { end(); e.data.error ? fail(new Error(e.data.error)) : done(e.data); }; w.onerror = e => { end(); fail(new Error(e.message)); };
    w.postMessage([URL0, FILES]);
  });
}
const frame = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 100); });

let assets = null;
function load(renderer) {
  return assets || (assets = (async () => {
    const t0 = performance.now(); let via = 'worker'; const { index, bin, img, from, to } = await inWorker().catch(() => { via = 'main'; return fetchAll(URL0, FILES); }), fetchMs = performance.now() - t0, fetch3 = [from - performance.timeOrigin - t0, to - from, performance.timeOrigin + t0 + fetchMs - to].map(Math.round);
    const [map, normalMap, roughnessMap] = img.map((b, i) => { const t = new THREE.Texture(b); t.flipY = false; t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer?.capabilities.getMaxAnisotropy() ?? 8); t.needsUpdate = true; return t; });
    // one texture a frame, not waited for: nothing is drawn with them until he is near
    const up = { ms: 0 }; if (renderer?.initTexture) (async () => { for (const t of [map, normalMap, roughnessMap]) { await frame(); const a = performance.now(); renderer.initTexture(t); up.ms = Math.max(up.ms, performance.now() - a); } })();
    const solid = new THREE.MeshStandardMaterial({ name: 'ahwa-furniture', map, normalMap, roughnessMap, roughness: 1, metalness: 1, vertexColors: true, envMapIntensity: 1.25 });
    solid.normalScale.set(.8, .8);
    solid.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rme; varying vec3 vRme;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRme = rme;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRme;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * vRme.x * 2.0, 0.04, 1.0);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRme.y;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vRme.z * 1.8;')
        // polished metal would look like painted plastic under a soft sky: give it a brighter, contrasted mirror of its surroundings
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nfloat mt = smoothstep(0.72, 0.95, metalnessFactor); if (mt > 0.001) { vec3 rw = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); float band = 0.35 + 1.5 * smoothstep(-0.15, 0.55, rw.y) + 1.6 * pow(max(0.0, sin(atan(rw.z, rw.x) * 3.0 + 1.0)), 8.0) * smoothstep(-0.3, 0.1, rw.y); reflectedLight.indirectSpecular *= mix(1.0, band * 1.9, mt); reflectedLight.indirectSpecular += mt * diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * 0.16 * band * (1.0 - roughnessFactor); }');
    };
    solid.customProgramCacheKey = () => 'ahwa-furniture';
    const glass = new THREE.MeshStandardMaterial({ name: 'ahwa-glass', color: 0xffffff, vertexColors: true, roughness: .03, metalness: 0, transparent: true, opacity: .1, depthWrite: false, envMapIntensity: 2.4 });
    // a glass reads by its edges: more opaque where the surface turns away
    // rme.z is how much the thing fills: 0 = empty glass, ~0.1 water, ~0.85 tea
    glass.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rme; varying vec3 vRme;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRme = rme;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRme;').replace('#include <opaque_fragment>', 'float gf = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0) * (1.0 - vRme.z); outgoingLight += vec3(gf * 0.22) + diffuseColor.rgb * vRme.z * 0.06; diffuseColor.a = clamp(max(diffuseColor.a, vRme.z) + gf * 0.55, 0.0, 1.0); float liq = step(0.6, vRme.z); outgoingLight += liq * (vec3(diffuseColor.r, diffuseColor.r * 0.14, 0.0) * 6.0 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.2) + diffuseColor.rgb * 0.25);\n#include <opaque_fragment>').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= mix(1.0, 0.12, smoothstep(0.5, 0.9, vRme.z)); reflectedLight.indirectDiffuse *= mix(1.0, 0.7, step(0.6, vRme.z));'); };
    glass.customProgramCacheKey = () => 'ahwa-glass';
    const geos = new Map();
    const geo = (key, batch) => { // BufferGeometry of one baked thing ('chair~2~0', 'o' | 'g'), or null
      const id = key + batch; if (geos.has(id)) return geos.get(id);
      const r = index[key]?.[batch]; let g = null;
      if (r) { const n = r.nv, P = new Int16Array(bin, r.p, n * 3), p = new Float32Array(n * 3), M = new Uint8Array(bin, r.m, n * 4).slice();
        for (let i = 0; i < n * 3; i++) p[i] = P[i] * 1e-4;
        if (batch === 'g' && key.endsWith('~2')) for (let i = 2; i < n * 4; i += 4) if (M[i] > 230) M[i] = 178; // far off the glass walls hardly show: the drink itself is see-through
        g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin, r.n, n * 4).slice(), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bin, r.u, n * 2).slice(), 2, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(bin, r.c, n * 4).slice(), 4, true)); g.setAttribute('rme', new THREE.BufferAttribute(M, 4, true));
        g.setIndex(new THREE.BufferAttribute(r.big ? new Uint32Array(bin, r.i, r.ni).slice() : new Uint16Array(bin, r.i, r.ni).slice(), 1)); }
      geos.set(id, g); return g;
    };
    return { index, geo, solid, glass, fetchMs, up, via, fetch3 };
  })());
}

// ---- what throws the shadow is not the model but a few boxes and rods lying just inside it (the shadow map cannot show more)
function shape(parts) { const pos = [], idx = []; let at = 0; for (const g of parts) { pos.push(...g.attributes.position.array); for (const i of g.index.array) idx.push(i + at); at += g.attributes.position.count; g.dispose(); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); return o; }
const slab = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const disc = (r, h, x, y, z, n = 14) => new THREE.CylinderGeometry(r, r, h, n).translate(x, y, z);
function rod(a, b, t) { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.BoxGeometry(t, d.length(), t); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const SHADOW = {
  chair: () => [disc(.198, .022, 0, .444, 0), slab(.33, .066, .016, 0, .838, -.27), slab(.29, .03, .014, 0, .575, -.212), rod(v3(0, .575, -.212), v3(0, .82, -.27), .045),
    ...[-1, 1].flatMap(s => [rod(v3(s * .186, 0, -.233), v3(s * .16, .3, -.138), .028), rod(v3(s * .16, .3, -.138), v3(s * .162, .55, -.172), .03), rod(v3(s * .162, .55, -.172), v3(s * .171, .87, -.26), .028), rod(v3(s * .188, 0, .203), v3(s * .166, .44, .155), .028), rod(v3(s * .12, .165, -.11), v3(s * .12, .165, .11), .018)])],
  'table-round': () => [disc(.296, .018, 0, .687, 0, 18), disc(.024, .66, 0, .34, 0, 6), ...[0, 1, 2].map(i => { const a = 2 * Math.PI * i / 3 + .5; return rod(v3(0, .2, 0), v3(.25 * Math.cos(a), .012, -.25 * Math.sin(a)), .028); })],
  'table-square': () => [slab(.62, .03, .62, 0, .697, 0), ...[-1, 1].flatMap(x => [-1, 1].map(z => slab(.036, .68, .036, x * .262, .34, z * .262)))],
  counter: () => [slab(2.54, 1.0, .6, 0, .5, -.02), slab(2.65, .03, .72, 0, 1.03, .005), disc(.18, .48, .92, 1.29, -.06)],
  shelves: () => [slab(2.18, 1.44, .008, 0, .73, .008), ...[.02, .5, .98, 1.485].map(y => slab(2.18, .022, .25, 0, y, .135))],
  mirror: () => [slab(.88, .66, .02, 0, .34, .02)],
  wallfan: () => [new THREE.TorusGeometry(.21, .007, 4, 16).translate(0, .11, .2), disc(.055, .1, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(0, .11, .15)],
};

// a BatchedMesh holding instances that each pick one of a few geometries: one draw call however many things
function batch(A, b, instances, keys) {
  const used = keys.map(k => [k, A.geo(k, b)]).filter(e => e[1]); if (!used.length || !instances) return null;
  let nv = 0, ni = 0; for (const [, g] of used) { nv += g.attributes.position.count; ni += g.index.count; }
  const mesh = new THREE.BatchedMesh(instances, nv, ni, b === 'g' ? A.glass : A.solid), ids = new Map();
  for (const [k, g] of used) ids.set(k, mesh.addGeometry(g));
  mesh.receiveShadow = b === 'o'; mesh.ids = ids; mesh.sortObjects = true; if (b === 'g') mesh.renderOrder = 2;
  return mesh;
}

const Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), M4 = new THREE.Matrix4(), E = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);

// ---- moving parts on a table: a small batch whose instances can be moved one by one
function makeSet(A, name, defs, range) { // defs: [{ keys: [near, far] }]
  const group = new THREE.Group(); group.name = name;
  const keys = [...new Set(defs.flatMap(d => d.keys))], mesh = batch(A, 'o', defs.length, keys);
  const items = defs.map(d => { const id = mesh.addInstance(mesh.ids.get(d.keys[0])); mesh.setMatrixAt(id, M4.identity()); return { id, keys: d.keys, p: new THREE.Vector3(), q: new THREE.Quaternion(), tw: null, lod: 0 }; });
  mesh.frustumCulled = false; group.add(mesh);
  const put = it => mesh.setMatrixAt(it.id, M4.compose(it.p, it.q, ONE));
  function move(i, p, q, time = 0, lift = .06, spin = 0) { const it = items[i]; if (time <= 0) { it.p.copy(p); it.q.copy(q); it.tw = null; put(it); } else it.tw = { t: 0, time, lift, spin, p0: it.p.clone(), q0: it.q.clone(), p1: p.clone(), q1: q.clone() }; }
  const wp = new THREE.Vector3();
  function update(camera, dt) {
    for (const it of items) { const w = it.tw; if (!w) continue; w.t = Math.min(1, w.t + dt / w.time); const s = w.t * w.t * (3 - 2 * w.t); it.p.lerpVectors(w.p0, w.p1, s); it.p.y += Math.sin(Math.PI * w.t) * w.lift; it.q.slerpQuaternions(w.q0, w.q1, s);
      if (w.spin && w.t < 1) it.q.premultiply(Q.setFromAxisAngle(V.set(.7, .2, .7).normalize(), (1 - s) * w.spin)); put(it); if (w.t >= 1) it.tw = null; }
    if (camera) { const d = camera.getWorldPosition(wp).distanceTo(group.getWorldPosition(V)); group.visible = d < range; const lod = d < 3 ? 0 : 1;
      for (const it of items) if (it.lod !== lod && it.keys[1]) { it.lod = lod; mesh.setGeometryIdAt(it.id, mesh.ids.get(it.keys[lod])); } }
  }
  return { group, mesh, items, move, update, busy: () => items.some(i => i.tw) };
}

// ---- domino
const DW = .026, DL = .052, DT = .0125;
// chain: [{i, first, last}] left to right (first/last = the value shown towards each neighbour) -> [{i, x, z, yaw}] in table coordinates.
// Doubles lie across; a row turns by one tile laid downwards and runs back underneath.
export function layoutChain(chain, values) {
  const out = [], LIM = .165, gap = .0006, isD = t => !!t && values[t.i][0] === values[t.i][1];
  let len = 0; for (const t of chain) len += (isD(t) ? DW : DL) + gap;
  let x = -Math.min(LIM + .03, len / 2), z = 0, dir = 1, turned = false;
  for (let k = 0; k < chain.length; k++) {
    const t = chain[k], [a] = values[t.i], dbl = isD(t), l = dbl ? DW : DL;
    const over = dir > 0 ? x + l > LIM : x - l < -LIM;
    if (over && !dbl && k > 0 && !turned) {
      const cx = x + dir * DW / 2; // the turning tile hangs just past the end of the row, its upper square beside the last tile
      out.push({ i: t.i, x: cx, z: z - DW / 2 + l / 2, yaw: t.first === a ? 0 : Math.PI });
      z += l + gap + (isD(chain[k + 1]) ? (DL - DW) / 2 : 0); // a double first in the new row needs that much more room
      dir = -dir; x = cx - dir * DW / 2; turned = true; continue;
    }
    const leftVal = dir > 0 ? t.first : t.last;
    out.push({ i: t.i, x: x + dir * l / 2, z, yaw: dbl ? 0 : leftVal === a ? Math.PI / 2 : -Math.PI / 2 }); x += dir * (l + gap); turned = false;
  }
  if (out.length) { const zs = out.map(o => o.z), mid = (Math.min(...zs) + Math.max(...zs)) / 2; for (const o of out) o.z -= mid; }
  return out;
}
function makeDomino(A) {
  const values = []; for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) values.push([a, b]);
  const defs = values.map((_, i) => ({ keys: [`domino~${i}~0`, `domino~${i}~2`] })); defs.push({ keys: ['domino-box~0~0', 'domino-box~0~2'] });
  const S = makeSet(A, 'ahwa-domino', defs, 18), p = new THREE.Vector3(), q = new THREE.Quaternion();
  const state = { chain: [], hands: [[], []], boneyard: [] };
  let ends = [null, null];
  function moveTile(i, at = {}, { time = 0 } = {}) {
    const it = S.items[i], mode = at.mode || it.mode || 'up'; it.mode = mode; const x = at.x ?? it.p.x, z = at.z ?? it.p.z, yaw = at.yaw ?? it.yaw ?? 0; it.yaw = yaw;
    if (mode === 'stand') { q.setFromEuler(E.set(Math.PI / 2, yaw, 0, 'YXZ')); p.set(0, DL / 2, -DT / 2).applyAxisAngle(UP, yaw).add(V.set(x, 0, z)); }
    else if (mode === 'down') { q.setFromEuler(E.set(0, yaw, Math.PI, 'YXZ')); p.set(x, DT, z); }
    else { q.setFromAxisAngle(UP, yaw); p.set(x, at.y ?? 0, z); }
    S.move(i, p, q, time, .07);
  }
  const boxAt = (x, z, yaw = 0) => S.move(28, p.set(x, 0, z), q.setFromAxisAngle(UP, yaw));
  const chainLayout = () => layoutChain(state.chain, values);
  const handSlot = (pl, k, n) => ({ x: (k - (n - 1) / 2) * .031 * (pl ? -1 : 1), z: pl ? -.245 : .245, yaw: pl ? Math.PI : 0, mode: 'stand' });
  function relayout(time = 0) {
    for (const c of chainLayout()) moveTile(c.i, { x: c.x, z: c.z, yaw: c.yaw, mode: 'up' }, { time });
    state.hands.forEach((h, pl) => h.forEach((i, k) => moveTile(i, handSlot(pl, k, h.length), { time })));
    let s = 41; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    state.boneyard.forEach((i, k) => { const col = k % 2, row = Math.floor(k / 2); moveTile(i, { x: .262 + col * .029 + (r() - .5) * .006, z: -.165 + row * .048 + (r() - .5) * .008, yaw: (r() - .5) * .7, mode: 'down' }, { time }); });
  }
  function orient(ids) { // chain ids left to right -> the value each tile shows on its left and right
    const out = []; for (let k = 0; k < ids.length; k++) { const [a, b] = values[ids[k]]; let first = a;
      if (k === 0) { const n = ids[1] != null ? values[ids[1]] : null; if (n && (n.includes(a)) && !n.includes(b)) first = b; }
      else first = out[k - 1].last === a ? a : b;
      out.push({ i: ids[k], first, last: first === a ? b : a }); }
    return out;
  }
  function setGame(g, o = {}) { state.chain = orient(g.chain || []); state.hands = (g.hands || [[], []]).map(h => [...h]); state.boneyard = [...(g.boneyard || [])]; ends = state.chain.length ? [state.chain[0].first, state.chain.at(-1).last] : [null, null]; relayout(o.time || 0); }
  function canPlay(i) { if (!state.chain.length) return [0]; const v = values[i]; return [0, 1].filter(e => v.includes(ends[e])); }
  function play(i, end = canPlay(i)[0], { time = .45 } = {}) { // a tile from a hand or the boneyard onto one end of the chain; false if it does not fit
    if (end === undefined || !canPlay(i).includes(end)) return false; const [a, b] = values[i];
    for (const h of [...state.hands, state.boneyard]) { const k = h.indexOf(i); if (k >= 0) h.splice(k, 1); }
    if (!state.chain.length) { state.chain.push({ i, first: a, last: b }); ends = [a, b]; }
    else if (end === 0) { const other = a === ends[0] ? b : a; state.chain.unshift({ i, first: other, last: ends[0] }); ends[0] = other; }
    else { const other = a === ends[1] ? b : a; state.chain.push({ i, first: ends[1], last: other }); ends[1] = other; }
    relayout(time); return true;
  }
  function draw(pl, { time = .45 } = {}) { const i = state.boneyard.pop(); if (i == null) return null; state.hands[pl].push(i); relayout(time); return i; }
  function deal(seed = 3, turns = 9) { // a game that has really been played for a few turns
    let s = seed * 7919 + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const deck = [...values.keys()]; for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    state.chain = []; state.hands = [deck.splice(0, 7), deck.splice(0, 7)]; state.boneyard = deck; ends = [null, null];
    for (let t = 0, pl = 0; t < turns; t++, pl ^= 1) { let can = state.hands[pl].filter(i => canPlay(i).length); while (!can.length && state.boneyard.length > 6) { state.hands[pl].push(state.boneyard.pop()); can = state.hands[pl].filter(i => canPlay(i).length); }
      if (can.length) { const i = can[Math.floor(r() * can.length)], a = canPlay(i); play(i, a[Math.floor(r() * a.length)], { time: 0 }); } }
    relayout(0);
  }
  boxAt(-.252, .09, Math.PI / 2 - .08); deal(5);
  return { group: S.group, value: i => values[i], values, state, get ends() { return ends; }, deal, setGame, play, draw, canPlay, moveTile, box: boxAt, handSlot, update: S.update, busy: S.busy, tiles: S.items };
}

// ---- tawla
function makeTawla(A) {
  const defs = [{ keys: ['tawla~0~0', 'tawla~0~2'] }];
  for (let i = 0; i < 30; i++) defs.push({ keys: i < 15 ? ['tawla~1~0', 'tawla~1~2'] : ['tawla~2~0', 'tawla~2~2'] });
  defs.push({ keys: ['tawla~3~0', 'tawla~3~2'] }, { keys: ['tawla~3~0', 'tawla~3~2'] });
  const S = makeSet(A, 'ahwa-tawla', defs, 28), p = new THREE.Vector3(), q = new THREE.Quaternion(), SURF = .0132;
  S.move(0, p.set(0, 0, 0), q.identity());
  // the painted points: six in each half of 0.232 m, from 50 to 462 of its 512 pixels, starting 0.214 m from the middle
  const R = .0142, BASE = .214, colX = c => (c < 6 ? .1325 : -.1325) + ((50 + (5.5 - c % 6) * 68.667) / 512 - .5) * .232, pointX = i => i < 12 ? colX(i) : -colX(i % 12);
  const where = (pt, n, pl) => { // the n-th man (from 0) on a point, the bar or borne off
    if (pt === 'bar') return { x: 0, y: .0318 + Math.floor(n / 6) * .009, z: (pl ? -1 : 1) * (.02 + (n % 6) * .0345) };
    if (pt === 'off') return { x: .292 + Math.floor(n / 8) * .036, y: 0, z: (pl ? -1 : 1) * (.03 + (n % 8) * .0345) };
    const side = pt < 12 ? 1 : -1, lay = Math.floor(n / 5), k = n % 5; return { x: pointX(pt), y: SURF + lay * .0091, z: side * (BASE - R - k * R * 2.01 - lay * R) };
  };
  const points = [], bar = [[], []], off = [[], []];
  const slotList = (pt, pl) => pt === 'bar' ? bar[pl] : pt === 'off' ? off[pl] : points[pt];
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const setMan = (id, pt, n, pl, time) => { const w = where(pt, n, pl); S.move(id, p.set(w.x + (rnd() - .5) * .0007, w.y, w.z + (rnd() - .5) * .0005), q.setFromAxisAngle(UP, rnd() * 6.28), time, .05); };
  
  function setPosition(pos) {
    const free = [[...Array(15)].map((_, i) => 1 + i), [...Array(15)].map((_, i) => 16 + i)];
    for (let i = 0; i < 24; i++) { points[i] = []; const e = pos.points?.[i]; if (e) for (let n = 0; n < e[1]; n++) { const id = free[e[0]].shift(); if (id == null) break; points[i].push(id); setMan(id, i, n, e[0]); } }
    for (const pl of [0, 1]) { bar[pl] = []; off[pl] = []; for (let n = 0; n < (pos.bar?.[pl] || 0) && free[pl].length; n++) { const id = free[pl].shift(); bar[pl].push(id); setMan(id, 'bar', n, pl); } while (free[pl].length) { const id = free[pl].shift(); setMan(id, 'off', off[pl].length, pl); off[pl].push(id); } }
  }
  const owner = id => id <= 15 ? 0 : 1;
  function movePiece(from, to, { time = .5, player } = {}) {
    const pl = player ?? (from === 'bar' ? (bar[0].length ? 0 : 1) : owner(slotList(from, 0)?.at(-1) ?? 1)), src = slotList(from, pl); if (!src?.length) return false;
    if (typeof to === 'number' && points[to].length && owner(points[to][0]) !== pl) { if (points[to].length > 1) return false; const hit = points[to].pop(); bar[1 - pl].push(hit); setMan(hit, 'bar', bar[1 - pl].length - 1, 1 - pl, time); }
    const id = src.pop(), dst = slotList(to, pl); dst.push(id); setMan(id, to, dst.length - 1, pl, time); return true;
  }
  const FACE = [null, [0, 0, 0], [0, 0, Math.PI / 2], [-Math.PI / 2, 0, 0], [Math.PI / 2, 0, 0], [0, 0, -Math.PI / 2], [Math.PI, 0, 0]];
  const dice = [1, 1];
  function roll(a, b, { time = .8 } = {}) { [a, b].forEach((v, k) => { dice[k] = v; q.setFromEuler(E.set(...FACE[v])); q.premultiply(Q.setFromAxisAngle(UP, rnd() * 6.28)); S.move(31 + k, p.set(.075 + k * .048 + (rnd() - .5) * .025, SURF + .0064, (rnd() - .5) * .05), q, time, .12, 14 + k * 5); }); return dice; }
  // a believable game in the middle: both sides have run some men and built a few points
  const START = { points: [[1, 2], null, [0, 3], null, [0, 4], null, null, [0, 2], null, [1, 1], null, [1, 4], [0, 4], null, [1, 3], null, null, [1, 3], null, [1, 2], null, [0, 2], null, null], bar: [0, 0], off: [0, 0] };
  setPosition(START); roll(5, 3, { time: 0 });
  return { group: S.group, setPosition, get position() { return { points: points.map(l => l.length ? [owner(l[0]), l.length] : null), bar: bar.map(l => l.length), off: off.map(l => l.length) }; }, movePiece, roll, dice, update: S.update, busy: S.busy, START };
}

// ---- television sets
function dustTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d'); x.fillStyle = 'rgb(0,22,0)'; x.fillRect(0, 0, 256, 160);
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(0,${90 + r() * 120 | 0},0,${r() * .5})`; x.fillRect(r() * 256, 160 - r() * r() * 160, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 9; i++) { x.strokeStyle = 'rgba(0,110,0,.25)'; x.lineWidth = 4 + r() * 9; x.beginPath(); const u = r() * 256, v = r() * 160; x.arc(u, v, 10 + r() * 30, r() * 6, r() * 6 + 1.6); x.stroke(); }
  const t = new THREE.CanvasTexture(c); return t;
}
function lightTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, '#777'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
const CUTS = [[.20, .46, .24], [.30, .52, .34], [.46, .52, .68], [.55, .48, .38], [.24, .40, .55]]; // grass, grass, close-up, crowd, replay
function makeTV(A, big, dust, soft) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.name = big ? 'ahwa-tv-big' : 'ahwa-tv'; g.add(inner); // the owner shows and hides g; far off only the inside is put away
  const key = big ? 'tvbig~0~' : 'tvset~0~', body = [0, 1].map(l => { const geo = A.geo(key + (l ? 2 : 0), 'o'); if (!geo) return null; const m = new THREE.Mesh(geo, A.solid); m.castShadow = big && !l; m.receiveShadow = true; m.visible = !l; inner.add(m); return m; });
  const w = big ? 1.20 : .76, h = big ? .675 : .44;
  const off = new THREE.DataTexture(new Uint8Array([6, 7, 9, 255]), 1, 1); off.colorSpace = THREE.SRGBColorSpace; off.needsUpdate = true;
  const screenMaterial = new THREE.MeshStandardMaterial({ name: 'ahwa-screen', color: 0x050608, roughness: 1, roughnessMap: dust, metalness: 0, emissive: 0xffffff, emissiveMap: off, emissiveIntensity: .95, envMapIntensity: 2.2 });
  // the slightly curved glass also shows the doorway and a lamp of the room behind the viewer
  screenMaterial.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{ vec3 rw = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix); float win = smoothstep(0.02, 0.2, rw.y) * smoothstep(0.62, 0.3, rw.y) * pow(max(0.0, sin(atan(rw.x, rw.z) * 2.0 + 0.7)), 6.0); float lamp = pow(max(0.0, dot(rw, normalize(vec3(0.35, 0.75, 0.55)))), 90.0); outgoingLight += vec3(0.55, 0.6, 0.66) * win * 0.09 + vec3(1.0, 0.82, 0.55) * lamp * 0.35; }\n#include <opaque_fragment>'); };
  screenMaterial.customProgramCacheKey = () => 'ahwa-screen';
  const sg = new THREE.PlaneGeometry(w, h, 24, 14), P = sg.attributes.position;
  for (let i = 0; i < P.count; i++) { const u = P.getX(i) / w * 2, v = P.getY(i) / h * 2; P.setZ(i, (big ? .007 : .006) * (1 - u * u * .75) * (1 - v * v * .6)); }
  sg.computeVertexNormals();
  const screen = new THREE.Mesh(sg, screenMaterial); screen.position.set(0, big ? 1.55 : 0, big ? .037 : .102); if (!big) screen.rotation.x = .07; inner.add(screen);
  // the picture's light on the wall behind the set, or on the floor before the big one: drawn, not a lamp
  const lightM = new THREE.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(big ? 2.6 : 2.1, big ? 2.4 : 1.5), lightM);
  if (big) { patch.rotation.x = -Math.PI / 2; patch.position.set(0, .012, 1.35); } else patch.position.set(0, -.02, .006);
  patch.renderOrder = 3; patch.visible = false; inner.add(patch);
  const wp = new THREE.Vector3(); let picture = null, t = 0, next = 0, cut = 0, flash = 0, goals = 0;
  return { group: g, screen, screenMaterial, patch, size: { w, h }, setPicture(tex) { picture = tex || null; screenMaterial.emissiveMap = tex || off; patch.visible = !!tex; },
    update(camera, dt = 1 / 60) { if (!camera) return; const d = camera.getWorldPosition(wp).distanceTo(g.getWorldPosition(V)); inner.visible = d < (big ? 90 : 40); const far = d > 12; if (body[0] && body[1]) { body[0].visible = !far; body[1].visible = far; }
      if (!picture || d > 30 || !g.visible) return; t += dt; if (t > next) { next = t + .5 + Math.random() * 2.2; cut = Math.floor(Math.random() * CUTS.length); }
      const M = globalThis.KH_MATCH, sum = M?.score ? M.score[0] + M.score[1] : 0; if (sum > goals) flash = 3; goals = sum; flash = Math.max(0, flash - dt);
      const night = globalThis.KH_TIME?.night ?? 0, live = M ? (M.on === false ? .4 : 1) : .8, k = (.07 + .2 * night) * live * (.86 + .09 * Math.sin(t * 23) + .05 * Math.sin(t * 61) + (flash > 0 ? .7 * Math.abs(Math.sin(t * 9)) : 0));
      lightM.color.setRGB(CUTS[cut][0] * k, CUTS[cut][1] * k, CUTS[cut][2] * k); } };
}

// ---- faint steam over anything hot: one instanced draw, only what is near
const HOT = { 'tea~0': [[0, .095, 0]], 'tea~1': [[0, .07, 0]], 'tea~3': [[0, .098, 0]], 'coffee~0': [[-.04, .058, 0]], 'coffee~1': [[-.04, .058, 0]], 'sahlab~0': [[0, .11, 0]], 'sahlab~1': [[0, .106, 0]], 'tray~0': [[-.075, .1, .035], [.03, .102, .085]], 'tray~1': [[-.06, .062, .035]] };
function makeSteam() {
  const geo = new THREE.PlaneGeometry(.05, .15, 1, 1); geo.translate(0, .075, 0);
  const uniforms = { uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    vertexShader: 'uniform float uT; varying vec2 vU; varying float vS; void main(){ vec3 o = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; vec3 side = normalize(cross(vec3(0., 1., 0.), cameraPosition - o)); vS = fract(sin(dot(o.xz, vec2(12.9898, 78.233))) * 43758.5453) * 40.; vU = uv; vec3 p = o + side * position.x * (.6 + uv.y * .9) + vec3(0., position.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
    fragmentShader: 'uniform float uT; varying vec2 vU; varying float vS; void main(){ float t = uT + vS; float x = vU.x - .5 - sin(vU.y * 7. - t * 1.9) * .14 * vU.y - sin(vU.y * 13. - t * 3.1) * .06; float wisp = exp(-x * x * 70.) + .55 * exp(-pow(x - .17 * sin(vU.y * 5. - t * 1.3), 2.) * 160.); float puff = .55 + .45 * sin(vU.y * 11. - t * 2.6); float a = wisp * puff * smoothstep(0., .14, vU.y) * (1. - smoothstep(.35, 1., vU.y)) * .2; gl_FragColor = vec4(.93, .93, .95, a); }' });
  const mesh = new THREE.InstancedMesh(geo, mat, 40); mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'ahwa-steam';
  return { mesh, uniforms };
}

export async function makeFurniture(opts = {}) {
  const t0 = performance.now(), A = await load(opts.renderer), loadMs = performance.now() - t0;
  const group = new THREE.Group(); group.name = 'ahwa-furniture';
  const placed = [], fans = []; let meshes = [], dirty = true;
  const noDraw = new THREE.MeshBasicMaterial({ name: 'ahwa-shadow-shape', colorWrite: false, depthWrite: false });
  const keyOf = (h, l) => `${h.kind}~${h.variant}~${l}`;
  function place(kind, { x = 0, y = 0, z = 0, yaw = 0, variant = 0 } = {}) {
    const k = KINDS[kind]; if (!k) throw new Error('ahwa-furniture: unknown kind ' + kind);
    const h = { kind, variant: ((variant % k.variants) + k.variants) % k.variants, x, y, z, yaw, hidden: false, lod: 0, ref: null,
      set(p = {}) { Object.assign(h, p); h.apply(); return h; }, hide(v = true) { h.hidden = v; h.apply(); return h; },
      apply(lodOnly) { if (!h.ref) return; if (!lodOnly) M4.compose(V.set(h.x, h.y, h.z), Q.setFromAxisAngle(UP, h.yaw), ONE); for (const [m, id] of h.ref) { if (!lodOnly) m.setMatrixAt(id, M4); m.setVisibleAt(id, !h.hidden && h.lod < 3 && m.ids.has(keyOf(h, h.lod))); if (m.ids.has(keyOf(h, h.lod))) m.setGeometryIdAt(id, m.ids.get(keyOf(h, h.lod))); } } };
    placed.push(h); dirty = true;
    if (kind === 'wallfan') { const b = new THREE.Mesh(A.geo('fanblades~0~0', 'o'), A.solid); b.position.set(x + Math.sin(yaw) * .215, y + .11, z + Math.cos(yaw) * .215); b.rotation.set(0, yaw, .3, 'YXZ'); b.receiveShadow = true; group.add(b); fans.push(b); h.blades = b; }
    return h;
  }
  function build() {
    if (!dirty) return group; const t = performance.now(); dirty = false;
    for (const m of meshes) { group.remove(m); m.dispose(); } meshes = [];
    const keys = [...new Set(placed.flatMap(h => [0, 1, 2].map(l => keyOf(h, l))))];
    const has = (h, b) => [0, 1, 2].some(l => A.index[keyOf(h, l)]?.[b]);
    const add = (h, m, id) => { if (h.ref?.built !== t) h.ref = Object.assign([], { built: t }); h.ref.push([m, id]); };
    for (const b of ['o', 'g']) { const list = placed.filter(h => has(h, b)), m = batch(A, b, list.length, keys); if (!m) continue; meshes.push(m); group.add(m);
      for (const h of list) { const gk = [0, 1, 2].map(l => keyOf(h, l)).find(k => m.ids.has(k)); add(h, m, m.addInstance(m.ids.get(gk))); } }
    const casters = placed.filter(h => SHADOW[h.kind]);
    if (casters.length) {
      const geos = [...new Set(casters.map(h => h.kind))].map(k => [k, shape(SHADOW[k]())]);
      const m = new THREE.BatchedMesh(casters.length, geos.reduce((n, [, g]) => n + g.attributes.position.count, 0), geos.reduce((n, [, g]) => n + g.index.count, 0), noDraw), ids = new Map(geos.map(([k, g]) => [k, m.addGeometry(g)]));
      m.name = 'ahwa-shadow'; m.castShadow = true; m.sortObjects = false; m.ids = { has: k => ids.has(k.split('~')[0]), get: k => ids.get(k.split('~')[0]) };
      // it is seen by the sun only: nothing of it is drawn into the picture itself
      m.onBeforeRender = function () { this._multiDrawCount = 0; this._visibilityChanged = true; };
      meshes.push(m); group.add(m); for (const h of casters) add(h, m, m.addInstance(ids.get(h.kind)));
    }
    for (const h of placed) h.apply();
    stats.buildMs = +(performance.now() - t).toFixed(1); stats.placed = placed.length; stats.draws = meshes.length; return group;
  }
  const t1 = performance.now(), dust = dustTex(), soft = lightTex(), steam = makeSteam(); group.add(steam.mesh);
  const domino = makeDomino(A), tawla = makeTawla(A), tv = makeTV(A, false, dust, soft), tvBig = makeTV(A, true, dust, soft);
  const sets = [domino, tawla];
  const stats = { loadMs: +loadMs.toFixed(1), fetchMs: +A.fetchMs.toFixed(1), via: A.via, fetch3: A.fetch3, get uploadMaxMs() { return +A.up.ms.toFixed(1); }, setupMs: +(performance.now() - t1).toFixed(1), buildMs: 0, placed: 0, draws: 0, lods: [0, 0, 0] };
  const cam = new THREE.Vector3(); let tick = 0;
  function update(camera, dt = 1 / 60) {
    for (const s of sets) s.update(camera, dt); tv.update(camera, dt); tvBig.update(camera, dt); steam.uniforms.uT.value += dt;
    for (const f of fans) if (f.visible) f.rotation.z += dt * 13;
    if (!camera || tick++ % 6) return;
    camera.getWorldPosition(cam); group.worldToLocal(cam); stats.lods = [0, 0, 0];
    for (const h of placed) { const d = Math.hypot(h.x - cam.x, h.y + .4 - cam.y, h.z - cam.z), big = BIG[h.kind], lod = d < (big ? 2.8 : 2.4) ? 0 : d < (big ? 8.5 : 6) ? 1 : d < (big ? 90 : DRINK[h.kind] ? 15 : 18) ? 2 : 3;
      if (lod < 3) stats.lods[lod]++; if (lod !== h.lod) { h.lod = lod; h.apply(true); } }
    let n = 0;
    for (const h of placed) { const list = HOT[h.kind + '~' + h.variant]; if (!list || h.hidden || Math.hypot(h.x - cam.x, h.z - cam.z) > 5) continue; const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
      for (const [x, y, z] of list) if (n < 40) steam.mesh.setMatrixAt(n++, M4.makeTranslation(h.x + x * c + z * s, h.y + y, h.z - x * s + z * c)); }
    for (const f of fans) f.visible = f.position.distanceTo(cam) < 20;
    steam.mesh.count = n; steam.mesh.instanceMatrix.needsUpdate = true;
  }
  return globalThis.KH_AHWA_FURN = { kinds: KINDS, place, build, update, domino, tawla, tv, tvBig, stats, materials: [A.solid, A.glass], placed,
    makeDomino: () => { const d = makeDomino(A); sets.push(d); return d; }, makeTawla: () => { const d = makeTawla(A); sets.push(d); return d; } };
}
