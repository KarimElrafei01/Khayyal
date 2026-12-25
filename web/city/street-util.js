// Helpers for the street module: seeded random, a piece-by-piece geometry builder that merges by material and zone.
import * as THREE from 'three';

export function lcg(seed) { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const hex = h => new THREE.Color(h);

// zone of a world position: separate meshes per zone so frustum culling and shadow culling still work
export function zoneOf(x, z) {
  if (x > 10 && z > -56 && z < -26) return 'al';
  return z < -50 ? 'a' : z < 50 ? 'b' : 'c';
}

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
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

export class Mesher {
  constructor() { this.b = new Map(); this.base = new THREE.Matrix4(); this.stack = []; this.cc = 0; this.sw = 0; }
  bucket(key) { let o = this.b.get(key); if (!o) this.b.set(key, o = { pos: [], nor: [], uv: [], col: [], sw: [], idx: [] }); return o; }
  // run fn with a local frame at (x,y,z) turned yaw about +y (0 = facing +z), so props can be built in their own coordinates
  at(x, y, z, yaw, fn, scale = 1) {
    this.stack.push(this.base.clone());
    _q.setFromAxisAngle(_v.set(0, 1, 0), yaw); _s.set(scale, scale, scale);
    _m.compose(_v.set(x, y, z), _q, _s);
    this.base.multiply(_m); fn(); this.base.copy(this.stack.pop());
  }
  // generic: geometry transformed by matrix m (local, before base)
  geo(mat, g, m, color, uvr, jit = 0.06) {
    const M = _m.copy(this.base).multiply(m).clone();
    const ex = M.elements, key = mat + '@' + zoneOf(ex[12], ex[14]), o = this.bucket(key);
    const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, base = o.pos.length / 3;
    _n.getNormalMatrix(M);
    const j = 1 + (this.rj() - .5) * 2 * jit; _c.set(color ?? 0xffffff);
    const r = _c.r * j, gg = _c.g * j, bb = _c.b * j;
    for (let i = 0; i < pa.count; i++) {
      _v.fromBufferAttribute(pa, i).applyMatrix4(M); o.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(na, i).applyNormalMatrix(_n).normalize(); o.nor.push(_v.x, _v.y, _v.z);
      let u = ua.getX(i), v = ua.getY(i);
      if (uvr) { u = uvr[0] + u * (uvr[2] - uvr[0]); v = uvr[1] + v * (uvr[3] - uvr[1]); }
      o.uv.push(u, v); o.col.push(r, gg, bb); o.sw.push(this.sw);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) o.idx.push(base + g.index.getX(i)); else for (let i = 0; i < pa.count; i++) o.idx.push(base + i);
  }
  // add a loaded Sculta model (list of {mat, geo, color, tint}) in the current frame; tint multiplies parts named "tint"
  model(parts, tint = null, jit = .05, scale = 1) {
    const I = scale === 1 ? _I : new THREE.Matrix4().makeScale(scale, scale, scale);
    for (const p of parts) { const c = p.color.clone(); if (p.tint && tint) c.multiply(_c2.set(tint)); this.geo(p.mat, p.geo, I, c, null, jit); }
  }
  world(x, y, z) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.base); return [v.x, v.y, v.z]; }
  yaw() { const e = this.base.elements; return Math.atan2(e[8], e[10]); }
  rj() { this.cc = (Math.imul(this.cc + 1, 1103515245) + 12345) >>> 0; return (this.cc >>> 8) / 16777216; }
  // box centred at (x,y,z), size sx,sy,sz, rotated ry (yaw), rx, rz
  box(mat, x, y, z, sx, sy, sz, color, ry = 0, rx = 0, rz = 0, uvr) {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    this.geo(mat, unit('box'), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(sx, sy, sz)), color, uvr);
  }
  // cylinder standing on y with its base at (x,y,z); rt top radius, rb bottom radius
  cyl(mat, x, y, z, rt, rb, h, color, seg = 8, ry = 0, rx = 0, rz = 0, open = false) {
    const r = Math.max(rb, 1e-4); _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    this.geo(mat, unit('cyl', Math.round(rt / r * 1000) / 1000, seg, open), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(r, h, r)).multiply(new THREE.Matrix4().makeTranslation(0, .5, 0)), color);
  }
  // ellipsoid
  sph(mat, x, y, z, rx, ry, rz, color, ws = 10, hs = 7, yaw = 0) {
    _q.setFromAxisAngle(_v.set(0, 1, 0), yaw);
    this.geo(mat, unit('sph', ws, hs), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(rx, ry, rz)), color);
  }
  ico(mat, x, y, z, r, color, det = 1) { this.geo(mat, unit('ico', det), new THREE.Matrix4().makeScale(r, r, r).setPosition(x, y, z), color); }
  // torus ring in the XZ plane (lying flat) unless rx set
  ring(mat, x, y, z, R, r, color, rx = Math.PI / 2, ry = 0, seg = 16, tube = 5) {
    _e.set(rx, ry, 0, 'YXZ'); _q.setFromEuler(_e);
    this.geo(mat, unit('tor', r / R, tube, seg), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(R, R, R)), color);
  }
  // single quad from 4 corners (counter-clockwise seen from the front); uvr = [u0,v0,u1,v1]; double adds the back face
  quad(mat, p, color, uvr = [0, 0, 1, 1], double = false, flipV = false) {
    const key = mat + '@' + zoneOf(p[0][0] + this.base.elements[12], p[0][2] + this.base.elements[14]), o = this.bucket(key);
    const P = p.map(a => _v.set(a[0], a[1], a[2]).applyMatrix4(this.base).clone());
    const a = P[1].clone().sub(P[0]), b = P[3].clone().sub(P[0]), n = a.cross(b).normalize();
    _c.set(color ?? 0xffffff);
    const uv = [[uvr[0], uvr[1]], [uvr[2], uvr[1]], [uvr[2], uvr[3]], [uvr[0], uvr[3]]];
    for (const s of double ? [1, -1] : [1]) {
      const base = o.pos.length / 3, order = s > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
      for (const i of order) { o.pos.push(P[i].x, P[i].y, P[i].z); o.nor.push(n.x * s, n.y * s, n.z * s); o.uv.push(uv[i][0], flipV ? 1 - uv[i][1] : uv[i][1]); o.col.push(_c.r, _c.g, _c.b); o.sw.push(this.sw); }
      o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  // smooth parametric surface: fn(u,v) -> [x,y,z] in the local frame, normals from finite differences, both sides drawn
  surface(mat, fn, nu, nv, color, uvr = [0, 0, 1, 1], double = true) {
    const P = [], e = .002; const T = (a) => _v.set(a[0], a[1], a[2]).applyMatrix4(this.base).clone();
    const key = mat + '@' + zoneOf(fn(0, 0)[0] + this.base.elements[12], fn(0, 0)[2] + this.base.elements[14]), o = this.bucket(key); _c.set(color ?? 0xffffff);
    const nm = new THREE.Matrix3().getNormalMatrix(this.base);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, a = fn(u, v), du = fn(Math.min(1, u + e), v), dv = fn(u, Math.min(1, v + e)), du0 = fn(Math.max(0, u - e), v), dv0 = fn(u, Math.max(0, v - e));
      const t1 = new THREE.Vector3(du[0] - du0[0], du[1] - du0[1], du[2] - du0[2]), t2 = new THREE.Vector3(dv[0] - dv0[0], dv[1] - dv0[1], dv[2] - dv0[2]); const n = t1.cross(t2).applyMatrix3(nm).normalize(); P.push({ p: T(a), n, u, v }); }
    for (const s of double ? [1, -1] : [1]) { const base = o.pos.length / 3;
      for (const q of P) { o.pos.push(q.p.x, q.p.y, q.p.z); o.nor.push(q.n.x * s, q.n.y * s, q.n.z * s); o.uv.push(uvr[0] + q.u * (uvr[2] - uvr[0]), uvr[1] + q.v * (uvr[3] - uvr[1])); o.col.push(_c.r, _c.g, _c.b); o.sw.push(this.sw); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c2 = a + nu + 1, d = c2 + 1; if (s > 0) o.idx.push(a, b, d, a, d, c2); else o.idx.push(a, d, b, a, c2, d); } }
  }
  // thin square-section tube along points (cables, hoses)
  tube(mat, pts, r, color, normalUp = true) {
    const key = mat + '@' + zoneOf((pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][2] + pts[pts.length - 1][2]) / 2), o = this.bucket(key);
    _c.set(color ?? 0x111111);
    const P = pts.map(a => _v.set(a[0], a[1], a[2]).applyMatrix4(this.base).clone());
    for (let i = 0; i < P.length - 1; i++) {
      const d = P[i + 1].clone().sub(P[i]).normalize(), s1 = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0));
      if (s1.lengthSq() < 1e-6) s1.set(1, 0, 0); s1.normalize(); const s2 = new THREE.Vector3().crossVectors(s1, d).normalize();
      for (const [a, b] of [[s1, s2], [s2, s1]]) { // two crossed ribbons
        const base = o.pos.length / 3, w = a.clone().multiplyScalar(r);
        for (const [p, sgn] of [[P[i], -1], [P[i], 1], [P[i + 1], 1], [P[i + 1], -1]]) { o.pos.push(p.x + w.x * sgn, p.y + w.y * sgn, p.z + w.z * sgn); o.nor.push(b.x, b.y, b.z); o.uv.push(0, 0); o.col.push(_c.r, _c.g, _c.b); o.sw.push(0); }
        o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 2, base + 1, base, base + 3, base + 2);
      }
    }
  }
  // sagging cable a -> b, drooping by sag in the middle
  cable(mat, a, b, sag, r = .012, color = 0x111111, n = 10) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
    this.tube(mat, pts, r, color);
  }
  // returns { 'mat@zone': BufferGeometry }
  build() {
    const out = [];
    for (const [key, o] of this.b) {
      if (!o.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3)); g.setAttribute('sw', new THREE.Float32BufferAttribute(o.sw, 1));
      g.setIndex(o.idx.length > 65000 || o.pos.length / 3 > 65000 ? new THREE.Uint32BufferAttribute(o.idx, 1) : new THREE.Uint16BufferAttribute(o.idx, 1));
      g.computeBoundingSphere(); g.computeBoundingBox();
      const [mat, zone] = key.split('@'); out.push({ mat, zone, geo: g });
    }
    return out;
  }
}

// collider box centred at x,z with size sx,sz from y0 to y1
export const colBox = (x, z, sx, sz, y0, y1, yaw = 0) => {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = (sx * c + sz * s) / 2, hz = (sx * s + sz * c) / 2;
  return { x0: x - hx, x1: x + hx, y0, y1, z0: z - hz, z1: z + hz };
};
