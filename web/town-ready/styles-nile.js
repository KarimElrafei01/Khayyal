// Nile side: 1920s villas behind garden walls, and apartment / hotel towers with rows of deep balconies.
import { SHOP_H, FLOOR_H, heightOf } from './plan.js';
import { makeFrame, box, wbox, slope, put, col, mul, jit, pick, archRing, archFill } from './buildings-core.js';
import { wallRow, windowUnit, groundFloor, sootBand, T, dishL, acL, acTint } from './buildings-facade.js';
import { balcony, hash, bake, bakeAt, rect, boxOf, spandrel, soffit, merlons, UVQ } from './styles-kit.js';

// ================================================================= VILLA
const VILLA_WALLS = ['#e8d3a2', '#e3b98f', '#d9d6c6', '#ead9b8', '#c9d2c4', '#dfa98a'].map(col), STONE = col('#e6dcc4'), TILE = col('#a9502f');
const FACES = ['+x', '-x', '+z', '-z'];
const villaPlan = l => { // the same numbers for drawing and for the colliders
  const inset = f => l.faces.includes(f) ? 3.2 : .5, h = rect(l.x0 + inset('-x'), l.x1 - inset('+x'), l.z0 + inset('-z'), l.z1 - inset('+z'));
  const floors = Math.min(3, l.floors), y = [0, 4.0]; for (let k = 1; k < floors; k++) y.push(4.0 + k * 3.4);
  const F = makeFrame(h, l.faces[0]), depth = 2.4, pw = Math.min(6.4, F.L - 2.4);
  const tower = hash(l.seed, 3) < .45, tile = !tower && hash(l.seed, 4) < .5;
  return { h, floors, y, top: y[floors], F, depth, pw, tower, tile };
};
const LEAF = [[.055, .1, .025], [.09, .14, .035], [.13, .17, .045], [.04, .075, .025]], BLOOM = [[.55, .04, .1], [.6, .2, .02], [.45, .06, .3]];
const both = (B, a, b, c, c1) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const L = Math.hypot(...n) || 1; n = n.map(v => v / L); if (n[1] < 0) n = n.map(v => -v); B.tri(a, b, c, n, c1); B.tri(a, b, c, n.map(v => -v), c1); };
// a bush: a shell of small leaf blades round a centre, radius s
function greenery(C, r, x, z, s, bloom) {
  const n = Math.round(16 + s * 12), base = pick(r, LEAF);
  for (let k = 0; k < n; k++) { const a = r() * Math.PI * 2, h = r(), R = s * (.45 + r() * .3) * Math.sqrt(1 - h * h * .7), p = [x + Math.cos(a) * R, .15 + h * s * 1.15, z + Math.sin(a) * R], w = .13 + r() * .1, b = r() * 6, c = bloom && r() < .14 ? bloom : mul(base, .7 + h * .8 + r() * .25);
    both(C.B.paint, [p[0] - Math.cos(b) * w, p[1] - w * .5, p[2] - Math.sin(b) * w], [p[0] + Math.cos(b) * w, p[1], p[2] + Math.sin(b) * w], [p[0] + Math.cos(a) * w, p[1] + w * 1.5, p[2] + Math.sin(a) * w], c); }
}
function palm(C, r, x, z, h) {
  const { B } = C;
  for (let k = 0, y = 0; y < h; k++, y += .45) { const w = .19 - y / h * .06 + (k % 2) * .035; wbox(B.wood, x - w, x + w, y, y + .45, z - w, z + w, jit([.42, .31, .2], r, .1), 'fklr'); }
  for (let f = 0; f < 11; f++) { // arching fronds: a midrib with leaflets
    const a = f / 11 * Math.PI * 2 + r() * .4, ca = Math.cos(a), sa = Math.sin(a), len = 2.2 + r() * .7, lift = .5 + (f % 3) * .45, c = mul(pick(r, LEAF), 1.1 + r() * .3);
    const at = t => [x + ca * len * t, h + lift * Math.sin(t * Math.PI * .75) - t * t * .9, z + sa * len * t];
    for (let k = 0; k < 9; k++) { const t = k / 9, p = at(t), q = at(t + 1 / 9), w = .62 * Math.sin(Math.PI * (t * .85 + .12));
      for (const s of [-1, 1]) both(B.paint, p, q, [q[0] - sa * s * w + ca * .12, q[1] - w * .45, q[2] + ca * s * w + sa * .12], mul(c, s > 0 ? 1 : .82)); }
  }
  wbox(B.wood, x - .24, x + .24, h - .35, h + .15, z - .24, z + .24, [.3, .18, .07], 'fkltr');
}
function villaWindow(C, lc, F, uc, v0, w, h, o = {}) {
  const { B } = C, op = { u0: uc - w / 2, u1: uc + w / 2, v0, v1: v0 + h };
  windowUnit(C, lc, F, { ...op, tier: 2, hi: true, frame: [.85, .83, .77], gd: -.26, transom: true, shutP: o.shutP ?? .7, shutCol: lc.shutCol, surround: false, sill: o.sill !== false, sillCol: STONE, stain: true, ac: .06 });
  box(B.plaster, F, op.u0 - .16, op.u0, v0, op.v1, 0, .07, STONE, 'flr'); box(B.plaster, F, op.u1, op.u1 + .16, v0, op.v1, 0, .07, STONE, 'flr');
  if (o.arch) { archFill(B.paint, F, uc, op.v1, w / 2, .012, [.03, .035, .045], false, 8); archRing(B.plaster, F, uc, op.v1, w / 2, .18, 0, .12, k => k === 3 || k === 4 ? mul(STONE, 1.1) : STONE, false, 8); box(B.plaster, F, op.u0, op.u1, op.v1 - .05, op.v1 + .04, 0, .06, STONE, 'ft'); }
  else { box(B.plaster, F, op.u0 - .2, op.u1 + .2, op.v1, op.v1 + .2, 0, .14, STONE, 'fltrb'); box(B.plaster, F, uc - .12, uc + .12, op.v1 + .2, op.v1 + .42, 0, .1, STONE, 'fltr'); }
  return op;
}
function villaFacade(C, lc, F, P, main) {
  const { r } = lc, { B } = C, L = F.L, wall = lc.wall, { y, floors, pw, depth } = P;
  const front = F.face === lc.l.faces[0], uc = L / 2, side = front ? (L - pw) / 2 : L;
  for (let k = 0; k < floors; k++) {
    const b = y[k], e = y[k + 1], ops = [], list = [];
    const put1 = (a, z) => { const n = Math.max(1, Math.round((z - a) / 2.6)); for (let i = 0; i < n; i++) list.push(a + (i + .5) * (z - a) / n); };
    if (front) { put1(.3, side); put1(side + pw, L - .3); for (const o of [-1, 0, 1]) list.push(uc + o * pw * .3); } else put1(.4, L - .4);
    list.sort((a, b2) => a - b2);
    for (const u of list) { const door = front && k === 0 && Math.abs(u - uc) < .1, french = front && k > 0 && Math.abs(u - uc) < pw / 2; const w = door ? 1.6 : french ? 1.15 : 1.05, v0 = door ? b + .6 : french ? b + .12 : b + (k === 0 ? 1.55 : .85), h = door ? 2.55 : french ? 2.5 : k === 0 ? 1.75 : 1.8; ops.push({ u0: u - w / 2, u1: u + w / 2, v0, v1: v0 + h, door, u, french }); }
    wallRow(B.plaster, F, b, e, ops, wall, T);
    for (const o of ops) {
      if (o.door) { box(B.wood, F, o.u0, o.u1, o.v0, o.v1, -.32, -.26, mul(col('#4a3220'), 1.1), 'f'); box(B.paint, F, o.u - .02, o.u + .02, o.v0, o.v1, -.27, -.24, [.02, .02, .02], 'f');
        for (const s of [-1, 1]) B.glow.quad(F.P(o.u + s * .42 - .22, o.v0 + 1.1, -.25), F.P(o.u + s * .42 + .22, o.v0 + 1.1, -.25), F.P(o.u + s * .42 + .22, o.v1 - .2, -.25), F.P(o.u + s * .42 - .22, o.v1 - .2, -.25), F.N, [.75, .55, .3], UVQ);
        archFill(B.glow, F, o.u, o.v1, .8, .012, [.8, .58, .3], false, 8); archRing(B.plaster, F, o.u, o.v1, .8, .24, 0, .16, STONE, false, 8);
        for (const s of [-1, 1]) box(B.plaster, F, o.u + s * .8 - (s < 0 ? .24 : 0), o.u + s * .8 + (s > 0 ? .24 : 0), .6, o.v1, 0, .16, STONE, 'flr');
        for (let s = 0; s < 4; s++) box(B.plaster, F, o.u - 1.4 + s * .08, o.u + 1.4 - s * .08, 0, .15 * (s + 1), 0, 1.7 - s * .3, mul(STONE, .92), 'fltr'); }
      else villaWindow(C, lc, F, o.u, o.v0, o.u1 - o.u0, o.v1 - o.v0, { arch: main && k === 0, sill: !o.french, shutP: o.french ? 0 : .7 });
    }
    if (k > 0) box(B.plaster, F, -.1, L + .1, b - .12, b + .1, 0, .13, STONE, 'ftb');
  }
  // rusticated base, quoins, cornice
  box(B.plaster, F, -.05, L + .05, 0, .6, -.02, .07, mul(STONE, .7), 'ftlr');
  for (let v = .6, k = 0; main && v < P.top - .5; v += .42, k++) { const w = k % 2 ? .62 : .42; box(B.plaster, F, -.04, w, v, v + .36, 0, .08, STONE, 'fltrb'); box(B.plaster, F, L - w, L + .04, v, v + .36, 0, .08, STONE, 'fltrb'); }
  const t = P.top; box(B.plaster, F, -.2, L + .2, t - .18, t + .02, -.05, .25, STONE, 'fbt'); box(B.plaster, F, -.34, L + .34, t + .02, t + .2, -.05, .45, mul(STONE, 1.04), 'fbtlr');
  for (let u = .4; main && u < L - .2; u += .65) box(B.plaster, F, u - .09, u + .09, t - .42, t - .18, 0, .2, STONE, 'fblr');
  sootBand(B, F, 0, L, t - 1.3, t - .4, .8);
}
function porch(C, lc, P) { // columns carrying a walkable terrace in front of the main face
  const { B } = C, F = P.F, { pw, depth, y } = P, uc = F.L / 2, ua = uc - pw / 2, ub = uc + pw / 2, v = y[1];
  for (const u of [ua + .25, uc - 1.25, uc + 1.25, ub - .25]) bakeAt(C, 'column-lo', F, u, .1, depth - .3, .34, (v - .42) / 6, .34);
  box(B.plaster, F, ua - .1, ub + .1, v - .36, v - .12, 0, depth + .1, STONE, 'fltrb'); box(B.plaster, F, ua - .22, ub + .22, v - .12, v + .02, 0, depth + .22, mul(STONE, 1.05), 'fltrb');
  box(B.plaster, F, ua, ub, 0, .18, 0, depth, mul(STONE, .8), 'fltr');
  balcony(C, F, uc, v + .12, pw, depth, { kind: 'baluster', color: STONE, slab: STONE, slabBucket: 'plaster', postBucket: 'plaster', th: .12, h: .95 });
  for (let k = 0; k < 5; k++) put(C.I.plant, F, ua + .5 + k * (pw - 1) / 4, v + .12, depth - .55, lc.r() * 6, .42, .42, .42, [.9, .95, .85]);
}
function gardenWall(C, lc, F, gate) { // stone plinth, iron railing and piers on the lot edge; a gate in the main face
  const { r } = lc, { B } = C, L = F.L, iron = [.045, .06, .05], gu = L / 2, gw = gate ? 2.4 : 0;
  const runs = gate ? [[0, gu - gw / 2 - .25], [gu + gw / 2 + .25, L]] : [[0, L]];
  for (const [a, b] of runs) {
    box(B.stone, F, a, b, 0, .95, -.34, 0, mul(STONE, .82), 'fktlr'); box(B.stone, F, a, b, .95, 1.07, -.4, .05, STONE, 'fktlr');
    const n = Math.max(1, Math.round((b - a) / 2.8)), s = (b - a) / n;
    for (let i = 0; i <= n; i++) { const u = Math.min(b - .24, Math.max(a + .24, a + i * s)); box(B.stone, F, u - .24, u + .24, 0, 2.2, -.42, .06, STONE, 'fklr'); box(B.stone, F, u - .3, u + .3, 2.2, 2.34, -.48, .12, mul(STONE, 1.06), 'fklrt'); box(B.stone, F, u - .14, u + .14, 2.34, 2.56, -.32, -.04, STONE, 'fklrt'); }
    for (let u = a + .5; u < b - .4; u += .19) box(B.metal, F, u - .013, u + .013, 1.07, 2.0 + ((u * 5 | 0) % 2) * .05, -.19, -.16, iron, 'fk');
    for (const v of [1.2, 1.85]) box(B.metal, F, a + .4, b - .4, v, v + .045, -.2, -.15, iron, 'fktb');
  }
  if (gate) { for (const s of [-1, 1]) { const u = gu + s * (gw / 2 + .25); box(B.stone, F, u - .3, u + .3, 0, 2.9, -.5, .12, STONE, 'fklr'); box(B.stone, F, u - .38, u + .38, 2.9, 3.08, -.58, .2, mul(STONE, 1.06), 'fklrtb'); box(B.glow, F, u - .13, u + .13, 3.08, 3.42, -.32, -.06, [1.2, .85, .45], 'fklrt'); box(B.metal, F, u - .2, u + .2, 3.42, 3.52, -.39, .01, iron, 'fklrt'); }
    // one leaf closed, one open into the garden
    for (let k = 0; k <= 7; k++) { const u = gu - gw / 2 + k * gw / 16, v = 1.9 + Math.sin(k / 8 * Math.PI / 2) * .5; box(B.metal, F, u - .016, u + .016, .06, v, -.2, -.16, iron, 'fk'); box(B.metal, F, gu + gw / 2 - .05, gu + gw / 2 - .01, .06, v, -.2 - k * .15, -.17 - k * .15, iron, 'lr'); }
    for (const v of [.18, 1.0, 1.8]) { box(B.metal, F, gu - gw / 2, gu, v, v + .06, -.21, -.15, iron, 'fktb'); box(B.metal, F, gu + gw / 2 - .06, gu + gw / 2, v, v + .06, -1.25, -.2, iron, 'lrt'); }
  }
  // hedge behind the railing
  for (const [a, b] of runs) for (let u = a + .7; u < b - .4; u += .85 + r() * .4) { const p = F.P(u, 0, -.85 - r() * .3); greenery(C, r, p[0], p[2], .9 + r() * .35, r() < .3 ? pick(r, BLOOM) : null); }
}
export const villa = {
  side: false, roof: false,
  setup(lc, r) { lc.wall = jit(pick(r, VILLA_WALLS), r, .04); lc.trim = STONE; lc.stone = STONE; lc.balcCol = STONE; lc.frameCol = [.85, .83, .77]; lc.shutP = .7; lc.shutCol = jit(pick(r, [col('#3f6a55'), col('#2f5670'), col('#6a4426'), col('#57664a'), col('#7a3a30')]), r, .05); lc.far = { wall: lc.wall, trim: STONE, bay: 2.8, winW: 1.05, winH: 1.8 }; },
  facade(C, lc, F, idx) { gardenWall(C, lc, F, idx === 0); },
  extras(C, lc) {
    const { l, r } = lc, { B } = C, P = villaPlan(l), h = P.h, t = P.top, wall = lc.wall;
    for (const face of FACES) { const F = makeFrame(h, face); villaFacade(C, lc, F, P, l.faces.includes(face)); }
    porch(C, lc, P);
    B.concrete.quad([h.x0, t + .05, h.z0], [h.x1, t + .05, h.z0], [h.x1, t + .05, h.z1], [h.x0, t + .05, h.z1], [0, 1, 0], [.34, .28, .22]);
    for (const face of FACES) { const F = makeFrame(h, face); // balustrade on the roof
      box(B.plaster, F, 0, F.L, t + .2, t + .34, -.26, .0, STONE, 'fkt'); box(B.plaster, F, 0, F.L, t + .92, t + 1.06, -.3, .04, mul(STONE, 1.05), 'fktb');
      for (let u = .3; u < F.L - .2; u += .34) box(B.plaster, F, u - .07, u + .07, t + .34, t + .92, -.2, -.06, STONE, 'fklr');
      for (const u of [.2, F.L - .2, F.L / 2]) { box(B.plaster, F, u - .2, u + .2, t + .2, t + 1.12, -.34, .06, STONE, 'fkltr'); box(B.plaster, F, u - .1, u + .1, t + 1.12, t + 1.4, -.24, -.04, STONE, 'fkltr'); } }
    const cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, W = h.x1 - h.x0, D = h.z1 - h.z0;
    if (P.tile) { // hipped red tile roof set inside the balustrade
      const x0 = h.x0 + 1.2, x1 = h.x1 - 1.2, z0 = h.z0 + 1.2, z1 = h.z1 - 1.2, along = x1 - x0 > z1 - z0, a = Math.min(x1 - x0, z1 - z0) / 2, yb = t + .1, yr = t + 2.4;
      const r0 = along ? [x0 + a, yr, (z0 + z1) / 2] : [(x0 + x1) / 2, yr, z0 + a], r1 = along ? [x1 - a, yr, (z0 + z1) / 2] : [(x0 + x1) / 2, yr, z1 - a], c = [[x0, yb, z0], [x1, yb, z0], [x1, yb, z1], [x0, yb, z1]];
      const tri = (p, q, s, n, k) => B.plaster.tri(p, q, s, n, mul(TILE, k));
      if (along) { B.plaster.quad(c[0], c[1], r1, r0, [0, .8, -.6], mul(TILE, .9)); B.plaster.quad(c[3], c[2], r1, r0, [0, .8, .6], TILE); tri(c[0], c[3], r0, [-.6, .8, 0], .8); tri(c[1], c[2], r1, [.6, .8, 0], .85); }
      else { B.plaster.quad(c[0], c[3], r1, r0, [-.6, .8, 0], mul(TILE, .9)); B.plaster.quad(c[1], c[2], r1, r0, [.6, .8, 0], TILE); tri(c[0], c[1], r0, [0, .8, -.6], .8); tri(c[3], c[2], r1, [0, .8, .6], .85); }
      wbox(B.plaster, r0[0] - .25, r0[0] + .25, yr - .3, yr + 1.1, r0[2] - .25, r0[2] + .25, STONE, 'fkltr');
    } else if (P.tower) { // belvedere room on one corner with arched openings and a small tiled cap
      const s = Math.min(3.6, W * .45, D * .45), x0 = h.x0 + .3, z0 = h.z0 + .3, q = rect(x0, x0 + s, z0, z0 + s), e = t + 3.1;
      for (const face of FACES) { const F = makeFrame(q, face), ops = [{ u0: s / 2 - .7, u1: s / 2 + .7, v0: t + .9, v1: t + 2.6 }]; wallRow(B.plaster, F, t + .05, e, ops, wall, .35);
        spandrel(B.plaster, F, s / 2, t + 1.9, .7, t + 2.6, -.01, wall, false, 8); archRing(B.plaster, F, s / 2, t + 1.9, .7, .14, -.05, .07, STONE, false, 8); box(B.plaster, F, -.25, s + .25, e, e + .2, -.2, .3, STONE, 'fbtlr'); }
      const m = [x0 + s / 2, e + 1.6, z0 + s / 2], c = [[x0 - .2, e + .2, z0 - .2], [x0 + s + .2, e + .2, z0 - .2], [x0 + s + .2, e + .2, z0 + s + .2], [x0 - .2, e + .2, z0 + s + .2]], n = [[0, .7, -.7], [.7, .7, 0], [0, .7, .7], [-.7, .7, 0]];
      for (let i = 0; i < 4; i++) B.plaster.tri(c[i], c[(i + 1) % 4], m, n[i], mul(TILE, .85 + i * .06));
    } else { // roof garden: pergola and pots
      for (const [x, z] of [[cx - 2, cz - 1.5], [cx + 2, cz - 1.5], [cx - 2, cz + 1.5], [cx + 2, cz + 1.5]]) wbox(B.wood, x - .08, x + .08, t, t + 2.5, z - .08, z + .08, [.45, .32, .2], 'fklr');
      for (let k = -2; k <= 2; k++) wbox(B.wood, cx - 2.3, cx + 2.3, t + 2.5, t + 2.62, cz + k * .75 - .06, cz + k * .75 + .06, [.45, .32, .2], 'fkltrb');
      for (let k = 0; k < 5; k++) C.I.plant.push(cx + (r() - .5) * W * .7, t + .05, cz + (r() - .5) * D * .7, r() * 6, .6, .6, .6, [.9, .95, .85]);
    }
    // garden: palms in the corners of the front strip, bushes against the house, gravel paving
    const earth = [.11, .1, .055]; for (const f of l.faces) { const F = makeFrame(l, f); B.paint.quad(F.P(.35, .17, -.35), F.P(F.L - .35, .17, -.35), F.P(F.L - .35, .17, -3.15), F.P(.35, .17, -3.15), [0, 1, 0], earth); }
    const F0 = makeFrame(l, l.faces[0]); B.plaster.quad(F0.P(F0.L / 2 - 1.1, .18, -.35), F0.P(F0.L / 2 + 1.1, .18, -.35), F0.P(F0.L / 2 + 1.1, .18, -3.2), F0.P(F0.L / 2 - 1.1, .18, -3.2), [0, 1, 0], mul(STONE, .75));
    for (const u of [1.7, F0.L - 1.7]) { const p = F0.P(u, 0, -1.8); palm(C, r, p[0], p[2], 5.5 + r() * 3); }
    for (const f of l.faces) { const F = makeFrame(l, f); for (let u = 2.6; u < F.L - 2.4; u += 1.3 + r()) { if (f === l.faces[0] && Math.abs(u - F.L / 2) < 2.2) continue; const p = F.P(u, 0, -2.3 - r() * .5); greenery(C, r, p[0], p[2], .75 + r() * .55, r() < .25 ? pick(r, BLOOM) : null); } }
    sootBand(B, makeFrame(h, l.faces[0]), 0, P.F.L, 0, .9, .6);
  },
  colliders(l) {
    const P = villaPlan(l), h = P.h, out = [boxOf(h.x0, h.x1, 0, P.top + .05, h.z0, h.z1)];
    { const F = P.F, a = F.P(F.L / 2 - P.pw / 2, 0, 0), b = F.P(F.L / 2 + P.pw / 2, 0, P.depth); out.push(boxOf(Math.min(a[0], b[0]), Math.max(a[0], b[0]), P.y[1] - .36, P.y[1] + .12, Math.min(a[2], b[2]), Math.max(a[2], b[2]))); }
    l.faces.forEach((f, idx) => { const F = makeFrame(l, f), runs = idx === 0 ? [[0, F.L / 2 - 1.2], [F.L / 2 + 1.2, F.L]] : [[0, F.L]];
      for (const [a, b] of runs) { const p = F.P(a, 0, -.45), q = F.P(b, 0, 0); out.push(boxOf(Math.min(p[0], q[0]), Math.max(p[0], q[0]), 0, 2.2, Math.min(p[2], q[2]), Math.max(p[2], q[2]))); } });
    if (P.tower) { const s = Math.min(3.6, (h.x1 - h.x0) * .45, (h.z1 - h.z0) * .45); out.push(boxOf(h.x0 + .3, h.x0 + .3 + s, P.top, P.top + 3.3, h.z0 + .3, h.z0 + .3 + s)); }
    if (P.tile) { const x0 = h.x0 + 1.2, x1 = h.x1 - 1.2, z0 = h.z0 + 1.2, z1 = h.z1 - 1.2;
      for (const [i, y] of [[.25, .75], [.5, 1.35], [.75, 1.9]]) { const a = Math.min(x1 - x0, z1 - z0) / 2 * i; out.push(boxOf(x0 + a, x1 - a, P.top, P.top + y, z0 + a, z1 - a)); } }
    return out;
  },
};

// ================================================================= TOWER
// six facade grammars x eight colour schemes x three crowns, so fifteen towers never repeat
const SCHEMES = [['#e9e2d2', '#b9ad95'], ['#d8b98a', '#efe6d0'], ['#c98f6a', '#e8dcc8'], ['#b9c3c6', '#eef0ee'], ['#cfc4a8', '#7d6a55'], ['#e4d3a8', '#8f4f3a'], ['#aeb8a4', '#e6e2d4'], ['#ded9cf', '#4f6a7d']].map(a => a.map(col));
const towerPlan = l => { const v = (l.id * 5 + 2) % 6, sc = (l.id * 3 + 1) % 8, crown = (l.id + Math.floor(hash(l.seed, 1) * 2)) % 3, D = [1.4, 1.5, 1.3, 1.1, 1.5, 1.3][v];
  const W = l.x1 - l.x0, Dp = l.z1 - l.z0, ph = rect(l.x0 + 2.4, l.x1 - 2.4, l.z0 + 2.4, l.z1 - 2.4), phH = crown === 0 ? 3.4 : crown === 1 ? 6.4 : 3.4;
  return { v, sc, crown, D, ph, phH, W, Dp }; };
function towerFacade(C, lc, F, idx) {
  const { r, l } = lc, { B, I } = C, L = F.L, P = towerPlan(l), { v, D } = P, TOP = lc.TOP, up = l.floors - 1, wall = lc.wall, acc = lc.acc;
  // ground floor: a tall glazed lobby on the main face of hotels, shops or a plain stone base elsewhere
  if (l.shops && !(v === 0 || v === 5)) groundFloor(C, lc, F, { fascia: mul(acc, .9), plinth: [.2, .2, .19], stoneCol: STONE, course: mul(wall, .95), courseBucket: 'concrete', courseOut: .35, shutP: .15, awnP: .1, signFrame: [.1, .1, .1], pierW: .6 });
  else {
    const n = Math.max(3, Math.round(L / 3.2)), bw = L / n, ops = []; for (let q = 0; q < n; q++) ops.push({ u0: q * bw + .35, u1: (q + 1) * bw - .35, v0: .35, v1: 3.35 });
    wallRow(B.stone, F, 0, SHOP_H, ops, mul(STONE, .8), T);
    for (const o of ops) { B.glow.quad(F.P(o.u0, o.v0, -.42), F.P(o.u1, o.v0, -.42), F.P(o.u1, o.v1, -.42), F.P(o.u0, o.v1, -.42), F.N, mul([.9, .68, .4], .5 + r() * .5), UVQ); for (const u of [o.u0 + .04, (o.u0 + o.u1) / 2, o.u1 - .04]) box(B.metal, F, u - .035, u + .035, o.v0, o.v1, -.36, -.3, [.35, .3, .2], 'f'); box(B.metal, F, o.u0, o.u1, 2.55, 2.63, -.36, -.3, [.35, .3, .2], 'ftb'); }
    if (idx === 0) { const c = L / 2; box(B.concrete, F, c - 3, c + 3, 3.55, 3.85, 0, 2.2, mul(acc, 1.05), 'fltrb'); box(B.glow, F, c - 2.6, c + 2.6, 3.53, 3.56, .2, 1.9, [1.3, 1.0, .65], 'b'); for (const u of [c - 2.85, c + 2.85]) box(B.metal, F, u - .06, u + .06, 0, 3.55, 2.0, 2.12, [.5, .4, .22], 'fklr'); }
    box(B.concrete, F, 0, L, SHOP_H - .1, SHOP_H + .15, -.05, .3, mul(wall, .9), 'fbt');
  }
  const nb = Math.max(3, Math.round(L / (v === 1 || v === 4 ? 3.6 : 3.3))), bw = L / nb;
  for (let k = 1; k <= up; k++) {
    const b = SHOP_H + (k - 1) * FLOOR_H, ops = [], has = [];
    for (let q = 0; q < nb; q++) {
      const edge = q === 0 || q === nb - 1;
      const hasB = v === 0 || v === 2 ? true : v === 1 ? true : v === 3 ? q % 3 !== 1 : v === 4 ? (q + k) % 2 === 0 : edge || (nb > 4 && q === nb >> 1);
      has.push(hasB); const uc = (q + .5) * bw, ww = hasB ? Math.min(2.4, bw - .7) : 1.3;
      ops.push({ u0: uc - ww / 2, u1: uc + ww / 2, v0: b + (hasB ? .12 : .9), v1: b + (hasB ? 2.55 : 2.4), door: hasB });
    }
    wallRow(v === 5 ? B.stone : B.plaster, F, b, b + FLOOR_H, ops, v === 1 && k % 2 === 0 ? mul(wall, .93) : wall, T);
    ops.forEach((o, q) => {
      windowUnit(C, lc, F, { ...o, tier: 2, hi: false, frame: [.66, .66, .63], gd: -.2, shutP: 0, surround: false, sill: !o.door, sillCol: mul(wall, .85), ac: o.door ? .05 : .22, stain: !o.door && r() < .5 });
      if (has[q] && r() < .12) put(I.cloth, F, (o.u0 + o.u1) / 2 + (r() - .5) * .4, (o.v0 + o.v1) / 2 + .2, -.1, 0, 1.0 + r() * .5, 1.9, 1, jit(pick(r, [[.5, .42, .3], [.3, .34, .4], [.45, .25, .2], [.6, .58, .52]]), r, .1));
    });
    const extras = (ua, ub, y, d) => { const q = r(); if (q < .16) for (let j = 0; j < 3; j++) put(I.plant, F, ua + .3 + r() * (ub - ua - .6), y, d - .45 - r() * .3, r() * 6, .42, .42, .42, [.85, .95, .8]); else if (q < .2) put(dishL(C, 2), F, ua + .4 + r() * (ub - ua - .8), y + .9, d, (r() - .5) * .5, .9, .9, .9, [.8, .8, .78]); else if (q < .26) put(acL(C, 2), F, ua + .5 + r() * Math.max(0, ub - ua - 1), y + .02, d - .45, 0, 1, 1, 1, acTint(r)); };
    const y = b + .12;
    if (v === 0) { // hotel: one continuous ribbon per floor with glass, rounded in by a white fascia
      balcony(C, F, L / 2, y, L - .3, D, { kind: 'glass', slab: mul(wall, 1.02), th: .24, h: 1.05 });
      for (let q = 1; q < nb; q++) box(B.plaster, F, q * bw - .05, q * bw + .05, y, y + 1.6, 0, D * .6, acc, 'flrt'); extras(.3, L - .3, y, D);
    } else if (v === 1) { // separate deep boxes with solid parapets, two colours banding the height
      const c = Math.floor((k - 1) / 2) % 2 ? acc : mul(wall, 1.04);
      for (let q = 0; q < nb; q++) { const uc = (q + .5) * bw; balcony(C, F, uc, y, bw - .55, D, { kind: 'solid', color: c, slab: mul(c, .92), h: .98 }); extras(uc - bw / 2 + .4, uc + bw / 2 - .4, y, D); }
    } else if (v === 2) { // long iron-railed runs broken at the middle
      const half = Math.floor(nb / 2), runs = [[.2, half * bw - .15], [half * bw + .15, L - .2]];
      for (const [a, z] of runs) { balcony(C, F, (a + z) / 2, y, z - a, D, { kind: 'iron', slab: acc, th: .2, step: .2 }); box(B.concrete, F, a, z, y - .34, y - .16, D - .1, D, mul(acc, .85), 'fb'); extras(a, z, y, D); }
    } else if (v === 3) { // full-height fins with recessed balconies between them
      for (let q = 0; q < nb; q++) if (has[q]) { const uc = (q + .5) * bw; balcony(C, F, uc, y, bw - .34, D, { kind: k % 3 === 0 ? 'solid' : 'iron', color: acc, slab: wall }); extras(uc - bw / 2 + .4, uc + bw / 2 - .4, y, D); }
    } else if (v === 4) { // checkerboard of projecting boxes
      for (let q = 0; q < nb; q++) if (has[q]) { const uc = (q + .5) * bw; balcony(C, F, uc, y, bw + .25, D, { kind: 'solid', color: (q + k) % 4 < 2 ? acc : mul(wall, 1.06), slab: mul(wall, .9), h: 1.05 }); extras(uc - bw / 2 + .4, uc + bw / 2 - .4, y, D); }
      box(B.concrete, F, 0, L, b - .05, b + .05, 0, .06, mul(wall, .8), 'fbt');
    } else { // classic stone: balustraded corner balconies, stone hoods between
      for (let q = 0; q < nb; q++) { const uc = (q + .5) * bw, o = ops[q]; if (has[q]) { balcony(C, F, uc, y, bw - .25, D, { kind: k < 3 || k === up ? 'baluster' : 'iron', color: STONE, slab: STONE, slabBucket: 'stone' }); extras(uc - bw / 2 + .4, uc + bw / 2 - .4, y, D); } else box(B.stone, F, o.u0 - .2, o.u1 + .2, o.v1, o.v1 + .2, 0, .2, STONE, 'fltrb'); }
      if (k === 1 || k === up - 1) box(B.stone, F, -.1, L + .1, b + FLOOR_H - .2, b + FLOOR_H + .05, -.05, .35, STONE, 'fbt');
    }
    if (v !== 0 && v !== 3) box(B.concrete, F, 0, L, b - .05, b + .05, 0, .04, mul(wall, .85), 'ft');
  }
  if (v === 3) for (let q = 0; q <= nb; q++) { const u = Math.min(L - .18, Math.max(.18, q * bw)); box(B.concrete, F, u - .18, u + .18, SHOP_H, TOP + 1.6, -.1, D + .15, mul(wall, 1.05), 'flrtb'); }
  if (v === 0 || v === 2) for (const [a, z] of [[0, .35], [L - .35, L]]) box(B.concrete, F, a, z, SHOP_H, TOP + .9, 0, .2, acc, 'flr');
  sootBand(B, F, 0, L, TOP - 1.4, TOP, .7);
  box(B.plaster, F, 0, L, TOP - .05, TOP + .9, -.3, .06, v === 0 ? acc : wall, 'fk'); box(B.concrete, F, -.05, L + .05, TOP + .9, TOP + 1.02, -.34, .3, mul(wall, .9), 'fktb');
  if (P.crown === 2) { // a pergola frame flying over the top floor's edge
    for (let q = 0; q <= nb; q++) { const u = Math.min(L - .15, Math.max(.15, q * bw)); box(B.concrete, F, u - .14, u + .14, TOP + 1.0, TOP + 3.0, -.2, .08, acc, 'fklr'); box(B.concrete, F, u - .1, u + .1, TOP + 2.8, TOP + 3.0, -.2, D, acc, 'flrtb'); }
    box(B.concrete, F, 0, L, TOP + 3.0, TOP + 3.25, -.25, .12, acc, 'fktb');
  }
}
function towerExtras(C, lc) {
  const { l, r } = lc, { B } = C, P = towerPlan(l), q = P.ph, t = lc.TOP + .05, e = t + P.phH, wall = lc.wall, acc = lc.acc;
  // set-back penthouse on the roof (walk round it), lift motor room, masts
  for (const face of FACES) { const F = makeFrame(q, face), n = Math.max(2, Math.round(F.L / 2.8)), bw = F.L / n, ops = []; for (let i = 0; i < n; i++) ops.push({ u0: i * bw + .4, u1: (i + 1) * bw - .4, v0: t + .5, v1: t + 2.7 });
    wallRow(B.plaster, F, t, e, ops, P.crown === 1 ? acc : wall, .25);
    for (const o of ops) { put(C.I.glass, F, (o.u0 + o.u1) / 2, (o.v0 + o.v1) / 2, -.18, 0, o.u1 - o.u0, o.v1 - o.v0, 1, r() < .2 ? [1, .62, .3] : [.04, .055, .07]); box(B.metal, F, (o.u0 + o.u1) / 2 - .03, (o.u0 + o.u1) / 2 + .03, o.v0, o.v1, -.16, -.12, [.5, .5, .48], 'f'); }
    box(B.concrete, F, -.3, F.L + .3, e, e + .22, -.3, .6, mul(wall, .92), 'fktblr'); }
  B.concrete.quad([q.x0, e + .2, q.z0], [q.x1, e + .2, q.z0], [q.x1, e + .2, q.z1], [q.x0, e + .2, q.z1], [0, 1, 0], [.34, .32, .3]);
  for (const face of FACES) if (!l.faces.includes(face)) { // side and back walls: a column of small windows per bay
    const F = makeFrame(l, face), top = lc.TOP + 1;
    B.plaster.quad(F.P(0, 0, 0), F.P(F.L, 0, 0), F.P(F.L, top, 0), F.P(0, top, 0), F.N, mul(wall, .9));
    const n = Math.max(1, Math.floor(F.L / 4.2));
    for (let i = 0; i < n; i++) { const u = (i + .5) * F.L / n; box(B.plaster, F, u - 1.0, u - .82, 0, top, 0, .09, acc, 'flr');
      for (let k = 1; k < l.floors; k++) { const y = SHOP_H + (k - 1) * FLOOR_H + 1.0; put(C.I.glass, F, u, y + .65, .015, 0, 1.0, 1.3, 1, r() < .16 ? [1, .62, .3] : [.04, .055, .07]); box(B.concrete, F, u - .6, u + .6, y - .1, y, 0, .14, mul(wall, .8), 'ftlr'); } } }
  const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2;
  if (P.crown === 1) { wbox(B.concrete, cx - 2, cx + 2, e + .2, e + 1.8, cz - 2, cz + 2, wall, 'fkltr'); wbox(B.concrete, cx - 2.2, cx + 2.2, e + 1.8, e + 2.0, cz - 2.2, cz + 2.2, acc, 'fkltrb'); wbox(B.metal, cx - .04, cx + .04, e + 2, e + 8, cz - .04, cz + .04, [.3, .3, .3], 'fklr'); for (let k = 0; k < 4; k++) wbox(B.metal, cx - .5 + k * .1, cx + .5 - k * .1, e + 4 + k, e + 4.06 + k, cz - .03, cz + .03, [.3, .3, .3], 'fkt'); box(B.glow, makeFrame(q, '+z'), 0, .15, e + .2, e + .35, 0, .1, [2, .2, .1], 'ft'); }
  else { wbox(B.concrete, q.x0 + .5, q.x0 + 3.2, e + .2, e + 2.4, q.z0 + .5, q.z0 + 3.2, mul(wall, .9), 'fkltr'); wbox(B.concrete, q.x0 + .3, q.x0 + 3.4, e + 2.4, e + 2.55, q.z0 + .3, q.z0 + 3.4, acc, 'fkltrb');
    for (let k = 0; k < 2; k++) { const x = cx + (r() - .5) * 4, z = cz + (r() - .5) * 3; C.I.tank.push(x, e + .2 + .7, z, 0, 1.4, 1.4, 1.4, [.35, .36, .38]); } }
  for (let k = 0; k < 4; k++) dishL(C, 2).push(q.x0 + 1 + r() * (q.x1 - q.x0 - 2), e + .7, q.z1 - .8 - r(), r() * 6, 1.3, 1.3, 1.3, [.8, .8, .78]);
}
export const tower = {
  side: false, // rendered and windowed all round: a hotel does not show raw brick
  setup(lc, r) { const P = towerPlan(lc.l), s = SCHEMES[P.sc]; lc.wall = jit(s[0], r, .03); lc.acc = jit(s[1], r, .03); lc.trim = lc.wall; lc.stone = STONE; lc.balcCol = lc.wall; lc.frameCol = [.6, .6, .58]; lc.shutP = 0; lc.shutCol = [.3, .3, .3]; lc.P.lit = .08 + r() * .16; lc.P.curtain = .3;
    lc.far = { wall: lc.wall, trim: lc.acc, win: P.v === 0 || P.v === 2 ? 'bands' : 'grid', bay: 3.4, winW: 2.2, winH: 2.2, sill: .15,
      build(K, lc) { const l = lc.l, t = lc.TOP, f = lc.far, q = P.ph;
        for (const face of FACES) { const F = makeFrame(l, face); K.face(F, 0, t + 1, { wall: f.wall, win: l.faces.includes(face) ? f.win : 'none', bay: f.bay, winW: f.winW, winH: f.winH, sill: f.sill, floorH: FLOOR_H }); }
        K.box(l.x0, l.x1, t - .1, t, l.z0, l.z1, [.3, .28, .26]); K.box(q.x0, q.x1, t, t + P.phH, q.z0, q.z1, f.wall); K.box(q.x0 - .3, q.x1 + .3, t + P.phH, t + P.phH + .3, q.z0 - .3, q.z1 + .3, f.trim);
        for (const face of l.faces) { const F = makeFrame(l, face); for (let k = 2; k < l.floors; k += 1) { const y = SHOP_H + (k - 1) * FLOOR_H, a = F.P(0, y, 0), b = F.P(F.L, y + .9, P.D); K.box(Math.min(a[0], b[0]), Math.max(a[0], b[0]), y, y + (P.v === 1 || P.v === 4 ? .9 : .25), Math.min(a[2], b[2]), Math.max(a[2], b[2]), P.v === 1 || P.v === 4 ? f.trim : f.wall); } }
      } }; },
  facade: towerFacade, extras: towerExtras,
  colliders(l) { const P = towerPlan(l), t = heightOf(l) - .95, q = P.ph; return [boxOf(l.x0, l.x1, 0, t, l.z0, l.z1), boxOf(q.x0, q.x1, t, t + P.phH + .2, q.z0, q.z1)]; },
};
