// Loads the Sculta-authored GLB pieces (web/city/models/building-*.glb). Each part is named by material; UVs are generated here.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';

const MODELS = new URL('../city/models/', import.meta.url).href;
export const TILE = { stone: 3.2, stone_red: 3.2, plaster: 3, wood: 1.2, iron: 1, paint: 1, gold: 1 };

// planar UVs per triangle (non-indexed), in the piece's own space so instanced stone does not swim
export function withUV(g, tile) {
  const ng = g.index ? g.toNonIndexed() : g.clone(), pos = ng.attributes.position, uv = new Float32Array(pos.count * 2), S = 1 / tile;
  for (let t = 0; t < pos.count; t += 3) {
    const ax = pos.getX(t + 1) - pos.getX(t), ay = pos.getY(t + 1) - pos.getY(t), az = pos.getZ(t + 1) - pos.getZ(t), bx = pos.getX(t + 2) - pos.getX(t), by = pos.getY(t + 2) - pos.getY(t), bz = pos.getZ(t + 2) - pos.getZ(t);
    const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx);
    for (let k = 0; k < 3; k++) { const x = pos.getX(t + k), y = pos.getY(t + k), z = pos.getZ(t + k); let u, v; if (ny > nx && ny > nz) { u = x; v = z; } else if (nx > nz) { u = z; v = y; } else { u = x; v = y; } uv[(t + k) * 2] = u * S; uv[(t + k) * 2 + 1] = v * S; }
  }
  ng.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return ng;
}
export async function loadPiece(name) {
  const loader = new GLTFLoader(); let gltf;
  try { gltf = await loader.loadAsync(MODELS + 'building-' + name + '.glb'); } catch (e) { return null; }
  gltf.scene.updateMatrixWorld(true); const parts = {};
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; const key = (o.material?.name || o.name || 'paint').replace(/\..*$/, '').replace(/_\d+$/, ''); let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    (parts[key] = parts[key] || []).push(g);
  });
  const out = [];
  for (const [mat, gs] of Object.entries(parts)) { let g = gs[0]; if (gs.length > 1) { const arr = gs.map(x => x.index ? x.toNonIndexed() : x); for (const a of arr) for (const k of Object.keys(a.attributes)) if (!['position', 'normal'].includes(k)) a.deleteAttribute(k); g = mergeSimple(arr); } else { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); }
    if (!g.attributes.normal) g.computeVertexNormals();
    const geo = withUV(g, TILE[mat] || 1); const n = geo.attributes.position.count; geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); geo.userData.tris = n / 3; out.push({ mat, geo }); }
  return { name, parts: out, tris: out.reduce((s, p) => s + p.geo.userData.tris, 0) };
}
function mergeSimple(arr) { let n = 0; for (const a of arr) n += a.attributes.position.count; const p = new Float32Array(n * 3), nr = new Float32Array(n * 3); let o = 0; for (const a of arr) { p.set(a.attributes.position.array, o * 3); nr.set(a.attributes.normal.array, o * 3); o += a.attributes.position.count; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); return g; }

// ------------------------------------------------------------------ round roof pieces: dishes and tanks, a near and a light version of each
// merge coloured parts into one indexed geometry; a part = [geometry, shade]
function join(parts) {
  const p = [], n = [], uv = [], c = [], idx = []; let o = 0;
  for (const [g, k] of parts) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); c.push(k, k, k); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(o + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(o + i);
    o += P.count; g.dispose();
  }
  const g = new THREE.BufferGeometry(), F = (a, s) => new THREE.Float32BufferAttribute(a, s);
  g.setAttribute('position', F(p, 3)); g.setAttribute('normal', F(n, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('color', F(c, 3)); g.setIndex(idx); return g;
}
const rod = (a, b, r, seg) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const m = A.addScaledVector(d, .5); return g.translate(m.x, m.y, m.z); };
// one face of a parabolic bowl opening towards +z, apex at z = -depth, rim at z = 0
function bowl(R, depth, seg, rings, back) {
  const p = [], n = [], idx = [], off = back ? -.012 : 0;
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
    const r = R * j / rings, a = i / seg * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r, k = 2 * depth / (R * R), l = (back ? -1 : 1) / Math.hypot(k * x, k * y, 1);
    p.push(x, y, depth * (r * r) / (R * R) - depth + off); n.push(-k * x * l, -k * y * l, l);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; if (back) idx.push(a, b + 1, b, a, a + 1, b + 1); else idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx); return g;
}
// origin: foot of the mast; the dish looks towards +z, tipped up
export function makeDishGeo(near) {
  const R = .37, H = .085, tilt = -.42, C = [0, .2, .2], seg = near ? 32 : 9;
  const place = g => g.rotateX(tilt).translate(C[0], C[1], C[2]);
  const at = (x, y, z) => { const c = Math.cos(tilt), s = Math.sin(tilt); return [C[0] + x, C[1] + y * c - z * s, C[2] + y * s + z * c]; };
  const horn = at(0, -.05, .36), back = at(0, 0, -H - .03);
  const parts = [[place(bowl(R, H, seg, near ? 5 : 2, false)), 1], [place(bowl(R, H, seg, near ? 5 : 2, true)), .72], [rod(at(0, -R, 0), horn, near ? .014 : .016, near ? 8 : 3), .34], [rod([0, -.18, .02], [0, .16, .04], .022, near ? 10 : 4), .3]];
  if (near) parts.push([place(new THREE.TorusGeometry(R, .013, 8, 36).translate(0, 0, -.004)), .82],
    [rod(at(-R * .87, R * .5, 0), horn, .006, 5), .34], [rod(at(R * .87, R * .5, 0), horn, .006, 5), .34],
    [rod(horn, at(0, -.035, .27), .032, 14), .22], [rod(at(0, -.035, .27), at(0, -.033, .255), .04, 14), .55], // feed horn with its collar
    [new THREE.BoxGeometry(.13, .13, .045).rotateX(tilt).translate(...back), .3], [rod([0, .16, .04], back, .02, 8), .3], [rod([0, -.17, .02], [0, -.14, .02], .045, 12), .3]);
  return join(parts);
}
// a ribbed plastic roof tank, 1 high and 1 across, centred on its middle
export function makeTankGeo(near) {
  const V = (r, y) => new THREE.Vector2(r, y), prof = [V(0, -.5), V(.45, -.5), V(.48, -.47)];
  if (near) for (let k = 0; k < 4; k++) { const y = -.33 + k * .2; prof.push(V(.478, y - .045), V(.487, y - .028), V(.506, y - .012), V(.506, y + .012), V(.487, y + .028), V(.478, y + .045)); }
  prof.push(V(.48, .36), V(.46, .41), V(.4, .455), V(.29, .485));
  if (near) prof.push(V(.18, .497), V(.175, .535), V(.15, .548), V(.12, .55), V(.11, .57), V(.06, .578));
  else prof.push(V(.14, .53));
  prof.push(V(0, near ? .58 : .54));
  const parts = [[new THREE.LatheGeometry(prof, near ? 32 : 10), 1]];
  if (near) parts.push([new THREE.TorusGeometry(.172, .012, 6, 24).rotateX(Math.PI / 2).translate(0, .535, 0), .7], [rod([.45, -.4, 0], [.56, -.4, 0], .032, 10), .45], [rod([.555, -.385, 0], [.555, -.5, 0], .032, 10), .45]);
  return join(parts);
}
// a cowled roof vent: flanged pipe under a mushroom cap; origin at its foot
export function makeVentGeo(near) {
  const prof = (near ? [[.15, 0], [.14, .025], [.085, .045], [.08, .42], [.1, .43], [.1, .465], [.075, .475], [.075, .52], [.17, .525], [.19, .545], [.18, .57], [.14, .615], [.08, .645], [.01, .657]] : [[.09, 0], [.08, .5], [.19, .54], [.01, .65]]).map(p => new THREE.Vector2(...p));
  return join([[new THREE.LatheGeometry(prof, near ? 24 : 7), 1]]);
}
