// Loads the Sculta-authored GLB pieces (web/city/models/building-*.glb). Each part is named by material; UVs are generated here.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';

const MODELS = new URL('./models/', import.meta.url).href;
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
