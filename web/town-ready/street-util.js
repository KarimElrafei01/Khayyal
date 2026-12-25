// Helpers for the street module: seeded random, and a piece-by-piece geometry builder that merges everything of one chunk into three meshes:
// 'solid' (all plain painted / metal / glowing things), 'tex' (signs and cloth from one atlas) and 'leaf'. It writes straight into typed arrays.
import * as THREE from 'three';

export function lcg(seed) { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// name used by the builders -> [bucket, roughness, metalness (solid) or light through (tex), glow]
const MATS = { vc: ['solid', .86, 0, 0], bark: ['solid', .95, 0, 0], metal: ['solid', .38, .85, 0], paint: ['solid', .55, .1, 0], emis: ['solid', 1, 0, 1], turf: ['solid', .95, 0, .2], hedge: ['solid', .9, 0, .36], sign: ['tex', .6, 0, 0], cloth: ['tex', .92, 1, 0], leaf: ['leaf', .8, 1, 0] };
// the sign atlas sits above the cloth atlas in one texture: v' = a * v + b
export const UVMAP = { sign: [4 / 7, 3 / 7], cloth: [3 / 7, 0], leaf: [1, 0] };

const _m = new THREE.Matrix4(), _M = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _t = new THREE.Matrix4(), _T = new THREE.Matrix4(), _p = new THREE.Vector3();
const cache = new Map(), _I = new THREE.Matrix4(), _c2 = new THREE.Color();
function unit(kind, a = 0, b = 0, c = 0) {
  const k = kind + '|' + a + '|' + b + '|' + c;
  let g = cache.get(k);
  if (!g) {
    if (kind === 'box') g = new THREE.BoxGeometry(1, 1, 1);
    else if (kind === 'cyl') g = new THREE.CylinderGeometry(a, 1, 1, b, 1, !!c);
    else if (kind === 'sph') g = new THREE.SphereGeometry(1, a, b);
    else if (kind === 'ico') g = new THREE.IcosahedronGeometry(1, a);
    else if (kind === 'tor') g = new THREE.TorusGeometry(1, a, b, c);
    cache.set(k, g);
  }
  return g;
}
const TYPES = [['position', Float32Array, 3, 3, false], ['normal', Int8Array, 4, 3, true], ['color', Uint8Array, 4, 3, true], ['pm', Uint8Array, 4, 4, true], ['uv', Float32Array, 2, 2, false]];
function grow(o, nv, ni) {
  if (o.n + nv > o.cap) { const cap = Math.max(o.cap * 2, o.n + nv, 2048); for (const [k, T, size] of TYPES) if (o[k]) { const a = new T(cap * size); a.set(o[k]); o[k] = a; } o.cap = cap; }
  if (o.ni + ni > o.icap) { const cap = Math.max(o.icap * 2, o.ni + ni, 6144), a = new Uint32Array(cap); a.set(o.index); o.index = a; o.icap = cap; }
}

function freed() { this.array = null; }
// call after the bounding sphere exists: nothing on the CPU reads street geometry again (collisions use boxes)
export function releaseOnUpload(g) { let bytes = 0; const seen = new Set(); for (const a of [...Object.values(g.attributes), g.index]) { if (!a) continue; const b = a.isInterleavedBufferAttribute ? a.data : a; if (seen.has(b)) continue; seen.add(b); bytes += b.array.byteLength; b.onUpload(freed); } g.userData.bytes = bytes; return g; }

export class Mesher {
  constructor() { this.b = new Map(); this.base = new THREE.Matrix4(); this.stack = []; this.depth = 0; this.cc = 0; this.sw = 0; this.o = null; this.pm = [0, 0, 0]; this.detail = false; this.uva = 1; this.uvb = 0; }
  bucket(mat) {
    const [kind, rough, metal, glow] = MATS[mat], key = this.detail && kind === 'solid' ? 'detail' : kind; let o = this.b.get(key);
    if (!o) { o = { n: 0, ni: 0, cap: 0, icap: 0, index: new Uint32Array(0) }; for (const [k, T] of TYPES) if (k !== 'uv' || kind !== 'solid') o[k] = new T(0); this.b.set(key, o); }
    this.pm[0] = rough * 255; this.pm[1] = metal * 255; this.pm[2] = glow * 255;
    const m = UVMAP[mat]; this.uva = m ? m[0] : 1; this.uvb = m ? m[1] : 0; this.half = glow > .5 ? .5 : 1;
    return this.o = o;
  }
  vert(o, x, y, z, nx, ny, nz, u, v, r, g, b) { // room must have been made with grow()
    const i = o.n++, h = this.half;
    o.position[i * 3] = x; o.position[i * 3 + 1] = y; o.position[i * 3 + 2] = z;
    o.normal[i * 4] = nx * 127; o.normal[i * 4 + 1] = ny * 127; o.normal[i * 4 + 2] = nz * 127;
    o.color[i * 4] = Math.sqrt(Math.min(1, r * h)) * 255 + .5; o.color[i * 4 + 1] = Math.sqrt(Math.min(1, g * h)) * 255 + .5; o.color[i * 4 + 2] = Math.sqrt(Math.min(1, b * h)) * 255 + .5; o.color[i * 4 + 3] = 255; // square roots: the shader squares them back
    o.pm[i * 4] = this.pm[0]; o.pm[i * 4 + 1] = this.pm[1]; o.pm[i * 4 + 2] = this.pm[2]; o.pm[i * 4 + 3] = this.sw * 255;
    if (o.uv) { o.uv[i * 2] = u; o.uv[i * 2 + 1] = v * this.uva + this.uvb; }
  }
  // run fn with a local frame at (x,y,z) turned yaw about +y (0 = facing +z), so props can be built in their own coordinates
  at(x, y, z, yaw, fn, scale = 1) {
    const save = this.stack[this.depth] || (this.stack[this.depth] = new THREE.Matrix4()); save.copy(this.base); this.depth++;
    _q.setFromAxisAngle(_v.set(0, 1, 0), yaw); _s.set(scale, scale, scale);
    _m.compose(_v.set(x, y, z), _q, _s);
    this.base.multiply(_m); fn(); this.base.copy(save); this.depth--;
  }
  // generic: geometry transformed by matrix m (local, before base)
  geo(mat, g, m, color, uvr, jit = 0.06) {
    const M = _M.multiplyMatrices(this.base, m), o = this.bucket(mat);
    const pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv.array, n = pa.length / 3, ni = g.index ? g.index.count : n, base = o.n;
    grow(o, n, ni); _n.getNormalMatrix(M);
    const j = 1 + (this.rj() - .5) * 2 * jit; _c.set(color ?? 0xffffff);
    const r = _c.r * j, gg = _c.g * j, bb = _c.b * j;
    for (let i = 0; i < n; i++) {
      _v.set(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]).applyMatrix4(M); const x = _v.x, y = _v.y, z = _v.z;
      _v.set(na[i * 3], na[i * 3 + 1], na[i * 3 + 2]).applyMatrix3(_n).normalize();
      let u = ua[i * 2], v = ua[i * 2 + 1];
      if (uvr) { u = uvr[0] + u * (uvr[2] - uvr[0]); v = uvr[1] + v * (uvr[3] - uvr[1]); }
      this.vert(o, x, y, z, _v.x, _v.y, _v.z, u, v, r, gg, bb);
    }
    if (g.index) { const a = g.index.array; for (let i = 0; i < ni; i++) o.index[o.ni++] = base + a[i]; } else for (let i = 0; i < ni; i++) o.index[o.ni++] = base + i;
  }
  // add a loaded Sculta model (list of {mat, geo, color, tint}) in the current frame; tint multiplies parts named "tint"
  model(parts, tint = null, jit = .05, scale = 1) {
    const I = scale === 1 ? _I : new THREE.Matrix4().makeScale(scale, scale, scale);
    for (const p of parts) { let c = p.color; if (p.tint && tint) c = _c2.copy(c).multiply(new THREE.Color(tint)); this.geo(p.mat, p.geo, I, c, null, jit); }
  }
  world(x, y, z) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.base); return [v.x, v.y, v.z]; }
  yaw() { const e = this.base.elements; return Math.atan2(e[8], e[10]); }
  rj() { this.cc = (Math.imul(this.cc + 1, 1103515245) + 12345) >>> 0; return (this.cc >>> 8) / 16777216; }
  compose(x, y, z, q, sx, sy, sz) { return _t.compose(_p.set(x, y, z), q, _s.set(sx, sy, sz)); }
  // box centred at (x,y,z), size sx,sy,sz, rotated ry (yaw), rx, rz
  box(mat, x, y, z, sx, sy, sz, color, ry = 0, rx = 0, rz = 0, uvr) {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    this.geo(mat, unit('box'), this.compose(x, y, z, _q, sx, sy, sz), color, uvr);
  }
  // cylinder standing on y with its base at (x,y,z); rt top radius, rb bottom radius
  cyl(mat, x, y, z, rt, rb, h, color, seg = 8, ry = 0, rx = 0, rz = 0, open = false) {
    const r = Math.max(rb, 1e-4), big = Math.max(rt, rb); if (big <= .03) open = true; // end caps of thin rods are never seen
    seg = Math.min(seg, big <= .03 ? 5 : big <= .08 ? 6 : big <= .14 ? 8 : seg); // thin things need few sides
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    this.geo(mat, unit('cyl', Math.round(rt / r * 1000) / 1000, seg, open), this.compose(x, y, z, _q, r, h, r).multiply(_T.makeTranslation(0, .5, 0)), color);
  }
  // ellipsoid
  sph(mat, x, y, z, rx, ry, rz, color, ws = 10, hs = 7, yaw = 0) {
    const big = Math.max(rx, ry, rz); if (big <= .06) { ws = Math.min(ws, 6); hs = Math.min(hs, 4); } else if (big <= .2) { ws = Math.min(ws, 8); hs = Math.min(hs, 6); } else if (big <= .35) { ws = Math.min(ws, 11); hs = Math.min(hs, 8); }
    _q.setFromAxisAngle(_v.set(0, 1, 0), yaw);
    this.geo(mat, unit('sph', ws, hs), this.compose(x, y, z, _q, rx, ry, rz), color);
  }
  ico(mat, x, y, z, r, color, det = 1) { if (r < .11) det = 0; this.geo(mat, unit('ico', det), _t.makeScale(r, r, r).setPosition(x, y, z), color); }
  // torus ring in the XZ plane (lying flat) unless rx set
  ring(mat, x, y, z, R, r, color, rx = Math.PI / 2, ry = 0, seg = 16, tube = 5) {
    if (R <= .3 && seg <= 16) { seg = Math.min(seg, 10); tube = Math.min(tube, 4); } if (r <= .012) tube = 3;
    _e.set(rx, ry, 0, 'YXZ'); _q.setFromEuler(_e);
    this.geo(mat, unit('tor', Math.round(r / R * 1000) / 1000, tube, seg), this.compose(x, y, z, _q, R, R, R), color);
  }
  face(o, P, n, uv, order, r, g, b) { grow(o, 4, 6); const base = o.n; for (const i of order) this.vert(o, P[i].x, P[i].y, P[i].z, n.x, n.y, n.z, uv[i][0], uv[i][1], r, g, b); for (const k of [0, 1, 2, 0, 2, 3]) o.index[o.ni++] = base + k; }
  // a petal or small leaf: four corners from stalk to tip, seen from both sides, lit mostly from above
  petal(a, b, c, d, color) {
    const o = this.bucket('vc'); grow(o, 4, 12); const i = o.n; _c.set(color);
    for (const [p, k] of [[a, .6], [b, 1], [c, 1.15], [d, 1]]) { _v.set(p[0], p[1], p[2]).applyMatrix4(this.base); this.vert(o, _v.x, _v.y, _v.z, 0, 1, 0, 0, 0, _c.r * k, _c.g * k, _c.b * k); }
    for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) o.index[o.ni++] = i + k;
  }
  // one blade of grass: a single triangle seen from both sides, lit as the ground it grows from
  blade(x, y, z, dx, dz, h, lx, lz, color) {
    const o = this.bucket('vc'); grow(o, 3, 6); const i = o.n; _c.set(color);
    for (const [px, py, pz, k] of [[x - dx, y, z - dz, .55], [x + dx, y, z + dz, .55], [x + lx, y + h, z + lz, 1.25]]) { _v.set(px, py, pz).applyMatrix4(this.base); this.vert(o, _v.x, _v.y, _v.z, 0, 1, 0, 0, 0, _c.r * k, _c.g * k, _c.b * k); }
    for (const k of [0, 1, 2, 0, 2, 1]) o.index[o.ni++] = i + k;
  }
  // single quad from 4 corners (counter-clockwise seen from the front); uvr = [u0,v0,u1,v1]; double adds the back face
  quad(mat, p, color, uvr = [0, 0, 1, 1], double = false, flipV = false) {
    const o = this.bucket(mat);
    const P = p.map(a => new THREE.Vector3(a[0], a[1], a[2]).applyMatrix4(this.base));
    const a = P[1].clone().sub(P[0]), b = P[3].clone().sub(P[0]), n = a.cross(b).normalize();
    _c.set(color ?? 0xffffff);
    const uv = [[uvr[0], uvr[1]], [uvr[2], uvr[1]], [uvr[2], uvr[3]], [uvr[0], uvr[3]]]; if (flipV) for (const q of uv) q[1] = 1 - q[1];
    this.face(o, P, n, uv, [0, 1, 2, 3], _c.r, _c.g, _c.b);
    if (double && mat !== 'sign' && mat !== 'cloth' && mat !== 'leaf') this.face(o, P, n.negate(), uv, [0, 3, 2, 1], _c.r, _c.g, _c.b); // the atlas and leaf materials are two-sided already
  }
  // smooth parametric surface: fn(u,v) -> [x,y,z] in the local frame, normals from finite differences
  surface(mat, fn, nu, nv, color, uvr = [0, 0, 1, 1], double = true) {
    const e = .002, o = this.bucket(mat); _c.set(color ?? 0xffffff);
    const nm = new THREE.Matrix3().getNormalMatrix(this.base);
    grow(o, (nu + 1) * (nv + 1), nu * nv * 6); const base = o.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, a = fn(u, v), du = fn(Math.min(1, u + e), v), dv = fn(u, Math.min(1, v + e)), du0 = fn(Math.max(0, u - e), v), dv0 = fn(u, Math.max(0, v - e));
      const t1 = new THREE.Vector3(du[0] - du0[0], du[1] - du0[1], du[2] - du0[2]), t2 = new THREE.Vector3(dv[0] - dv0[0], dv[1] - dv0[1], dv[2] - dv0[2]); const n = t1.cross(t2).applyMatrix3(nm).normalize(), p = new THREE.Vector3(a[0], a[1], a[2]).applyMatrix4(this.base);
      this.vert(o, p.x, p.y, p.z, n.x, n.y, n.z, uvr[0] + u * (uvr[2] - uvr[0]), uvr[1] + v * (uvr[3] - uvr[1]), _c.r, _c.g, _c.b); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c2 = a + nu + 1, d = c2 + 1; for (const k of [a, b, d, a, d, c2]) o.index[o.ni++] = k; }
  }
  // thin square-section tube along points (cables, hoses)
  tube(mat, pts, r, color) {
    const o = this.bucket(mat); _c.set(color ?? 0x111111); const cr = _c.r, cg = _c.g, cb = _c.b, sw = this.sw; this.sw = 0;
    const P = pts.map(a => new THREE.Vector3(a[0], a[1], a[2]).applyMatrix4(this.base));
    for (let i = 0; i < P.length - 1; i++) {
      const d = P[i + 1].clone().sub(P[i]).normalize(), s1 = new THREE.Vector3().crossVectors(d, _p.set(0, 1, 0));
      if (s1.lengthSq() < 1e-6) s1.set(1, 0, 0); s1.normalize(); const s2 = new THREE.Vector3().crossVectors(s1, d).normalize();
      for (const [a, b] of [[s1, s2], [s2, s1]]) { // two crossed ribbons
        grow(o, 4, 12); const base = o.n, w = a.clone().multiplyScalar(r);
        for (const [p, sgn] of [[P[i], -1], [P[i], 1], [P[i + 1], 1], [P[i + 1], -1]]) this.vert(o, p.x + w.x * sgn, p.y + w.y * sgn, p.z + w.z * sgn, b.x, b.y, b.z, 0, 0, cr, cg, cb);
        for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) o.index[o.ni++] = base + k;
      }
    }
    this.sw = sw;
  }
  // sagging cable a -> b, drooping by sag in the middle
  cable(mat, a, b, sag, r = .012, color = 0x111111, n = 10) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
    this.tube(mat, pts, r, color);
  }
  // one bucket -> BufferGeometry, packed for the GPU (24 bytes a vertex): positions as int16 round the geometry's middle (userData.q holds the
  // transform the mesh must take), uv as uint16, short indices where they fit; the CPU copies are dropped once uploaded
  geometry(key) {
    const o = this.b.get(key); if (!o || !o.n) return null;
    const g = new THREE.BufferGeometry(), n = o.n, p = o.position, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n * 3; i++) { const a = i % 3; if (p[i] < lo[a]) lo[a] = p[i]; if (p[i] > hi[a]) hi[a] = p[i]; }
    const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], half = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 1e-3) / 2, pos = new Int16Array(n * 4), k = 32767 / half;
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) pos[i * 4 + a] = Math.round((p[i * 3 + a] - c[a]) * k);
    // a padded int16 xyz: the fourth short only keeps vertices on 4-byte boundaries
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(pos, 4), 3, 0, true)); g.userData.q = { c, s: half };
    g.setAttribute('normal', new THREE.BufferAttribute(o.normal.slice(0, n * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(o.color.slice(0, n * 4), 4, true)); g.setAttribute('pm', new THREE.BufferAttribute(o.pm.slice(0, n * 4), 4, true));
    if (o.uv) { const u = new Uint16Array(n * 2); for (let i = 0; i < n * 2; i++) u[i] = Math.round(Math.min(1, Math.max(0, o.uv[i])) * 65535); g.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); }
    g.setIndex(new THREE.BufferAttribute(n < 65535 ? new Uint16Array(o.index.subarray(0, o.ni)) : o.index.slice(0, o.ni), 1));
    g.computeBoundingSphere(); releaseOnUpload(g); this.b.delete(key); return g;
  }
}
// stands in for a Mesher when only the layout of a builder is wanted (seats, tables, sizes)
export const NOMESH = { sw: 0, at(x, y, z, yaw, fn) { fn(); }, model() {}, box() {}, cyl() {}, sph() {}, ico() {}, ring() {}, quad() {}, surface() {}, tube() {}, cable() {}, geo() {} };

// collider box centred at x,z with size sx,sz from y0 to y1
export const colBox = (x, z, sx, sz, y0, y1, yaw = 0) => {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = (sx * c + sz * s) / 2, hz = (sx * s + sz * c) / 2;
  return { x0: x - hx, x1: x + hx, y0, y1, z0: z - hz, z1: z + hz };
};
