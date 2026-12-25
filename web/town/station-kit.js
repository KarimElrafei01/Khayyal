// Petrol station: the Sculta models (web/parts/station/*.glb) baked to arrays, and helpers shared by the parts.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { K } from './station-geo.js';

const DIR = new URL('../parts/station/', import.meta.url).href;
export const MODELS = ['pump', 'totem', 'chair', 'table', 'umbrella', 'espresso', 'speaker', 'extinguisher', 'bin', 'vacuum', 'air', 'bollard', 'cone', 'brush'];
const kindOf = n => n === 'screen' || n === 'lamp' ? K.lamp : n === 'metal' ? K.metal : /^(gloss|g\d)/.test(n) ? K.gloss : n === 'wood' ? K.wood : K.paint;

export async function loadModels() {
  const L = new GLTFLoader(), out = {};
  await Promise.all(MODELS.map(async name => {
    try {
      const gl = await L.loadAsync(DIR + name + '.glb'), byMat = new Map();
      gl.scene.updateMatrixWorld(true);
      gl.scene.traverse(o => { if (!o.isMesh) return;
        const g = o.geometry.clone().applyMatrix4(o.matrixWorld), m = o.material, key = m.name + m.color.getHexString();
        let e = byMat.get(key); if (!e) byMat.set(key, e = { pos: [], nor: [], idx: [], col: [m.color.r, m.color.g, m.color.b], kind: kindOf(m.name), glow: m.name === 'screen' ? 40 : m.name === 'lamp' ? 110 : 0 });
        const base = e.pos.length / 3, P = g.attributes.position, N = g.attributes.normal;
        for (let i = 0; i < P.count; i++) { e.pos.push(P.getX(i), P.getY(i), P.getZ(i)); e.nor.push(N.getX(i), N.getY(i), N.getZ(i)); }
        const I = g.index; if (I) for (let i = 0; i < I.count; i++) e.idx.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) e.idx.push(base + i); });
      out[name] = [...byMat.values()];
    } catch (err) { console.warn('station model missing', name, String(err).slice(0, 120)); out[name] = []; }
  }));
  return out;
}

export const trisOf = mod => mod.reduce((a, m) => a + m.idx.length / 3, 0);
// stamp a baked model (colours are already linear) into a Geo
export function stamp(G, mod, x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (const m of mod) { const base = G.v, P = m.pos, N = m.nor;
    for (let j = 0; j < P.length; j += 3) { const px = P[j] * sx, py = P[j + 1] * sy, pz = P[j + 2] * sz, nx = N[j], ny = N[j + 1], nz = N[j + 2];
      G.vert(x + px * c + pz * s, y + py, z - px * s + pz * c, nx * c + nz * s, ny, -nx * s + nz * c, m.col, m.kind, px + pz, py, m.glow); }
    for (const j of m.idx) G.i.push(base + j); }
}
// a sign face: centre, outward normal [nx, nz], size, atlas cell
export function sign(G, x, y, z, n, w, h, c, glow = 45) {
  const tx = n[1], tz = -n[0], P = (u, v) => [x + tx * u, y + v, z + tz * u];
  G.quad(P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2), K.sign, 0xffffff, { uv: [[c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]]], glow });
}
// a round or square rod between two points
export function rod(G, a, b, r, kind, color, seg = 6, glow = 0) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); if (L < 1e-4) return; d.divideScalar(L);
  const u = new THREE.Vector3(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u), s = G.v, cc = new THREE.Color(color), c = [cc.r, cc.g, cc.b];
  for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, nx = u.x * Math.cos(t) + v.x * Math.sin(t), ny = u.y * Math.cos(t) + v.y * Math.sin(t), nz = u.z * Math.cos(t) + v.z * Math.sin(t);
    G.vert(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, c, kind, j * r, 0, glow); G.vert(b[0] + nx * r, b[1] + ny * r, b[2] + nz * r, nx, ny, nz, c, kind, j * r, L, glow); }
  for (let j = 0; j < seg; j++) { const i = s + j * 2; G.i.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
}
// rounded rectangle outline [[x,z]..], the same number of points for any radius
export function rounded(x0, x1, z0, z1, r, n = 6) {
  const out = [];
  for (const [cx, cz, a0] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 90], [x0 + r, z0 + r, 180], [x1 - r, z0 + r, 270]])
    for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return out;
}
// a band between two outlines of equal length, at two heights (a sloped skirt, a flat ring, a wall)
export function ring(G, A, ya, B, yb, kind, color, flip = false, o) {
  const n = A.length; let u = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, L = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]), H = Math.hypot(Math.hypot(B[i][0] - A[i][0], B[i][1] - A[i][1]), yb - ya);
    const q = [[A[i][0], ya, A[i][1]], [A[j][0], ya, A[j][1]], [B[j][0], yb, B[j][1]], [B[i][0], yb, B[i][1]]], uv = [[u, 0], [u + L, 0], [u + L, H], [u, H]];
    if (flip) { q.reverse(); uv.reverse(); } G.quad(q[0], q[1], q[2], q[3], kind, color, { ...o, uv }); u += L; }
}
