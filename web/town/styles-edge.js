// The two edges of the city: the long neoclassical ministry closing the square, and the old city wall.
import { LOTS } from './plan.js';
import { makeFrame, box, wbox, put, col, mul, jit, pick, archRing, archFill, archApex } from './buildings-core.js';
import { wallRow, sootBand, T } from './buildings-facade.js';
import { bakeAt, courses, spandrel, soffit, drum, disc, merlons, ringMerlons, boxOf, rect, hash, UVQ } from './styles-kit.js';

// ================================================================= PALACE (62 m ministry)
const PW = col('#e4d8bc'), PT = col('#efe7d2'), PB = col('#bfae8c');
const PAL = { set: 2.8, g: 5.0, floor: 4.4, main: 14.4, attic: 16.0, center: 19.6, cw: 20, wing: 7 }; // heights and the half sizes of the central block and end pavilions
const pal = l => { const z = l.z1 - PAL.set, cx = (l.x0 + l.x1) / 2; return { z, cx, body: rect(l.x0, l.x1, l.z0, z) }; };
function palWindow(C, lc, F, uc, v0, w, h, head) {
  const { B, I } = C, { r } = lc, lit = r() < .14;
  put(I.glass, F, uc, v0 + h / 2, -.3, 0, w, h, 1, lit ? [1, .66, .34] : [.035, .05, .065]);
  box(B.wood, F, uc - .03, uc + .03, v0, v0 + h, -.3, -.24, [.25, .3, .24], 'f'); box(B.wood, F, uc - w / 2, uc + w / 2, v0 + h * .7, v0 + h * .7 + .06, -.3, -.24, [.25, .3, .24], 'f');
  box(B.plaster, F, uc - w / 2 - .18, uc - w / 2, v0, v0 + h, 0, .09, PT, 'flr'); box(B.plaster, F, uc + w / 2, uc + w / 2 + .18, v0, v0 + h, 0, .09, PT, 'flr'); box(B.stone, F, uc - w / 2 - .25, uc + w / 2 + .25, v0 - .14, v0, 0, .2, PT, 'fltb');
  if (head === 'ped') { box(B.stone, F, uc - w / 2 - .3, uc + w / 2 + .3, v0 + h + .14, v0 + h + .28, 0, .24, PT, 'fbtlr'); const y = v0 + h + .28; B.stone.tri(F.P(uc - w / 2 - .3, y, .16), F.P(uc + w / 2 + .3, y, .16), F.P(uc, y + .45, .16), F.N, PT); }
  else if (head === 'arch') archRing(B.stone, F, uc, v0 + h, w / 2, .18, 0, .12, PT, false, 8);
  else box(B.stone, F, uc - w / 2 - .25, uc + w / 2 + .25, v0 + h, v0 + h + .22, 0, .16, PT, 'fbtlr');
}
// one block of the elevation between heights, in its own frame: rustication, two storeys, entablature, balustrade
function palBlock(C, lc, F, o) {
  const { B } = C, { r } = lc, L = F.L, n = Math.max(1, Math.round(L / 3.4)), bw = L / n, us = [...Array(n)].map((_, i) => (i + .5) * bw), { g, floor, main } = PAL;
  const ground = us.map((u, i) => ({ u0: u - .75, u1: u + .75, v0: 1.2, v1: 3.2, u })).filter(a => !(o.door && Math.abs(a.u - L / 2) < 6));
  const gops = ground.concat(o.door ? [-3.4, 0, 3.4].map(d => ({ u0: L / 2 + d - 1.2, u1: L / 2 + d + 1.2, v0: 0, v1: 3.1 + 1.2 })) : []);
  courses(B.stone, F, 0, g - .4, .46, gops, [mul(PB, 1.05), mul(PB, .92)], T);
  for (const a of ground) { put(C.I.glass, F, a.u, 2.2, -.3, 0, 1.5, 2.0, 1, r() < .12 ? [1, .66, .34] : [.03, .04, .05]); archRing(B.stone, F, a.u, 3.2, .75, .3, -.02, .12, k => k % 2 ? PB : PT, false, 8); spandrel(B.stone, F, a.u, 3.2, .75, 3.2 + .001, 0, PB, false, 4); archFill(B.glow, F, a.u, 3.2, .75, .006, [.16, .12, .08], false, 8);
    for (let k = 0; k < 6; k++) box(B.metal, F, a.u0 + .15 + k * .24, a.u0 + .18 + k * .24, 1.2, 3.2, -.14, -.1, [.06, .055, .045], 'f'); }
  if (o.door) for (const d of [-3.4, 0, 3.4]) { const u = L / 2 + d; box(B.wood, F, u - 1.2, u + 1.2, 0, 3.1, -.42, -.34, [.22, .14, .07], 'f'); box(B.paint, F, u - .02, u + .02, 0, 3.1, -.35, -.32, [.02, .015, .01], 'f'); spandrel(B.stone, F, u, 3.1, 1.2, 4.3, -.02, PB, false, 10); archFill(B.glow, F, u, 3.1, 1.2, -.3, [.85, .6, .3], false, 10); archRing(B.stone, F, u, 3.1, 1.2, .35, -.3, .16, k => k % 2 ? PB : PT, false, 10); }
  box(B.stone, F, -.05, L + .05, g - .4, g - .2, -.1, .22, PT, 'fbtlr'); box(B.stone, F, -.05, L + .05, g - .2, g, -.1, .34, PT, 'fbtlr');
  for (let k = 0; k < 2; k++) { const b = g + k * floor, h = k ? 2.3 : 2.8, ops = us.map(u => ({ u0: u - .7, u1: u + .7, v0: b + .9, v1: b + .9 + h }));
    wallRow(B.plaster, F, b, b + floor, ops, o.wall || PW, T); for (const u of us) palWindow(C, lc, F, u, b + .9, 1.4, h, k ? (o.arch ? 'arch' : 'flat') : 'ped'); }
  const e = g + 2 * floor; // = 13.8
  box(B.stone, F, -.1, L + .1, e, e + .25, -.1, .18, PT, 'fbtlr'); box(B.plaster, F, 0, L, e + .25, e + .5, -.1, .06, PW, 'f'); box(B.stone, F, -.25, L + .25, e + .5, main, -.1, .55, PT, 'fbtlr');
  for (let u = .25; u < L - .1; u += .42) box(B.stone, F, u - .09, u + .09, e + .32, e + .5, .05, .32, PT, 'fblr');
  if (o.pilasters) for (let i = 0; i <= n; i++) { const u = Math.min(L - .3, Math.max(.3, i * bw)); box(B.plaster, F, u - .28, u + .28, g, e, 0, .16, PT, 'flr'); box(B.stone, F, u - .36, u + .36, e - .35, e, 0, .26, PT, 'fltrb'); box(B.stone, F, u - .36, u + .36, g, g + .3, 0, .26, PT, 'fltr'); }
  sootBand(B, F, 0, L, e - 1.2, e, .6);
}
function balustrade(C, F, u0, u1, y, d) { const { B } = C; box(B.stone, F, u0, u1, y, y + .18, d - .3, d, PT, 'fkt'); box(B.stone, F, u0, u1, y + .86, y + 1.02, d - .34, d + .04, PT, 'fktb');
  for (let u = u0 + .25; u < u1 - .15; u += .36) box(B.stone, F, u - .07, u + .07, y + .18, y + .86, d - .22, d - .08, PT, 'fklr');
  const n = Math.max(1, Math.round((u1 - u0) / 3.4)); for (let i = 0; i <= n; i++) { const u = Math.min(u1 - .2, Math.max(u0 + .2, u0 + i * (u1 - u0) / n)); box(B.stone, F, u - .22, u + .22, y, y + 1.1, d - .38, d + .08, PT, 'fkltr'); box(B.stone, F, u - .12, u + .12, y + 1.1, y + 1.45, d - .28, d - .02, PT, 'fkltr'); } }
export const palace = {
  side: false, roof: false, top: PAL.main,
  setup(lc) { lc.wall = PW; lc.trim = PT; lc.stone = PB; lc.balcCol = PT; lc.frameCol = [.3, .35, .28]; lc.shutP = 0; lc.shutCol = [.2, .3, .22];
    lc.far = { wall: PW, trim: PT, build(K, lc) { const l = lc.l, P = pal(l), q = P.body, F = makeFrame(q, '+z');
      K.face(F, 0, PAL.main, { wall: PW, win: 'grid', bay: 3.4, winW: 1.4, winH: 2.4, sill: .9, floorH: PAL.floor });
      for (const f of ['+x', '-x', '-z']) K.face(makeFrame(q, f), 0, PAL.main, { wall: PW, win: 'none' });
      K.box(q.x0, q.x1, PAL.main - .5, PAL.main, q.z0, q.z1 + .5, PT); K.box(q.x0, q.x1, PAL.main, PAL.main + 1, q.z1 - .3, q.z1, PT);
      K.box(P.cx - PAL.cw / 2, P.cx + PAL.cw / 2, PAL.main, PAL.center, q.z0 + 3, q.z1 - 1, PW); K.dome(P.cx, PAL.center, (q.z0 + q.z1) / 2, 5, 4.5, PB, 14);
      for (let x = P.cx - 9; x <= P.cx + 9; x += 3.6) K.cyl(x, q.z1 + 1.6, PAL.g, PAL.main - .6, .55, .48, PT, 6);
      K.box(P.cx - 10.5, P.cx + 10.5, PAL.main - .6, PAL.main + .9, q.z1, q.z1 + 2.3, PT); } }; },
  facade(C, lc, F) {
    const { B } = C, l = lc.l, P = pal(l), q = P.body, { g, main, cw, wing, set } = PAL, W = l.x1 - l.x0, mid = W / 2;
    const front = makeFrame(q, '+z'), slice = (a, b, shift) => { const s = makeFrame(rect(q.x0 + a, q.x0 + b, q.z0, q.z1 + shift), '+z'); return s; };
    // end pavilions step forward, wings recede, the centre carries the giant order
    for (const [a, b] of [[0, wing], [W - wing, W]]) { const s = slice(a, b, 1.1); palBlock(C, lc, s, { pilasters: true, arch: true }); for (const [u, f] of [[0, 'l'], [s.L, 'r']]) courses(B.stone, makeFrame(rect(q.x0 + a, q.x0 + b, q.z1, q.z1 + 1.1), f === 'l' ? '-x' : '+x'), 0, main - .1, .9, [], [PW, mul(PW, .95)], .02); balustrade(C, s, 0, s.L, main, .1); }
    for (const [a, b] of [[wing, mid - cw / 2], [mid + cw / 2, W - wing]]) { const s = slice(a, b, 0); palBlock(C, lc, s, {}); balustrade(C, s, 0, s.L, main, .05);
      for (let i = 0; i <= 3; i++) { const u = .5 + i * (s.L - 1) / 3; bakeAt(C, 'column-lo', s, u, g, .5, .7, (13.8 - g) / 6, .7); box(B.stone, s, u - .55, u + .55, 0, g, 0, .95, mul(PB, .95), 'fltr'); box(B.stone, s, u - .6, u + .6, 13.8, main - .1, 0, 1.0, PT, 'fltrb'); } }
    const c = slice(mid - cw / 2, mid + cw / 2, 0); palBlock(C, lc, c, { door: true, wall: mul(PW, 1.04) });
    // the portico: eight giant columns on pedestals, entablature and a pediment
    const D = 2.3;
    for (let i = 0; i < 8; i++) { const u = 1.0 + i * (cw - 2) / 7; box(B.stone, c, u - .7, u + .7, 0, g - 1.0, .9, D, mul(PB, .95), 'fkltr'); box(B.stone, c, u - .8, u + .8, g - 1.0, g - .7, .8, D + .1, PT, 'fkltrb'); bakeAt(C, 'column', c, u, g - .7, 1.6, 1.0, (13.8 - g + .7) / 6, 1.0); }
    box(B.stone, c, .1, cw - .1, 13.8, 14.3, 0, D, PT, 'fbtlr'); box(B.plaster, c, .2, cw - .2, 14.3, 15.1, 0, D - .1, PW, 'flr');
    box(B.stone, c, -.3, cw + .3, 15.1, 15.45, 0, D + .5, PT, 'fbtlr');
    for (let u = .5; u < cw; u += .55) box(B.stone, c, u - .12, u + .12, 14.85, 15.1, D - .1, D + .3, PT, 'fblr');
    // pediment with a carved rosette
    { const y = 15.45, h = 3.3, d = D + .2; B.plaster.tri(c.P(.2, y, d - .3), c.P(cw - .2, y, d - .3), c.P(cw / 2, y + h - .2, d - .3), c.N, mul(PW, .92));
      for (const [a, b] of [[-.3, cw / 2], [cw / 2, cw + .3]]) { const va = a < 0 ? y : y + h, vb = a < 0 ? y + h : y; B.stone.quad(c.P(a, va, d), c.P(b, vb, d), c.P(b, vb + .45, d), c.P(a, va + .45, d), c.N, PT); B.stone.quad(c.P(a, va + .45, 0), c.P(b, vb + .45, 0), c.P(b, vb + .45, d), c.P(a, va + .45, d), [0, 1, 0], mul(PB, .9)); B.stone.quad(c.P(a, va, d - .3), c.P(b, vb, d - .3), c.P(b, vb, d), c.P(a, va, d), [0, -1, 0], PT); }
      const p = c.P(cw / 2, y + 1.3, d - .26); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, b = (k + 1) / 16 * Math.PI * 2, R = k % 2 ? 1.0 : .62, S = k % 2 ? .62 : 1.0; B.stone.tri(p, c.P(cw / 2 + Math.cos(a) * R, y + 1.3 + Math.sin(a) * R, d - .26), c.P(cw / 2 + Math.cos(b) * S, y + 1.3 + Math.sin(b) * S, d - .26), c.N, PT); } }
    // steps down to the square
    for (let s = 0; s < 3; s++) box(B.stone, c, -.6 + s * .25, cw + .6 - s * .25, s * .12, (s + 1) * .12, D, D + 1.2 - s * .35 < D + .1 ? D + .1 : D + 1.2 - s * .35, mul(PB, 1.1), 'fltr');
    for (const d of [-7.4, -2.2, 2.2, 7.4]) { const u = cw / 2 + d; box(B.metal, c, u - .03, u + .03, 3.9, 4.0, 0, .35, [.1, .08, .05], 'ftb'); box(B.glow, c, u - .16, u + .16, 3.45, 3.9, .25, .55, [1.4, 1.0, .5], 'fkltrb'); }
    const p = c.P(cw / 2, 4, 3); C.signLights.push({ x: p[0], y: p[1], z: p[2], color: '#ffc070', w: 1.2 });
  },
  extras(C, lc) {
    const { B } = C, l = lc.l, P = pal(l), q = P.body, { main, center, cw } = PAL, cz = (q.z0 + q.z1) / 2;
    // plain sides and back
    for (const f of ['+x', '-x', '-z']) { const F = makeFrame(q, f); courses(B.plaster, F, 0, main - .4, 2.4, [], [PW, mul(PW, .96)], .02); box(B.stone, F, -.2, F.L + .2, main - .4, main, -.05, .4, PT, 'fbtlr'); balustrade(C, F, 0, F.L, main, 0); }
    B.concrete.quad([q.x0, main, q.z0], [q.x1, main, q.z0], [q.x1, main, q.z1], [q.x0, main, q.z1], [0, 1, 0], [.4, .36, .3]);
    // the raised centre with its lantern dome
    const a = rect(P.cx - cw / 2 + .5, P.cx + cw / 2 - .5, q.z0 + 3, q.z1 - 2);
    for (const f of ['+x', '-x', '+z', '-z']) { const F = makeFrame(a, f), n = Math.max(2, Math.round(F.L / 2.8)), bw = F.L / n, ops = [...Array(n)].map((_, i) => ({ u0: (i + .5) * bw - .55, u1: (i + .5) * bw + .55, v0: main + 1.6, v1: main + 3.5 }));
      wallRow(B.plaster, F, main, center, ops, PW, .35); for (const o of ops) palWindow(C, lc, F, (o.u0 + o.u1) / 2, o.v0, 1.1, 1.9, 'arch'); box(B.stone, F, -.3, F.L + .3, center, center + .35, -.1, .45, PT, 'fbtlr'); balustrade(C, F, 0, F.L, center + .35, .1); }
    B.concrete.quad([a.x0, center + .35, a.z0], [a.x1, center + .35, a.z0], [a.x1, center + .35, a.z1], [a.x0, center + .35, a.z1], [0, 1, 0], [.4, .36, .3]);
    drum(B.stone, P.cx, cz - .5, center + .35, center + 2.4, 5.2, 5.2, 16, [PT], 1); disc(B.stone, P.cx, center + 2.4, cz - .5, 5.4, 16, PT);
    for (let k = 0; k < 12; k++) { const an = k / 12 * Math.PI * 2, x = P.cx + Math.cos(an) * 5.25, z = cz - .5 + Math.sin(an) * 5.25; wbox(B.stone, x - .2, x + .2, center + .35, center + 2.5, z - .2, z + .2, PT, 'fklr'); }
    const green = [.2, .34, .3];
    for (let k = 0; k < 7; k++) { const t = k / 7 * Math.PI / 2, u = (k + 1) / 7 * Math.PI / 2; drum(B.plaster, P.cx, cz - .5, center + 2.4 + Math.sin(t) * 4.2, center + 2.4 + Math.sin(u) * 4.2, 4.8 * Math.cos(t), 4.8 * Math.cos(u), 20, [green], 1); }
    drum(B.stone, P.cx, cz - .5, center + 6.5, center + 7.9, .6, .6, 8, [PT], 2); drum(B.plaster, P.cx, cz - .5, center + 7.9, center + 8.7, .75, .05, 8, [green], 1); wbox(B.paint, P.cx - .04, P.cx + .04, center + 8.6, center + 10.2, cz - .54, cz - .46, [.6, .45, .12], 'fklr');
  },
  colliders(l) {
    const P = pal(l), q = P.body, { main, center, cw, wing, g } = PAL, o = [boxOf(q.x0, q.x1, 0, main, q.z0, q.z1)];
    for (const [a, b] of [[0, wing], [l.x1 - l.x0 - wing, l.x1 - l.x0]]) o.push(boxOf(q.x0 + a, q.x0 + b, 0, main, q.z1, q.z1 + 1.1));
    o.push(boxOf(P.cx - cw / 2 - .3, P.cx + cw / 2 + .3, 13.8, 15.45, q.z1, q.z1 + 2.8)); // the portico roof: a ledge he can stand on
    o.push(boxOf(P.cx - cw / 2 + .5, P.cx + cw / 2 - .5, main, center + .35, q.z0 + 3, q.z1 - 2));
    const cz = (q.z0 + q.z1) / 2 - .5; o.push(boxOf(P.cx - 4.6, P.cx + 4.6, center + .35, center + 4.6, cz - 4.6, cz + 4.6));
    for (let i = 0; i < 8; i++) { const x = P.cx - cw / 2 + 1 + i * (cw - 2) / 7; o.push(boxOf(x - .5, x + .5, 0, 13.8, q.z1 + 1.1, q.z1 + 2.1)); }
    return o;
  },
};

// ================================================================= CITY WALL
const CW = { in: 4.4, out: 1.3, h: 9.2, r: 3.0 }; // the wall's face is `out` metres inside the lot; half round towers reach in front of it
const wallPlan = l => { const x0 = l.x0 + CW.out + .5, x1 = x0 + CW.in, tz = l.z0 + 1.4, gatehouse = hash(l.seed, 5) < .34; return { x0, x1, tz, tx: x0 + .6, th: gatehouse ? 14.2 : 12.4 }; };
const lastWall = l => !LOTS.some(o => o.style === 'citywall' && Math.abs(o.z0 - l.z1) < .1);
export const citywall = {
  side: false, roof: false, top: CW.h,
  setup(lc) { lc.wall = col('#c3a878'); lc.stone = lc.wall; lc.trim = col('#d0b88a'); lc.balcCol = lc.wall; lc.shutP = 0; lc.shutCol = [.2, .15, .1];
    lc.far = { wall: lc.wall, trim: lc.trim, build(K, lc) { const l = lc.l, P = wallPlan(l); K.box(P.x0, P.x1, 0, CW.h, l.z0, l.z1, lc.wall); K.box(P.x0 - .2, P.x0 + .3, CW.h, CW.h + .9, l.z0, l.z1, lc.trim); K.cyl(P.tx, P.tz, 0, P.th, CW.r, CW.r - .2, lc.wall, 10); K.cyl(P.tx, P.tz, P.th, P.th + 1.2, CW.r + .25, CW.r + .25, lc.trim, 10); if (lastWall(l)) K.cyl(P.tx, l.z1, 0, 12.4, CW.r, CW.r - .2, lc.wall, 10); } }; },
  facade(C, lc, F) {
    const { B } = C, l = lc.l, { r } = lc, P = wallPlan(l), W = lc.wall, cs = [W, mul(W, .9), mul(W, 1.06), mul(W, .95)];
    const q = rect(P.x0, P.x1, l.z0, l.z1), f = makeFrame(q, '-x'), L = f.L, H = CW.h;
    const n = Math.max(1, Math.round((L - 6) / 5)), ops = []; for (let i = 0; i < n; i++) { const uc = 6 + (i + .5) * (L - 6) / n; ops.push({ u0: uc - 1.3, u1: uc + 1.3, v0: 1.4, v1: 4.4 + archApex(1.3, true) }); }
    courses(B.stone, f, 0, H, .58, ops, cs, .5, Math.floor(r() * 4));
    // blind arches with arrow slits
    for (const o of ops) { const uc = (o.u0 + o.u1) / 2; spandrel(B.stone, f, uc, 4.4, 1.3, o.v1, 0, W, true, 10); soffit(B.stone, f, uc, 4.4, 1.3, -.5, 0, mul(W, .85), true, 10); archRing(B.stone, f, uc, 4.4, 1.3, .35, -.05, .12, k => k % 2 ? mul(W, .84) : mul(W, 1.1), true, 10);
      box(B.stone, f, o.u0, o.u1, 1.4, o.v1, -.6, -.5, mul(W, .82), 'f'); box(B.paint, f, uc - .09, uc + .09, 2.6, 4.2, -.5, -.488, [.015, .01, .008], 'f'); box(B.stone, f, o.u0, o.u1, 1.4, 1.55, -.5, .06, W, 'ft'); }
    box(B.stone, f, 0, L, 0, .8, -.02, .25, mul(W, .75), 'ft');
    // walkway on corbels, parapet with merlons on both edges
    for (let u = .4; u < L - .2; u += .9) for (let s = 0; s < 2; s++) box(B.stone, f, u - .14, u + .14, H - .3 * (s + 1), H - .3 * s, 0, .55 - .25 * s, mul(W, .92), 'flrb');
    box(B.stone, f, 0, L, H, H + .28, -.02, .6, lc.trim, 'fbtlr'); box(B.stone, f, 0, L, H + .28, H + .9, .15, .55, W, 'fktlr'); merlons(B.stone, f, .1, L - .1, H + .9, .55, mul(W, 1.05), 'square', 1.3, .4);
  },
  extras(C, lc) {
    const { B } = C, l = lc.l, P = wallPlan(l), { r } = lc, W = lc.wall, cs = [W, mul(W, .9), mul(W, 1.05)];
    B.stone.quad([P.x0, CW.h, l.z0], [P.x1, CW.h, l.z0], [P.x1, CW.h, l.z1], [P.x0, CW.h, l.z1], [0, 1, 0], mul(W, .8));
    const back = makeFrame(rect(P.x0, P.x1, l.z0, l.z1), '+x'); courses(B.stone, back, 0, CW.h + .9, 1.1, [], cs, .02); merlons(B.stone, back, .1, back.L - .1, CW.h + .9, 0, W, 'square', 1.6, .35);
    const tower = (x, z, th) => { const R = CW.r;
      drum(B.stone, x, z, 0, 1.0, R + .35, R + .2, 24, [mul(W, .78)], 1); drum(B.stone, x, z, 1.0, th - .9, R + .1, R - .2, 24, cs, .58);
      drum(B.stone, x, z, th - .9, th - .4, R - .2, R + .3, 24, [mul(W, .94)], 1); drum(B.stone, x, z, th - .4, th + .5, R + .3, R + .3, 24, [lc.trim], .45); disc(B.stone, x, th, z, R + .3, 24, mul(W, .8));
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, px = x + Math.cos(a) * (R + .08), pz = z + Math.sin(a) * (R + .08); wbox(B.stone, px - .28, px + .28, th + .5, th + 1.3, pz - .28, pz + .28, mul(W, 1.05), 'fkltr'); }
      for (const a of [Math.PI, Math.PI * .72, Math.PI * 1.28]) for (const y of [3.5, 7.6]) { const nx = Math.cos(a), nz = Math.sin(a), rr = R + .09, p = (du, v) => [x + nx * rr - nz * du, y + v, z + nz * rr + nx * du]; B.paint.quad(p(-.08, 0), p(.08, 0), p(.08, 1.3), p(-.08, 1.3), [nx, 0, nz], [.015, .01, .008]); } };
    tower(P.tx, P.tz, P.th); if (lastWall(l)) tower(P.tx, l.z1, 12.4);
    if (r() < .7) { const z = l.z0 + 6 + r() * Math.max(1, l.z1 - l.z0 - 10); wbox(B.glow, P.x0 - .34, P.x0 - .1, 4.7, 5.1, z - .12, z + .12, [1.4, .95, .42], 'fkltrb'); wbox(B.metal, P.x0 - .34, P.x0, 5.1, 5.18, z - .16, z + .16, [.15, .1, .04], 'fkltrb'); }
  },
  colliders(l) { const P = wallPlan(l), R = CW.r * .85, o = [boxOf(P.x0 - .4, P.x1, 0, CW.h + .05, l.z0, l.z1), boxOf(P.tx - R, P.tx + R, 0, P.th, P.tz - R, P.tz + R)]; if (lastWall(l)) o.push(boxOf(P.tx - R, P.tx + R, 0, 12.4, l.z1 - R, l.z1 + R)); return o; },
};
