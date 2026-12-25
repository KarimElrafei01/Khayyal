// Old Cairo: stone-and-plaster houses with mashrabiya, sabil fountain houses with loggias, the great mosque and the two stone gates.
import { SHOP_H, FLOOR_H, heightOf } from './plan.js';
import { makeFrame, box, wbox, slope, put, col, mul, jit, pick, archRing, archFill, archApex, archPts } from './buildings-core.js';
import { wallRow, windowUnit, sootBand, T } from './buildings-facade.js';
import { signUV, SHOPS, goodsUV } from './buildings-tex.js';
import { balcony, hash, bake, bakeAt, courses, spandrel, soffit, drum, disc, merlons, ringMerlons, boxOf, rect, UVQ } from './styles-kit.js';

const CREAM = [.9, .84, .7], RED = [.6, .34, .26], SAND = [.82, .73, .55], WOOD = () => [.3, .18, .09];
const FACES = ['+x', '-x', '+z', '-z'];
const WARM = k => [1.0 * k, .58 * k, .24 * k];

// ---------------------------------------------------------------- the projecting lattice bay
function mashrabiya(C, lc, F, uc, v0, wb, h, d, o = {}) {
  const { r } = lc, { B } = C, wc = o.wood || lc.woodCol, dk = mul(wc, .42), v1 = v0 + h, ua = uc - wb / 2, ub = uc + wb / 2, lit = r() < .4;
  (lit ? B.glow : B.paint).quad(F.P(ua + .06, v0 + .2, d - .09), F.P(ub - .06, v0 + .2, d - .09), F.P(ub - .06, v1 - .1, d - .09), F.P(ua + .06, v1 - .1, d - .09), F.N, lit ? WARM(.75) : [.025, .018, .012], UVQ);
  // front lattice: uprights, rails and a diagonal weave in the lower panel
  const nu = Math.round(wb / .14); for (let a = 0; a <= nu; a++) { const u = ua + a * wb / nu; box(B.wood, F, u - .016, u + .016, v0 + .1, v1 - .1, d - .05, d, wc, 'flr'); }
  for (let v = v0 + .75; v < v1 - .2; v += .15) box(B.wood, F, ua, ub, v - .012, v + .012, d - .04, d - .006, wc, 'f');
  const np = Math.max(2, Math.round(wb / .6)); for (let p = 0; p < np; p++) { const a = ua + p * wb / np, b = ua + (p + 1) * wb / np; box(B.wood, F, a + .03, b - .03, v0 + .14, v0 + .66, d - .03, d + .004, mul(wc, .8), 'f');
    for (const [x0, y0, x1, y1] of [[a + .05, v0 + .18, b - .05, v0 + .62], [a + .05, v0 + .62, b - .05, v0 + .18]]) B.wood.quad(F.P(x0, y0 - .025, d + .012), F.P(x1, y1 - .025, d + .012), F.P(x1, y1 + .025, d + .012), F.P(x0, y0 + .025, d + .012), F.N, wc);
    archRing(B.wood, F, (a + b) / 2, v1 - .45, (b - a) / 2 - .04, .06, d - .02, d + .03, wc, true, 6); }
  for (const v of [v0, v0 + .7, v1 - .55, v1 - .1]) box(B.wood, F, ua - .02, ub + .02, v, v + .1, d - .08, d + .045, mul(wc, 1.1), 'ftb');
  // cheeks
  for (const [u, s] of [[ua, 'l'], [ub, 'r']]) { box(B.paint, F, u - .01, u + .01, v0 + .1, v1 - .1, 0, d - .05, dk, s); for (let k = 0; k <= 4; k++) box(B.wood, F, u - .025, u + .025, v0 + .1, v1 - .1, k * (d - .06) / 4, k * (d - .06) / 4 + .03, wc, s + 'f'); for (let v = v0 + .05; v < v1; v += (h - .15) / 4) box(B.wood, F, u - .03, u + .03, v, v + .06, 0, d, wc, s + 'tb'); }
  box(B.wood, F, ua - .03, ub + .03, v0 - .1, v0, -.02, d + .06, wc, 'fltrb');
  // little sloped roof of boards
  slope(B.wood, F, ua - .18, ub + .18, v1, d + .28, v1 + .34, -.02, mul(wc, .75), null, true); box(B.wood, F, ua - .18, ub + .18, v1 - .09, v1, d + .2, d + .28, wc, 'fblr'); box(B.wood, F, ua, ub, v1 - .05, v1, 0, d + .2, dk, 'b');
  // carved brackets and the turned drop under the floor
  for (const u of [ua + .12, ub - .12, ...(wb > 2 ? [uc] : [])]) for (let s = 0; s < 4; s++) box(B.wood, F, u - .07, u + .07, v0 - .1 - .14 * (s + 1), v0 - .1 - .14 * s, -.02, (d - .08) * (1 - s * .24), dk, 'flrb');
  const p = F.P(uc, v0, 0); C.balcony?.({ x: p[0], y: v0, z: p[2], nx: F.nx, nz: F.nz, wd: wb, D: d, top: .12 });
}

function tinyShop(C, lc, F, u0, u1) {
  const { r } = lc, { B, I } = C, si = Math.floor(r() * SHOPS.length), shop = SHOPS[si], d = -1.5, h = 2.75, t = [1.0, .74, .45];
  const q = (a, b, c, e, n, k) => B.glow.quad(a, b, c, e, n, mul(t, k), UVQ);
  q(F.P(u0, .16, d), F.P(u1, .16, d), F.P(u1, h, d), F.P(u0, h, d), F.N, .5);
  q(F.P(u0, .16, d), F.P(u0, .16, -T), F.P(u0, h, -T), F.P(u0, h, d), F.Tn, .32); q(F.P(u1, .16, d), F.P(u1, .16, -T), F.P(u1, h, -T), F.P(u1, h, d), [-F.tx, 0, -F.tz], .32);
  q(F.P(u0, h, d), F.P(u1, h, d), F.P(u1, h, -T), F.P(u0, h, -T), [0, -1, 0], .22); q(F.P(u0, .16, d), F.P(u1, .16, d), F.P(u1, .16, -T), F.P(u0, .16, -T), [0, 1, 0], .2);
  for (const y of [1.0, 1.7]) { box(B.wood, F, u0, u1, y, y + .05, d, d + .35, [.3, .2, .12], 'ft'); const [a, b] = goodsUV([0, 2, 3, 8, 11][Math.floor(r() * 5)]), off = r(), w = (u1 - u0) / 3.2; B.goods.quad(F.P(u0, y + .05, d + .2), F.P(u1, y + .05, d + .2), F.P(u1, y + .55, d + .2), F.P(u0, y + .55, d + .2), F.N, [.8, .65, .5], [off, a, off + w, a, off + w, b, off, b]); }
  box(B.wood, F, u0 + .2, u1 - .2, .16, .95, -.55, -.15, jit([.42, .27, .15], r, .15), 'fltr');
  for (let k = 0; k < 5; k++) put(I.gsph, F, u0 + .45 + k * (u1 - u0 - .9) / 4, 1.05, -.35, r() * 3, .26, .2, .26, jit(pick(r, [[.7, .25, .04], [.6, .06, .03], [.5, .42, .06], [.2, .28, .05]]), r, .1));
  // folded-back shutters, a cloth shade on two sticks, the name board
  for (const [u, s] of [[u0, -1], [u1, 1]]) box(B.wood, F, s < 0 ? u - .5 : u, s < 0 ? u : u + .5, .16, h, .02, .09, mul(lc.woodCol, 1.3), 'fltrb');
  const cl = jit(pick(r, [[.5, .12, .09], [.12, .2, .34], [.5, .4, .18], [.18, .3, .2]]), r, .1);
  slope(B.plaster, F, u0 - .15, u1 + .15, h + .2, .02, h - .1, .85, cl, null, true); for (const u of [u0 - .1, u1 + .1]) box(B.wood, F, u - .02, u + .02, h - .13, h - .09, 0, .88, [.25, .16, .09], 'lrtbf');
  const ub = signUV(si), sw = Math.min(2.0, u1 - u0), uc = (u0 + u1) / 2; box(B.wood, F, uc - sw / 2 - .06, uc + sw / 2 + .06, h + .3, h + .9, 0, .08, [.25, .15, .08], 'fltrb');
  B.sign.quad(F.P(uc - sw / 2, h + .34, .085), F.P(uc + sw / 2, h + .34, .085), F.P(uc + sw / 2, h + .86, .085), F.P(uc - sw / 2, h + .86, .085), F.N, [.8, .8, .8], [ub[0], ub[1], ub[2], ub[1], ub[2], ub[3], ub[0], ub[3]]);
  if (C.signLights.length < 200) { const p = F.P(uc, 2.4, .6); C.signLights.push({ x: p[0], y: p[1], z: p[2], color: '#ffb060', w: .8 }); }
}
function lantern(C, F, u, v, d) { const { B } = C; box(B.metal, F, u - .02, u + .02, v + .34, v + .4, 0, d, [.06, .05, .04], 'ftblr'); box(B.paint, F, u - .006, u + .006, v + .22, v + .34, d - .02, d - .008, [.05, .04, .03], 'f');
  box(B.glow, F, u - .1, u + .1, v - .14, v + .16, d - .12, d + .08, [1.5, 1.0, .45], 'fklr'); for (const [a, b] of [[v + .16, v + .23], [v - .2, v - .14]]) box(B.metal, F, u - .13, u + .13, a, b, d - .15, d + .11, [.2, .14, .05], 'fkltrb'); }

// ================================================================= OLD HOUSE
const PLASTER = ['#d9b77e', '#c99a68', '#e0caa0', '#b98a66', '#cfbd95', '#a8a27e'].map(col);
function oldhouseFacade(C, lc, F, idx) {
  const { r, l } = lc, { B, I } = C, L = F.L, TOP = lc.TOP, up = l.floors - 1, stone = lc.stone, upper = lc.wall;
  // ---- ground floor in ashlar, alternate courses red in striped houses
  const ops = [], shop = idx === 0 && l.shops && L >= 7.4, doorU = shop ? (lc.flip ? L - 1.7 : 1.7) : idx === 0 ? L * (lc.flip ? .65 : .35) : -9;
  if (idx === 0) ops.push({ u0: doorU - .72, u1: doorU + .72, v0: 0, v1: 2.75 });
  let su0 = 0, su1 = 0; if (shop) { su0 = lc.flip ? .9 : 3.6; su1 = lc.flip ? L - 3.6 : L - .9; if (su1 - su0 > 3) su1 = su0 + 3; ops.push({ u0: su0, u1: su1, v0: .16, v1: 2.75 }); }
  const wins = []; for (let u = 1.3; u < L - 1; u += 2.6) if (!(idx === 0 && Math.abs(u - doorU) < 1.9) && !(shop && u > su0 - 1 && u < su1 + 1) && r() < .75) { wins.push(u); ops.push({ u0: u - .4, u1: u + .4, v0: 2.2, v1: 3.35 }); }
  courses(B.stone, F, 0, SHOP_H, .42, ops, lc.striped ? [stone, mul(RED, 1.05)] : [stone, mul(stone, .9)], T);
  if (idx === 0) { bakeAt(C, 'olddoor', F, doorU, 0, -.04); if (r() < .7) lantern(C, F, doorU + (lc.flip ? -1.5 : 1.5), 2.7, .5); }
  if (shop) { tinyShop(C, lc, F, su0, su1); box(B.wood, F, su0 - .15, su1 + .15, 2.75, 2.95, -.1, .06, [.3, .19, .1], 'fbt'); }
  for (const u of wins) { put(I.glass, F, u, 2.77, -.3, 0, .8, 1.15, 1, r() < .3 ? WARM(.7) : [.02, .025, .03]); for (let k = 0; k < 4; k++) box(B.metal, F, u - .32 + k * .21, u - .29 + k * .21, 2.2, 3.35, -.1, -.06, [.04, .035, .03], 'f'); box(B.metal, F, u - .4, u + .4, 2.75, 2.79, -.1, -.06, [.04, .035, .03], 'f'); box(B.stone, F, u - .52, u + .52, 3.35, 3.55, 0, .09, mul(stone, 1.08), 'fltrb'); box(B.stone, F, u - .48, u + .48, 2.08, 2.2, 0, .11, mul(stone, 1.08), 'fltrb'); }
  box(B.stone, F, -.02, L + .02, 0, .32, -.02, .08, mul(stone, .65), 'ftlr');
  // ---- upper floors, plaster, carried forward on timber joists
  const j = lc.jetty; box(B.stone, F, 0, L, SHOP_H - .16, SHOP_H + .06, -.05, .12, mul(stone, 1.06), 'fbt');
  if (j > 0) for (let u = .25; u < L - .1; u += .62) box(B.wood, F, u - .07, u + .07, SHOP_H - .06, SHOP_H + .14, 0, j - .02, [.26, .16, .09], 'fblr');
  const Fu = j > 0 ? makeFrame(l, F.face, j) : F;
  const nb = Math.max(2, Math.round(L / 3.2)), bw = L / nb;
  for (let k = 1; k <= up; k++) {
    const b = SHOP_H + (k - 1) * FLOOR_H + (k === 1 ? .1 : 0), e = SHOP_H + k * FLOOR_H, row = [], bays = [];
    for (let q = 0; q < nb; q++) { const uc = (q + .5) * bw, maf = k >= 1 && ((q + k + lc.phase) % 2 === 0 || (idx === 0 && nb === 2 && q === (lc.flip ? 0 : 1) && k === 1)) && bw > 2.6;
      bays.push({ uc, maf }); row.push(maf ? { u0: uc - .7, u1: uc + .7, v0: b + .7, v1: b + 2.4 } : { u0: uc - .42, u1: uc + .42, v0: b + .95, v1: b + 2.2 }); }
    wallRow(B.plaster, Fu, b, e, row, upper, T);
    bays.forEach((bay, q) => { const o = row[q], uc = bay.uc;
      if (bay.maf) mashrabiya(C, lc, Fu, uc, b + .45, Math.min(bw - .5, 2.3), 2.35, .72);
      else { windowUnit(C, lc, Fu, { ...o, tier: 2, hi: true, frame: [.2, .12, .07], gd: -.3, sill: true, sillCol: mul(stone, 1.05), shutP: .55, ac: .06, dish: .02, stain: true });
        spandrel(B.paint, Fu, uc, o.v1, .42, o.v1 + archApex(.42, true), .006, [.035, .028, .02], true, 6); archFill(B.paint, Fu, uc, o.v1, .42, .012, [.05, .04, .03], true, 6); archRing(B.stone, Fu, uc, o.v1, .42, .15, -.02, .11, t => t % 2 ? RED : CREAM, true, 6); } });
    if (k > 1) box(B.wood, Fu, 0, L, b - .07, b + .07, -.02, .07, [.3, .2, .12], 'fbt');
  }
  sootBand(B, Fu, 0, L, TOP - 1.4, TOP - .1, .9);
  // ---- roofline: stepped cresting, or a timber eave on rafter ends
  box(B.plaster, Fu, 0, L, TOP - .05, TOP + .95, -.3, .0, upper, 'fk'); box(B.stone, Fu, -.04, L + .04, TOP - .08, TOP + .1, -.05, .18, mul(stone, 1.05), 'fbtlr');
  if (lc.crest) merlons(B.stone, Fu, .1, L - .1, TOP + .95, .0, mul(stone, 1.04), 'step', .8, .3);
  else { box(B.wood, Fu, -.1, L + .1, TOP + .95, TOP + 1.05, -.35, .4, [.28, .18, .1], 'fktblr'); for (let u = .2; u < L; u += .45) box(B.wood, Fu, u - .05, u + .05, TOP + .83, TOP + .95, -.02, .36, [.22, .14, .08], 'fblr'); }
}
export const oldhouse = {
  setup(lc, r) { lc.wall = jit(pick(r, PLASTER), r, .05); lc.stone = jit(col(pick(r, ['#d5bd8c', '#c8ad80', '#dcc9a0'])), r, .04); lc.trim = lc.stone; lc.balcCol = lc.wall; lc.frameCol = [.25, .15, .08]; lc.shutP = .5; lc.shutCol = jit(pick(r, [col('#5b3a22'), col('#3d5a48'), col('#6a4426'), col('#40606a')]), r, .08); lc.woodCol = jit(pick(r, [[.34, .19, .08], [.24, .14, .07], [.4, .24, .11]]), r, .06);
    lc.flip = r() < .5; lc.striped = r() < .4; lc.jetty = r() < .5 ? .4 : 0; lc.crest = r() < .55; lc.phase = r() < .5 ? 1 : 0; lc.P.lit = .1 + r() * .25; lc.far = { wall: lc.wall, trim: lc.stone, bay: 3.2, winW: 1.3, winH: 1.6, sill: .8 }; },
  facade: oldhouseFacade,
};

// ================================================================= SABIL: fountain house with a grilled window below and an open loggia above
const sabilY = l => Math.max(5.4, SHOP_H + (l.floors - 2) * FLOOR_H) ; // floor of the loggia
function sabilFacade(C, lc, F, idx) {
  const { r, l } = lc, { B, I } = C, L = F.L, TOP = lc.TOP, stone = lc.stone, LY = sabilY(l), GH = 5.0, uc = L / 2;
  const n = L > 10.5 ? 2 : 1, gu = n === 1 ? [uc] : [L * .28, L * .72];
  const ops = gu.map(u => ({ u0: u - 1.0, u1: u + 1.0, v0: .95, v1: 4.0 }));
  courses(B.stone, F, 0, GH, .38, ops, [CREAM, mul(RED, 1.1)], T);
  for (const u of gu) {
    bakeAt(C, idx === 0 ? 'sabil-grille' : 'sabil-grille-lo', F, u, .95, -.04);
    box(B.glow, F, u - .9, u + .9, 1.05, 2.6, -.42, -.41, WARM(.35), 'f');
    // rectangular frame with geometric studs
    for (const [a, b] of [[u - 1.72, u - 1.55], [u + 1.55, u + 1.72]]) box(B.stone, F, a, b, .25, 4.6, 0, .13, SAND, 'fltr'); box(B.stone, F, u - 1.72, u + 1.72, 4.6, 4.78, 0, .17, SAND, 'fltrb');
    for (let v = .5; v < 4.4; v += .42) for (const x of [u - 1.635, u + 1.635]) { box(B.stone, F, x - .05, x + .05, v - .05, v + .05, .13, .17, RED, 'fltrb'); }
    for (const s of [-1, 1]) { const a = u + s * 1.02; box(B.stone, F, a - .16, a + .16, 3.95, 4.27, 0, .06, RED, 'fltrb'); box(B.stone, F, a - .09, a + .09, 4.02, 4.2, .06, .1, CREAM, 'fltrb'); }
  }
  // stepped approach, plinth, corner colonnettes
  for (let s = 0; s < 3; s++) box(B.stone, F, .1, L - .1, s * .16, (s + 1) * .16, -.02, .62 - s * .2, mul(stone, .8), 'fltr');
  for (const u of [.02, L - .02]) bakeAt(C, 'column-lo', F, u, .1, .02, .36, (GH - .4) / 6, .36);
  // frieze of little blind arches under the loggia
  box(B.stone, F, -.1, L + .1, GH - .12, GH + .06, -.05, .25, SAND, 'fbtlr');
  if (LY > GH + .5) { const wn = Math.max(1, Math.round(L / 3.4)), bw = L / wn, row = []; for (let q = 0; q < wn; q++) row.push({ u0: (q + .5) * bw - .6, u1: (q + .5) * bw + .6, v0: GH + .7, v1: Math.min(LY - .45, GH + 2.6) });
    courses(B.stone, F, GH, LY, .45, row, [stone, mul(stone, .9)], T);
    for (const o of row) { const w = (o.u0 + o.u1) / 2; if (LY - GH > 2.8) mashrabiya(C, lc, F, w, GH + .55, 1.7, Math.min(2.3, LY - GH - .95), .6); else { put(I.glass, F, w, (o.v0 + o.v1) / 2, -.3, 0, 1.2, o.v1 - o.v0, 1, r() < .3 ? WARM(.6) : [.02, .025, .03]); for (let k = 0; k < 7; k++) box(B.wood, F, o.u0 + .08 + k * .17, o.u0 + .11 + k * .17, o.v0, o.v1, -.12, -.08, lc.woodCol, 'f'); box(B.stone, F, o.u0 - .12, o.u1 + .12, o.v1, o.v1 + .18, 0, .12, SAND, 'fltrb'); } } }
  // ---- loggia: a deep open gallery of arches on slender columns
  const na = L > 9.5 ? 4 : 3, m = .5, aw = (L - 2 * m) / na, half = aw / 2 - .13, spring = TOP - .35 - archApex(half, true) - .25, dep = 1.35;
  box(B.wood, F, 0, L, LY - .14, LY + .04, -dep, .12, [.3, .2, .12], 'fbt');
  const dark = B.paint; dark.quad(F.P(.1, LY, -dep), F.P(L - .1, LY, -dep), F.P(L - .1, TOP, -dep), F.P(.1, TOP, -dep), F.N, [.055, .035, .02]);
  for (let q = 0; q < na; q++) if (r() < .6) B.glow.quad(F.P(m + q * aw + .35, LY, -dep + .02), F.P(m + (q + 1) * aw - .35, LY, -dep + .02), F.P(m + (q + 1) * aw - .35, LY + 1.9, -dep + .02), F.P(m + q * aw + .35, LY + 1.9, -dep + .02), F.N, WARM(.4 + r() * .3), UVQ);
  for (let q = 0; q < na; q++) { const a = m + (q + .5) * aw; spandrel(B.stone, F, a, spring, half, TOP - .3, -.02, CREAM, true, 8); soffit(B.stone, F, a, spring, half, -.32, -.02, mul(CREAM, .8), true, 8); archRing(B.stone, F, a, spring, half, .12, -.02, .07, t => t % 2 ? RED : CREAM, true, 8); }
  for (let q = 0; q <= na; q++) { const u = m + q * aw; if (q > 0 && q < na) { box(B.stone, F, u - .13, u + .13, spring, TOP - .3, -.32, -.02, CREAM, 'fk'); shaft(B, F, u, -.17, LY, spring, .09); } else box(B.stone, F, q ? u - .13 : 0, q ? L : u + .13, LY, TOP - .3, -.32, 0, CREAM, 'flr'); }
  box(B.wood, F, m, L - m, LY + .95, LY + 1.03, -.12, -.04, lc.woodCol, 'fktb'); for (let u = m + .1; u < L - m; u += .16) box(B.wood, F, u - .018, u + .018, LY + .04, LY + .95, -.1, -.06, lc.woodCol, 'f');
  box(B.stone, F, 0, L, TOP - .3, TOP + .05, -.32, .02, CREAM, 'fb');
  // great timber eave
  slope(B.wood, F, -.35, L + .35, TOP - .06, 1.0, TOP + .34, .02, [.24, .15, .08], null, true); box(B.wood, F, -.35, L + .35, TOP - .2, TOP - .06, .92, 1.0, [.34, .22, .12], 'fblr');
  for (let u = -.2; u < L + .3; u += .24) box(B.wood, F, u, u + .12, TOP - .31, TOP - .2, .93, .98, [.3, .2, .1], 'flrb');
  for (let u = .4; u < L - .2; u += 1.4) { for (let s = 0; s < 3; s++) box(B.wood, F, u - .05, u + .05, TOP - .3 - .2 * s, TOP - .1 - .2 * s, 0, .75 - .27 * s, [.2, .12, .06], 'flrb'); }
  box(B.stone, F, 0, L, TOP + .3, TOP + .95, -.3, .02, stone, 'fk'); merlons(B.stone, F, .1, L - .1, TOP + .95, .02, CREAM, 'step', .7, .3);
  if (idx === 0) { lantern(C, F, uc - (n === 1 ? 2.1 : 0), 3.3, .55); const p = F.P(uc, 3, 1); C.signLights.push({ x: p[0], y: p[1], z: p[2], color: '#ffb060', w: .9 }); }
}
export const sabil = {
  setup(lc, r) { lc.stone = jit(col(pick(r, ['#d9c293', '#cfb586', '#e0cda3'])), r, .03); lc.wall = lc.stone; lc.trim = SAND; lc.balcCol = lc.wall; lc.frameCol = [.25, .15, .08]; lc.shutP = .2; lc.shutCol = col('#5b3a22'); lc.woodCol = [.32, .18, .08]; lc.P.lit = .2; lc.far = { wall: lc.stone, trim: SAND, bay: 2.8, winW: 1.7, winH: 2.3, sill: .2 }; },
  facade: sabilFacade,
};

// ================================================================= GREAT MOSQUE (the landmark), laid out from its lot
const gm = l => { const hallX = l.x0 + 15.2, cz = (l.z0 + l.z1) / 2; return { hallX, cz, wallH: 11, hallH: 13.5, domeX: (hallX + l.x1) / 2, drumH: 2.6, mx: l.x0 + 2.75, mz: l.z0 + 2.75, arc: 3.4, riwaqY: 6.0 }; };
const stripes = [CREAM, mul(RED, 1.08)];
// one stretch of the outer wall with tall recessed window bays
const part = (F, u0, u1) => { const G = { ...F, ox: F.ox + F.tx * u0, oz: F.oz + F.tz * u0, L: u1 - u0 }; G.P = (u, v, d) => [G.ox + G.tx * u + G.nx * d, v, G.oz + G.tz * u + G.nz * d]; return G; };
function mosqueWall(C, lc, whole, H, from, to) {
  if (to - from < 1) return;
  const { r } = lc, { B } = C, F = part(whole, from, to), u0 = 0, u1 = F.L, n = Math.max(1, Math.round((u1 - u0) / 3.7)), bw = (u1 - u0) / n, ops = [], recess = [];
  for (let q = 0; q < n; q++) { const uc = u0 + (q + .5) * bw; recess.push(uc); ops.push({ u0: uc - 1.0, u1: uc + 1.0, v0: 1.4, v1: H - 2.2 }); }
  courses(B.stone, F, 0, H - .9, .55, ops, stripes, .35);
  for (const uc of recess) { const top = H - 2.2, d = -.55;
    box(B.stone, F, uc - 1.0, uc + 1.0, 1.4, top, d - .2, d, mul(SAND, .95), 'f'); box(B.stone, F, uc - 1.0, uc - .98, 1.4, top, d, -.35, SAND, 'r'); box(B.stone, F, uc + .98, uc + 1.0, 1.4, top, d, -.35, SAND, 'l');
    // muqarnas hood: stepped corbels closing the head of the recess
    for (let s = 0; s < 2; s++) { const w = .34, y = top - .26 * (s + 1); for (let k = -2 + s; k <= 2 - s; k++) box(B.stone, F, uc + k * .42 - w / 2, uc + k * .42 + w / 2, y + .26, y + .52, d, -.04 - s * .14, s % 2 ? RED : CREAM, 'fblr'); }
    for (const [v0, v1, arch] of [[2.0, 4.1, false], [5.6, 7.4, true]]) { B.glow.quad(F.P(uc - .55, v0, d + .01), F.P(uc + .55, v0, d + .01), F.P(uc + .55, v1, d + .01), F.P(uc - .55, v1, d + .01), F.N, WARM(arch ? .55 + r() * .3 : .25 + r() * .5), UVQ);
      if (arch) { archFill(B.glow, F, uc, v1, .55, d + .012, WARM(.5), true, 8); archRing(B.stone, F, uc, v1, .55, .2, d, d + .14, k => k % 2 ? RED : CREAM, true, 8); }
      else box(B.stone, F, uc - .75, uc + .75, v1, v1 + .28, d, d + .2, CREAM, 'fltrb');
      for (let g = 0; g < 3; g++) box(B.metal, F, uc - .3 + g * .28, uc - .27 + g * .28, v0, v1 + (arch ? .4 : 0), d + .06, d + .09, [.05, .045, .035], 'f'); for (let v = v0 + .7; v < v1; v += .7) box(B.metal, F, uc - .55, uc + .55, v, v + .03, d + .06, d + .09, [.05, .045, .035], 'f');
      box(B.stone, F, uc - .7, uc + .7, v0 - .14, v0, d, d + .25, CREAM, 'fltrb'); } }
  // carved band, cornice, stepped cresting
  box(B.stone, F, u0, u1, H - .9, H - .5, -.35, .05, SAND, 'fbt'); for (let u = u0 + .25; u < u1 - .2; u += .5) box(B.stone, F, u - .12, u + .12, H - .83, H - .57, .05, .09, CREAM, 'fltrb');
  box(B.stone, F, u0, u1, H - .5, H - .3, -.35, .22, CREAM, 'fbt'); box(B.stone, F, u0, u1, H - .3, H, -.35, .36, SAND, 'fbt');
  box(B.stone, F, u0, u1, 0, .5, -.02, .14, mul(SAND, .75), 'ft');
  merlons(B.stone, F, u0 + .1, u1 - .1, H, .2, CREAM, 'step', 1.05, .4);
}
function portal(C, lc, F, uc) { // the tall pishtaq around the Sculta portal
  const { B } = C, H = 16.5, w = 4.6, d = .55;
  for (const [a, b] of [[uc - w, uc - 3.55], [uc + 3.55, uc + w]]) for (let v = 0, k = 0; v < H - 1; v += .55, k++) box(B.stone, F, a, b, v, Math.min(H - 1, v + .55), -.35, d, stripes[k % 2], 'flr');
  for (const x of [uc - w + .02, uc + w - .02]) bakeAt(C, 'column-lo', F, x, 0, d + .05, .42, 2.4, .42);
  for (let v = 13.9, k = 0; v < H - 1; v += .55, k++) box(B.stone, F, uc - 3.55, uc + 3.55, v, v + .55, -.35, d - .1, stripes[k % 2], 'fb');
  // muqarnas rows stepping out over the doorway
  for (let s = 0; s < 4; s++) { const y = 13.9 - (4 - s) * .34, n = 9 - s; for (let k = 0; k < n; k++) { const x = uc - 3.4 + (k + .5) * 6.8 / n, wd = 6.8 / n * .66; box(B.stone, F, x - wd / 2, x + wd / 2, y + .08, y + .36, -.2, .05 + s * .13, s % 2 ? RED : CREAM, 'fblr'); box(B.stone, F, x - wd / 4, x + wd / 4, y - .12, y + .08, -.2, .02 + s * .11, CREAM, 'fblr'); } }
  box(B.stone, F, uc - w - .15, uc + w + .15, H - 1, H - .6, -.4, d + .2, SAND, 'fbtlr'); box(B.stone, F, uc - w - .3, uc + w + .3, H - .6, H - .25, -.4, d + .35, CREAM, 'fbtlr');
  merlons(B.stone, F, uc - w, uc + w, H - .25, d + .2, CREAM, 'step', .92, .4);
  if (!bakeAt(C, 'mosque-portal', F, uc, 0, -1.5, 1.34, 1.3, 1.34)) box(B.wood, F, uc - 1.8, uc + 1.8, 0, 7, -.3, -.2, [.24, .15, .08], 'f');
  box(B.paint, F, uc - 3.6, uc + 3.6, 0, 13.9, -3.4, -3.3, [.05, .035, .02], 'f');
  for (const s of [-1, 1]) lantern(C, F, uc + s * 4.05, 4.4, d + .45);
  const p = F.P(uc, 4, 2); C.signLights.push({ x: p[0], y: p[1], z: p[2], color: '#ffb060', w: 1.4 });
}
// a slim octagonal column with base and capital (about 60 triangles)
function shaft(B, F, u, d, y0, y1, r = .14) { const p = F.P(u, 0, d); drum(B.stone, p[0], p[2], y0 + .18, y1 - .28, r, r * .85, 8, [CREAM], 9); box(B.stone, F, u - r * 1.5, u + r * 1.5, y0, y0 + .18, d - r * 1.5, d + r * 1.5, SAND, 'fklrt'); drum(B.stone, p[0], p[2], y1 - .28, y1 - .1, r * .9, r * 1.7, 8, [SAND], 1); box(B.stone, F, u - r * 1.8, u + r * 1.8, y1 - .1, y1, d - r * 1.8, d + r * 1.8, CREAM, 'fklrtb'); }
function arcadeRun(C, lc, F, L) { // F is a frame on the inner column line, facing into the courtyard; the roof runs back to the wall
  const { B } = C, G = gm(lc.l), dep = G.arc, n = Math.max(2, Math.round(L / 3.1)), bw = L / n, Y = G.riwaqY, half = bw / 2 - .18, spring = Y - .5 - archApex(half, true);
  for (let q = 0; q <= n; q++) { const u = q * bw; shaft(B, F, u, -.2, .12, spring); }
  for (let q = 0; q < n; q++) { const uc = (q + .5) * bw; spandrel(B.stone, F, uc, spring, half, Y - .45, 0, q % 2 ? CREAM : mul(CREAM, .93), true, 8); soffit(B.stone, F, uc, spring, half, -.4, 0, mul(SAND, .9), true, 8); archRing(B.stone, F, uc, spring, half, .16, -.02, .07, t => t % 2 ? RED : CREAM, true, 8); }
  for (let q = 0; q <= n; q++) box(B.stone, F, Math.max(0, q * bw - .18), Math.min(L, q * bw + .18), spring, Y - .45, -.4, 0, CREAM, 'fk');
  box(B.stone, F, 0, L, Y - .45, Y - .2, -dep, .12, SAND, 'fbt'); box(B.stone, F, 0, L, Y - .2, Y, -dep, .2, CREAM, 'fbt');
  merlons(B.stone, F, .1, L - .1, Y, .1, CREAM, 'step', .8, .25);
  for (let u = bw / 2; u < L; u += bw) { lanternHang(C, F, u, spring - .1, -dep / 2); }
}
function lanternHang(C, F, u, v, d) { const { B } = C; box(B.metal, F, u - .008, u + .008, v + .2, v + 1.0, d - .008, d + .008, [.06, .05, .04], 'fk'); box(B.glow, F, u - .11, u + .11, v - .14, v + .16, d - .11, d + .11, [1.4, .95, .42], 'fkltrb'); box(B.metal, F, u - .14, u + .14, v + .16, v + .22, d - .14, d + .14, [.2, .14, .05], 'fkltrb'); }
function mosqueExtras(C, lc) {
  const { l, r } = lc, { B } = C, G = gm(l), { hallX, hallH, arc } = G;
  const x0 = l.x0, x1 = l.x1, z0 = l.z0, z1 = l.z1, cz = G.cz;
  // ---- paving of the courtyard: cream marble with a dark grid, and the roofs
  const cx0 = x0 + .5, cx1 = hallX;
  for (let x = cx0, i = 0; x < cx1 - .01; x += 1.8, i++) for (let z = z0 + .5, j = 0; z < z1 - .51; z += 1.8, j++) { const a = Math.min(cx1, x + 1.8), b = Math.min(z1 - .5, z + 1.8); B.stone.quad([x, .16, z], [a, .16, z], [a, .16, b], [x, .16, b], [0, 1, 0], (i + j) % 2 ? mul(CREAM, 1.04) : mul(CREAM, .82)); }
  B.concrete.quad([hallX, hallH - .9, z0], [x1, hallH - .9, z0], [x1, hallH - .9, z1], [hallX, hallH - .9, z1], [0, 1, 0], [.4, .36, .29]);
  // ---- hall front on the courtyard: a row of tall arched doorways
  { const q = rect(hallX, x1, z0 + .35, z1 - .35), F = makeFrame(q, '-x'), n = 7, bw = F.L / n, half = 1.55, spring = 5.2, ops = [];
    for (let i = 0; i < n; i++) ops.push({ u0: (i + .5) * bw - half, u1: (i + .5) * bw + half, v0: 0, v1: spring + archApex(half, true) });
    courses(B.stone, F, 0, hallH - .9, .55, ops, stripes, .6);
    for (let i = 0; i < n; i++) { const uc = (i + .5) * bw; spandrel(B.stone, F, uc, spring, half, spring + archApex(half, true), -.01, CREAM, true, 10); soffit(B.stone, F, uc, spring, half, -1.1, 0, SAND, true, 10); archRing(B.stone, F, uc, spring, half, .3, -.05, .12, t => t % 2 ? RED : CREAM, true, 10);
      for (const u of [uc - half, uc + half]) box(B.stone, F, u - .02, u + .02, 0, spring, -1.1, -.55, SAND, 'lr');
      B.glow.quad(F.P(uc - half, 0, -1.1), F.P(uc + half, 0, -1.1), F.P(uc + half, spring + 1.4, -1.1), F.P(uc - half, spring + 1.4, -1.1), F.N, WARM(.32 + r() * .2), UVQ);
      for (const s of [-1, 1]) box(B.wood, F, uc + s * half * .55 - .6, uc + s * half * .55 + .6, 0, 4.2, -1.06, -.98, [.26, .16, .08], 'f'); lanternHang(C, F, uc, 4.6, -.6); }
    box(B.stone, F, 0, F.L, hallH - .9, hallH - .6, -.4, .22, CREAM, 'fbt'); box(B.stone, F, 0, F.L, hallH - .6, hallH, -.4, .06, SAND, 'fbt'); merlons(B.stone, F, .2, F.L - .2, hallH, .05, CREAM, 'step', 1.1, .4); }
  // ---- ablution fountain under a little dome
  { const fx = (x0 + .35 + arc + hallX) / 2, fz = cz;
    drum(B.stone, fx, fz, .16, .9, 2.0, 2.0, 8, [CREAM], 2); disc(B.paint, fx, .86, fz, 1.85, 8, [.03, .09, .1]);
    for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2, x = fx + Math.cos(a) * 2.35, z = fz + Math.sin(a) * 2.35; drum(B.stone, x, z, .16, 3.45, .11, .09, 8, [CREAM], 4); }
    drum(B.wood, fx, fz, 3.45, 3.8, 2.7, 2.7, 8, [[.3, .2, .1]], 1); drum(B.wood, fx, fz, 3.8, 4.3, 3.1, 2.2, 8, [[.22, .14, .07]], 1); disc(B.wood, fx, 3.45, fz, 2.7, 8, [.2, .13, .07], -1);
    for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI / 2, u = (k + 1) / 6 * Math.PI / 2; drum(B.stone, fx, fz, 4.3 + Math.sin(t) * 2.1, 4.3 + Math.sin(u) * 2.1, 2.2 * Math.cos(t), 2.2 * Math.cos(u), 16, [k % 2 ? CREAM : mul(CREAM, .9)], 1); }
    wbox(B.paint, fx - .05, fx + .05, 6.4, 7.6, fz - .05, fz + .05, [.6, .45, .12], 'fklrt'); }
  // ---- drum and dome over the hall
  { const dx = G.domeX, y = hallH - .9;
    wbox(B.stone, dx - 7.2, dx + 7.2, y, y + .9, cz - 7.2, cz + 7.2, SAND, 'fkltr'); B.stone.quad([dx - 7.2, y + .9, cz - 7.2], [dx + 7.2, y + .9, cz - 7.2], [dx + 7.2, y + .9, cz + 7.2], [dx - 7.2, y + .9, cz + 7.2], [0, 1, 0], SAND);
    drum(B.stone, dx, cz, y + .9, y + .9 + G.drumH, 6.55, 6.55, 16, stripes, .52);
    for (let k = 0; k < 16; k++) { const a = (k + .5) / 16 * Math.PI * 2, nx = Math.cos(a), nz = Math.sin(a), R = 6.55 * Math.cos(Math.PI / 16) + .03, p = (du, v) => [dx + nx * R - nz * du, y + .9 + v, cz + nz * R + nx * du]; B.glow.quad(p(-.42, .5), p(.42, .5), p(.42, 2.0), p(-.42, 2.0), [nx, 0, nz], WARM(.45 + r() * .3), UVQ); B.glow.tri(p(-.42, 2.0), p(.42, 2.0), p(0, 2.45), [nx, 0, nz], WARM(.45)); }
    drum(B.stone, dx, cz, y + .9 + G.drumH, y + 1.2 + G.drumH, 6.85, 6.85, 16, [CREAM], 1); disc(B.stone, dx, y + 1.2 + G.drumH, cz, 6.85, 16, SAND);
    ringMerlons(B.stone, dx, cz, y + 1.2 + G.drumH, 6.6, 28, .42, .55, CREAM);
    bake(C, 'dome', [dx, y + 1.2 + G.drumH, cz], 0, 1.27);
    for (const [ax, az] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) { const x = dx + ax, z = cz + az; drum(B.stone, x, z, y + .9, y + 2.3, .9, .9, 8, stripes, .47); for (let k = 0; k < 4; k++) { const t = k / 4 * Math.PI / 2, u = (k + 1) / 4 * Math.PI / 2; drum(B.stone, x, z, y + 2.3 + Math.sin(t) * 1.3, y + 2.3 + Math.sin(u) * 1.3, Math.max(.02, .95 * Math.cos(t)), Math.max(.02, .95 * Math.cos(u)), 10, [CREAM], 1); } wbox(B.paint, x - .03, x + .03, y + 3.55, y + 4.3, z - .03, z + .03, [.6, .45, .12], 'fklrt'); } }
  bake(C, 'minaret', [G.mx, 0, G.mz], 0, 1.08);
  for (const [y, rad] of [[25.9, 2.75], [32.6, 2.2]]) for (const [nx, nz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) C.balcony?.({ x: G.mx + nx * 1.5, y, z: G.mz + nz * 1.5, nx, nz, wd: rad * 1.6, D: rad - 1.5, top: .3 });
}
export const grandmosque = {
  side: false, roof: false, top: 13.5,
  setup(lc) { lc.wall = CREAM; lc.trim = SAND; lc.stone = SAND; lc.balcCol = SAND; lc.frameCol = [.25, .15, .08]; lc.shutP = 0; lc.shutCol = WOOD(); lc.P.lit = .3;
    lc.far = { wall: CREAM, trim: SAND, build(K, lc) { const l = lc.l, G = gm(l), t = .9;
      K.box(l.x0, l.x0 + t, 0, G.wallH, l.z0, l.z1, CREAM); K.box(l.x0, G.hallX, 0, G.wallH, l.z0, l.z0 + t, mul(RED, 1.3)); K.box(l.x0, G.hallX, 0, G.wallH, l.z1 - t, l.z1, mul(RED, 1.3)); K.box(G.hallX, l.x1, 0, G.hallH, l.z0, l.z1, CREAM);
      for (let y = 1.5; y < 10; y += 2.2) K.box(l.x0 - .05, l.x0, y, y + 1, l.z0, l.z1, mul(RED, 1.1));
      for (let y = 1.5; y < 10; y += 2.2) { K.box(l.x0, G.hallX, y, y + 1, l.z0 - .05, l.z0, mul(RED, 1.1)); K.box(G.hallX, l.x1 + .05, y, y + 1, l.z0 - .06, l.z1 + .06, mul(RED, 1.1)); K.box(l.x0, G.hallX, y, y + 1, l.z1, l.z1 + .05, mul(RED, 1.1)); }
      K.box(l.x0 - .5, l.x0 + .2, 0, 16.3, G.cz - 4.6, G.cz + 4.6, SAND);
      K.cyl(G.domeX, G.cz, G.hallH - .9, G.hallH + 2.9, 6.55, 6.55, CREAM, 16); K.dome(G.domeX, G.hallH + 2.9, G.cz, 6.3, 14, mul(CREAM, .92), 16);
      K.cyl(G.mx, G.mz, 0, 26, 2.3, 2.1, CREAM, 8); K.cyl(G.mx, G.mz, 25.6, 27, 2.8, 2.8, SAND, 12); K.cyl(G.mx, G.mz, 27, 33, 1.5, 1.35, CREAM, 12); K.cyl(G.mx, G.mz, 32.4, 33.6, 2.2, 2.2, SAND, 12); K.cyl(G.mx, G.mz, 33.6, 37, .9, .9, CREAM, 8); K.dome(G.mx, 37, G.mz, 1.1, 3, CREAM, 10);
    } }; },
  facade(C, lc, F) {
    const l = lc.l, G = gm(l), L = F.L;
    const x0 = l.x0, z0 = l.z0, z1 = l.z1, arc = G.arc, hallX = G.hallX, iz0 = z0 + .35 + arc, iz1 = z1 - .35 - arc; // each face also builds the arcade behind it, to keep the work slices short
    if (F.face === '-x') { const a = makeFrame(rect(x0, x0 + .35 + arc, iz0, iz1), '+x'); arcadeRun(C, lc, a, a.L); }
    if (F.face === '-z') { const a = makeFrame(rect(x0 + .35, hallX, z0, z0 + .35 + arc), '+z'); arcadeRun(C, lc, a, a.L); }
    if (F.face === '+z') { const a = makeFrame(rect(x0 + .35, hallX, z1 - .35 - arc, z1), '-z'); arcadeRun(C, lc, a, a.L); }
    if (F.face === '-x') { const uc = G.cz - l.z0; mosqueWall(C, lc, F, G.wallH, 0, uc - 4.6); mosqueWall(C, lc, F, G.wallH, uc + 4.6, L); portal(C, lc, F, uc); }
    else if (F.face === '+x') mosqueWall(C, lc, F, G.hallH, 0, L);
    else { // the side walls step up where the prayer hall begins
      const split = G.hallX - l.x0; if (F.face === '-z') { mosqueWall(C, lc, F, G.hallH, 0, L - split); mosqueWall(C, lc, F, G.wallH, L - split, L); } else { mosqueWall(C, lc, F, G.wallH, 0, split); mosqueWall(C, lc, F, G.hallH, split, L); } }
  },
  extras: mosqueExtras,
  colliders(l) {
    const G = gm(l), { x0, x1, z0, z1 } = l, t = .9, o = [boxOf(x0, x0 + t, 0, G.wallH, z0, z1), boxOf(x0, G.hallX, 0, G.wallH, z0, z0 + t), boxOf(x0, G.hallX, 0, G.wallH, z1 - t, z1), boxOf(G.hallX, x1, 0, G.hallH - .9, z0, z1)];
    o.push(boxOf(x0 - .55, x0 + .4, 0, 16.3, G.cz - 4.6, G.cz + 4.6));
    const y = G.riwaqY, a = G.arc + .35; o.push(boxOf(x0, x0 + a, y - .45, y, z0 + a, z1 - a), boxOf(x0, G.hallX, y - .45, y, z0, z0 + a), boxOf(x0, G.hallX, y - .45, y, z1 - a, z1));
    const dy = G.hallH - .9; o.push(boxOf(G.domeX - 7.2, G.domeX + 7.2, dy, dy + .9, G.cz - 7.2, G.cz + 7.2), boxOf(G.domeX - 5.8, G.domeX + 5.8, dy + .9, dy + 1.2 + G.drumH, G.cz - 5.8, G.cz + 5.8));
    const b = dy + 1.2 + G.drumH; for (const [h0, h1, r] of [[0, 5, 5.6], [5, 8.5, 4.3], [8.5, 11.5, 2.4]]) o.push(boxOf(G.domeX - r, G.domeX + r, b + h0, b + h1, G.cz - r, G.cz + r));
    const m = (h0, h1, r) => boxOf(G.mx - r, G.mx + r, h0, h1, G.mz - r, G.mz + r); o.push(m(0, 25.6, 2.05), m(25.6, 26.0, 2.75), m(26, 32.3, 1.45), m(32.3, 32.7, 2.2), m(32.7, 40.2, .9));
    return o;
  },
};

// ================================================================= GATES: the passage along l.pass is really open
const gateG = l => { const p = l.pass, great = p.h >= 6.5, ax = p.axis, W = ax === 'x' ? l.z1 - l.z0 : l.x1 - l.x0, LEN = ax === 'x' ? l.x1 - l.x0 : l.z1 - l.z0;
  const pier = great ? 2.3 : 1.0, half = W / 2 - pier, spring = p.h - archApex(half, true), TOP = great ? 12.6 : SHOP_H + 2 * FLOOR_H; return { great, ax, W, LEN, pier, half, spring, TOP, h: p.h, towerR: 2.35 }; };
const gtowers = l => [[l.x0 + .15, l.z0 + .9], [l.x1 - .15, l.z0 + .9]];
function gateFacade(C, lc, F) {
  const { l } = lc, { B } = C, G = gateG(l), L = F.L, uc = L / 2, wall = lc.wall, { half, spring, h, TOP } = G, cs = [wall, mul(wall, .9), mul(wall, 1.05)];
  const op = { u0: uc - half, u1: uc + half, v0: 0, v1: h };
  courses(B.stone, F, 0, TOP, .55, [op], cs, .8);
  spandrel(B.stone, F, uc, spring, half, h, -.01, mul(wall, .93), true, 12);
  archRing(B.stone, F, uc, spring, half, .55, -.3, .16, k => k % 2 ? CREAM : (G.great ? mul(RED, 1.1) : mul(wall, .8)), true, 12);
  if (G.great) archRing(B.stone, F, uc, spring, half + .55, .2, -.1, .3, wall, true, 12);
  for (const s of [-1, 1]) box(B.stone, F, s < 0 ? uc - half - .55 : uc + half, s < 0 ? uc - half : uc + half + .55, spring - .3, spring, -.1, .28, mul(wall, 1.1), 'fltrb');
  // string courses, windows, a mashrabiya or two, machicolation and cresting
  box(B.stone, F, 0, L, h + .7, h + .95, -.05, .2, mul(wall, 1.1), 'fbt');
  const wy = h + 1.5;
  if (!G.great) { mashrabiya(C, lc, F, uc, wy + .5, 2.0, 2.3, .62); for (const u of [1.0, L - 1.0]) { box(B.paint, F, u - .3, u + .3, wy + .8, wy + 2.2, 0, .012, [.02, .015, .01], 'f'); archRing(B.stone, F, u, wy + 2.2, .3, .14, -.02, .1, CREAM, true, 6); box(B.stone, F, u - .45, u + .45, wy + .62, wy + .8, 0, .14, CREAM, 'fltrb'); } }
  else for (const u of [uc - 1.3, uc, uc + 1.3]) { box(B.paint, F, u - .22, u + .22, wy, wy + 1.3, 0, .012, [.02, .015, .01], 'f'); archRing(B.stone, F, u, wy + 1.3, .22, .16, -.02, .12, CREAM, true, 6); }
  for (let u = .35; u < L - .2; u += .8) for (let s = 0; s < 3; s++) box(B.stone, F, u - .14, u + .14, TOP - .25 * (s + 1), TOP - .25 * s, 0, .5 - .16 * s, wall, 'flrb');
  box(B.stone, F, 0, L, TOP, TOP + 1.0, .1, .5, wall, 'fktblr'); merlons(B.stone, F, .1, L - .1, TOP + 1.0, .5, mul(wall, 1.05), G.great ? 'square' : 'step', G.great ? 1.15 : .85, .4);
  for (const s of [-1, 1]) lantern(C, F, uc + s * (half + (G.great ? .0 : .5)), G.great ? spring - .5 : spring - .2, G.great ? .45 : .4);
}
function gateExtras(C, lc) {
  const { l, r } = lc, { B } = C, G = gateG(l), { half, spring, h, TOP, LEN, pier } = G, wall = lc.wall;
  const faces = l.faces, F = makeFrame(l, faces[0]), uc = F.L / 2;
  // passage walls, vault, floor shadow
  for (const s of [-1, 1]) { const u = uc + s * half; for (let v = 0, k = 0; v < spring - .01; v += .55, k++) { const v1 = Math.min(spring, v + .55); B.stone.quad(F.P(u, v, -LEN), F.P(u, v, 0), F.P(u, v1, 0), F.P(u, v1, -LEN), [-s * F.tx, 0, -s * F.tz], k % 2 ? mul(wall, .86) : wall); }
    box(B.stone, F, s < 0 ? u : u - .18, s < 0 ? u + .18 : u, 0, .45, -LEN, 0, mul(wall, .75), 'ft' + (s < 0 ? 'r' : 'l'));
    for (let d = -2; d > -LEN + 1; d -= 3.2) { box(B.paint, F, u - .03, u + .03, .9, 2.7, d - .65, d + .65, [.05, .035, .02], s < 0 ? 'r' : 'l'); for (let v = 2.7, k = 0; k < 3; k++) box(B.stone, F, u - .06, u + .06, v + k * .12, v + k * .12 + .12, d - .65 + k * .18, d + .65 - k * .18, mul(wall, 1.1), (s < 0 ? 'r' : 'l') + 'fktb'); } }
  soffit(B.stone, F, uc, spring, half, -LEN, 0, mul(wall, .82), true, 12);
  for (const d of [-.35, -LEN / 2, -LEN + .35]) archRing(B.stone, F, uc, spring, half - .22, .22, d - .25, d + .25, k => k % 2 ? mul(wall, .8) : wall, true, 12);
  // the hanging lantern lights the passage
  const ly = Math.min(h - 1.5, spring + .1), d = -LEN / 2;
  box(B.metal, F, uc - .015, uc + .015, ly + .55, h - .02, d - .015, d + .015, [.06, .05, .04], 'fklr');
  box(B.glow, F, uc - .26, uc + .26, ly - .2, ly + .38, d - .26, d + .26, [2.4, 1.6, .7], 'fkltrb');
  for (const [a, b, w] of [[ly + .38, ly + .55, .34], [ly - .34, ly - .2, .2]]) box(B.metal, F, uc - w, uc + w, a, b, d - w, d + w, [.3, .2, .06], 'fkltrb');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(B.metal, F, uc + sx * .25 - .025, uc + sx * .25 + .025, ly - .2, ly + .38, d + sz * .25 - .025, d + sz * .25 + .025, [.2, .14, .05], 'fklr');
  { const p = F.P(uc, ly, d); C.signLights.push({ x: p[0], y: p[1], z: p[2], color: '#ffa850', w: 2 }); }
  // warm spill on the vault
  B.decal.quad(F.P(uc - 1.4, h - .03, d - 1.4), F.P(uc + 1.4, h - .03, d - 1.4), F.P(uc + 1.4, h - .03, d + 1.4), F.P(uc - 1.4, h - .03, d + 1.4), [0, -1, 0], [.05, .05, .05], UVQ);
  // outer side walls and the roof
  for (const face of FACES) if (!faces.includes(face)) { const S = makeFrame(l, face); courses(B.stone, S, 0, TOP + .5, .55, [], [wall, mul(wall, .9)], .02); merlons(B.stone, S, .2, S.L - .2, TOP + .5, 0, wall, G.great ? 'square' : 'step', 1.1, .35); }
  B.concrete.quad([l.x0, TOP + .05, l.z0], [l.x1, TOP + .05, l.z0], [l.x1, TOP + .05, l.z1], [l.x0, TOP + .05, l.z1], [0, 1, 0], [.4, .35, .27]);
  if (G.great) for (const [x, z] of gtowers(l)) { const R = G.towerR, H = 16.2;
    drum(B.stone, x, z, 0, .9, R + .28, R + .2, 20, [mul(wall, .8)], 1); drum(B.stone, x, z, .9, H - 1.2, R + .08, R - .08, 20, [wall, mul(wall, .9), mul(wall, 1.04)], .55);
    for (const y of [h + .7, H - 1.2]) drum(B.stone, x, z, y, y + .28, R + .26, R + .26, 20, [mul(wall, 1.1)], 1);
    drum(B.stone, x, z, H - 1.2, H - .6, R, R + .45, 20, [mul(wall, .95)], 1); drum(B.stone, x, z, H - .6, H + .5, R + .45, R + .45, 20, [wall], .55); disc(B.stone, x, H, z, R + .45, 20, mul(wall, .8));
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, px = x + Math.cos(a) * (R + .28), pz = z + Math.sin(a) * (R + .28); drum(B.stone, px, pz, H + .5, H + 1.3, .3, .3, 6, [mul(wall, 1.05)], 1); disc(B.stone, px, H + 1.3, pz, .3, 6, wall); }
    for (const y of [4.5, 9.6]) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + .5, nx = Math.cos(a), nz = Math.sin(a), rr = R + .06, p = (du, v) => [x + nx * rr - nz * du, y + v, z + nz * rr + nx * du]; B.paint.quad(p(-.09, 0), p(.09, 0), p(.09, 1.1), p(-.09, 1.1), [nx, 0, nz], [.02, .015, .01]); }
  }
  else { const x = (l.x0 + l.x1) / 2, z = (l.z0 + l.z1) / 2; wbox(B.stone, x - 1.6, x + 1.6, TOP, TOP + 1.6, z - 1.6, z + 1.6, wall, 'fkltr'); for (let k = 0; k < 4; k++) { const t = k / 4 * Math.PI / 2, u = (k + 1) / 4 * Math.PI / 2; drum(B.stone, x, z, TOP + 1.6 + Math.sin(t) * 1.7, TOP + 1.6 + Math.sin(u) * 1.7, Math.max(.02, 1.5 * Math.cos(t)), Math.max(.02, 1.5 * Math.cos(u)), 12, [CREAM, SAND], 1); } }
}
export const gate = {
  side: false, roof: false,
  setup(lc, r) { const great = gateG(lc.l).great; lc.wall = col(great ? '#cdb78c' : '#c6ab7d'); lc.stone = lc.wall; lc.trim = lc.wall; lc.balcCol = lc.wall; lc.shutP = 0; lc.shutCol = WOOD(); lc.woodCol = [.3, .17, .07]; lc.frameCol = [.25, .15, .08];
    lc.far = { wall: lc.wall, trim: mul(lc.wall, 1.1), build(K, lc) { const l = lc.l, G = gateG(l), w = lc.wall;
      if (G.ax === 'x') { K.box(l.x0, l.x1, 0, G.h, l.z0, l.z0 + G.pier, w); K.box(l.x0, l.x1, 0, G.h, l.z1 - G.pier, l.z1, w); } else { K.box(l.x0, l.x0 + G.pier, 0, G.h, l.z0, l.z1, w); K.box(l.x1 - G.pier, l.x1, 0, G.h, l.z0, l.z1, w); }
      K.box(l.x0, l.x1, G.h, G.TOP + 1.2, l.z0, l.z1, w);
      if (G.great) for (const [x, z] of gtowers(l)) { K.cyl(x, z, 0, 15, G.towerR, G.towerR, w, 10); K.cyl(x, z, 15, 17.3, G.towerR + .45, G.towerR + .45, mul(w, .95), 10); } } }; },
  facade: gateFacade, extras: gateExtras,
  colliders(l) {
    const G = gateG(l), { h, pier, TOP } = G, o = [];
    if (G.ax === 'x') o.push(boxOf(l.x0, l.x1, 0, h, l.z0, l.z0 + pier), boxOf(l.x0, l.x1, 0, h, l.z1 - pier, l.z1)); else o.push(boxOf(l.x0, l.x0 + pier, 0, h, l.z0, l.z1), boxOf(l.x1 - pier, l.x1, 0, h, l.z0, l.z1));
    o.push(boxOf(l.x0, l.x1, h, TOP + .05, l.z0, l.z1));
    if (G.great) for (const [x, z] of gtowers(l)) { const R = G.towerR; o.push(boxOf(x - R * .85, x + R * .85, 0, 16.2, z - R * .85, z + R * .85)); }
    else { const x = (l.x0 + l.x1) / 2, z = (l.z0 + l.z1) / 2; for (const [r, y] of [[1.6, 1.6], [1.25, 2.4], [.8, 3.05]]) o.push(boxOf(x - r, x + r, TOP, TOP + y, z - r, z + r)); }
    return o;
  },
};
