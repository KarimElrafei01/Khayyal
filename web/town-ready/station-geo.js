// Petrol station: geometry builder. One vertex layout for everything, so a chunk is one mesh with one material.
// Attributes: position, normal, color, aK (surface kind, glow 0..255 = 0..4), uv (metres on the face, or atlas uv for signs).
import * as THREE from 'three';
// kinds 0..7 are texture layers (station-mat.js)
export const K = { paint: 0, concrete: 1, pavers: 2, slats: 3, wood: 4, stucco: 5, leaf: 6, ribbed: 7, gloss: 9, wet: 10, metal: 20, rubber: 21, gCafe: 30, gShop: 31, gDark: 32, sign: 40, lamp: 60, neon: 61 };
const cache = new Map();
export const col = h => { let c = cache.get(h); if (!c) { const t = new THREE.Color(h); cache.set(h, c = [t.r, t.g, t.b]); } return c; };
export const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.uv = []; this.i = []; this.v = 0; this.flat = 1; }
  vert(x, y, z, nx, ny, nz, c, kind, u, v, glow = 0, sh = 1) {
    this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127); this.c.push(c[0] * sh * 255, c[1] * sh * 255, c[2] * sh * 255); this.k.push(kind, glow); this.uv.push(u, v); return this.v++;
  }
  // corners counter-clockwise seen from the front. o: { uv: [[u,v]x4], glow, sh: [x4] per-corner shade }
  quad(a, b, c, d, kind, color, o) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (L < 1e-9) return; nx /= L; ny /= L; nz /= L;
    // face tangent: T = up x n (x for floors), B = n x T
    let tx = nz, tz = -nx; const tl = Math.hypot(tx, tz); if (tl < .3) { tx = 1; tz = 0; } else { tx /= tl; tz /= tl; }
    const bx = ny * tz, by = nz * tx - nx * tz, bz = -ny * tx, s = this.v, cc = col(color), g = o?.glow || 0, P = [a, b, c, d];
    for (let j = 0; j < 4; j++) { const p = P[j]; this.vert(p[0], p[1], p[2], nx, ny, nz, cc, kind, o?.uv ? o.uv[j][0] : p[0] * tx + p[2] * tz, o?.uv ? o.uv[j][1] : p[0] * bx + p[1] * by + p[2] * bz, g, o?.sh ? o.sh[j] : 1); }
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  tri(a, b, c, kind, color, two = false, glow = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (L < 1e-10) return; nx /= L; ny /= L; nz /= L;
    const s = this.v, cc = col(color); for (const p of [a, b, c]) this.vert(p[0], p[1], p[2], nx, ny, nz, cc, kind, p[0] + p[2], p[1], glow);
    this.i.push(s, s + 1, s + 2);
    if (two) { for (const p of [a, b, c]) this.vert(p[0], p[1], p[2], -nx, -ny, -nz, cc, kind, p[0] + p[2], p[1], glow); this.i.push(s + 3, s + 5, s + 4); }
  }
  // axis box; skip letters: x X y Y z Z (lower = min side). The bottom is left out unless o.bottom.
  box(x0, x1, y0, y1, z0, z1, kind, color, o) {
    // each box a different fraction of a millimetre bigger, so that faces of two boxes never share a plane (they would flicker)
    const e = (this.boxes = (this.boxes || 0) + 1) % 11 * .0007; x0 -= e; x1 += e; y0 -= e; y1 += e; z0 -= e; z1 += e;
    const s = o?.skip || '', g = o;
    if (!s.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], kind, color, g);
    if (!s.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], kind, color, g);
    if (!s.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], kind, color, g);
    if (!s.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], kind, color, g);
    if (!s.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], kind, color, g);
    if (o?.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], kind, color, g);
  }
  // box centred at (cx,cz), size w (local x) x d (local z), turned by yaw
  obox(cx, cz, y0, y1, w, d, yaw, kind, color, o) {
    const e = (this.boxes = (this.boxes || 0) + 1) % 11 * .0007; y0 -= e; y1 += e; w += 2 * e; d += 2 * e;
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [cx + x * c + z * s, y, cz - x * s + z * c], a = w / 2, b = d / 2;
    this.quad(P(a, y0, b), P(a, y0, -b), P(a, y1, -b), P(a, y1, b), kind, color, o); this.quad(P(-a, y0, -b), P(-a, y0, b), P(-a, y1, b), P(-a, y1, -b), kind, color, o);
    this.quad(P(-a, y0, b), P(a, y0, b), P(a, y1, b), P(-a, y1, b), kind, color, o); this.quad(P(a, y0, -b), P(-a, y0, -b), P(-a, y1, -b), P(a, y1, -b), kind, color, o);
    this.quad(P(-a, y1, b), P(a, y1, b), P(a, y1, -b), P(-a, y1, -b), kind, color, o); if (o?.bottom) this.quad(P(-a, y0, -b), P(a, y0, -b), P(a, y0, b), P(-a, y0, b), kind, color, o);
  }
  cyl(x, z, y0, y1, r0, r1, seg, kind, color, cap = true, glow = 0) {
    const s = this.v, cc = col(color);
    for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), u = a * r0; this.vert(x + c * r0, y0, z + q * r0, c, 0, q, cc, kind, u, y0, glow); this.vert(x + c * r1, y1, z + q * r1, c, 0, q, cc, kind, u, y1, glow); }
    for (let j = 0; j < seg; j++) { const a = s + j * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    if (cap) { const m = this.vert(x, y1, z, 0, 1, 0, cc, kind, x, z, glow), t = this.v; for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; this.vert(x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1, 0, 1, 0, cc, kind, x + Math.cos(a) * r1, z + Math.sin(a) * r1, glow); } for (let j = 0; j < seg; j++) this.i.push(m, t + j + 1, t + j); }
  }
  // flat polygon [[x,z]...] facing up
  floor(pts, y, kind, color, o) {
    const v2 = pts.map(p => new THREE.Vector2(p[0], p[1])), f = THREE.ShapeUtils.triangulateShape(v2, []), s = this.v, cc = col(color);
    for (const p of pts) this.vert(p[0], y, p[1], 0, 1, 0, cc, kind, p[0], -p[1], o?.glow || 0);
    for (const [a, b, c] of f) { const A = pts[a], B = pts[b], C = pts[c], up = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]); if (up > 0) this.i.push(s + a, s + b, s + c); else this.i.push(s + a, s + c, s + b); }
  }
  rect(x0, x1, z0, z1, y, kind, color) { if (x1 - x0 < .01 || z1 - z0 < .01) return; this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], kind, color); }
  // vertical band along a polyline [[x,z]..] from y0 to y1, facing the left-hand side of travel turned as `flip`
  band(pts, y0, y1, kind, color, closed = false, flip = false, o) {
    const n = pts.length, m = closed ? n : n - 1;
    for (let j = 0; j < m; j++) { let a = pts[j], b = pts[(j + 1) % n]; if (flip) [a, b] = [b, a]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], kind, color, o); }
  }
  // a flat strip between two equally long polylines
  strip(L, R, y, kind, color, closed = false) {
    const n = L.length, m = closed ? n : n - 1;
    for (let j = 0; j < m; j++) { const k = (j + 1) % n, A = [L[j][0], y, L[j][1]], B = [R[j][0], y, R[j][1]], C = [R[k][0], y, R[k][1]], D = [L[k][0], y, L[k][1]];
      const up = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]); if (up > 0) this.quad(A, B, C, D, kind, color); else this.quad(D, C, B, A, kind, color); }
  }
  // a prepared model (see newcairo-models.js) at x,y,z turned by yaw and scaled
  add(mod, x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const m of mod) { const base = this.v, P = m.pos, N = m.nor;
      for (let j = 0; j < P.length; j += 3) { const px = P[j] * sx, py = P[j + 1] * sy, pz = P[j + 2] * sz, nx = N[j], ny = N[j + 1], nz = N[j + 2];
        this.vert(x + px * c + pz * s, y + py, z - px * s + pz * c, nx * c + nz * s, ny, -nx * s + nz * c, m.col, m.kind, px + pz, py, m.glow); }
      for (const j of m.idx) this.i.push(base + j); }
  }
  geometry() {
    if (!this.v) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    const n = new Int8Array(this.n.length); for (let i = 0; i < n.length; i++) n[i] = this.n[i];
    const c = new Uint8Array(this.c.length); for (let i = 0; i < c.length; i++) c[i] = Math.min(255, this.c[i] + .5);
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 3, true));
    g.setAttribute('aK', new THREE.BufferAttribute(new Uint8Array(this.k), 2)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setIndex(new THREE.BufferAttribute(this.v > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}
