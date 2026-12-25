// New Cairo: the geometry builder. One vertex layout for everything, so a chunk is one mesh with one material.
// Attributes: position, normal, color, aK (surface kind), aG (glow 0..255), uv (metres on the face, or atlas uv for signs).
import * as THREE from 'three';
// kinds: 0..11 are texture layers (see newcairo-mat.js)
export const K = { paint: 0, stucco: 1, stone: 2, paving: 3, slats: 4, lawn: 5, leaf: 6, panel: 7, setts: 8, bark: 9, soil: 10, deck: 11,
  wood: 12, metal: 20, galv: 21, gOffice: 30, gShop: 31, gHome: 32, sign: 40, led: 41, water: 50, lamp: 60, jet: 61 };
export const ROOM = { [K.gOffice]: 3.0, [K.gShop]: 4.2, [K.gHome]: 3.6 };
const cache = new Map();
export const col = h => { let c = cache.get(h); if (!c) { const t = new THREE.Color(h); cache.set(h, c = [t.r, t.g, t.b]); } return c; };
export const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// Vertex and index stores that grow by doubling, in the types the GPU wants, so no plain arrays of numbers pile up in the
// heap. take() hands out exact-size copies; the builder is then emptied.
let boxN = 0;
export class Store {
  constructor(spec) { this.spec = spec; this.cap = 0; this.v = 0; this.ni = 0; this.i = new Uint32Array(0); for (const [k, T] of spec) this[k] = new T(0); }
  room() { if (this.v < this.cap) return; const cap = Math.max(256, this.cap * 2); for (const [k, T, n] of this.spec) { const a = new T(cap * n); a.set(this[k]); this[k] = a; } this.cap = cap; }
  index(...ids) { if (this.ni + ids.length > this.i.length) { const a = new Uint32Array(Math.max(384, this.i.length * 2, this.ni + ids.length)); a.set(this.i); this.i = a; } for (const x of ids) this.i[this.ni++] = x; }
  take(name, g, key, normalized = false) { const n = this.spec.find(s => s[0] === key)[2]; g.setAttribute(name, new THREE.BufferAttribute(this[key].slice(0, this.v * n), n, normalized)); }
  takeIndex(g) { const a = this.i.subarray(0, this.ni); g.setIndex(new THREE.BufferAttribute(this.v > 65535 ? new Uint32Array(a) : new Uint16Array(a), 1)); }
  empty() { this.cap = this.v = this.ni = 0; this.i = new Uint32Array(0); for (const [k, T] of this.spec) this[k] = new T(0); }
}
const SOLID_SPEC = [['p', Float32Array, 3], ['n', Int8Array, 3], ['c', Uint8ClampedArray, 3], ['k', Uint8Array, 2], ['uv', Float32Array, 2]];
export class Geo extends Store {
  constructor() { super(SOLID_SPEC); this.flat = 1; }
  vert(x, y, z, nx, ny, nz, c, kind, u, v, glow = 0, sh = 1) {
    this.room(); const i = this.v, a = i * 3, b = i * 2, p = this.p, n = this.n, q = this.c;
    p[a] = x; p[a + 1] = y; p[a + 2] = z; n[a] = nx * 127; n[a + 1] = ny * 127; n[a + 2] = nz * 127; q[a] = c[0] * sh * 255; q[a + 1] = c[1] * sh * 255; q[a + 2] = c[2] * sh * 255;
    this.k[b] = kind; this.k[b + 1] = glow; this.uv[b] = u; this.uv[b + 1] = v; return this.v++;
  }
  // corners counter-clockwise seen from the front. o: { uv: [[u,v]x4], glow, sh: [x4] per-corner shade }
  quad(a, b, c, d, kind, color, o) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (L < 1e-9) return; nx /= L; ny /= L; nz /= L;
    // face tangent: T = up x n (x for floors), B = n x T
    let tx = nz, tz = -nx; const tl = Math.hypot(tx, tz); if (tl < .3) { tx = 1; tz = 0; } else { tx /= tl; tz /= tl; }
    const bx = ny * tz, by = nz * tx - nx * tz, bz = -ny * tx, s = this.v, cc = col(color), g = o?.glow || 0, P = [a, b, c, d];
    for (let j = 0; j < 4; j++) { const p = P[j]; this.vert(p[0], p[1], p[2], nx, ny, nz, cc, kind, o?.uv ? o.uv[j][0] : p[0] * tx + p[2] * tz, o?.uv ? o.uv[j][1] : p[0] * bx + p[1] * by + p[2] * bz, o?.g4 ? o.g4[j] : g, o?.sh ? o.sh[j] : 1); }
    this.index(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  tri(a, b, c, kind, color, two = false, glow = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (L < 1e-10) return; nx /= L; ny /= L; nz /= L;
    const s = this.v, cc = col(color); for (const p of [a, b, c]) this.vert(p[0], p[1], p[2], nx, ny, nz, cc, kind, p[0] + p[2], p[1], glow);
    this.index(s, s + 1, s + 2);
    if (two) { for (const p of [a, b, c]) this.vert(p[0], p[1], p[2], -nx, -ny, -nz, cc, kind, p[0] + p[2], p[1], glow); this.index(s + 3, s + 5, s + 4); }
  }
  // axis box; skip letters: x X y Y z Z (lower = min side). The bottom is left out unless o.bottom.
  box(x0, x1, y0, y1, z0, z1, kind, color, o) {
    { const j = (boxN = (boxN + 1) % 11) * .0003; x0 -= j; x1 += j; y0 -= j; y1 += j; z0 -= j; z1 += j; }   // every box a hair different, so faces that meet in one plane do not flicker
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
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [cx + x * c + z * s, y, cz - x * s + z * c], a = w / 2, b = d / 2;
    this.quad(P(a, y0, b), P(a, y0, -b), P(a, y1, -b), P(a, y1, b), kind, color, o); this.quad(P(-a, y0, -b), P(-a, y0, b), P(-a, y1, b), P(-a, y1, -b), kind, color, o);
    this.quad(P(-a, y0, b), P(a, y0, b), P(a, y1, b), P(-a, y1, b), kind, color, o); this.quad(P(a, y0, -b), P(-a, y0, -b), P(-a, y1, -b), P(a, y1, -b), kind, color, o);
    this.quad(P(-a, y1, b), P(a, y1, b), P(a, y1, -b), P(-a, y1, -b), kind, color, o); if (o?.bottom) this.quad(P(-a, y0, -b), P(a, y0, -b), P(a, y0, b), P(-a, y0, b), kind, color, o);
  }
  cyl(x, z, y0, y1, r0, r1, seg, kind, color, cap = true, glow = 0) {
    const s = this.v, cc = col(color);
    for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), u = a * r0; this.vert(x + c * r0, y0, z + q * r0, c, 0, q, cc, kind, u, y0, glow); this.vert(x + c * r1, y1, z + q * r1, c, 0, q, cc, kind, u, y1, glow); }
    for (let j = 0; j < seg; j++) { const a = s + j * 2; this.index(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    if (cap) { const m = this.vert(x, y1, z, 0, 1, 0, cc, kind, x, z, glow), t = this.v; for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; this.vert(x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1, 0, 1, 0, cc, kind, x + Math.cos(a) * r1, z + Math.sin(a) * r1, glow); } for (let j = 0; j < seg; j++) this.index(m, t + j + 1, t + j); }
  }
  // a timber or stone member with chamfered edges, running along its longest side; grain follows the length
  beam(x0, x1, y0, y1, z0, z1, kind, color, ch = .022) {
    const d = [x1 - x0, y1 - y0, z1 - z0], a = d[1] >= d[0] && d[1] >= d[2] ? 1 : d[0] >= d[2] ? 0 : 2, b = (a + 1) % 3, c = (a + 2) % 3, lo = [x0, y0, z0], hi = [x1, y1, z1], r = Math.min(ch, d[b] * .3, d[c] * .3);
    const prof = [[lo[b] + r, lo[c]], [hi[b] - r, lo[c]], [hi[b], lo[c] + r], [hi[b], hi[c] - r], [hi[b] - r, hi[c]], [lo[b] + r, hi[c]], [lo[b], hi[c] - r], [lo[b], lo[c] + r]];
    const P = (t, q) => { const p = [0, 0, 0]; p[a] = t; p[b] = q[0]; p[c] = q[1]; return p; }, A = lo[a], B = hi[a];
    let s = 0;
    for (let i = 0; i < 8; i++) { const p = prof[i], q = prof[(i + 1) % 8], w = Math.hypot(q[0] - p[0], q[1] - p[1]); this.quad(P(A, p), P(A, q), P(B, q), P(B, p), kind, color, { uv: [[A, s], [A, s + w], [B, s + w], [B, s]] }); s += w; }
    for (const [i, j, k, l] of [[0, 1, 2, 3], [0, 3, 4, 7], [7, 4, 5, 6]]) { this.quad(P(B, prof[i]), P(B, prof[j]), P(B, prof[k]), P(B, prof[l]), kind, color); this.quad(P(A, prof[l]), P(A, prof[k]), P(A, prof[j]), P(A, prof[i]), kind, color); }
  }
  // flat polygon [[x,z]...] facing up
  floor(pts, y, kind, color, o) {
    const v2 = pts.map(p => new THREE.Vector2(p[0], p[1])), f = THREE.ShapeUtils.triangulateShape(v2, []), s = this.v, cc = col(color);
    for (const p of pts) this.vert(p[0], y, p[1], 0, 1, 0, cc, kind, p[0], -p[1], o?.glow || 0);
    for (const [a, b, c] of f) { const A = pts[a], B = pts[b], C = pts[c], up = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]); if (up > 0) this.index(s + a, s + b, s + c); else this.index(s + a, s + c, s + b); }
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
    if (mod.foliage && this.leaf) for (const [fx, fy, fz, rx, ry, n] of mod.foliage) this.leaf.bush(x + (fx * c + fz * s) * sx, y + fy * sy, z + (-fx * s + fz * c) * sx, rx * sx, ry * sy, n, .24 * sx, rng(5 + (Math.abs((x + fx) * 97 + (z + fz) * 41) | 0) % 9973));
    for (const m of mod) { const base = this.v, P = m.pos, N = m.nor;
      for (let j = 0; j < P.length; j += 3) { const px = P[j] * sx, py = P[j + 1] * sy, pz = P[j + 2] * sz, nx = N[j], ny = N[j + 1], nz = N[j + 2];
        this.vert(x + px * c + pz * s, y + py, z - px * s + pz * c, nx * c + nz * s, ny, -nx * s + nz * c, m.col, m.kind, px + pz, py, m.glow); }
      for (const j of m.idx) this.index(base + j); }
  }
  // the finished mesh; the builder is left empty
  geometry() {
    if (!this.v) return null;
    const g = new THREE.BufferGeometry();
    this.take('position', g, 'p'); this.take('normal', g, 'n', true); this.take('color', g, 'c', true); this.take('aK', g, 'k'); this.take('uv', g, 'uv'); this.takeIndex(g);
    g.computeBoundingBox(); g.computeBoundingSphere(); this.empty(); return g;
  }
}

// the same calls, drawing nothing: the layout pass, which only wants the colliders, seats and lamps
export class Dry extends Geo {}
for (const k of ['beam', 'vert', 'quad', 'tri', 'box', 'obox', 'cyl', 'floor', 'rect', 'band', 'strip', 'add']) Dry.prototype[k] = function () { return 0; };

// A wall from a to b ([x,z]), seen from outside running left to right, from y0 to y1, with real openings:
// recessed glass, reveals and frames. holes: { u0, u1, v0, v1 (metres from a, and world height), glass (kind), tint,
// recess, nx, ny (panes), frame (colour), fw, door, sill, head (colour of a projecting ledge), seed, glow }
let holeSeed = 1;
export function facade(G, a, b, y0, y1, kind, color, holes = [], o = {}) {
  const dx = b[0] - a[0], dz = b[1] - a[1], W = Math.hypot(dx, dz), tx = dx / W, tz = dz / W, nx = -tz, nz = tx;
  const P = (u, v, out = 0) => [a[0] + tx * u + nx * out, v, a[1] + tz * u + nz * out];
  const us = [0, W], vs = [y0, y1];
  for (const h of holes) { h.u0 = Math.max(0, h.u0); h.u1 = Math.min(W, h.u1); us.push(h.u0, h.u1); vs.push(Math.max(y0, h.v0), Math.min(y1, h.v1)); }
  // streaks under sills and copings, dirt at a height, lamp light and the shade under an overhang: all are values at the
  // corners of the wall's own pieces, so nothing lies over anything else
  const bands = [], lamps = o.far ? [] : o.lamps || [];
  if (!o.far) { for (const h of holes) if (h.sill) bands.push({ u0: h.u0 - .06, u1: h.u1 + .06, v: h.v0 - .08, d: 1.1, s: 127 });
    if (o.drip) bands.push({ u0: 0, u1: W, v: y1, d: .85, s: o.drip });
    if (o.grime) bands.push({ u0: 0, u1: W, v: o.grime, d: .75, s: 80 }); }
  const addU = u => { if (u > .02 && u < W - .02) us.push(u); }, addV = v => { if (v > y0 + .02 && v < y1 - .02) vs.push(v); };
  for (const b of bands) { addU(b.u0); addU(b.u1); addV(b.v - b.d); addV(b.v); }
  for (const l of lamps) { for (const d of [-.85, -.35, 0, .35, .85]) addU(l.u + d); for (const d of [-1.4, -.7, -.15, .15, .5]) addV(l.v + d); }
  const ao = o.ao && !o.far; if (ao) addV(y1 - .4);
  const fine = bands.length || lamps.length || ao;
  const uniq = l => l.sort((p, q) => p - q).filter((v, i, l) => !i || v - l[i - 1] > .005);
  const U = uniq(us), V = uniq(vs);
  const shade = v => v - y0 < .05 && y0 < .5 ? .72 : 1;
  for (let j = 0; j < V.length - 1; j++) {
    const v0 = V[j], v1 = V[j + 1], vm = (v0 + v1) / 2; let start = null;
    for (let i = 0; i < U.length; i++) {
      const open = i < U.length - 1 && !holes.some(h => (U[i] + U[i + 1]) / 2 > h.u0 && (U[i] + U[i + 1]) / 2 < h.u1 && vm > h.v0 && vm < h.v1);
      if (fine) { if (open) cellq(U[i], U[i + 1], v0, v1); continue; }
      if (open && start === null) start = U[i];
      if (!open && start !== null) { G.quad(P(start, v0), P(U[i], v0), P(U[i], v1), P(start, v1), kind, color, { sh: [shade(v0), shade(v0), 1, 1] }); start = null; }
    }
  }
  function cellq(a0, a1, v0, v1) {
    const um = (a0 + a1) / 2, vm = (v0 + v1) / 2, C4 = [[a0, v0], [a1, v0], [a1, v1], [a0, v1]];
    const l = lamps.find(l => Math.abs(um - l.u) < .85 && vm > l.v - 1.4 && vm < l.v + .5), bs = l ? [] : bands.filter(b => um > b.u0 && um < b.u1 && vm > b.v - b.d && vm < b.v);
    const g4 = C4.map(([u, v]) => l ? Math.round(255 * Math.max(0, 1 - Math.hypot((u - l.u) / .85, (v - l.v) / (v < l.v ? 1.4 : .5)))) : bs.reduce((m, b) => Math.max(m, Math.round(b.s * Math.max(0, Math.min(1, 1 - (b.v - v) / b.d)))), 0));
    G.quad(P(a0, v0), P(a1, v0), P(a1, v1), P(a0, v1), l ? kind + 100 : kind, color, { sh: C4.map(([, v]) => shade(v) * (ao && v > y1 - .03 ? .62 : 1)), g4 });
  }
  for (const h of holes) {
    const r = h.recess ?? .22, { u0, u1, v0, v1 } = h, rk = o.revealKind ?? kind, rc = h.reveal ?? o.reveal ?? color;
    if (r > 0 && !o.far) { G.quad(P(u0, v0), P(u0, v0, -r), P(u0, v1, -r), P(u0, v1), rk, rc); G.quad(P(u1, v0, -r), P(u1, v0), P(u1, v1), P(u1, v1, -r), rk, rc);
      G.quad(P(u0, v1, -r), P(u1, v1, -r), P(u1, v1), P(u0, v1), rk, rc, { sh: [.6, .6, .8, .8] }); G.quad(P(u0, v0), P(u1, v0), P(u1, v0, -r), P(u0, v0, -r), rk, rc); }
    if (h.glass) { const room = ROOM[h.glass] || 3, s = (h.seed ?? (holeSeed = (holeSeed * 37 + 11) % 97)) * room;
      G.quad(P(u0, v0, -r), P(u1, v0, -r), P(u1, v1, -r), P(u0, v1, -r), h.glass, h.tint ?? 0x2b3a44, { uv: [[s, 0], [s + u1 - u0, 0], [s + u1 - u0, v1 - v0], [s, v1 - v0]], glow: h.glow ?? 0 }); }
    if (o.far) continue;
    const fw = h.fw ?? .06, fc = h.frame ?? 0x2a2b2d, px = h.nx ?? 1, py = h.ny ?? 1, z = -r + .04;
    const bar = (p, q, s, t) => { G.quad(P(p, s, z), P(q, s, z), P(q, t, z), P(p, t, z), K.metal, fc);
      if (q - p < .2) { G.quad(P(p, s, -r), P(p, s, z), P(p, t, z), P(p, t, -r), K.metal, fc); G.quad(P(q, s, z), P(q, s, -r), P(q, t, -r), P(q, t, z), K.metal, fc); } };
    for (let i = 0; i <= px; i++) { const c = u0 + (u1 - u0) * i / px, p = Math.max(u0, c - fw / 2), q = Math.min(u1, c + fw / 2); bar(i === 0 ? u0 : p, i === px ? u1 : q, v0, v1); }
    for (let i = 0; i <= py; i++) { const c = v0 + (v1 - v0) * i / py; bar(u0, u1, i === 0 ? v0 : c - fw / 2, i === py ? v1 : c + fw / 2); }
    if (h.glass === K.gHome && u1 - u0 > 1) for (let i = 0; i < px; i += 2) { const c = u0 + (u1 - u0) * (i + 1) / px - .09, y = v0 + Math.min(1.05, (v1 - v0) * .45); // handles
      G.quad(P(c, y, z + .035), P(c + .035, y, z + .035), P(c + .035, y + .22, z + .035), P(c, y + .22, z + .035), K.metal, 0xc4c7ca);
      if (v1 - v0 > 2) bar(u0 + (u1 - u0) * i / px + .07, u0 + (u1 - u0) * i / px + .11, v0 + .05, v1 - .05); } // the sliding leaf's own stile
    if (h.sill) ledge(G, P(u0 - .08, v0 - .08), P(u1 + .08, v0 - .08), [nx, nz], .1, .08, h.sillKind ?? K.stone, h.sill);
    if (h.head) ledge(G, P(u0 - .15, v1), P(u1 + .15, v1), [nx, nz], .45, .12, K.paint, h.head);
  }
  return { P, W, n: [nx, nz] };
}
// a projecting horizontal ledge along p..q (both at the same height y), out by d, t thick
export function ledge(G, p, q, n, d, t, kind, color) {
  const y = p[1], a = [p[0] + n[0] * d, y, p[2] + n[1] * d], b = [q[0] + n[0] * d, y, q[2] + n[1] * d], up = v => [v[0], v[1] + t, v[2]];
  G.quad(a, b, up(b), up(a), kind, color); G.quad(up(a), up(b), up(q), up(p), kind, color); G.quad(p, q, b, a, kind, color, { sh: [.7, .7, .7, .7] });
  G.quad(p, a, up(a), up(p), kind, color); G.quad(b, q, up(q), up(b), kind, color);
}
