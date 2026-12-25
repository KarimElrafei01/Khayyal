// Roofs, party walls, and the corner mosque with its Mamluk minaret and dome.
import * as THREE from 'three';
import { SHOP_H, FLOOR_H, LOTS, heightOf } from './plan.js';
import { box, wbox, put, makeFrame, archPts, archRing, archFill, archApex, clamp, lerp, col, mul, jit, pick } from './buildings-core.js';
import { rngOf } from './buildings-tex.js';
import { T, wallRow, acTint, acL, dishL, tankL, hangLine } from './buildings-facade.js';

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

// ------------------------------------------------------------------ party walls
const NG = 12, ngrid = new Map();
for (const o of LOTS) for (let i = Math.floor(o.x0 / NG); i <= Math.floor(o.x1 / NG); i++) for (let j = Math.floor(o.z0 / NG); j <= Math.floor(o.z1 / NG); j++) { const k = i + ',' + j; (ngrid.get(k) || ngrid.set(k, []).get(k)).push(o); }
const nbrHeight = (x, z, self) => { for (const o of ngrid.get(Math.floor(x / NG) + ',' + Math.floor(z / NG)) || []) if (o !== self && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return o.pass ? 0 : heightOf(o); return 0; };
// what a side without a front looks like: how high the neighbour covers it and what it is made of (the far version reads this too)
export function sideInfo(l, face) {
  const ax = face[1], sg = face[0] === '+' ? 1 : -1, pos = ax === 'x' ? (sg > 0 ? l.x1 : l.x0) : (sg > 0 ? l.z1 : l.z0), a0 = ax === 'x' ? l.z0 : l.x0, a1 = ax === 'x' ? l.z1 : l.x1; let hmin = 1e9;
  for (let k = 0; k < 6; k++) { const q = lerp(a0 + .5, a1 - .5, k / 5); hmin = Math.min(hmin, ax === 'x' ? nbrHeight(pos + sg * .3, q, l) : nbrHeight(q, pos + sg * .3, l)); }
  const r = rngOf(l.seed * 31 + (ax === 'x' ? 1 : 3) + (sg > 0 ? 1 : 0)), style = l.style;
  const brick = style === 'redbrick' || style === 'brick' || r() < (style === 'infill' ? (l.zone === 'brick' ? .8 : l.zone === 'downtown' ? .25 : .06) : .45);
  return { ax, sg, pos, a0, a1, hmin, brick, r, tint: jit([1.05, .88, .75], r, .1) };
}
export function sideWalls(C, lc) {
  const { l } = lc, { B, I } = C, H = lc.H;
  for (const face of ['+x', '-x', '+z', '-z']) {
    if (l.faces.includes(face)) continue;
    const S = sideInfo(l, face), { ax, sg, pos, a0, a1, hmin, brick, r } = S;
    if (hmin >= H - .05) continue;
    const Bk = brick ? B.brick : lc.style === 'modern' ? B.concrete : lc.stoneSides ? B.stone : B.plaster;
    const c = brick ? S.tint : mul(lc.wall, .85);
    const n = ax === 'x' ? [sg, 0, 0] : [0, 0, sg];
    const F = makeFrame(l, face), len = a1 - a0;
    box(Bk, F, 0, len, hmin, H, -.25, 0, c, 'fkt'); // wall with an inner face, so the parapet is solid seen from the roof
    box(B.concrete, F, 0, len, H - .08, H + .01, -.3, .05, [.5, .48, .44], 'ft'); // coping
    // back and side walls: small windows, AC units, pipes. Fully exposed walls have them on every floor, upper strips a few
    const open = hmin < 1, step = 3.6, nn = Math.max(1, Math.floor(len / step));
    for (let f = 0; f < l.floors; f++) { const b = f === 0 ? 1.2 : SHOP_H + (f - 1) * FLOOR_H + .9, hh = f === 0 ? 1.2 : 1.3;
      if (b < hmin + .4) continue;
      for (let q = 0; q < nn; q++) { if (r() < (open ? .25 : .6)) continue; const u = (q + .5) * len / nn + (r() - .5) * .8, ww = .9 + r() * .4, k = .8 + r() * 2;
        if (u < ww / 2 + .2 || u > len - ww / 2 - .2) continue;
        const lit = r() < .22, c3 = lit ? [1 * (.7 + r() * .5), .58 * (.7 + r() * .5), .26] : [.03 * k, .04 * k, .05 * k];
        put(I.glass, F, u, b + hh / 2, .03, 0, ww, hh, 1, c3);
        const fr = [.4, .38, .35], hw = ww / 2;
        box(B.paint, F, u - hw, u + hw, b, b + .06, .03, .05, fr, 'f'); box(B.paint, F, u - hw, u + hw, b + hh - .06, b + hh, .03, .05, fr, 'f'); box(B.paint, F, u - hw, u - hw + .06, b, b + hh, .03, .05, fr, 'f'); box(B.paint, F, u + hw - .06, u + hw, b, b + hh, .03, .05, fr, 'f');
        box(B.concrete, F, u - hw - .1, u + hw + .1, b - .08, b, 0, .09, [.55, .52, .47], 'ftlr');
        if (r() < .25 && u + ww + .5 < len) put(acL(C, 2), F, u + ww, b + .3, .18, 0, 1, 1, 1, acTint(r));
        if (r() < .35) B.decal.quad(F.P(u - hw, b - 1.3, .02), F.P(u + hw, b - 1.3, .02), F.P(u + hw, b, .02), F.P(u - hw, b, .02), n, [.5, .5, .5], [0, 0, 1, 0, 1, 1, 0, 1]);
      } }
    if (r() < .6) { const u = .4 + r() * (len - .8), pc = [.09, .085, .08]; box(B.paint, F, u - .05, u + .05, hmin, H + .1, .02, .1, pc, 'flr'); }
  }
}

// ------------------------------------------------------------------ roofs: flat walkable deck, parapet, stair hut, tanks, dishes, washing and the clutter of each quarter
// the layout is decided apart from the drawing, so colliders and the far version know it before the lot is built
const keepOut = new Map();
export const setKeepOut = (l, rects) => { if (rects.length) keepOut.set(l, rects); else keepOut.delete(l); };
export function roofPlan(l) {
  const r = rngOf(l.seed * 13 + 5), W = l.x1 - l.x0, D = l.z1 - l.z0, P = { r, hut: null, tanks: [], cells: [] };
  const m = f => l.faces.includes(f) ? 1.7 : .7, x0 = l.x0 + m('-x'), x1 = l.x1 - m('+x'), z0 = l.z0 + m('-z'), z1 = l.z1 - m('+z');
  if (x1 - x0 < 2.4 || z1 - z0 < 2.4) return P;
  // cells of about 3 m over the free part of the roof: each gets at most one thing, so nothing overlaps
  const nx = Math.max(1, Math.floor((x1 - x0) / 2.9)), nz = Math.max(1, Math.floor((z1 - z0) / 2.9)), cw = (x1 - x0) / nx, cd = (z1 - z0) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) P.cells.push({ x: x0 + (i + .5) * cw, z: z0 + (j + .5) * cd, w: cw, d: cd, k: r() });
  const no = keepOut.get(l); if (no) P.cells = P.cells.filter(c => !no.some(b => c.x + c.w / 2 > b.x0 && c.x - c.w / 2 < b.x1 && c.z + c.d / 2 > b.z0 && c.z - c.d / 2 < b.z1));
  P.cells.sort((a, b) => a.k - b.k);
  if (P.cells.length > 1 && r() < .9) { // the stair hut sits away from the fronts
    const edge = c => Math.min(...['+x', '-x', '+z', '-z'].map(f => !l.faces.includes(f) ? 99 : f === '+x' ? l.x1 - c.x : f === '-x' ? c.x - l.x0 : f === '+z' ? l.z1 - c.z : c.z - l.z0));
    let bi = 0; for (let i = 1; i < P.cells.length; i++) if (edge(P.cells[i]) > edge(P.cells[bi]) + .1) bi = i;
    const c = P.cells.splice(bi, 1)[0], w = Math.min(c.w - .3, 2.3 + r() * .8), d = Math.min(c.d - .3, 2.2 + r() * .7);
    P.hut = { x: c.x, z: c.z, w, d, h: 2.45 + r() * .25, brick: l.zone === 'brick' ? r() < .7 : r() < .3, door: r() < .5 ? '+z' : '-x', col: jit([.64, .6, .54], r, .08) };
  }
  const nt = Math.min(P.cells.length, l.zone === 'old' ? (r() < .5 ? 1 : 0) : 1 + Math.floor(r() * 3));
  for (let i = 0; i < nt; i++) { const c = P.cells.shift(); P.tanks.push({ x: c.x + (r() - .5) * .5, z: c.z + (r() - .5) * .5, s: .95 + r() * .45, stand: r() < .5 ? .35 : .9 + r() * .5, col: pick(r, [[.04, .04, .05], [.05, .05, .06], [.06, .12, .24], [.32, .32, .31], [.55, .53, .47]]) }); }
  return P;
}
const RUG = [[.36, .1, .08], [.1, .16, .3], [.4, .3, .12], [.14, .26, .2], [.44, .4, .34]];
const POT = [[.85, .9, .82], [.7, .85, .6], [1, .95, .85]];
export function roof(C, lc) {
  const { l } = lc, { B, I } = C, TOP = lc.TOP, H = lc.H, deckY = TOP + .05, P = lc.plan || roofPlan(l), r = P.r, zone = l.zone;
  const deck = zone === 'old' ? [.5, .4, .28] : zone === 'brick' ? [.36, .33, .29] : zone === 'nile' ? [.45, .4, .34] : [.38, .35, .31];
  B.concrete.quad([l.x0, deckY, l.z0], [l.x1, deckY, l.z0], [l.x1, deckY, l.z1], [l.x0, deckY, l.z1], [0, 1, 0], mul(deck, .85 + r() * .3));
  // screed patches, bitumen runs, a tiled corner
  const flat = (B1, x0, x1, z0, z1, y, c) => B1.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], c);
  const W = l.x1 - l.x0, D = l.z1 - l.z0;
  for (let k = 0; k < 5; k++) { const w = 1 + r() * W * .4, d = 1 + r() * D * .4, x = l.x0 + .4 + r() * Math.max(0, W - w - .8), z = l.z0 + .4 + r() * Math.max(0, D - d - .8); flat(k % 2 ? B.concrete : B.plaster, x, Math.min(l.x1 - .3, x + w), z, Math.min(l.z1 - .3, z + d), deckY + .006 + k * .002, mul(deck, .55 + r() * .85)); }
  for (let k = 0; k < 3; k++) { const x = l.x0 + .5 + r() * Math.max(0, W - 1); flat(B.paint, x, x + .12, l.z0 + .3, l.z1 - .3 - r() * D * .5, deckY + .018, [.045, .042, .04]); }
  // parapet: the fronts already have their outer face from the facade, so give them an inner face and a coping
  const pc = mul(lc.wall, .85), t = .28, pm = lc.style === 'brick' || lc.style === 'redbrick' || lc.style === 'infill' && zone === 'brick' ? B.brick : lc.style === 'old' || lc.stoneSides ? B.stone : B.plaster, rail = pm === B.brick ? jit([1.05, .88, .75], r, .08) : pc;
  for (const f of l.faces) { const F = makeFrame(l, f), L = F.L; box(pm, F, 0, L, deckY, H - .04, -.55, -.5, rail, 'kt'); box(B.concrete, F, 0, L, H - .07, H, -.55, -.2, [.52, .5, .45], 'ftk'); }
  if (!l.faces.length) void t;
  const metal = [.1, .09, .085];
  const post = (x, z, h, w = .03) => wbox(B.paint, x - w, x + w, deckY, deckY + h, z - w, z + w, metal, 'fklr');
  // everything bulky on a deck is solid (washing, wires and thin poles stay free). C.solid is only set in the dry run that
  // buildings.js makes at load, so the collider list is complete before anything is built; top = height above the deck
  // cut into strips under .8 m wide: cables/world.js hangs anchors and zip perches on wider boxes, and he would zip onto a tank
  // instead of out of a boxed-in roof. The stair hut alone stays whole (whole = true).
  const solid = (x, z, hw, hd, top, whole = false) => { const n = whole ? 1 : Math.ceil(hw * 2 / .79), w = hw * 2 / n; for (let i = 0; i < n; i++) C.solid?.(x - hw + i * w, x - hw + (i + 1) * w, deckY, deckY + top, z - hd, z + hd); };
  // stair hut
  const h = P.hut;
  if (h) {
    const m = h.brick ? B.brick : B.plaster, cc = h.brick ? jit([1.05, .86, .72], r, .06) : h.col, x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, z0 = h.z - h.d / 2, z1 = h.z + h.d / 2, y1 = deckY + h.h;
    wbox(m, x0, x1, deckY, y1, z0, z1, cc, 'fklr');
    wbox(B.concrete, x0 - .14, x1 + .14, y1, y1 + .14, z0 - .14, z1 + .14, [.46, .44, .4], 'fkltrb');
    solid(h.x, h.z, h.w / 2, h.d / 2, h.h + .14, true);
    const F = makeFrame({ x0, x1, z0, z1 }, h.door), u = F.L / 2;
    box(B.wood, F, u - .48, u + .48, deckY, deckY + 2.05, 0, .04, jit(pick(r, [[.3, .2, .12], [.16, .3, .22], [.14, .22, .34]]), r, .1), 'f'); box(B.paint, F, u - .56, u + .56, deckY + 2.05, deckY + 2.14, 0, .07, metal, 'fb');
    box(B.paint, F, u + .26, u + .34, deckY + 1.0, deckY + 1.08, .04, .09, [.6, .5, .25], 'ft');
    const bk = h.door === '+z' ? '-z' : '+x', Fb = makeFrame({ x0, x1, z0, z1 }, bk); put(I.glass, Fb, Fb.L / 2, deckY + 1.7, .02, 0, .6, .45, 1, r() < .35 ? [.9, .55, .24] : [.05, .06, .08]);
    if (r() < .6) put(dishL(C, 1), F, .35, y1 + .5, -.4, -F.ry + 2.4 + r() * .4, 1.2, 1.2, 1.2, [.8, .8, .76]);
    for (let k = 0; k < 2; k++) if (r() < .5) post(x0 + .2 + r() * (h.w - .4), z0 + .2 + r() * (h.d - .4), h.h + 1 + r() * 2.4, .018);
  }
  // water tanks on brick piers or steel stands, piped down
  for (const k of P.tanks) {
    const R = .5 * k.s, top = deckY + k.stand;
    if (k.stand < .5) wbox(B.concrete, k.x - R, k.x + R, deckY, top, k.z - R, k.z + R, [.42, .4, .37], 'fkltr');
    else { for (const dx of [-1, 1]) for (const dz of [-1, 1]) post(k.x + dx * R * .75, k.z + dz * R * .75, k.stand, .035); wbox(B.metal, k.x - R, k.x + R, top - .06, top, k.z - R, k.z + R, metal, 'fkltrb'); }
    solid(k.x, k.z, R * .9, R * .9, k.stand + 1.1 * k.s); // stand and round tank in one
    tankL(C, 1).push(k.x, top + .55 * k.s, k.z, r() * 3, k.s, k.s * 1.1, k.s, k.col);
    wbox(B.paint, k.x + R, k.x + R + .05, deckY, top + .2, k.z, k.z + .05, [.35, .34, .32], 'fkr'); wbox(B.paint, k.x + R, k.x + R + 1.2 + r(), deckY + .03, deckY + .09, k.z, k.z + .06, [.3, .29, .27], 'fkt');
  }
  // one thing per remaining cell, by quarter
  const table = zone === 'brick' ? ['dishes', 'wash', 'pigeon', 'rebar', 'junk', 'wash', 'dishes', 'none', 'junk', 'ac']
    : zone === 'old' ? ['wash', 'pergola', 'junk', 'pots', 'rug', 'dishes', 'none', 'dome', 'pigeon', 'rug']
      : zone === 'nile' ? ['pergola', 'pots', 'ac', 'dishes', 'pots', 'none', 'wash', 'skylight', 'pergola', 'ac']
        : ['dishes', 'ac', 'wash', 'skylight', 'junk', 'dishes', 'pots', 'ac', 'none', 'pergola'];
  let n = 0;
  for (const c of P.cells) {
    if (n >= 8) break; const kind = table[Math.floor(r() * table.length)]; if (kind === 'none') continue; n++;
    const x = c.x, z = c.z, hw = Math.min(1.25, c.w / 2 - .2), hd = Math.min(1.25, c.d / 2 - .2);
    if (kind === 'dishes') { const m = 2 + Math.floor(r() * 4), ry = 2.5 + r() * .5; for (let k = 0; k < m; k++) { const px = x + (r() - .5) * hw * 2, pz = z + (r() - .5) * hd * 2, ph = .5 + r() * 1.1, s = 1.1 + r() * 1; post(px, pz, ph); const a = ry + (r() - .5) * .25; solid(px + Math.sin(a) * .2 * s, pz + Math.cos(a) * .2 * s, .39, .34 * s, ph + .15 + .57 * s); dishL(C, 1).push(px, deckY + ph + .15, pz, a, s, s, s, pick(r, [[.82, .82, .78], [.66, .65, .6], [.85, .82, .7], [.4, .4, .4]])); } }
    else if (kind === 'ac') { const m = 1 + Math.floor(r() * 3); for (let k = 0; k < m; k++) { const pz = z - hd + (k + .5) * 2 * hd / m; wbox(B.metal, x - .5, x + .5, deckY, deckY + .12, pz - .2, pz + .2, metal, 'fkltr'); solid(x, pz, .39, .22, .82); acL(C, 2).push(x, deckY + .14, pz, 0, 1.1, 1, 1.1, acTint(r)); wbox(B.paint, x + .4, x + 1.1, deckY + .02, deckY + .07, pz, pz + .05, [.08, .08, .08], 'fkt'); } }
    else if (kind === 'wash') { const alongX = r() < .5, len = 2 * (alongX ? hw : hd), rows = r() < .5 ? 2 : 1;
      for (let k = 0; k < rows; k++) { const off = rows > 1 ? (k - .5) * 1.0 : 0, F = alongX ? makeFrame({ x0: x - hw, x1: x + hw, z0: z + off - .3, z1: z + off - .3 }, '+z') : makeFrame({ x0: x + off - .3, x1: x + off - .3, z0: z - hd, z1: z + hd }, '+x');
        for (const u of [.04, len - .04]) { box(B.paint, F, u - .025, u + .025, deckY, deckY + 1.95, .27, .32, metal, 'fklr'); box(B.paint, F, u - .025, u + .025, deckY + 1.9, deckY + 1.95, 0, .32, metal, 'ft'); }
        const F2 = { ...F, P: (u, v, d) => F.P(u, v, d + .0) }; hangLine(C, F2, r, .06, len - .06, deckY + 1.9, .3); } }
    else if (kind === 'pigeon') { const s = Math.min(.8, hw), cc = jit(pick(r, [[.34, .2, .1], [.1, .28, .34], [.42, .3, .12], [.44, .42, .38]]), r, .1), y0 = deckY + 1.6 + r() * .6, y1 = y0 + 1.3 + r() * .5;
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) { wbox(B.wood, x + dx * s - .05, x + dx * s + .05, deckY, y0, z + dz * s - .05, z + dz * s + .05, mul(cc, .6), 'fklr'); }
      solid(x, z, s + .15, s + .15, y1 + .08 - deckY);
      wbox(B.wood, x - s - .15, x + s + .15, y0, y0 + .08, z - s - .15, z + s + .15, mul(cc, .8), 'fkltrb'); wbox(B.wood, x - s, x + s, y0 + .08, y1, z - s, z + s, cc, 'fklr');
      for (let a = -3; a <= 3; a++) { const px = x + a * s / 3.4; wbox(B.paint, px - .02, px + .02, y0 + .5, y1 - .1, z + s, z + s + .02, [.02, .02, .02], 'f'); wbox(B.paint, px - .02, px + .02, y0 + .5, y1 - .1, z - s - .02, z - s, [.02, .02, .02], 'k'); }
      wbox(B.wood, x - s - .2, x + s + .2, y1, y1 + .08, z - s - .2, z + s + .2, mul(cc, .55), 'fkltrb'); post(x, z, y1 - deckY + 1.4, .02); wbox(B.paint, x, x + .5, y1 + 1.1, y1 + 1.35, z, z + .02, [.5, .08, .06], 'fk'); }
    else if (kind === 'rebar') { for (let a = 0; a < 2; a++) { const px = x + (a - .5) * hw * 1.6; const hh = .7 + r() * .8; solid(px, z, .2, .2, hh); wbox(B.concrete, px - .2, px + .2, deckY, deckY + hh, z - .2, z + .2, [.56, .54, .5], 'fkltr'); for (const d of [-.1, .1]) for (const e of [-.1, .1]) post(px + d, z + e, 1.6 + r() * .9, .011); }
      const bh = .35 + r() * .5; solid(x - .4, z + hd - .3, .5, .2, bh); wbox(B.brick, x - .9, x + .1, deckY, deckY + bh, z + hd - .5, z + hd - .1, jit([1.05, .85, .7], r, .1), 'fkltr'); }
    else if (kind === 'junk') { for (let k = 0; k < 5 + r() * 4; k++) { const px = x + (r() - .5) * hw * 1.8, pz = z + (r() - .5) * hd * 1.8, w = .2 + r() * .5, q = r(); if (q < .5) { const jh = .1 + r() * .5; if (w > .45) solid(px, pz, w / 2, w / 3, jh); wbox(B.wood, px - w / 2, px + w / 2, deckY, deckY + jh, pz - w / 3, pz + w / 3, jit(pick(r, [[.4, .28, .16], [.26, .18, .11], [.46, .38, .26]]), r, .2), 'fkltr'); } else if (q < .7) { const jh = .25 + r() * .3; if (w > .45) solid(px, pz, w / 2, w / 2, jh); wbox(B.paint, px - w / 2, px + w / 2, deckY, deckY + jh, pz - w / 2, pz + w / 2, jit(pick(r, [[.08, .18, .4], [.4, .08, .06], [.1, .3, .16], [.5, .48, .44]]), r, .2), 'fkltr'); } else wbox(B.wood, px - .9, px + .9, deckY + .01 + k * .012, deckY + .06 + k * .012, pz - .06, pz + .06, [.34, .24, .14], 'fkltr'); } }
    else if (kind === 'pots') { for (let k = 0; k < 4 + r() * 5; k++) { const s = .4 + r() * .45; put(I.plant, { P: (u, v, d) => [u, v, d], ry: 0 }, x + (r() - .5) * hw * 2, deckY, z + (r() - .5) * hd * 2, r() * 6, s, s * (.8 + r() * .7), s, jit(pick(r, POT), r, .1)); } solid(x, z, .5, .25, .46); wbox(B.wood, x - .5, x + .5, deckY + .4, deckY + .46, z - .25, z + .25, [.3, .2, .1], 'fkltrb'); for (const dx of [-.45, .42]) wbox(B.wood, x + dx, x + dx + .04, deckY, deckY + .4, z - .2, z + .2, [.24, .16, .09], 'fklr'); }
    else if (kind === 'pergola') { const wc = jit(pick(r, [[.34, .22, .12], [.42, .3, .18], [.6, .57, .5]]), r, .08), y1 = deckY + 2.2;
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) wbox(B.wood, x + dx * hw - .05, x + dx * hw + .05, deckY, y1, z + dz * hd - .05, z + dz * hd + .05, wc, 'fklr');
      for (let k = 0; k <= 6; k++) { const px = x - hw + k * hw / 3; wbox(B.wood, px - .04, px + .04, y1, y1 + .09, z - hd - .15, z + hd + .15, wc, 'fkltrb'); }
      if (r() < .5) { const cloth = pick(r, RUG); B.awning.quad([x - hw, y1 + .1, z - hd], [x + hw, y1 + .1, z - hd], [x + hw, y1 + .1, z + hd * .3], [x - hw, y1 + .1, z + hd * .3], [0, 1, 0], [.9, .9, .9], [0, .1, 2, .1, 2, .13, 0, .13]); void cloth; }
      solid(x, z - hd * .47, hw * .6, hd * .23, .45); wbox(B.wood, x - hw * .6, x + hw * .6, deckY + .35, deckY + .45, z - hd * .7, z - hd * .25, mul(wc, .8), 'fkltrb'); put(I.sheet, { P: (u, v, d) => [u, v, d], ry: 0 }, x, deckY + .9, z - hd * .7, 0, hw, .45, 1, jit(pick(r, RUG), r, .1)); }
    else if (kind === 'rug') { flat(B.paint, x - hw, x + hw, z - hd * .7, z + hd * .7, deckY + .03, jit(pick(r, RUG), r, .1)); flat(B.paint, x - hw * .7, x + hw * .7, z - hd * .45, z + hd * .45, deckY + .035, jit(pick(r, RUG), r, .1)); for (let k = 0; k < 3; k++) wbox(B.paint, x - hw + k * .6, x - hw + .5 + k * .6, deckY, deckY + .22, z + hd * .75, z + hd * .75 + .25, jit(pick(r, RUG), r, .2), 'fkltr'); }
    else if (kind === 'skylight') { // a low kerb under a pitched roof of glass, with its timber frame and ridge
      const a = hw * .8, b = hd * .6, y = deckY + .3, top = y + .42, wc = jit([.62, .6, .55], r, .08), kc = [.5, .47, .42];
      solid(x, z, a + .05, b + .05, .55);
      wbox(B.concrete, x - a, x + a, deckY, y, z - b, z + b, kc, 'fklr'); wbox(B.wood, x - a - .05, x + a + .05, y, y + .06, z - b - .05, z + b + .05, wc, 'fkltr'); wbox(B.wood, x - a, x + a, top - .03, top + .05, z - .04, z + .04, wc, 'fkltrb');
      for (const s of [-1, 1]) { const zz = z + s * b, len = Math.hypot(b, .36), n = [0, b / len, s * .36 / len], at = (px, t, lift) => [px, y + .06 + t * .36 + n[1] * lift, zz - s * b * t + n[2] * lift];
        const pane = (m, x0, x1, t0, t1, lift, c) => s > 0 ? m.quad(at(x0, t0, lift), at(x1, t0, lift), at(x1, t1, lift), at(x0, t1, lift), n, c) : m.quad(at(x1, t0, lift), at(x0, t0, lift), at(x0, t1, lift), at(x1, t1, lift), n, c);
        const m = Math.max(2, Math.round(a * 2 / .5)); for (let k = 0; k < m; k++) pane(B.glow, x - a + k * 2 * a / m, x - a + (k + 1) * 2 * a / m, 0, 1, 0, r() < .15 ? [.42, .3, .16] : jit([.09, .13, .16], r, .15));
        for (let k = 0; k <= m; k++) { const px = x - a + k * 2 * a / m; pane(B.wood, px - .025, px + .025, 0, 1, .018, wc); }
        pane(B.wood, x - a, x + a, .48, .53, .014, wc); }
      for (const s of [-1, 1]) { const px = x + s * a, p0 = [px, y + .06, z + s * b], p1 = [px, y + .06, z - s * b], p2 = [px, top, z]; B.wood.quad(p0, p1, p2, p2, [s, 0, 0], wc); } }
    else if (kind === 'dome') { const R = Math.min(1.2, Math.min(hw, hd)), cc = [.78, .68, .5]; wbox(B.stone, x - R - .15, x + R + .15, deckY, deckY + .4, z - R - .15, z + R + .15, cc, 'fkltr'); const prof = []; for (let k = 0; k <= 4; k++) { const a = k / 4 * Math.PI / 2; prof.push([Math.max(.02, R * Math.cos(a)), R * .95 * Math.sin(a)]); } lathe(B.stone, x, deckY + .4, z, prof, 24, cc, .96); solid(x, z, R + .15, R + .15, .4); solid(x, z, R * .72, R * .72, .4 + R * .68); solid(x, z, R * .35, R * .35, .4 + R * .93); post(x, z, R + 1.0, .02); }
  }
  // loose things: antennas, a vent, cables across the deck
  const free = () => [l.x0 + .8 + r() * Math.max(.1, W - 1.6), l.z0 + .8 + r() * Math.max(.1, D - 1.6)];
  for (let k = 0; !keepOut.has(l) && k < 2 + r() * 3; k++) { const [x, z] = free(), hh = 1.6 + r() * 2.6; post(x, z, hh, .014); for (let j = 0; j < 3; j++) wbox(B.paint, x - .3 + j * .06, x + .3 - j * .06, deckY + hh - .1 - j * .2, deckY + hh - .08 - j * .2, z - .008, z + .008, metal, 'fk'); }
  for (let k = 0; k < 2; k++) if (r() < .7) { const [x, z] = free(); C.I.vent.push(x, deckY, z, 0, 1, 1, 1, [.3, .3, .3]); /* cowled vent, round when close */ }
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
