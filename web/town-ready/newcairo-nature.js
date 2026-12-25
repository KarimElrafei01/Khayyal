// New Cairo: planting. Palms are the street's own royal palms; round trees, shrubs and hedges are leaf cards (the street's
// leaf picture and material) over a dark core, so they have a soft outline.
import * as THREE from 'three';
import { K, rng, col, Store } from './newcairo-geo.js';
import { KERB } from './plan.js';
const TAU = Math.PI * 2;
// where the leaf atlas holds what (see makeLeafAtlas in street-mat.js)
const SPRAY = [[0, .5, .5, 1], [.5, .5, 1, 1]], SOLID = [.3, (1 - 575 / 1024 + 1 - 513 / 1024) / 2];

// geometry for the street's leaf material: position, normal, uv, colour (stored as the square root), pm = roughness, light through, glow, sway
const LEAF_SPEC = [['p', Float32Array, 3], ['n', Float32Array, 3], ['uv', Float32Array, 2], ['c', Float32Array, 3], ['m', Uint8Array, 4]];
export class Leaves extends Store {
  constructor() { super(LEAF_SPEC); }
  vert(x, y, z, nx, ny, nz, u, v, c, sway, trans) {
    this.room(); const i = this.v, a = i * 3, b = i * 2, d = i * 4;
    this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.n[a] = nx; this.n[a + 1] = ny; this.n[a + 2] = nz; this.uv[b] = u; this.uv[b + 1] = v;
    this.c[a] = Math.sqrt(c[0]); this.c[a + 1] = Math.sqrt(c[1]); this.c[a + 2] = Math.sqrt(c[2]); this.m[d] = .8 * 255; this.m[d + 1] = trans * 255; this.m[d + 3] = sway * 255; return this.v++;
  }
  // a spray of leaves: its foot at p, growing along d, shaded as part of a volume whose outward direction is o
  card(p, d, size, o, c, r, sway = .5, faceOut = false) {
    let [dx, dy, dz] = d; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    let sx = dz, sy = 0, sz = -dx; if (Math.abs(dy) > .95) { sx = 1; sz = 0; } const sl = Math.hypot(sx, sz); sx /= sl; sz /= sl;
    const a = r() * TAU, ca = Math.cos(a), sa = Math.sin(a), cx = dy * sz - dz * sy, cy = dz * sx - dx * sz, cz = dx * sy - dy * sx;
    let tx = sx * ca + cx * sa, ty = sy * ca + cy * sa, tz = sz * ca + cz * sa;
    if (faceOut) { tx = dy * o[2] - dz * o[1]; ty = dz * o[0] - dx * o[2]; tz = dx * o[1] - dy * o[0]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; p = [p[0] - dx * size * .5, p[1] - dy * size * .5, p[2] - dz * size * .5]; }
    let nx = o[0] * .85 + (ty * dz - tz * dy) * .25, ny = o[1] * .85 + (tz * dx - tx * dz) * .25 + .15, nz = o[2] * .85 + (tx * dy - ty * dx) * .25; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const w = size * .5, h = size, uv = SPRAY[r() < .5 ? 0 : 1], s = this.v;
    this.vert(p[0] - tx * w, p[1] - ty * w, p[2] - tz * w, nx, ny, nz, uv[0], uv[1], c, sway, 1); this.vert(p[0] + tx * w, p[1] + ty * w, p[2] + tz * w, nx, ny, nz, uv[2], uv[1], c, sway, 1);
    this.vert(p[0] + tx * w + dx * h, p[1] + ty * w + dy * h, p[2] + tz * w + dz * h, nx, ny, nz, uv[2], uv[3], c, sway, 1); this.vert(p[0] - tx * w + dx * h, p[1] - ty * w + dy * h, p[2] - tz * w + dz * h, nx, ny, nz, uv[0], uv[3], c, sway, 1);
    this.index(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  // the dark heart of a bush: a small solid ball, so no sky shows through the middle
  core(x, y, z, rx, ry, c = [.08, .22, .04], nu = 9, nv = 5) {
    const s = this.v;
    for (let j = 0; j <= nv; j++) { const t = j / nv * Math.PI; for (let i = 0; i <= nu; i++) { const a = i / nu * TAU, ux = Math.cos(a) * Math.sin(t), uy = -Math.cos(t), uz = Math.sin(a) * Math.sin(t); this.vert(x + ux * rx, y + uy * ry, z + uz * rx, ux, uy, uz, SOLID[0], SOLID[1], c, 0, 0); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s + j * (nu + 1) + i, b = a + 1, q = a + nu + 1, d = q + 1; this.index(a, q, b, b, q, d); }
  }
  // a rounded bush of sprays; returns nothing
  bush(x, y, z, rx, ry, n, size, r, tone = 1) {
    this.core(x, y, z, rx * .34, ry * .34, [.2, .36, .09], n > 90 ? 9 : 6, n > 90 ? 5 : 3);
    for (let i = 0; i < n; i++) { // spread evenly round the ball
      const uy = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - uy * uy), a = i * 2.399 + r() * .5, ux = Math.cos(a) * q, uz = Math.sin(a) * q, k = .62 + r() * .16;
      const sh = (.62 + .38 * (uy + 1) / 2) * tone * (.85 + r() * .3);
      // every second spray lies over the surface, facing out, so no hole opens towards the eye; the others reach outwards and fray the outline
      const flat = i & 1, f = flat ? k + .16 : k, a1 = r() * TAU, t1 = [-uz / (q || 1), 0, ux / (q || 1)], t2 = [uy * t1[2] - uz * t1[1], uz * t1[0] - ux * t1[2], ux * t1[1] - uy * t1[0]], ca = Math.cos(a1), sa = Math.sin(a1);
      const d = flat ? [t1[0] * ca + t2[0] * sa + ux * .2, t1[1] * ca + t2[1] * sa + uy * .2, t1[2] * ca + t2[2] * sa + uz * .2] : [ux + (r() - .5) * 1.2, uy + (r() - .3) * 1.0, uz + (r() - .5) * 1.2];
      this.card([x + ux * rx * f, y + uy * ry * f, z + uz * rx * f], d, size * (.8 + r() * .4), [ux, uy, uz], [.86 * sh, .95 * sh, .66 * sh], r, .3, !!flat);
    }
  }
  geometry() {
    if (!this.v) return null; const g = new THREE.BufferGeometry();
    this.take('position', g, 'p'); this.take('normal', g, 'n'); this.take('uv', g, 'uv'); this.take('color', g, 'c'); this.take('pm', g, 'm', true); this.takeIndex(g);
    g.computeBoundingBox(); g.computeBoundingSphere(); this.empty(); return g;
  }
}

// a royal palm of about h metres: the same tree as along the street, placed by the chunk
export function palm(C, G, x, z, h, far) {
  if (far) return;
  const r = rng(1 + (Math.abs(x * 131 + z * 71) | 0) % 9973), s = Math.min(.74, Math.max(.44, h / 10)), v = .88 + r() * .12;
  C.col(x - .28 * s / .6, x + .28 * s / .6, KERB, KERB + h, z - .28 * s / .6, z + .28 * s / .6);
  const rot = r() * TAU;
  G.palms?.push({ x, y: KERB, z, s, rot, tint: [v * .92, v, v * .96] });
  // the scars the old leaves left, ring over ring, and the rough foot
  const top = 10.2 * s, rad = y => s * (.25 * (1 - .28 * y / top) + .15 * Math.max(0, 1 - y / top * 14) + .035 * Math.sin(Math.PI * Math.min(1, y / top * 1.6)));
  for (let y = .3; y < top - .2; y += .2 + r() * .09) G.cyl(x, z, KERB + y, KERB + y + .03 + r() * .025, rad(y) * 1.03, rad(y) * 1.07, 8, K.bark, [0x8d8473, 0x7d7462, 0x9a917f][(r() * 3) | 0], false);
  // dead fronds hanging under the crown
  for (let f = 0; f < 4; f++) {
    const a = r() * TAU, ux = Math.cos(a), uz = Math.sin(a), y0 = KERB + top + .15, L = (1.8 + r() * 1.4) * s, out = (.5 + r() * .5) * s, col = [0x9a7b45, 0x82663a, 0xa88c55][(r() * 3) | 0];
    const at = q => [x + ux * (.2 * s + out * Math.sin(q * 1.7)), y0 + .25 * s * Math.sin(q * 3) - L * q * q, z + uz * (.2 * s + out * Math.sin(q * 1.7))];
    for (let i = 0; i < 9; i++) { const p = at(i / 9), q = at((i + 1) / 9), w = .3 * s * (1 - i / 11);
      G.tri([p[0] - uz * .012, p[1], p[2] + ux * .012], [p[0] + uz * .012, p[1], p[2] - ux * .012], q, K.slats, 0x6e5530, true);
      for (const side of [1, -1]) G.tri(p, [p[0] - uz * w * side + ux * .05, p[1] - .28 * s - r() * .2, p[2] + ux * w * side + uz * .05], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], K.slats, col, true); }
  }
}
// a tilted limb, five sided
function limb(G, a, b, r0, r1, kind, color, seg = 5) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, u = [-d[2] / L, 0, d[0] / L], ul = Math.hypot(...u) || 1; u[0] /= ul; u[2] /= ul;
  if (ul < .01) { u[0] = 1; u[2] = 0; }
  const v = [(d[1] * u[2] - d[2] * u[1]) / L, (d[2] * u[0] - d[0] * u[2]) / L, (d[0] * u[1] - d[1] * u[0]) / L];
  const at = (p, r, i) => { const q = i / seg * TAU, c = Math.cos(q) * r, s = Math.sin(q) * r; return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s]; };
  for (let i = 0; i < seg; i++) G.quad(at(a, r0, i), at(a, r0, i + 1), at(b, r1, i + 1), at(b, r1, i), kind, color);
}
// the standard New Cairo street tree: limewashed to a metre, a forked trunk, a crown of separate clumps with sky between them
export function roundTree(C, G, x, z, far, s = 1) {
  const r = rng(3 + (Math.abs(x * 53 + z * 97) | 0) % 9973), cy = KERB + 2.65 * s;
  if (!far) C.col(x - .15, x + .15, KERB, KERB + 2.4, z - .15, z + .15);
  if (far) { G.cyl(x, z, KERB, KERB + 2.2 * s, .11 * s, .07 * s, 4, K.stucco, 0xbcb3a0, false); ball(G, x, cy, z, .95 * s, .82 * s, 0x3f5a22); return; }
  const fork = [x + (r() - .5) * .14, KERB + 1.6 * s, z + (r() - .5) * .14], wash = KERB + 1.0;
  G.cyl(x, z, KERB, KERB + .14, .19 * s, .13 * s, 10, K.stucco, 0xd9d4c4, false); G.cyl(x, z, KERB + .14, wash, .13 * s, .112 * s, 10, K.stucco, 0xe6e1d2, false);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU, k = .114 * s; G.tri([x + Math.cos(a) * k, wash, z + Math.sin(a) * k], [x + Math.cos((a + b) / 2) * k, wash + .03 + r() * .09, z + Math.sin((a + b) / 2) * k], [x + Math.cos(b) * k, wash, z + Math.sin(b) * k], K.stucco, 0xe0dbcc, true); }
  limb(G, [x, wash, z], fork, .11 * s, .085 * s, K.soil, 0x6e5a44, 9);
  const clumps = [[0, .5, 0, .62]];
  for (let i = 0, a = r() * TAU; i < 6; i++, a += TAU / 6 + (r() - .5) * .5) clumps.push([Math.cos(a) * (.62 + r() * .25), (r() - .55) * .75 + (i & 1) * .2, Math.sin(a) * (.62 + r() * .25), .36 + r() * .2]);
  clumps.push([(r() - .5) * .6, .85 + r() * .2, (r() - .5) * .6, .34]);
  for (const [ux, uy, uz, rad] of clumps) {
    const c = [x + ux * s, cy + uy * s, z + uz * s], knee = [(fork[0] + c[0]) / 2 + (r() - .5) * .15, (fork[1] + c[1]) / 2 - .04, (fork[2] + c[2]) / 2 + (r() - .5) * .15];
    limb(G, fork, knee, .055 * s, .035 * s, K.soil, 0x66523e); limb(G, knee, c, .035 * s, .014 * s, K.soil, 0x66523e, 4);
    if (!G.leaf) continue;
    const n = Math.round(rad * rad * 150 + 14), tone = .92 + r() * .28;
    for (let i = 0; i < n; i++) { const vy = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - vy * vy), a = i * 2.399 + r(), vx = Math.cos(a) * q, vz = Math.sin(a) * q, k = rad * s * (.35 + r() * .6), sh = (.62 + .42 * (vy + 1) / 2) * tone * (.85 + r() * .3);
      G.leaf.card([c[0] + vx * k, c[1] + vy * k * .85, c[2] + vz * k], [vx + (r() - .5) * 1.4, vy * .6 + (r() - .5) * 1.1, vz + (r() - .5) * 1.4], (.22 + r() * .16) * s, [vx, vy, vz], [.88 * sh, .98 * sh, .62 * sh], r, .4); }
  }
}
// a cheap solid ball for the far view
function ball(G, x, y, z, rx, ry, color) {
  const P = (i, j) => { const a = i / 6 * TAU, t = j / 3 * Math.PI; return [x + Math.cos(a) * Math.sin(t) * rx, y - Math.cos(t) * ry, z + Math.sin(a) * Math.sin(t) * rx]; };
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { if (j > 0) G.tri(P(i, j), P(i, j + 1), P(i + 1, j), K.leaf, color); if (j < 2) G.tri(P(i + 1, j), P(i, j + 1), P(i + 1, j + 1), K.leaf, color); }
}
const shades = new Map();
export function shade(hex, k) { const key = hex + ':' + (k * 20 | 0); let v = shades.get(key); if (v === undefined) { const c = x => Math.min(255, Math.max(0, x * k | 0)); shades.set(key, v = (c(hex >> 16 & 255) << 16) | (c(hex >> 8 & 255) << 8) | c(hex & 255)); } return v; }
// five-petalled heads of blossom, small and flat
function bloom(G, x, y, z, color, r) { const q = .03 + r() * .025; G.tri([x - q, y, z], [x + q * .4, y + q * .3, z - q], [x + q * .6, y + q * .4, z + q * .8], K.paint, shade(color, .8 + r() * .45), true); }
// a low mound of planting: ground cover, or a flowering shrub
export function shrub(G, x, z, s, flower, far) {
  const r = rng(11 + (Math.abs(x * 37 + z * 61) | 0) % 9973);
  if (far) { ball(G, x, KERB + s * .14, z, s * .9, s * .5, 0x3f5a22); return; }
  if (!G.leaf) return;
  G.leaf.bush(x, KERB + s * .2, z, s, s * .6, Math.round(22 + s * 30), .34 * Math.min(1, s * 1.5), r, flower ? .85 : [.95, 1.1, .8][(r() * 3) | 0]);
  if (flower) for (let i = 0; i < 60; i++) { const a = r() * TAU, d = Math.sqrt(r()) * s * .92, q = Math.sqrt(Math.max(0, 1 - d * d / s / s)); bloom(G, x + Math.cos(a) * d, KERB + s * .2 + s * .62 * q + (r() - .4) * .07, z + Math.sin(a) * d, flower, r); }
}
// clipped hedge along a straight run: a dark solid heart and sprays over its top and sides; flowers: colour of blossoms on top
export function hedge(C, G, x0, x1, z0, z1, h, far, flowers, solid = false) {
  const y = KERB + h, r = rng(7 + (Math.abs(x0 * 19 + z0 * 23) | 0) % 9973);
  if (solid && !far) C.col(x0, x1, KERB, y, z0, z1);
  if (far) { G.box(x0, x1, KERB, y, z0, z1, K.leaf, 0x3f5a22); return; }
  G.box(x0 + .08, x1 - .08, KERB, y - .09, z0 + .08, z1 - .08, K.leaf, 0x45602a);
  if (!G.leaf) return;
  const w = x1 - x0, d = z1 - z0, faces = [[w * d, () => [[x0 + .06 + r() * (w - .12), y - .14, z0 + .06 + r() * (d - .12)], [0, 1, 0]]],
    [w * h, () => [[x0 + r() * w, KERB + r() * (h - .12), z0 + .08], [0, 0, -1]]], [w * h, () => [[x0 + r() * w, KERB + r() * (h - .12), z1 - .08], [0, 0, 1]]],
    [d * h, () => [[x0 + .08, KERB + r() * (h - .12), z0 + r() * d], [-1, 0, 0]]], [d * h, () => [[x1 - .08, KERB + r() * (h - .12), z0 + r() * d], [1, 0, 0]]]];
  const area = faces.reduce((a, f) => a + f[0], 0), n = Math.min(170, Math.ceil(area * 17));
  for (const [a, at] of faces) for (let i = 0, k = Math.round(n * a / area); i < k; i++) {
    const [p, o] = at(), sh = (o[1] ? 1.05 : .6 + .45 * (p[1] - KERB) / h) * (.85 + r() * .3);
    G.leaf.card(p, [o[0] * .25 + (r() - .5) * 1.5, o[1] * .35 + .25 + (r() - .5) * .4, o[2] * .25 + (r() - .5) * 1.5], .2 + r() * .08, o, [.84 * sh, .95 * sh, .62 * sh], r, .15);
  }
  // young shoots standing proud of the clipped face, so the outline is not a ruled line
  for (let i = 0, k = Math.min(60, Math.ceil((w + d) * h * 7)); i < k; i++) { const [p, o] = faces[(r() * faces.length) | 0][1](); G.leaf.card([p[0] + o[0] * .05, p[1] + o[1] * .08, p[2] + o[2] * .05], [o[0] + (r() - .5), o[1] + .6, o[2] + (r() - .5)], .14 + r() * .1, o, [1.0, 1.12, .6], r, .4); }
  if (flowers) for (let i = 0, k = Math.min(90, (w * d * 22) | 0); i < k; i++) bloom(G, x0 + .08 + r() * (w - .16), y + .01 + r() * .05, z0 + .08 + r() * (d - .16), flowers, r);
}
