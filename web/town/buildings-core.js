// Geometry buckets (merged per material), facade frames and the instance registry for the buildings module.
import * as THREE from 'three';

// ---------------------------------------------------------------- small helpers
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const col = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }; // sRGB hex -> linear rgb (vertex colours are linear)
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const jit = (c, r, a = .08) => { const k = 1 + (r() - .5) * 2 * a; return [c[0] * k, c[1] * (1 + (r() - .5) * 2 * a * .8), c[2] * (1 + (r() - .5) * 2 * a * .6)]; };
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

// ---------------------------------------------------------------- bucket: one merged BufferGeometry per material
export class Bucket {
  constructor(scale = 3) { this.p = []; this.n = []; this.uv = []; this.c = []; this.q = []; this.i = []; this.v = 0; this.S = scale; this.uo = 0; this.vo = 0; this.tris = 0; }
  quad(a, b, c, d, nrm, color, uvs) {
    // winding fix: make (a,b,c) CCW seen from nrm
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    let cols = Array.isArray(color[0]) ? color : null;
    if (gx * nrm[0] + gy * nrm[1] + gz * nrm[2] < 0) { const t = b; b = d; d = t; if (cols) cols = [cols[0], cols[3], cols[2], cols[1]]; if (uvs) { const q = uvs.slice(); uvs = [q[0], q[1], q[6], q[7], q[4], q[5], q[2], q[3]]; } }
    const pts = [a, b, c, d], S = 1 / this.S, ax = Math.abs(nrm[0]), ay = Math.abs(nrm[1]), az = Math.abs(nrm[2]);
    const su = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), sv = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), QU = [0, 1, 1, 0], QV = [0, 0, 1, 1];
    for (let k = 0; k < 4; k++) {
      this.q.push(QU[k], QV[k], su, sv);
      const p = pts[k]; this.p.push(p[0], p[1], p[2]); this.n.push(nrm[0], nrm[1], nrm[2]); { const cc = cols ? cols[k] : color; this.c.push(cc[0], cc[1], cc[2]); }
      if (uvs) this.uv.push(uvs[k * 2], uvs[k * 2 + 1]);
      else if (ay > ax && ay > az) this.uv.push(p[0] * S + this.uo, p[2] * S + this.vo);
      else if (ax > az) this.uv.push(p[2] * S + this.uo, p[1] * S + this.vo);
      else this.uv.push(p[0] * S + this.uo, p[1] * S + this.vo);
    }
    const o = this.v; this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); this.v += 4; this.tris += 2;
  }
  quadN(p, n, color) { // four points with four vertex normals (domes, cylinders)
    for (let k = 0; k < 4; k++) { this.q.push(0, 0, 0, 0); this.p.push(p[k][0], p[k][1], p[k][2]); this.n.push(n[k][0], n[k][1], n[k][2]); this.c.push(color[0], color[1], color[2]); this.uv.push(p[k][0] / this.S + this.uo, p[k][1] / this.S + this.vo); }
    const o = this.v; this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); this.v += 4; this.tris += 2;
  }
  tri(a, b, c, nrm, color) { // single triangle (arches, gables)
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    if ((uy * vz - uz * vy) * nrm[0] + (uz * vx - ux * vz) * nrm[1] + (ux * vy - uy * vx) * nrm[2] < 0) { const t = b; b = c; c = t; }
    const S = 1 / this.S, ax = Math.abs(nrm[0]), ay = Math.abs(nrm[1]), az = Math.abs(nrm[2]);
    for (const p of [a, b, c]) { this.q.push(0, 0, 0, 0); this.p.push(p[0], p[1], p[2]); this.n.push(nrm[0], nrm[1], nrm[2]); this.c.push(color[0], color[1], color[2]);
      if (ay > ax && ay > az) this.uv.push(p[0] * S + this.uo, p[2] * S + this.vo); else if (ax > az) this.uv.push(p[2] * S + this.uo, p[1] * S + this.vo); else this.uv.push(p[0] * S + this.uo, p[1] * S + this.vo); }
    const o = this.v; this.i.push(o, o + 1, o + 2); this.v += 3; this.tris += 1;
  }
  // append an indexed THREE geometry transformed by matrix, with flat colour (used for lathes / cylinders)
  geo(g, m, color) {
    g = g.index ? g : g; const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, idx = g.index, v = new THREE.Vector3(), nv = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(m); nv.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      this.q.push(0, 0, 0, 0); this.p.push(v.x, v.y, v.z); this.n.push(nv.x, nv.y, nv.z); this.c.push(color[0], color[1], color[2]);
      if (uv) this.uv.push(uv.getX(k) * (g.userData.uvs || 1) + this.uo, uv.getY(k) * (g.userData.uvs || 1) + this.vo); else this.uv.push(v.x / this.S, v.y / this.S); }
    const o = this.v; if (idx) for (let k = 0; k < idx.count; k++) this.i.push(o + idx.getX(k)); else for (let k = 0; k < pos.count; k++) this.i.push(o + k);
    this.v += pos.count; this.tris += (idx ? idx.count : pos.count) / 3;
  }
  // bake a loaded triangle mesh (any indexing) with a matrix; planar UVs chosen per triangle from its face normal
  mesh(g, m, color) {
    const ng = g.index ? g.toNonIndexed() : g, pos = ng.attributes.position, nor = ng.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m), S = 1 / this.S;
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3();
    for (let t = 0; t < pos.count; t += 3) {
      for (let k = 0; k < 3; k++) { v[k].fromBufferAttribute(pos, t + k).applyMatrix4(m); n[k].fromBufferAttribute(nor, t + k).applyMatrix3(nm).normalize(); }
      fn.crossVectors(e1.subVectors(v[1], v[0]), e2.subVectors(v[2], v[0])); if (fn.lengthSq() < 1e-14) continue; fn.normalize();
      const ax = Math.abs(fn.x), ay = Math.abs(fn.y), az = Math.abs(fn.z), o = this.v;
      for (let k = 0; k < 3; k++) { const p = v[k]; this.p.push(p.x, p.y, p.z); this.n.push(n[k].x, n[k].y, n[k].z); this.c.push(color[0], color[1], color[2]); this.q.push(0, 0, 0, 0);
        if (ay > ax && ay > az) this.uv.push(p.x * S + this.uo, p.z * S + this.vo); else if (ax > az) this.uv.push(p.z * S + this.uo, p.y * S + this.vo); else this.uv.push(p.x * S + this.uo, p.y * S + this.vo); this.i.push(o + k); }
      this.v += 3; this.tris += 1;
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aq', new THREE.Float32BufferAttribute(this.q, 4));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// ---------------------------------------------------------------- facade frame: local (u along wall as seen from the street, v up, d outward)
export function makeFrame(l, face, shift = 0) {
  const { x0, x1, z0, z1 } = l; let F;
  if (face === '+x') F = { ox: x1, oz: z1, tx: 0, tz: -1, nx: 1, nz: 0, L: z1 - z0 };
  else if (face === '-x') F = { ox: x0, oz: z0, tx: 0, tz: 1, nx: -1, nz: 0, L: z1 - z0 };
  else if (face === '+z') F = { ox: x0, oz: z1, tx: 1, tz: 0, nx: 0, nz: 1, L: x1 - x0 };
  else F = { ox: x1, oz: z0, tx: -1, tz: 0, nx: 0, nz: -1, L: x1 - x0 };
  F.face = face; F.ry = Math.atan2(F.nx, F.nz); if (shift) { F.ox += F.nx * shift; F.oz += F.nz * shift; }
  F.P = (u, v, d) => [F.ox + F.tx * u + F.nx * d, v, F.oz + F.tz * u + F.nz * d];
  F.N = [F.nx, 0, F.nz]; F.Tn = [F.tx, 0, F.tz];
  return F;
}
// box in frame coordinates; faces: f front(+n) k back l left(-t) r right(+t) t top b bottom
export function box(B, F, u0, u1, v0, v1, d0, d1, color, faces = 'fltrb') {
  const P = F.P, N = F.N, T = F.Tn;
  if (faces.includes('f')) B.quad(P(u0, v0, d1), P(u1, v0, d1), P(u1, v1, d1), P(u0, v1, d1), N, color);
  if (faces.includes('k')) B.quad(P(u0, v0, d0), P(u1, v0, d0), P(u1, v1, d0), P(u0, v1, d0), [-N[0], 0, -N[2]], color);
  if (faces.includes('l')) B.quad(P(u0, v0, d0), P(u0, v0, d1), P(u0, v1, d1), P(u0, v1, d0), [-T[0], 0, -T[2]], color);
  if (faces.includes('r')) B.quad(P(u1, v0, d0), P(u1, v0, d1), P(u1, v1, d1), P(u1, v1, d0), T, color);
  if (faces.includes('t')) B.quad(P(u0, v1, d0), P(u1, v1, d0), P(u1, v1, d1), P(u0, v1, d1), [0, 1, 0], color);
  if (faces.includes('b')) B.quad(P(u0, v0, d0), P(u1, v0, d0), P(u1, v0, d1), P(u0, v0, d1), [0, -1, 0], color);
}
// world axis-aligned box
export function wbox(B, x0, x1, y0, y1, z0, z1, color, faces = 'fkltrb') { // f +z, k -z, l -x, r +x, t +y, b -y
  if (faces.includes('f')) B.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], color);
  if (faces.includes('k')) B.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], color);
  if (faces.includes('l')) B.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], color);
  if (faces.includes('r')) B.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], color);
  if (faces.includes('t')) B.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], color);
  if (faces.includes('b')) B.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], color);
}
// sloped quad in frame coords: bottom edge (u0..u1 at v0,d0) to top edge (v1,d1); normal computed
export function slope(B, F, u0, u1, v0, d0, v1, d1, color, uvs, two = false) {
  const a = F.P(u0, v0, d0), b = F.P(u1, v0, d0), c = F.P(u1, v1, d1), d = F.P(u0, v1, d1);
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n); n = n.map(x => x / l);
  if (n[0] * F.nx + n[2] * F.nz + n[1] * 0 < 0) n = n.map(x => -x);
  B.quad(a, b, c, d, n, color, uvs); if (two) B.quad(a, b, c, d, n.map(x => -x), color, uvs && uvs);
}
// arch outline as (u,v) points: round (semicircle) or pointed (two arcs, radius 1.12 x half-span); dr offsets the curve outward
export function archPts(uc, vS, half, dr, pointed, seg) {
  const R = pointed ? 1.12 * half : half, Rr = R + dr, pts = [];
  if (!pointed) { for (let k = 0; k <= seg; k++) { const a = Math.PI * (1 - k / seg); pts.push([uc + Math.cos(a) * Rr, vS + Math.sin(a) * Rr]); } return pts; }
  const aE = Math.acos(clamp((half - R) / Rr, -1, 1)), cL = uc - half + R, cR = uc + half - R;
  for (let k = 0; k <= seg; k++) { const t = k / seg;
    if (t <= .5) { const a = Math.PI - t * 2 * (Math.PI - aE); pts.push([cL + Rr * Math.cos(a), vS + Rr * Math.sin(a)]); }
    else { const a = (1 - t) * 2 * (Math.PI - aE); pts.push([cR + Rr * Math.cos(a), vS + Rr * Math.sin(a)]); } }
  return pts;
}
export const archApex = (half, pointed) => (pointed ? Math.sqrt(Math.pow(1.12 * half, 2) - Math.pow(.12 * half, 2)) : half);
// arch ring (voussoir band) between half-span `half` and half+w, depth d0..d1
export function archRing(B, F, uc, vS, half, w, d0, d1, color, pointed = true, seg = 8) {
  const A = archPts(uc, vS, half, 0, pointed, seg), O = archPts(uc, vS, half, w, pointed, seg);
  for (let k = 0; k < seg; k++) {
    const a0 = A[k], a1 = A[k + 1], b0 = O[k], b1 = O[k + 1];
    const cc = typeof color === 'function' ? color(k) : color;
    B.quad(F.P(a0[0], a0[1], d1), F.P(a1[0], a1[1], d1), F.P(b1[0], b1[1], d1), F.P(b0[0], b0[1], d1), F.N, cc);
    const mx = (a0[0] + a1[0]) / 2 - uc, my = (a0[1] + a1[1]) / 2 - vS, ml = Math.hypot(mx, my) || 1;
    B.quad(F.P(a0[0], a0[1], d0), F.P(a1[0], a1[1], d0), F.P(a1[0], a1[1], d1), F.P(a0[0], a0[1], d1), [-(mx / ml) * F.tx, -my / ml, -(mx / ml) * F.tz], cc);
  }
}
// filled arch head (tympanum) above the springing line, fan triangulated from the springing midpoint
export function archFill(B, F, uc, vS, half, d, color, pointed = true, seg = 8) {
  const A = archPts(uc, vS, half, 0, pointed, seg), c = F.P(uc, vS, d);
  for (let k = 0; k < seg; k++) B.tri(c, F.P(A[k][0], A[k][1], d), F.P(A[k + 1][0], A[k + 1][1], d), F.N, color);
}

// ---------------------------------------------------------------- instance registry
export class Inst {
  constructor() { this.a = []; }
  push(x, y, z, ry, sx, sy, sz, c, rz = 0) { this.a.push([x, y, z, ry, sx, sy, sz, c, rz]); }
  mesh(geo, mat, cast = false, receive = true) {
    const n = this.a.length; if (!n) return null; const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), cc = new THREE.Color();
    for (let i = 0; i < n; i++) { const [x, y, z, ry, sx, sy, sz, c, rz] = this.a[i]; o.position.set(x, y, z); o.rotation.set(0, ry, rz, 'YXZ'); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (c) { cc.setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace); m.setColorAt(i, cc); } else m.setColorAt(i, cc.setRGB(1, 1, 1)); }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; return m;
  }
}
// place an instance in facade coords
export function put(list, F, u, v, d, rotExtra, sx, sy, sz, c, rz) { const p = F.P(u, v, d); list.push(p[0], p[1], p[2], F.ry + (rotExtra || 0), sx, sy, sz, c, rz || 0); }

// ---------------------------------------------------------------- packing and batching for the chunked builder
// one vertex layout for everything near: position f32x3, normal i8x4, uv f32x2, color u16x4, aq u16x4 (40 bytes).
// BatchedMesh keeps no half floats, so colour is stored as value / CSCALE (materials multiply it back) and the face size in aq.zw as metres / 64.
export const CSCALE = 4;
const u16 = v => v <= 0 ? 0 : v >= 1 ? 65535 : (v * 65535 + .5) | 0, col16 = v => u16(v / CSCALE), ONE = 65535;  // (alpha is not scaled)
export class Pack {
  constructor(nv, ni) { this.p = new Float32Array(nv * 3); this.n = new Int8Array(nv * 4); this.uv = new Float32Array(nv * 2); this.c = new Uint16Array(nv * 4); this.q = new Uint16Array(nv * 4); this.i = new Uint32Array(ni); this.v = 0; this.ni = 0; }
  bucket(B) {
    const o = this.v;
    this.p.set(B.p, o * 3); this.uv.set(B.uv, o * 2);
    for (let k = 0; k < B.v; k++) { const a = (o + k) * 4; this.n[a] = Math.round(B.n[k * 3] * 127); this.n[a + 1] = Math.round(B.n[k * 3 + 1] * 127); this.n[a + 2] = Math.round(B.n[k * 3 + 2] * 127);
      this.c[a] = col16(B.c[k * 3]); this.c[a + 1] = col16(B.c[k * 3 + 1]); this.c[a + 2] = col16(B.c[k * 3 + 2]); this.c[a + 3] = ONE; }
    for (let k = 0; k < B.q.length; k++) this.q[o * 4 + k] = u16((k & 2) ? B.q[k] / 64 : B.q[k]);
    for (let k = 0; k < B.i.length; k++) this.i[this.ni + k] = o + B.i[k];
    this.v += B.v; this.ni += B.i.length;
  }
  // bake one instance record [x, y, z, ry, sx, sy, sz, colour, rz] of geometry g
  inst(g, a) {
    const [x, y, z, ry, sx, sy, sz, c, rz] = a, pos = g.attributes.position.array, nor = g.attributes.normal.array, uv = g.attributes.uv?.array, col = g.attributes.color?.array, idx = g.index?.array, nv = g.attributes.position.count;
    const cy = Math.cos(ry), s_y = Math.sin(ry), cz = rz ? Math.cos(rz) : 1, s_z = rz ? Math.sin(rz) : 0; // R = Ry * Rz
    const m0 = cy * cz, m1 = -cy * s_z, m2 = s_y, m3 = s_z, m4 = cz, m6 = -s_y * cz, m7 = s_y * s_z, m8 = cy, o = this.v;
    let h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; h = u16(Math.max(.001, h - Math.floor(h)));
    for (let k = 0; k < nv; k++) {
      const px = pos[k * 3] * sx, py = pos[k * 3 + 1] * sy, pz = pos[k * 3 + 2] * sz, at = (o + k) * 3, a4 = (o + k) * 4;
      this.p[at] = x + m0 * px + m1 * py + m2 * pz; this.p[at + 1] = y + m3 * px + m4 * py; this.p[at + 2] = z + m6 * px + m7 * py + m8 * pz;
      const ax = nor[k * 3] / sx, ay = nor[k * 3 + 1] / sy, az = nor[k * 3 + 2] / sz, l = 127 / (Math.hypot(ax, ay, az) || 1);
      this.n[a4] = Math.round((m0 * ax + m1 * ay + m2 * az) * l); this.n[a4 + 1] = Math.round((m3 * ax + m4 * ay) * l); this.n[a4 + 2] = Math.round((m6 * ax + m7 * ay + m8 * az) * l);
      if (uv) { this.uv[(o + k) * 2] = uv[k * 2]; this.uv[(o + k) * 2 + 1] = uv[k * 2 + 1]; }
      const r = col ? col[k * 3] : 1, gg = col ? col[k * 3 + 1] : 1, b = col ? col[k * 3 + 2] : 1;
      this.c[a4] = col16(c ? r * c[0] : r); this.c[a4 + 1] = col16(c ? gg * c[1] : gg); this.c[a4 + 2] = col16(c ? b * c[2] : b); this.c[a4 + 3] = ONE; this.q[a4] = h;
    }
    if (idx) { for (let k = 0; k < idx.length; k++) this.i[this.ni + k] = o + idx[k]; this.ni += idx.length; } else { for (let k = 0; k < nv; k++) this.i[this.ni + k] = o + k; this.ni += nv; }
    this.v += nv;
  }
  geometry(sphere) {
    const g = new THREE.BufferGeometry(), A = (arr, n, norm) => new THREE.BufferAttribute(arr, n, !!norm);
    g.setAttribute('position', A(this.p, 3)); g.setAttribute('normal', A(this.n, 4, true)); g.setAttribute('uv', A(this.uv, 2)); g.setAttribute('color', A(this.c, 4, true)); g.setAttribute('aq', A(this.q, 4, true)); g.setIndex(A(this.i, 1));
    if (sphere) g.computeBoundingSphere(); return g;
  }
}
export const vertsOf = g => [g.attributes.position.count, g.index ? g.index.count : g.attributes.position.count];
// packed copy of a shared (instanced) geometry
export function packShared(g) { const [nv, ni] = vertsOf(g), P = new Pack(nv, ni); P.inst(g, [0, 0, 0, 0, 1, 1, 1, null, 0]); P.q.fill(0); return P.geometry(true); }

// BatchedMesh re-uploads its draw-order texture in every pass of every frame, which stalls the GPU (frames of 40 to 150 ms).
// A baked page only holds identity matrices, so any order draws the same: upload once. An instanced page keeps one texture per pass
// (camera, sun) and uploads only when that pass's list really changed.
const RENDER = THREE.BatchedMesh.prototype.onBeforeRender;
function unchanged(t, n) {
  const a = t.image.data, p = t.userData.prev || (t.userData.prev = new Uint32Array(a.length).fill(0xffffffff));
  let same = true; for (let i = 0; i < n; i++) if (p[i] !== a[i]) { p[i] = a[i]; same = false; }
  return same;
}
export function quiet(m, inst) {
  let main = null, sun = null;
  m.onBeforeRender = function (renderer, scene, camera, geometry, material) {
    const t = this._indirectTexture, v = t.version; RENDER.call(this, renderer, scene, camera, geometry, material);
    if (v && (!inst || unchanged(t, this._multiDrawCount))) t.version = v; else if (inst) unchanged(t, this._multiDrawCount);
  };
  m.onBeforeShadow = function (renderer, object, camera, shadowCamera, geometry, depthMaterial) {
    if (inst) { main = this._indirectTexture; if (!sun) sun = new THREE.DataTexture(new Uint32Array(main.image.data.length), main.image.width, main.image.height, main.format, main.type); this._indirectTexture = sun; }
    const t = this._indirectTexture, v = t.version; this._updateDrawParameters(shadowCamera, geometry, depthMaterial);
    if (v && (!inst || unchanged(t, this._multiDrawCount))) t.version = v; else if (inst) unchanged(t, this._multiDrawCount);
  };
  m.onAfterShadow = function () { if (main) { this._indirectTexture = main; main = null; } };
}
// A full page needs its vertex arrays only until they are on the GPU: keep the culling bounds, then let the arrays go.
// (A lost WebGL context would need a reload.)
export function seal(P) {
  if (P.sealed) return; P.sealed = true; P.v = P.maxV; P.x = P.maxX;
  const m = P.m, s = new THREE.Sphere(), b = new THREE.Box3();
  for (let i = 0; i < m._geometryInfo.length; i++) { m.getBoundingSphereAt(i, s); m.getBoundingBoxAt(i, b); }
  m.computeBoundingSphere(); m.computeBoundingBox();
  m.onAfterRender = () => { // by now this frame has uploaded them
    const g = m.geometry; for (const a of [...Object.values(g.attributes), g.index]) { a.array = new a.array.constructor(0); a.clearUpdateRanges(); }
    m.onAfterRender = () => {};
  };
}

// A material's geometry lives in one or a few THREE.BatchedMesh pages (one draw call each, whatever the number of chunks).
export class Pages {
  constructor(group, name, mat, o = {}) { Object.assign(this, { group, name, mat, maxV: o.maxV || 1 << 16, maxI: o.maxI || 1024, inst: !!o.inst, maxIdx: o.maxIdx, cast: !!o.cast, recv: o.recv !== false, order: o.order || 0, list: [], tris: 0, shared: new Map() }); }
  page(nv, ni, ninst) {
    let P = this.list[this.list.length - 1];
    if (!P || P.v + nv > P.maxV || P.x + ni > P.maxX || P.n + ninst > this.maxI) {
      if (P && !this.inst) seal(P); // nothing is added to an older page again
      const maxV = Math.max(this.maxV, nv), maxX = Math.max(this.maxIdx || Math.ceil(maxV * 1.8), ni), m = new THREE.BatchedMesh(this.maxI, maxV, maxX, this.mat);
      m.name = 'b_' + this.name; m.castShadow = this.cast; m.receiveShadow = this.recv; m.renderOrder = this.order; m.sortObjects = false; m.frustumCulled = false; // each object inside is culled by its own sphere
      m.raycast = () => {}; // the CPU arrays go away once the page is sealed
      quiet(m, this.inst);
      P = { m, v: 0, x: 0, n: 0, maxV, maxX, geo: new Map() }; this.list.push(P); this.group.add(m);
    }
    return P;
  }
  // a geometry used once (a lot's share of this material)
  add(geo) {
    const nv = geo.attributes.position.count, ni = geo.index.count, P = this.page(nv, ni, 1);
    const gid = P.m.addGeometry(geo), id = P.m.addInstance(gid); P.v += nv; P.x += ni; P.n++; this.tris += ni / 3; P.m.setVisibleAt(id, false);
    return [P.m, id];
  }
  seal() { for (const P of this.list) seal(P); }
  // one more instance of a shared geometry
  addShared(geo, matrix, color) {
    let at = this.shared.get(geo);
    if (!at || at.P.n >= this.maxI) {
      const nv = geo.attributes.position.count, ni = geo.index.count, last = this.list[this.list.length - 1];
      let P = last, gid = last?.geo.get(geo);
      if (gid === undefined || P.n >= this.maxI) { P = this.page(nv, ni, 1); gid = P.geo.get(geo); if (gid === undefined) { gid = P.m.addGeometry(geo); P.geo.set(geo, gid); P.v += nv; P.x += ni; } }
      this.shared.set(geo, at = { P, gid });
    }
    const { P, gid } = at, ni = geo.index.count;
    const id = P.m.addInstance(gid); P.n++; P.m.setMatrixAt(id, matrix); P.m.setColorAt(id, color); P.m.setVisibleAt(id, false); this.tris += ni / 3;
    return [P.m, id];
  }
}
