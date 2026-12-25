// Shared helpers of the neighbourhood styles: balconies, striped stone courses, round towers, merlons, arches and the baked Sculta pieces.
import * as THREE from 'three';
import { box, wbox, col, mul, jit, archPts, archApex } from './buildings-core.js';
import { wallRow } from './buildings-facade.js';
import { loadPiece } from './buildings-models.js';

export const hash = (seed, k = 0) => { const s = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }; // for decisions that colliders(l) must repeat without lc.r
export const UVQ = [0, 0, 1, 0, 1, 1, 0, 1];

// ---- Sculta pieces (work/town/styles/pieces.py), merged into the material buckets: no extra draw calls
const NAMES = ['column', 'column-lo', 'olddoor', 'sabil-grille', 'sabil-grille-lo', 'mosque-portal', 'dome', 'minaret', 'door'];
export const PIECES = {};
await Promise.all(NAMES.map(async n => { try { const p = await loadPiece(n); if (p) PIECES[n] = p; } catch (e) { /* the caller draws nothing */ } }));
const BAKE = { stone: ['stone', [.92, .87, .76]], stone_red: ['stone', [.62, .36, .29]], plaster: ['plaster', [.95, .9, .8]], wood: ['wood', [.62, .42, .26]], iron: ['paint', [.07, .066, .06]], paint: ['paint', [.035, .032, .028]], gold: ['paint', [.7, .5, .2]] };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
export function bake(C, name, pos, ry = 0, sx = 1, sy = sx, sz = sx, tint) {
  const p = PIECES[name]; if (!p) return false; M.compose(new THREE.Vector3(...pos), Q.setFromAxisAngle(Y, ry), new THREE.Vector3(sx, sy, sz));
  for (const part of p.parts) { const [b, c] = BAKE[part.mat] || BAKE.paint; C.B[b].mesh(part.geo, M, tint && (part.mat === 'stone' || part.mat === 'wood') ? [c[0] * tint[0], c[1] * tint[1], c[2] * tint[2]] : c); }
  return true;
}
export const bakeAt = (C, name, F, u, v, d, sx, sy, sz, tint) => bake(C, name, F.P(u, v, d), F.ry, sx, sy, sz, tint);

// ---- a balcony built from boxes: slab, one of several parapets, and the report that makes its edge swingable
export function balcony(C, F, uc, y, wd, D, o = {}) {
  const { B } = C, ua = uc - wd / 2, ub = uc + wd / 2, th = o.th ?? .16, slab = o.slab || [.7, .68, .63], c = o.color || slab, kind = o.kind || 'solid', h = o.h ?? 1.02;
  const Sb = B[o.slabBucket || 'concrete'], Pb = B[o.bucket || 'plaster'];
  box(Sb, F, ua, ub, y - th, y, -.02, D, slab, 'fltrb');
  if (kind === 'solid') { box(Pb, F, ua, ub, y, y + h, D - .12, D, c, 'fk'); box(Sb, F, ua, ub, y + h, y + h + .07, D - .16, D + .04, mul(slab, 1.06), 'fkt');
    for (const [a, b] of [[ua, ua + .1], [ub - .1, ub]]) box(Pb, F, a, b, y, y + h, 0, D - .12, c, 'lr'); }
  else if (kind === 'glass') { B.sglass.quad(F.P(ua, y + .08, D - .05), F.P(ub, y + .08, D - .05), F.P(ub, y + h, D - .05), F.P(ua, y + h, D - .05), F.N, [1, 1, 1]); box(B.metal, F, ua, ub, y + h, y + h + .06, D - .09, D, [.55, .55, .52], 'ft');
    for (const u of [ua + .03, uc, ub - .03]) box(B.metal, F, u - .025, u + .025, y, y + h, D - .07, D - .02, [.45, .45, .43], 'f');
    box(B.metal, F, ua, ua + .04, y + h, y + h + .06, 0, D, [.55, .55, .52], 'lrt'); box(B.metal, F, ub - .04, ub, y + h, y + h + .06, 0, D, [.55, .55, .52], 'lrt'); }
  else if (kind === 'iron') { const ic = o.iron || [.09, .085, .08];
    box(B.metal, F, ua, ub, y + h - .04, y + h + .02, D - .05, D, ic, 'ftb'); box(B.metal, F, ua, ub, y + .14, y + .17, D - .04, D - .02, ic, 'ft');
    const n = Math.max(3, Math.round(wd / (o.step ?? .17))); for (let k = 0; k <= n; k++) { const u = ua + .02 + (wd - .04) * k / n; box(B.metal, F, u - .012, u + .012, y, y + h - .03, D - .035, D - .015, ic, 'f'); }
    for (const u of [ua, ub - .03]) { box(B.metal, F, u, u + .03, y + h - .03, y + h + .02, 0, D, ic, 'lrt'); for (let k = 1; k < 4; k++) box(B.metal, F, u, u + .02, y, y + h, D * k / 4, D * k / 4 + .02, ic, 'lr'); } }
  else if (kind === 'baluster') { const Bs = B[o.postBucket || 'stone']; box(Bs, F, ua, ub, y, y + .14, D - .2, D, c, 'fkt'); box(Bs, F, ua - .03, ub + .03, y + h - .12, y + h, D - .24, D + .04, mul(c, 1.05), 'fktb');
    const n = Math.max(3, Math.round(wd / .3)); for (let k = 0; k <= n; k++) { const u = ua + .1 + (wd - .2) * k / n; box(Bs, F, u - .065, u + .065, y + .14, y + h - .12, D - .17, D - .04, c, 'flr'); }
    for (const [a, b] of [[ua, ua + .18], [ub - .18, ub]]) box(Bs, F, a, b, y, y + h, 0, D - .2, c, 'flrt'); }
  const p = F.P(uc, y, 0); C.balcony?.({ x: p[0], y, z: p[2], nx: F.nx, nz: F.nz, wd, D, top: th });
}

// ---- wall built course by course so the ablaq stripes run round the openings
export function courses(B, F, vA, vB, h, ops, colors, thick = .5, k0 = 0) {
  let k = k0; for (let v = vA; v < vB - 1e-3; v += h, k++) { const v1 = Math.min(vB, v + h), cl = ops.filter(o => o.v1 > v + 1e-3 && o.v0 < v1 - 1e-3).map(o => ({ u0: o.u0, u1: o.u1, v0: Math.max(o.v0, v), v1: Math.min(o.v1, v1) })).sort((a, b) => a.u0 - b.u0); wallRow(B, F, v, v1, cl, colors[k % colors.length], thick); }
}
// the corners of a rectangular opening above an arch: fill between the curve and the rectangle
export function spandrel(B, F, uc, vS, half, vTop, d, color, pointed = true, seg = 10) {
  const A = archPts(uc, vS, half, 0, pointed, seg), L = F.P(uc - half, vTop, d), R = F.P(uc + half, vTop, d), M2 = F.P(uc, vTop, d), m = seg >> 1;
  for (let k = 0; k < seg; k++) B.tri(k < m ? L : R, F.P(A[k][0], A[k][1], d), F.P(A[k + 1][0], A[k + 1][1], d), F.N, color);
  B.tri(L, F.P(A[m][0], A[m][1], d), M2, F.N, color); B.tri(R, M2, F.P(A[m][0], A[m][1], d), F.N, color);
}
// the underside of an arched opening, from depth d0 to d1
export function soffit(B, F, uc, vS, half, d0, d1, color, pointed = true, seg = 10) {
  const A = archPts(uc, vS, half, 0, pointed, seg);
  for (let k = 0; k < seg; k++) { const a = A[k], b = A[k + 1], mx = (a[0] + b[0]) / 2 - uc, my = (a[1] + b[1]) / 2 - vS, l = Math.hypot(mx, my) || 1;
    B.quad(F.P(a[0], a[1], d0), F.P(b[0], b[1], d0), F.P(b[0], b[1], d1), F.P(a[0], a[1], d1), [-mx / l * F.tx, -my / l, -mx / l * F.tz], color); }
}

// ---- faceted round stone tower: stacked courses of seg flat faces between angles a0..a1 (0 = +x, quarter turn = +z)
export function drum(B, cx, cz, y0, y1, r0, r1, seg, colors, course = 9, a0 = 0, a1 = Math.PI * 2) {
  const n = Math.max(1, Math.ceil((y1 - y0) / course - .01));
  for (let j = 0; j < n; j++) { const ya = y0 + (y1 - y0) * j / n, yb = y0 + (y1 - y0) * (j + 1) / n, ra = r0 + (r1 - r0) * j / n, rb = r0 + (r1 - r0) * (j + 1) / n, c = colors[j % colors.length];
    for (let i = 0; i < seg; i++) { const p = a0 + (a1 - a0) * i / seg, q = a0 + (a1 - a0) * (i + 1) / seg, m = (p + q) / 2;
      B.quad([cx + Math.cos(p) * ra, ya, cz + Math.sin(p) * ra], [cx + Math.cos(q) * ra, ya, cz + Math.sin(q) * ra], [cx + Math.cos(q) * rb, yb, cz + Math.sin(q) * rb], [cx + Math.cos(p) * rb, yb, cz + Math.sin(p) * rb], [Math.cos(m), (ra - rb) / (yb - ya), Math.sin(m)], c); } }
}
export function disc(B, cx, y, cz, r, seg, c, up = 1) { for (let i = 0; i < seg; i++) { const p = i / seg * Math.PI * 2, q = (i + 1) / seg * Math.PI * 2; B.tri([cx, y, cz], [cx + Math.cos(p) * r, y, cz + Math.sin(p) * r], [cx + Math.cos(q) * r, y, cz + Math.sin(q) * r], [0, up, 0], c); } }
export function ringMerlons(B, cx, cz, y, r, n, w, h, c) { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; wbox(B, x - w / 2, x + w / 2, y, y + h, z - w / 2, z + w / 2, c, 'fkltr'); } }
// merlons along a frame: kind 'square' (military) or 'step' (the stepped Mamluk cresting)
export function merlons(B, F, u0, u1, v, d, c, kind = 'step', pitch = .9, th = .3) {
  const n = Math.max(1, Math.round((u1 - u0) / pitch)), p = (u1 - u0) / n;
  for (let k = 0; k < n; k++) { const uc = u0 + (k + .5) * p, w = p * .62;
    if (kind === 'square') box(B, F, uc - w / 2, uc + w / 2, v, v + .8, d - th, d, c, 'fkltr');
    else { box(B, F, uc - w / 2, uc + w / 2, v, v + .34, d - th, d, c, 'fklr'); box(B, F, uc - w * .34, uc + w * .34, v + .34, v + .62, d - th, d, c, 'fklr'); box(B, F, uc - w * .16, uc + w * .16, v + .62, v + .9, d - th, d, c, 'fklr');
      box(B, F, uc - w / 2, uc + w / 2, v + .33, v + .34, d - th, d, c, 't'); box(B, F, uc - w * .34, uc + w * .34, v + .61, v + .62, d - th, d, c, 't'); box(B, F, uc - w * .16, uc + w * .16, v + .89, v + .9, d - th, d, c, 't'); } }
}
export const rect = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });
export const boxOf = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });
export { THREE, box, wbox, col, mul, jit, archApex };
