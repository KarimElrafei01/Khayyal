// Geometry helpers for the vehicle models: splines, rounded polylines, lofted surfaces, sweeps, part accumulator.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mulb = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// smooth 1D function through [z,value] points (cubic Hermite with finite-difference tangents)
export const spl = pts => {
  const n = pts.length;
  const m = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / Math.max(1e-6, b[0] - a[0]); });
  return z => {
    if (z <= pts[0][0]) return pts[0][1]; if (z >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (z > pts[i + 1][0]) i++;
    const [z0, y0] = pts[i], [z1, y1] = pts[i + 1], h = z1 - z0, t = (z - z0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1];
  };
};
export const fn = v => typeof v === 'function' ? v : Array.isArray(v) ? spl(v) : (() => v);

// polyline through P with rounded corners; fixed point count: segs[i] interior points on segment i, arcs[i] points on corner i+1
export function rpoly(P, R, segs, arcs) {
  const n = P.length, ent = [], ext = [], arc = [];
  for (let i = 1; i < n - 1; i++) {
    const C = P[i], A = P[i - 1], B = P[i + 1];
    let ux = A[0] - C[0], uy = A[1] - C[1], vx = B[0] - C[0], vy = B[1] - C[1];
    const lu = Math.hypot(ux, uy) || 1e-9, lv = Math.hypot(vx, vy) || 1e-9; ux /= lu; uy /= lu; vx /= lv; vy /= lv;
    const th = Math.acos(clamp(ux * vx + uy * vy, -1, 1));
    let t = th > 3.0 ? 0 : R[i - 1] / Math.tan(th / 2); t = Math.min(t, .5 * lu, .5 * lv);
    const a = arcs[i - 1], pts = [];
    if (t < 1e-5) { for (let k = 0; k < a; k++) pts.push([C[0], C[1]]); ent.push([C[0], C[1]]); ext.push([C[0], C[1]]); }
    else {
      const r = t * Math.tan(th / 2), T1 = [C[0] + ux * t, C[1] + uy * t], T2 = [C[0] + vx * t, C[1] + vy * t];
      let bx = ux + vx, by = uy + vy; const bl = Math.hypot(bx, by); bx /= bl; by /= bl; const dO = r / Math.sin(th / 2), O = [C[0] + bx * dO, C[1] + by * dO];
      const a1 = Math.atan2(T1[1] - O[1], T1[0] - O[0]); let d = Math.atan2(T2[1] - O[1], T2[0] - O[0]) - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      for (let k = 0; k < a; k++) { const an = a1 + d * k / (a - 1); pts.push([O[0] + Math.cos(an) * r, O[1] + Math.sin(an) * r]); }
      ent.push(T1); ext.push(T2);
    }
    arc.push(pts);
  }
  const out = [[P[0][0], P[0][1]]];
  for (let i = 0; i < n - 1; i++) {
    const S = i === 0 ? P[0] : ext[i - 1], E = i === n - 2 ? P[n - 1] : ent[i];
    for (let k = 0; k < segs[i]; k++) { const f = (k + 1) / (segs[i] + 1); out.push([S[0] + (E[0] - S[0]) * f, S[1] + (E[1] - S[1]) * f]); }
    if (i < n - 2) for (const p of arc[i]) out.push(p);
  }
  out.push([P[n - 1][0], P[n - 1][1]]);
  return out;
}

// value-noise for paint variation
const h3 = (x, y, z) => { let n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
export const vnoise = (x, y, z) => { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, s = t => t * t * (3 - 2 * t); let r = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) r += h3(ix + a, iy + b, iz + c) * (a ? s(fx) : 1 - s(fx)) * (b ? s(fy) : 1 - s(fy)) * (c ? s(fz) : 1 - s(fz)); return r; };

// Triangle soup builder: positions, colours, aux (lamp, metal, rough)
export class Soup {
  constructor() { this.p = []; this.c = []; this.a = []; }
  tri(a, b, c, ca, cb, cc, aux) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.c.push(...ca, ...cb, ...cc); const x = aux; this.a.push(x[0], x[1], x[2], x[0], x[1], x[2], x[0], x[1], x[2]); }
  get empty() { return !this.p.length; }
  geometry(crease = .9) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aux', new THREE.Float32BufferAttribute(this.a, 3));
    return crease ? toCreasedNormals(g, crease) : (g.computeVertexNormals(), g);
  }
}

// Grid surface from rings (array of arrays of [x,y,z] or {x,y,z, col, aux}); wrap closes each ring loop
export function emitGrid(soup, rings, { wrap, skip, col, aux, flip }) {
  const K = rings.length, N = rings[0].length, last = wrap ? N : N - 1;
  for (let k = 0; k < K - 1; k++) for (let j = 0; j < last; j++) {
    if (skip && skip(k, j, rings)) continue;
    const j2 = (j + 1) % N;
    const a = rings[k][j], b = rings[k][j2], c = rings[k + 1][j], d = rings[k + 1][j2];
    const ca = col(a, k, j), cb = col(b, k, j2), cc = col(c, k + 1, j), cd = col(d, k + 1, j2);
    const ax = aux ? aux(a, k, j) : [0, 0, .5], ay = aux ? aux(b, k, j2) : ax, az = aux ? aux(c, k + 1, j) : ax, aw = aux ? aux(d, k + 1, j2) : ax;
    const ar = (p, q, r) => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2]; const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx; return cx * cx + cy * cy + cz * cz; };
    if (ar(a, b, c) > 1e-14) flip ? soup.tri(a, c, b, ca, cc, cb, ax) : soup.tri(a, b, c, ca, cb, cc, ax);
    if (ar(b, d, c) > 1e-14) flip ? soup.tri(b, c, d, cb, cc, cd, ay) : soup.tri(b, d, c, cb, cd, cc, ay);
  }
}

// Sweep a 2D profile [[b along binormal, n along normal],..] along a 3D path with given normals. closed profile loops.
export function sweep(soup, path, nrm, profile, color, aux, { closed = true, caps = true, scale } = {}) {
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), rings = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); N.set(...nrm[i]); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
    const s = scale ? scale(i / (path.length - 1)) : 1, ring = [];
    for (const [u, v] of profile) ring.push([path[i][0] + (B.x * u + N.x * v) * s, path[i][1] + (B.y * u + N.y * v) * s, path[i][2] + (B.z * u + N.z * v) * s]);
    rings.push(ring);
  }
  emitGrid(soup, rings, { wrap: closed, col: () => color, aux: () => aux, flip: false });
  return rings;
}

// Accumulates standard primitives (indexed three.js geometries) into one merged vertex-coloured geometry
export class Parts {
  constructor() { this.list = []; }
  add(geo, m, color, aux = [0, 0, .6]) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv'); if (m) g.applyMatrix4(m);
    const n = g.attributes.position.count, c = new Float32Array(n * 3), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = color[0]; c[i * 3 + 1] = color[1]; c[i * 3 + 2] = color[2]; a[i * 3] = aux[0]; a[i * 3 + 1] = aux[1]; a[i * 3 + 2] = aux[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aux', new THREE.BufferAttribute(a, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aux'].includes(k)) g.deleteAttribute(k);
    g.userData.tris = n / 3; g.userData.stack = (new Error().stack.split('\n')[3] || '').trim().slice(-40); this.list.push(g); return g;
  }
  addSoup(soup, crease = .9) { if (!soup.empty) this.list.push(soup.geometry(crease)); }
  box(w, h, d, x, y, z, color, aux, r = 0.01, ry = 0, rx = 0, rz = 0, seg = 0) {
    const g = seg > 0 && r > 0 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, mat(x, y, z, rx, ry, rz), color, aux);
  }
  cyl(rt, rb, h, x, y, z, color, aux, rx = 0, ry = 0, rz = 0, seg = 8) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), mat(x, y, z, rx, ry, rz), color, aux); }
  sph(r, x, y, z, color, aux, sx = 1, sy = 1, sz = 1, seg = 8) { const m = mat(x, y, z, 0, 0, 0); m.scale(new THREE.Vector3(sx, sy, sz)); return this.add(new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)), m, color, aux); }
  capsule(r, len, x, y, z, color, aux, rx = 0, ry = 0, rz = 0, seg = 6) { return this.add(new THREE.CapsuleGeometry(r, len, 2, seg), mat(x, y, z, rx, ry, rz), color, aux); }
  tube(a, b, r, color, aux, seg = 5) { // cylinder between two points
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length(); if (len < 1e-5) return;
    const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r, r, len, seg, 1, false), m, color, aux);
  }
  tubePath(pts, r, color, aux, seg = 5, closed = false) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) this.tube(pts[i], pts[(i + 1) % pts.length], r, color, aux, seg); }
  report() { const m = {}; for (const g of this.list) { const k = g.userData.stack; m[k] = (m[k] || 0) + (g.userData.tris || g.attributes.position.count / 3); } return m; }
  merged() { return mergeGeometries(this.list, false); }
}
export const mat = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
export { THREE, mergeGeometries, toCreasedNormals, RoundedBoxGeometry };
