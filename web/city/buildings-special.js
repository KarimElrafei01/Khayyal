// Roofs, party walls, the corner mosque with its Mamluk minaret and dome, and the old stone gate that closes the alley.
import * as THREE from 'three';
import { SHOP_H, FLOOR_H, LOTS, heightOf } from './plan.js';
import { box, wbox, put, archPts, archRing, archFill, archApex, clamp, lerp, col, mul, jit, pick } from './buildings-core.js';
import { T, wallRow, acTint, acL, dishL, tankL } from './buildings-facade.js';

const cream = [.92, .87, .76], red = [.62, .36, .29], sand = [.86, .79, .64]; // the same stone palette as the baked portal, dome and minaret (BAKE in buildings.js)

// lathe surface of revolution about the vertical axis, smooth normals; profile = [[r,y],...] bottom to top
export function lathe(B, cx, cy, cz, prof, seg, color, alt = 1, rot = 0) {
  const nrm = prof.map((p, j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)]; let nr = (b[1] - a[1]), ny = -(b[0] - a[0]); const l = Math.hypot(nr, ny) || 1; return [nr / l, ny / l]; });
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a0 = rot + i / seg * Math.PI * 2, a1 = rot + (i + 1) / seg * Math.PI * 2, c = i % 2 ? mul(color, alt) : color, P = [], N = [];
    for (const [jj, aa] of [[j, a0], [j, a1], [j + 1, a1], [j + 1, a0]]) { const r = prof[jj][0], y = prof[jj][1]; P.push([cx + Math.cos(aa) * r, cy + y, cz + Math.sin(aa) * r]); N.push([Math.cos(aa) * nrm[jj][0], nrm[jj][1], Math.sin(aa) * nrm[jj][0]]); }
    // winding: outward when seen from outside => order (j,a0),(j,a1),(j+1,a1),(j+1,a0) has normal pointing -radial for increasing angle ccw seen from +y; flip
    B.quadN([P[0], P[3], P[2], P[1]], [N[0], N[3], N[2], N[1]], c);
  }
}
const domeProf = (R, H, n, bulb = 0) => { const o = []; for (let k = 0; k <= n; k++) { const t = k / n * Math.PI / 2, r = R * Math.cos(t) * (1 + bulb * Math.sin(t * 2)), y = H * Math.sin(t) * (1 - .06 * Math.sin(t) ** 6); o.push([Math.max(.001, r), y]); } return o; };

// ------------------------------------------------------------------ roofs and party walls
const nbrHeight = (x, z, self) => { for (const o of LOTS) if (o !== self && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return heightOf(o); return 0; };
export function sideWalls(C, lc) {
  const { l, r } = lc, { B, I } = C, H = lc.H;
  const sides = [['+x', l.x1, 'x', 1], ['-x', l.x0, 'x', -1], ['+z', l.z1, 'z', 1], ['-z', l.z0, 'z', -1]];
  for (const [face, pos, ax, sg] of sides) {
    if (l.faces.includes(face)) continue;
    const a0 = ax === 'x' ? l.z0 : l.x0, a1 = ax === 'x' ? l.z1 : l.x1; let hmin = 1e9;
    for (let k = 0; k < 6; k++) { const q = lerp(a0 + .5, a1 - .5, k / 5), h = ax === 'x' ? nbrHeight(pos + sg * .3, q, l) : nbrHeight(q, pos + sg * .3, l); hmin = Math.min(hmin, h); }
    if (hmin >= H - .05) continue;
    const brickSide = lc.style === 'brick' || r() < .45, Bk = brickSide ? B.brick : lc.style === 'modern' ? B.concrete : B.plaster;
    const c = brickSide ? jit([1.05, .88, .75], r, .1) : mul(lc.wall, .85);
    const n = ax === 'x' ? [sg, 0, 0] : [0, 0, sg];
    const p = (a, y) => ax === 'x' ? [pos, y, a] : [a, y, pos];
    Bk.quad(p(a0, hmin), p(a1, hmin), p(a1, H), p(a0, H), n, c);
    if (hmin < 1) { // exposed (back / side) wall: flat windows, AC units, pipes, a dish
      const len = a1 - a0, step = 3.6, nn = Math.max(1, Math.floor(len / step));
      for (let f = 0; f < l.floors; f++) { const b = f === 0 ? 1.2 : SHOP_H + (f - 1) * FLOOR_H + .9, hh = f === 0 ? 1.2 : 1.3;
        for (let q = 0; q < nn; q++) { if (r() < .25) continue; const a = a0 + (q + .5) * len / nn + (r() - .5) * .8, ww = .9 + r() * .4, k = .8 + r() * 2;
          const lit = r() < .22;
          const c3 = lit ? [1 * (.7 + r() * .5), .58 * (.7 + r() * .5), .26] : [.03 * k, .04 * k, .05 * k]; const q0 = ax === 'x' ? [pos + sg * .03, 0, a] : [a, 0, pos + sg * .03];
          I.glass.push(q0[0], b + hh / 2, q0[2], Math.atan2(n[0], n[2]), ww, hh, 1, c3);
          const fr = [.4, .38, .35], hw = ww / 2; for (const [ua, ub, va, vb] of [[-hw, hw, -hh / 2, -hh / 2 + .06], [-hw, hw, hh / 2 - .06, hh / 2], [-hw, -hw + .06, -hh / 2, hh / 2], [hw - .06, hw, -hh / 2, hh / 2]]) {
            const T0 = ax === 'x' ? [0, 0, 1] : [1, 0, 0], P0 = (uu, vv) => [q0[0] + T0[0] * uu * (ax === 'x' ? -sg * 0 + 1 : 1), b + hh / 2 + vv, q0[2] + T0[2] * uu]; B.paint.quad(P0(ua, va), P0(ub, va), P0(ub, vb), P0(ua, vb), n, fr); }
          if (r() < .25) { const o2 = ax === 'x' ? [pos + sg * .18, 0, a + ww] : [a + ww, 0, pos + sg * .18]; acL(C, lc.dist < 60 ? 1 : 2).push(o2[0], b + .3, o2[2], Math.atan2(n[0], n[2]), 1, 1, 1, acTint(r)); }
          if (r() < .35) { const k2 = q0.slice(); B.decal.quad(ax === 'x' ? [k2[0] + sg * .02, b - hh / 2 - 1.3, a - ww / 2] : [a - ww / 2, b - hh / 2 - 1.3, k2[2] + sg * .02], ax === 'x' ? [k2[0] + sg * .02, b - hh / 2 - 1.3, a + ww / 2] : [a + ww / 2, b - hh / 2 - 1.3, k2[2] + sg * .02], ax === 'x' ? [k2[0] + sg * .02, b - hh / 2, a + ww / 2] : [a + ww / 2, b - hh / 2, k2[2] + sg * .02], ax === 'x' ? [k2[0] + sg * .02, b - hh / 2, a - ww / 2] : [a - ww / 2, b - hh / 2, k2[2] + sg * .02], n, [.5, .5, .5], [0, 0, 1, 0, 1, 1, 0, 1]); }
        } }
    }
  }
}

export function roof(C, lc) {
  const { l, r } = lc, { B, I } = C, TOP = lc.TOP, H = lc.H, deckY = TOP + .05, W = l.x1 - l.x0, D = l.z1 - l.z0;
  B.concrete.quad([l.x0, deckY, l.z0], [l.x1, deckY, l.z0], [l.x1, deckY, l.z1], [l.x0, deckY, l.z1], [0, 1, 0], mul([.34, .32, .3], .85 + r() * .3));
  // parapets on the non-front sides
  const pc = mul(lc.wall, .85), t = .22, ph = lc.style === 'brick' && lc.unfinished ? 0 : 1;
  if (ph) for (const f of ['+x', '-x', '+z', '-z']) if (!l.faces.includes(f)) {
    if (f === '+x') wbox(B.plaster, l.x1 - t, l.x1, deckY, H, l.z0, l.z1, pc, 'rt'); if (f === '-x') wbox(B.plaster, l.x0, l.x0 + t, deckY, H, l.z0, l.z1, pc, 'lt');
    if (f === '+z') wbox(B.plaster, l.x0, l.x1, deckY, H, l.z1 - t, l.z1, pc, 'ft'); if (f === '-z') wbox(B.plaster, l.x0, l.x1, deckY, H, l.z0, l.z0 + t, pc, 'kt');
  }
  if (lc.style === 'mosque' || lc.style === 'old' && l.gate) return;
  // clutter inset from the front edges: tanks, stair head, antennas, dishes
  const inx0 = l.x0 + 1.5, inx1 = l.x1 - 1.5, inz0 = l.z0 + 1.5, inz1 = l.z1 - 1.5; if (inx1 <= inx0 || inz1 <= inz0) return;
  const rp = () => [lerp(inx0, inx1, r()), lerp(inz0, inz1, r())];
  // keep away from front faces: push toward the back
  const back = (p) => { for (const f of l.faces) { if (f === '+x') p[0] = Math.min(p[0], l.x1 - 4 - r() * 3); if (f === '-x') p[0] = Math.max(p[0], l.x0 + 4 + r() * 3); if (f === '+z') p[1] = Math.min(p[1], l.z1 - 4 - r() * 3); if (f === '-z') p[1] = Math.max(p[1], l.z0 + 4 + r() * 3); } return p; };
  const nt = Math.floor(r() * 3) + (lc.style === 'modern' ? 1 : 0);
  for (let k = 0; k < nt; k++) { const p = back(rp()), s = .9 + r() * .5; tankL(C, lc.dist < 60 ? 1 : 2).push(p[0], deckY + .55 + .35, p[1], 0, s, s, s, pick(r, [[.04, .04, .05], [.05, .05, .06], [.06, .1, .2], [.3, .3, .3]])); wbox(B.concrete, p[0] - .6 * s, p[0] + .6 * s, deckY, deckY + .35, p[1] - .6 * s, p[1] + .6 * s, [.4, .4, .38], 'fkltr'); }
  if (r() < .75) { const p = back(rp()), w = 2.2 + r() * 1.6, d = 2.2 + r() * 1.4, h = 2.5, bc = r() < .5 ? B.brick : B.concrete, cc = bc === B.brick ? jit([1, .85, .72], r, .06) : jit([.6, .58, .55], r, .06);
    wbox(bc, p[0] - w / 2, p[0] + w / 2, deckY, deckY + h, p[1] - d / 2, p[1] + d / 2, cc, 'fkltrb'.replace('b', '')); wbox(B.concrete, p[0] - w / 2 - .12, p[0] + w / 2 + .12, deckY + h, deckY + h + .14, p[1] - d / 2 - .12, p[1] + d / 2 + .12, [.45, .44, .42], 'fkltr');
    wbox(B.wood, p[0] - .4, p[0] + .4, deckY, deckY + 2.0, p[1] + d / 2, p[1] + d / 2 + .02, mul(pick(r, [[.3, .2, .12], [.15, .3, .2]]), 1), 'f'); }
  for (let k = 0; k < 2 + Math.floor(r() * 3); k++) { const p = rp(), h = 2 + r() * 4; if (r() < .6) wbox(B.paint, p[0] - .015, p[0] + .015, deckY, deckY + h, p[1] - .015, p[1] + .015, [.12, .12, .12], 'fkltr'); else dishL(C, lc.dist < 60 ? 1 : 2).push(p[0], deckY + .8, p[1], r() * 6, 1.4, 1.4, 1.4, [.8, .8, .78]); }
}

// ------------------------------------------------------------------ the mosque
function courses(B, F, vA, vB, h, ops, colors, thick = T) {
  let k = 0; for (let v = vA; v < vB - 1e-3; v += h, k++) { const v1 = Math.min(vB, v + h), cl = ops.filter(o => o.v1 > v + 1e-3 && o.v0 < v1 - 1e-3).map(o => ({ u0: o.u0, u1: o.u1, v0: Math.max(o.v0, v), v1: Math.min(o.v1, v1) })); wallRow(B, F, v, v1, cl, colors[k % colors.length], thick); }
}
function spandrel(B, F, uc, vS, half, vTop, d, color, pointed) { // wall corners between the arch curve and the rectangular hole
  const A = archPts(uc, vS, half, 0, pointed, 8), PL = F.P(uc - half, vTop, d), PR = F.P(uc + half, vTop, d);
  for (let k = 0; k < 8; k++) B.tri(k < 4 ? PL : PR, F.P(A[k][0], A[k][1], d), F.P(A[k + 1][0], A[k + 1][1], d), F.N, color);
}
export function mosqueFacade(C, lc, F, idx) {
  const { r, l } = lc, { B, I } = C, L = F.L, TOP = lc.TOP;
  const alt = [cream, red], pc = idx === 1 ? L * .5 : -1, nb = Math.max(2, Math.round(L / 3.6)), bw = L / nb, ops = [];
  const wins = [];
  for (let q = 0; q < nb; q++) { const uc = (q + .5) * bw; if (pc > 0 && Math.abs(uc - pc) < 3.3) continue; ops.push({ u0: uc - .5, u1: uc + .5, v0: 2.4, v1: 4.5 }); ops.push({ u0: uc - .58, u1: uc + .58, v0: 6.4, v1: 8.0 }); wins.push(uc); }
  const portal = pc > 0 ? { u0: pc - 1.55, u1: pc + 1.55, v0: 0, v1: 4.3 + archApex(1.55, true) } : null; if (portal) ops.push(portal);
  ops.sort((a, b) => a.u0 - b.u0 || a.v0 - b.v0);
  // base course then striped ashlar (course by course keeps the stripes continuous across openings)
  const byU = [...ops].sort((a, b) => a.u0 - b.u0);
  courses(B.stone, F, 0, 1.2, 1.2, byU.filter(o => o === portal), [sand]);
  courses(B.stone, F, 1.2, TOP + .6, .6, byU, alt);
  // windows with iron grilles (lower) and arched stained-glass heads (upper)
  for (const uc of wins) {
    const lo = { u0: uc - .5, u1: uc + .5, v0: 2.4, v1: 4.5 }, hi = { u0: uc - .58, u1: uc + .58, v0: 6.4, v1: 8.0 };
    B.glow.quad(F.P(lo.u0, lo.v0, -.3), F.P(lo.u1, lo.v0, -.3), F.P(lo.u1, lo.v1, -.3), F.P(lo.u0, lo.v1, -.3), F.N, mul([1, .62, .28], .8 + r() * .35), [0, 0, 1, 0, 1, 1, 0, 1]);
    for (let g = 0; g < 6; g++) box(B.metal, F, lo.u0 + .1 + g * .16, lo.u0 + .13 + g * .16, lo.v0, lo.v1, -.1, -.06, [.05, .05, .05], 'f'); box(B.metal, F, lo.u0, lo.u1, lo.v0 + .9, lo.v0 + .94, -.1, -.06, [.05, .05, .05], 'f'); box(B.stone, F, lo.u0 - .1, lo.u1 + .1, lo.v0 - .1, lo.v0, 0, .1, sand, 'fltrb');
    B.glow.quad(F.P(hi.u0, hi.v0, -.3), F.P(hi.u1, hi.v0, -.3), F.P(hi.u1, hi.v1, -.3), F.P(hi.u0, hi.v1, -.3), F.N, mul([1, .5, .2], .75 + r() * .4), [0, 0, 1, 0, 1, 1, 0, 1]);
    archFill(B.glow, F, uc, hi.v1, .58, -.3, mul([.9, .5, .2], .9), true, 8); archRing(B.stone, F, uc, hi.v1, .58, .16, -.3, .06, k => k % 2 ? cream : red, true, 8);
    for (let g = 0; g < 3; g++) box(B.metal, F, uc - .45 + g * .45, uc - .42 + g * .45, hi.v0, hi.v1 + .5, -.2, -.17, [.07, .07, .07], 'f'); box(B.stone, F, hi.u0 - .1, hi.u1 + .1, hi.v0 - .1, hi.v0, 0, .12, sand, 'fltrb');
    C.stats.windowsLit++;
  }
  if (portal && C.has.portal) { const q = F.P(pc, 0, 0); C.bake('portal', [q[0], 0, q[2]], F.ry); C.signLights.push({ x: F.P(pc, 3.6, 1.0)[0], y: 3.7, z: F.P(pc, 3.6, 1.0)[2], color: '#ffb060', w: 1 }); }
  else if (portal) {
    const pcu = pc, jw = .7, D = .85;
    box(B.stone, F, pcu - 1.55 - jw, pcu - 1.55, 0, 9.4, 0, D, cream, 'fltr'); box(B.stone, F, pcu + 1.55, pcu + 1.55 + jw, 0, 9.4, 0, D, cream, 'fltl'.replace('l', 'r').replace('r', 'l'));
    spandrel(B.stone, F, pcu, 4.3, 1.55, 4.3 + archApex(1.55, true), D - .02, red, true);
    for (const [k, cl] of [[0, cream], [1, red]]) archRing(B.stone, F, pcu, 4.3, 1.55 + k * .25, .25, -.9, D, kk => (kk + k) % 2 ? cl : mul(cl, .9), true, 10);
    box(B.stone, F, pcu - 2.25, pcu + 2.25, 7.1, 9.4, 0, D, cream, 'fltrb'); box(B.stone, F, pcu - 2.4, pcu + 2.4, 9.4, 9.8, -.1, D + .25, sand, 'fltrb');
    archFill(B.paint, F, pcu, 4.3, 1.55, -.7, [.05, .04, .03], true, 10); box(B.wood, F, pcu - 1.5, pcu + 1.5, .1, 4.2, -.75, -.7, mul(col('#3c2a1c'), 1), 'f'); box(B.wood, F, pcu - .03, pcu + .03, .1, 4.2, -.8, -.69, [.01, .01, .01], 'f');
    for (let a = 0; a < 5; a++) for (let b = 0; b < 12; b++) if (r() < .9) { const uu = pcu - 1.35 + a * .6 + (a > 2 ? .15 : 0), vv = .5 + b * .3; box(B.metal, F, uu - .04, uu + .04, vv, vv + .08, -.69, -.66, [.16, .14, .1], 'f'); }
    for (let s = 0; s < 3; s++) box(B.stone, F, pcu - 1.55 - jw - .2 + s * .1, pcu + 1.55 + jw + .2 - s * .1, 0, .15 * (s + 1), D, D + .55 - s * .18, mul(sand, .95), 'ftlr');
    const lu = [pcu - 2.0, pcu + 2.0]; for (const q of lu) box(B.glow, F, q - .1, q + .1, 3.5, 3.85, D, D + .2, [1.1, .8, .45], 'fltrb');
    C.signLights.push({ x: F.P(pcu, 3.6, 1.0)[0], y: 3.7, z: F.P(pcu, 3.6, 1.0)[2], color: '#ffb060', w: 1 });
  }
  // stringcourse, stepped crenellations
  box(B.stone, F, 0, L, TOP - .2, TOP + .05, 0, .3, sand, 'fbt'); box(B.stone, F, 0, L, TOP + .05, TOP + .22, -.05, .55, sand, 'fbt'); // cornice
  for (let u = .1; u < L - .5; u += 1.0) { box(B.stone, F, u, u + .5, TOP + .5, TOP + 1.0, -.25, -.0, cream, 'fltr'); box(B.stone, F, u + .12, u + .38, TOP + 1.0, TOP + 1.3, -.2, -.05, cream, 'fltr'); }
  box(B.stone, F, 0, L, TOP + .2, TOP + .5, -.25, .0, cream, 'f');
}
function mosqueCrenel(C, l, TOP) { const { B } = C;
  for (let u = l.x0 + .3; u < l.x1 - .5; u += 1.0) wbox(B.stone, u, u + .5, TOP + .1, TOP + .6, l.z1 - .5, l.z1 - .25, cream, 'fktr');
  for (let z = l.z0 + .3; z < l.z1 - .5; z += 1.0) wbox(B.stone, l.x1 - .5, l.x1 - .25, TOP + .1, TOP + .6, z, z + .5, cream, 'lrkf'); }
export function mosqueExtras(C, lc) {
  const { B } = C, l = lc.l, TOP = lc.TOP, cx = 11.2, cz = 51.7, r = lc.r;
  // ---- minaret: square shaft flush with the corner, then octagon, round shaft, lantern
  if (C.has.minaret && C.has.dome) { C.bake('minaret', [cx, 0, cz], 0); C.bake('dome', [19.2, TOP + .9, 60.5], 0); C.stats.minaretTop = 37; mosqueCrenel(C, l, TOP); return; }
  const y0 = 0, ysq = 16.5; const band = .6;
  for (let y = y0, k = 0; y < ysq - .01; y += band, k++) { const c = k % 2 ? red : cream, y1 = Math.min(ysq, y + band); wbox(B.stone, 9.35, 13.05, y, y1, 49.85, 53.55, c, 'lk'.slice(0, 2) + (y >= TOP ? 'fr' : '')); }
  for (const [x0, x1, z0, z1] of [[9.35, 13.05, 49.85, 49.85]]) void x0;
  // faces toward the streets (-x and -z) get dark niches with arched heads
  for (const y of [2.0, 6.2, 12.0]) for (const face of ['-x', '-z']) { const dx = face === '-x' ? 9.34 : 0, dz = face === '-z' ? 49.84 : 0;
    const P = (a, v) => face === '-x' ? [dx, v, 49.85 + a] : [13.05 - a, v, dz]; const n = face === '-x' ? [-1, 0, 0] : [0, 0, -1]; B.paint.quad(P(1.1, y), P(2.6, y), P(2.6, y + 2.2), P(1.1, y + 2.2), n, [.08, .06, .05]); B.glow.quad(P(1.2, y + .1), P(2.5, y + .1), P(2.5, y + 2.0), P(1.2, y + 2.0), n, y > 10 ? [.35, .22, .1] : [.0, .0, .0]); }
  const dm = (rad, ht, y, c, seg = 8, rot = Math.PI / seg) => { const g = new THREE.CylinderGeometry(rad, rad, ht, seg, 1); g.userData.uvs = 2; const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, y + ht / 2, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), new THREE.Vector3(1, 1, 1)); B.stone.geo(g, m, c); };
  const cone = (r0, r1, ht, y, c, seg = 16, rot = 0) => { const g = new THREE.CylinderGeometry(r1, r0, ht, seg, 1); g.userData.uvs = 2; const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, y + ht / 2, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), new THREE.Vector3(1, 1, 1)); B.stone.geo(g, m, c); };
  // muqarnas transition from square to octagon: stepped slabs
  wbox(B.stone, 9.2, 13.2, ysq, ysq + .25, 49.7, 53.7, sand, 'fklrtb'); wbox(B.stone, 9.55, 12.85, ysq + .25, ysq + .55, 50.05, 53.35, cream, 'fklrt');
  cone(2.25, 1.75, 1.0, ysq + .55, sand, 8, Math.PI / 8); for (let k = 0; k < 4; k++) dm(1.85 - k * .02, 1.9, ysq + 1.55 + k * 1.9, k % 2 ? red : cream, 8); const yo = ysq + 1.55 + 4 * 1.9; // octagonal shaft to ~ 25.7
  // first balcony
  cone(1.7, 2.35, .7, yo, sand, 16); dm(2.4, .2, yo + .7, cream, 16, 0); dm(2.25, 1.0, yo + .9, cream, 16, 0); dm(2.4, .14, yo + 1.9, sand, 16, 0);
  // round shaft with bands
  const yr = yo + 2.0; for (let k = 0; k < 5; k++) dm(1.25 - k * .03, 1.4, yr + k * 1.4, k % 2 ? red : cream, 16, 0); const yb = yr + 7;
  cone(1.1, 1.75, .55, yb, sand, 16); dm(1.85, .16, yb + .55, cream, 16, 0); dm(1.75, .8, yb + .7, cream, 16, 0); dm(1.85, .12, yb + 1.5, sand, 16, 0);
  // lantern pavilion: pillars + onion dome
  const yl = yb + 1.6; dm(.95, .3, yl, cream, 12, 0); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const g = new THREE.CylinderGeometry(.09, .09, 2.0, 6); B.stone.geo(g, new THREE.Matrix4().makeTranslation(cx + Math.cos(a) * .78, yl + .3 + 1, cz + Math.sin(a) * .78), sand); }
  dm(.95, .3, yl + 2.3, cream, 12, 0); lathe(B.stone, cx, yl + 2.6, cz, [[.95, 0], [1.05, .25], [1.0, .55], [.7, 1.1], [.3, 1.6], [.08, 1.95]], 16, cream, .9);
  dm(.03, .9, yl + 4.4, [.5, .45, .3], 6, 0); dm(.12, .14, yl + 4.0, [.55, .5, .3], 8, 0);
  // ---- dome on a drum over the prayer hall
  const dc = [19.2, 60.5], dy = TOP + .9, drumR = 4.6;
  lathe(B.stone, dc[0], dy, dc[1], [[drumR, 0], [drumR, 2.9]], 24, cream, .93); lathe(B.stone, dc[0], dy + 2.9, dc[1], [[drumR, 0], [drumR + .35, .0], [drumR + .35, .35], [drumR, .35]], 24, sand);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + .13, nx = Math.cos(a), nz = Math.sin(a); const p = (du, vv) => [dc[0] + nx * (drumR + .03) - nz * du, dy + vv, dc[1] + nz * (drumR + .03) + nx * du]; C.B.glow.quad(p(-.28, .7), p(.28, .7), p(.28, 2.3), p(-.28, 2.3), [nx, 0, nz], mul([1, .6, .26], .85 + r() * .3)); }
  lathe(B.stone, dc[0], dy + 3.25, dc[1], domeProf(4.5, 6.2, 12, .03), 32, cream, .88);
  lathe(B.stone, dc[0], dy + 3.25 + 6.1, dc[1], [[.35, 0], [.3, .25], [.45, .5], [.2, 1.0], [.05, 1.8]], 8, [.6, .5, .25]);
  // stripe courses on drum ignored; small dome over the portal bay
  C.stats.minaretTop = yl + 5.3;
  // roof hall crenellation continues on the back sides
  for (let u = l.x0 + .3; u < l.x1 - .5; u += 1.0) { wbox(B.stone, u, u + .5, TOP + .1, TOP + .6, l.z1 - .5, l.z1 - .25, cream, 'fktr'); }
  for (let z = l.z0 + .3; z < l.z1 - .5; z += 1.0) { wbox(B.stone, l.x1 - .5, l.x1 - .25, TOP + .1, TOP + .6, z, z + .5, cream, 'lrkf'); }
}

// ------------------------------------------------------------------ the stone gate that closes the alley
export function gateFacade(C, lc, F) {
  const { r, l } = lc, { B, I } = C, L = F.L, TOP = lc.TOP, uc = L / 2, Th = .9, half = 1.8, rect = 3.9, wall = lc.wall;
  const colr = [wall, mul(wall, .94), mul(wall, 1.05)], dark = mul(wall, .5);
  const ops = [{ u0: uc - half, u1: uc + half, v0: 0, v1: rect + archApex(half, true) }];
  // wall in 0.55 m courses with a deep opening; left and right of the portal use full thickness
  courses(B.stone, F, 0, TOP + .5, .55, ops, colr, Th);
  if (C.has.gate) { const q = F.P(uc, 0, 0); C.bake('gate', [q[0], 0, q[2]], F.ry); gateUpper(C, lc, F, uc, L, TOP, wall); return; }
  // the arch head: spandrel fill up to the apex, voussoir ring, deep soffit, wooden doors in a dark tympanum
  const apex = archApex(half, true); spandrel(B.stone, F, uc, rect, half, rect + apex, -.01, mul(wall, .9), true);
  archRing(B.stone, F, uc, rect, half, .45, -Th, .06, k => k % 2 ? cream : red, true, 12);
  archFill(B.paint, F, uc, rect, half, -Th + .05, [.05, .04, .03], true, 12);
  // doors, planked and studded
  box(B.wood, F, uc - half, uc + half, 0, rect, -Th + .02, -Th + .12, [.55, .55, .55], 'f'); box(B.wood, F, uc - .04, uc + .04, 0, rect, -Th + .01, -Th + .14, [.02, .02, .02], 'f');
  for (let a = 0; a < 8; a++) for (let b = 0; b < 11; b++) { const uu = uc + (a < 4 ? -1 : 1) * (.25 + (a % 4) * .4), vv = .45 + b * .32; box(B.metal, F, uu - .045, uu + .045, vv, vv + .09, -Th + .12, -Th + .16, [.14, .12, .1], 'f'); }
  box(B.metal, F, uc - half, uc + half, rect * .22, rect * .22 + .1, -Th + .12, -Th + .17, [.1, .1, .1], 'f'); box(B.metal, F, uc - half, uc + half, rect * .72, rect * .72 + .1, -Th + .12, -Th + .17, [.1, .1, .1], 'f');
  gateUpper(C, lc, F, uc, L, TOP, wall);
}
function gateUpper(C, lc, F, uc, L, TOP, wall) {
  const { r } = lc, { B } = C;
  // upper floor: loggia windows + mashrabiya, string courses, machicolated crenellated top
  for (const o of [-1, 1]) { const wu = uc + o * 5.2; for (const v of [5.8, 8.2]) { const op = { u0: wu - .5, u1: wu + .5, v0: v, v1: v + 1.5 };
    box(B.paint, F, op.u0, op.u1, op.v0, op.v1, -.5, -.3, [.02, .02, .02], 'f'); archRing(B.stone, F, wu, op.v1, .5, .14, -.1, .08, cream, true, 6); box(B.stone, F, op.u0 - .12, op.u1 + .12, op.v0 - .12, op.v0, 0, .12, cream, 'fltrb'); } }
  for (const o of [-1, 1]) { const wu = uc + o * 3.4, wb = 1.5, v0b = 6.6, v1b = 8.7, wc = [.32, .2, .12], d1 = .7; box(B.wood, F, wu - wb / 2, wu + wb / 2, v0b, v1b, 0, d1, mul(wc, .4), 'k');
    for (let a = 0; a * .12 < wb; a++) box(B.wood, F, wu - wb / 2 + a * .12 - .012, wu - wb / 2 + a * .12 + .012, v0b + .1, v1b - .4, d1, d1 + .03, wc, 'fl'); for (let a = 0; a * .12 < v1b - v0b - .5; a++) box(B.wood, F, wu - wb / 2, wu + wb / 2, v0b + .1 + a * .12 - .012, v0b + .1 + a * .12 + .012, d1, d1 + .03, wc, 'ft');
    box(B.wood, F, wu - wb / 2 - .06, wu + wb / 2 + .06, v1b, v1b + .1, 0, d1 + .08, wc, 'fltrb'); box(B.wood, F, wu - wb / 2 - .04, wu + wb / 2 + .04, v0b - .12, v0b, 0, d1 + .05, wc, 'fltrb'); box(B.wood, F, wu - wb / 2, wu - wb / 2 + .05, v0b, v1b, 0, d1 + .03, wc, 'rk'); box(B.wood, F, wu + wb / 2 - .05, wu + wb / 2, v0b, v1b, 0, d1 + .03, wc, 'lk'); }
  box(B.stone, F, 0, L, 5.2, 5.5, -.05, .18, mul(wall, 1.08), 'fbt'); box(B.stone, F, 0, L, 9.6, 10.0, -.05, .3, mul(wall, 1.08), 'fbt');
  for (let u = .2; u < L - .2; u += .7) box(B.stone, F, u, u + .35, 10.0, 10.9, -.25, -.0, wall, 'fltr');
  for (let u = .4; u < L - .2; u += 1.4) box(B.stone, F, u, u + .3, 9.5, 10.0, 0, .5, mul(wall, 1.0), 'fltrb');
  for (const o of [-1, 1]) { const lu = uc + o * 2.6; box(B.paint, F, lu - .02, lu + .02, 5.0, 5.3, .05, .09, [.1, .1, .1], 'f'); box(B.glow, F, lu - .1, lu + .1, 4.4, 5.0, .02, .22, [1.1, .75, .4], 'fltrb'); }
  C.signLights.push({ x: F.P(uc, 4.7, 1)[0], y: 4.7, z: F.P(uc, 4.7, 1)[2], color: '#ffa050', w: 1 });
}
