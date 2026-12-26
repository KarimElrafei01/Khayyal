// New Cairo: the walled compound "Rivan Heights" with its gatehouse, villas, apartment blocks, lagoon and gardens.
import { K, facade, ledge, rng } from './newcairo-geo.js';
import { CELL } from './newcairo-mat.js';
import { palm, roundTree, hedge, shrub } from './newcairo-nature.js';
import { mulch, bougainvillea } from './newcairo-garden.js';
import { NC, KERB } from './plan.js';
import { shadeHex, tiledHip, gutter, quoins, onWall, acUnit, cableBox, dish, tank, awning, pot, shoeRack, hose, bin, laundry, doorThings, frontDoor, garageBoards, slatScreen, pergola, deck as boards, strings, chair, table } from './newcairo-villa.js';

const Y = KERB, TAU = Math.PI * 2, GZ = NC.compound.gate.z; // -92
const WALL = 0xd8cbb2, CAP = 0xe9e0cd, STONE = 0xb7a284, DARK = 0x2a2b2d, WOOD = 0x9a6a3e;

// What makes a prop solid. Its box starts above the lawn's mask height (Y + .3, newcairo-garden.js), so the grass under it
// stays; it still blocks him, and it is at least .5 tall so that he does not simply step up onto it.
const solidBox = (C, x0, x1, z0, z1, h, y = Y) => C.col(x0, x1, y + .32, y + Math.max(h, .5), z0, z1);
const post = (C, x, z, r, h, y = Y) => solidBox(C, x - r, x + r, z - r, z + r, h, y);
// the same in house coordinates (mirrored with the house)
const solidAt = (C, H, u0, u1, w0, w1, h, y = Y) => { const [a, b] = H.U(u0, u1); solidBox(C, ...H.F.span(a, b, w0, w1), h, y); };
const pergolaPosts = (C, F, u0, u1, w0, w1, y, h) => { const n = Math.max(1, Math.ceil((u1 - u0 - .18) / 5.2)); for (let i = 0; i <= n; i++) for (const w of [w0 + .09, w1 - .09]) { const p = F.P(u0 + .09 + (u1 - u0 - .18) * i / n, w); post(C, p[0], p[1], .11, h, y); } }; // as pergola() sets them
// a sun lounger of the models: 1.9 m long along yaw, as three squares so that any angle fits
const lounger = (C, x, z, yaw, y = Y) => { for (const k of [-.6, 0, .6]) post(C, x + Math.sin(yaw) * k, z + Math.cos(yaw) * k, .36, .6, y); };

// the boundary wall from a to b (axis aligned), outer face to the left-hand normal of a->b
function boundary(C, a, b, lights) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), t = [dx / L, dz / L], n = [-t[1], t[0]], k = Math.max(1, Math.round(L / 6)), step = L / k;
  for (let i = 0; i <= k; i++) {
    const p = [a[0] + t[0] * step * i, a[1] + t[1] * step * i], q = i < k ? [p[0] + t[0] * step, p[1] + t[1] * step] : null;
    C.add(p[0], p[1], (G, far) => {
      const R = rng(31 + i * 17 + (Math.abs(p[0] * 3 + p[1]) | 0)), pier = shadeHex(STONE, .92 + R() * .14), at = (y0, y1, r, kind, color) => G.box(p[0] - r, p[0] + r, y0, y1, p[1] - r, p[1] + r, kind, color, { bottom: y0 > Y });
      at(Y, Y + 3.02, .28, K.stone, pier);
      if (!far) { at(Y, Y + .22, .33, K.stone, shadeHex(STONE, .8));
        G.beam(p[0] - .33, p[0] + .33, Y + 3.0, Y + 3.07, p[1] - .33, p[1] + .33, K.stucco, CAP, .02); G.beam(p[0] - .37, p[0] + .37, Y + 3.07, Y + 3.17, p[1] - .37, p[1] + .37, K.stucco, CAP, .04); G.beam(p[0] - .24, p[0] + .24, Y + 3.17, Y + 3.23, p[1] - .24, p[1] + .24, K.stucco, CAP, .05);
        if (lights) { const yaw = Math.atan2(-n[1], n[0]); G.add(C.mod.walllight, p[0] + n[0] * .28, Y + 2.3, p[1] + n[1] * .28, yaw, 1.15); C.lamp(p[0] + n[0] * .5, Y + 2.3, p[1] + n[1] * .5); } }
      if (!q) return;
      const tone = shadeHex(WALL, .93 + R() * .11), stain = 70 + R() * 57 | 0;
      for (const s of [1, -1]) { // both faces: stone plinth, render, recessed panel line
        const A = s > 0 ? p : q, B = s > 0 ? q : p, off = (v, d) => [v[0] + n[0] * s * d, v[1] + n[1] * s * d];
        const lamps = lights && s > 0 ? [{ u: .34, v: Y + 2.25 }, { u: step - .34, v: Y + 2.25 }] : [];
        facade(G, off(A, .2), off(B, .2), Y, Y + .75, K.stone, shadeHex(STONE, .94 + R() * .1), [], { far }); facade(G, off(A, .14), off(B, .14), Y + .75, Y + 2.72, K.stucco, tone, [], { far, drip: stain, ao: true, lamps });
        const up = (v, y) => [v[0], y, v[1]]; G.quad(up(off(A, .2), Y + .75), up(off(B, .2), Y + .75), up(off(B, .14), Y + .75), up(off(A, .14), Y + .75), K.stone, CAP);
        if (!far) ledge(G, up(off(A, .14), Y + 2.2 - .32), up(off(B, .14), Y + 2.2 - .32), [n[0] * s, n[1] * s], .025, .045, K.stucco, shadeHex(WALL, .9));
      }
      if (!far && lights) { const yaw = Math.atan2(n[0], n[1]), u = 1.2 + R() * (step - 2.4), x = p[0] + t[0] * u + n[0] * .14, z = p[1] + t[1] * u + n[1] * .14;
        if (i % 9 === 4) cableBox(G, x, z, yaw, Y + 1.25);
        else if (i % 6 === 2) for (let j = 0; j < 90; j++) { const h = R() * R() * 2.1, w = (R() - .5) * (1.1 - h * .4), e = .15 + R() * .05, cx = p[0] + t[0] * (u + w) + n[0] * e, cz = p[1] + t[1] * (u + w) + n[1] * e; G.tri([cx - t[0] * .06, Y + h, cz - t[1] * .06], [cx + t[0] * .06, Y + h + .02, cz + t[1] * .06], [cx + n[0] * .04, Y + h + .11, cz + n[1] * .04], K.leaf, j % 3 ? 0x3f6128 : 0x56772f, true); } }
      // bougainvillea spilling over the coping, here and there
      if (!far && lights && (i % 4 === 1 || i % 7 === 3)) bougainvillea(G, p, t, n, step, 31 + i * 17 + (Math.abs(p[0] + p[1]) | 0));
      const x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), z0 = Math.min(p[1], q[1]), z1 = Math.max(p[1], q[1]), w = .23, ex = Math.abs(n[0]) * w, ez = Math.abs(n[1]) * w, ix = Math.abs(t[0]) * .3, iz = Math.abs(t[1]) * .3;
      G.beam(x0 - ex + ix, x1 + ex - ix, Y + 2.72, Y + 2.86, z0 - ez + iz, z1 + ez - iz, K.stucco, CAP, .045);
    });
  }
  C.col(Math.min(a[0], b[0]) - .2, Math.max(a[0], b[0]) + .2, 0, Y + 2.9, Math.min(a[1], b[1]) - .2, Math.max(a[1], b[1]) + .2);
}

// a house or block placed facing n: u runs left to right seen from the front, w out of the front
function frame(cx, cz, n) {
  const t = [n[1], -n[0]], P = (u, w) => [cx + t[0] * u + n[0] * w, cz + t[1] * u + n[1] * w];
  const span = (u0, u1, w0, w1) => { const a = P(u0, w0), b = P(u1, w1); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; };
  const box = (G, u0, u1, y0, y1, w0, w1, kind, color, o) => { const [x0, x1, z0, z1] = span(u0, u1, w0, w1); G.box(x0, x1, y0, y1, z0, z1, kind, color, o); };
  // the four walls of a volume with openings in wall-local metres
  const mass = (G, u0, u1, w0, w1, y0, y1, kind, color, holes, far, o = {}) => {
    const face = (p, q, list, lamps, local) => facade(G, p, q, y0, y1, kind, color, list || [], { far, drip: o.drip, ao: o.ao, lamps: (lamps || []).map(l => ({ u: local(l.u), v: l.v })) });
    face(P(u0, w1), P(u1, w1), holes.f, o.lf, u => u - u0); face(P(u1, w1), P(u1, w0), holes.r, o.lr, w => w1 - w);
    face(P(u1, w0), P(u0, w0), holes.b, o.lb, u => u1 - u); face(P(u0, w0), P(u0, w1), holes.l, o.ll, w => w - w0);
  };
  const col = (C, u0, u1, y0, y1, w0, w1) => { const [x0, x1, z0, z1] = span(u0, u1, w0, w1); C.col(x0, x1, y0, y1, z0, z1); };
  return { P, box, mass, col, span, n, t };
}

function rail(G, F, u0, w0, u1, w1, y) { // steel balustrade: posts on bolted plates, a rounded handrail
  const a = F.P(u0, w0), b = F.P(u1, w1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / 1.1));
  for (let i = 0; i <= k; i++) { const x = a[0] + (b[0] - a[0]) * i / k, z = a[1] + (b[1] - a[1]) * i / k; G.box(x - .02, x + .02, y, y + 1.0, z - .02, z + .02, K.metal, DARK); G.box(x - .05, x + .05, y, y + .015, z - .05, z + .05, K.metal, 0x8d9194); }
  const x0 = Math.min(a[0], b[0]) - .025, x1 = Math.max(a[0], b[0]) + .025, z0 = Math.min(a[1], b[1]) - .025, z1 = Math.max(a[1], b[1]) + .025;
  G.beam(x0 - .01, x1 + .01, y + 1.0, y + 1.06, z0 - .01, z1 + .01, K.metal, 0x6a6d71, .02);
  for (const h of [.7, .45, .2]) G.box(x0 + .012, x1 - .012, y + h, y + h + .018, z0 + .012, z1 - .012, K.metal, DARK);
}

// what the three houses share: a seeded choice of colours, mirroring, and openings given in wall metres
function kit(cx, cz, n, seed) {
  const r = rng(seed), F = frame(cx, cz, n), m = r() < .5 ? -1 : 1;
  const pick = a => a[(r() * a.length) | 0];
  const cream = shadeHex(pick([0xe9ddc4, 0xded1b8, 0xefe8da, 0xe4d3bc]), .94 + r() * .07), stone = pick([0xb9a585, 0xa8957a, 0xc6b294]), wood = pick([0x9a6a3e, 0x7d5432, 0xab7c4a]);
  const U = (a, b) => m > 0 ? [a, b] : [-b, -a]; // mirrored houses
  const hole = (u0, u1, v0, v1, width, o = {}) => ({ u0: m > 0 ? u0 : width - u1, u1: m > 0 ? u1 : width - u0, v0, v1, glass: K.gHome, tint: 0x33454f, frame: DARK, nx: Math.max(1, Math.round((u1 - u0) / 1.2)), ...o });
  const at = (u, w) => F.P(u * m, w), box = (G, u0, u1, y0, y1, w0, w1, kind, color, o) => { const [a, b] = U(u0, u1); F.box(G, a, b, y0, y1, w0, w1, kind, color, o); };
  return { r, F, m, cream, stone, wood, U, hole, at, box };
}
// flat paving or planting of a garden, in house coordinates
function patch(C, H, u0, u1, w0, w1, y, kind, color) { const [a, b] = H.U(u0, u1), [x0, x1, z0, z1] = H.F.span(a, b, w0, w1); if (C.garden) { if (kind === K.paving || kind === K.setts) return C.garden.slab(x0, x1, z0, z1, y, color, kind === K.setts ? 1 : 2); C.garden.hole(x0, x1, z0, z1); } C.add((x0 + x1) / 2, (z0 + z1) / 2, G => G.rect(x0, x1, z0, z1, y, kind, color)); }
function hedgeAt(C, H, u0, u1, w0, w1, h, flower, solidTo = w1) { const [a, b] = H.U(u0, u1), [x0, x1, z0, z1] = H.F.span(a, b, w0, w1); C.garden?.hole(x0, x1, z0, z1); C.add((x0 + x1) / 2, (z0 + z1) / 2, (G, far) => hedge(C, G, x0, x1, z0, z1, h, far, flower)); solidBox(C, ...H.F.span(a, b, w0, solidTo), h); }
function prop(C, H, name, u, w, y, yaw = 0, s = 1) { const p = H.at(u, w); C.add(p[0], p[1], (G, far) => { if (!far) G.add(C.mod[name], p[0], y, p[1], yaw, s); }); return p; }
const faceYaw = H => Math.atan2(H.F.n[0], H.F.n[1]);
// a garage door of boards in a shallow surround
function garage(G, H, u0, u1, w, color, far) {
  H.box(G, u0 - .12, u1 + .12, Y + 2.55, Y + 2.72, w, w + .14, K.metal, DARK, { bottom: true });
  if (far) return H.box(G, u0, u1, Y, Y + 2.55, w - .02, w + .03, K.metal, color);
  garageBoards(H, G, u0, u1, w, color, (u0 * 10 | 0) + H.m);
}
// a front door with frame, handle, step and mat
function door(G, H, u, w, color, far, h = 2.55) {
  if (!far) return frontDoor(H, G, u, w, color, h);
  H.box(G, u - .08, u + 1.28, Y, Y + h + .1, w - .02, w + .05, K.wood, color);
}
// which way a face of the house looks, as a yaw: f front, b back, p towards +u, n towards -u (house coordinates)
function yawOf(H, f) { const { n, t } = H.F, d = f === 'f' ? n : f === 'b' ? [-n[0], -n[1]] : f === 'p' ? [t[0] * H.m, t[1] * H.m] : [-t[0] * H.m, -t[1] * H.m]; return Math.atan2(d[0], d[1]); }
const onFace = (H, u, w, f, fn) => { const p = H.at(u, w); fn(p[0], p[1], yawOf(H, f)); };
// stone blocks wrapping a corner: su, sw say which way out (house coordinates)
function corner(G, H, u, w, su, sw, y0, y1, color) { const p = H.at(u, w), { n, t } = H.F; quoins(G, p[0], p[1], n[0] * sw + t[0] * su * H.m, n[1] * sw + t[1] * su * H.m, y0, y1, color, (p[0] + p[1] * 3) | 0); }

// a walled plunge pool in the front garden
function pool(C, H, u0, u1, w0, w1) {
  const [a, b] = H.U(u0, u1), [x0, x1, z0, z1] = H.F.span(a, b, w0, w1);
  C.add((x0 + x1) / 2, (z0 + z1) / 2, (G, far) => {
    for (const [p, q, s, t] of [[x0, x1, z0, z0 + .3], [x0, x1, z1 - .3, z1], [x0, x0 + .3, z0 + .3, z1 - .3], [x1 - .3, x1, z0 + .3, z1 - .3]]) G.box(p, q, Y, Y + .42, s, t, K.paving, 0xe6ddc9);
    if (!C.garden) G.rect(x0 + .3, x1 - .3, z0 + .3, z1 - .3, Y + .33, K.water, 0x2f7f86);
    if (far) return;
    for (const k of [.3, .75]) G.cyl(x1 - .45, z0 + .3 + k, Y + .3, Y + 1.05, .02, .02, 6, K.metal, 0xc8ccd0);
  });
  C.col(x0, x1, Y, Y + .42, z0, z1); C.garden?.hole(x0, x1, z0, z1); C.garden?.waterRect(x0 + .3, x1 - .3, z0 + .3, z1 - .3, Y + .33);
}

// 1. stone wing and glazed living room, the upper floor stepped forward, pergola on the roof
function villaStone(C, cx, cz, n, seed) {
  const H = kit(cx, cz, n, seed), { F, m, cream, stone, wood, U, hole } = H, G1 = Y + 3.4, G2 = Y + 6.55;
  C.add(cx, cz, (G, far) => {
    const [a0, a1] = U(-6, -2), [b0, b1] = U(-2, 6);
    F.mass(G, a0, a1, -5, 3.4, Y, G1, K.stone, stone, { f: [hole(1.2, 2.8, Y + .9, Y + 2.7, 4, { sill: CAP })], l: [hole(2, 3.4, Y + 1, Y + 2.6, 8.4, { sill: CAP })] }, far, { ao: true, lf: [{ u: -2.3 * m, v: Y + 2.15 }] });
    F.mass(G, b0, b1, -5, 3, Y, G1, K.stucco, cream, { f: [hole(.35, 1.75, Y + .02, Y + 2.65, 8, { nx: 1, tint: 0x2b3135 }), hole(2.2, 7.5, Y + .12, Y + 2.9, 8, { nx: 4 })], r: [hole(1.5, 3.5, Y + .9, Y + 2.7, 8, { sill: CAP }), hole(5, 7, Y + .9, Y + 2.7, 8, { sill: CAP })] }, far, { ao: true, drip: 60 });
    const [c0, c1] = U(-5.4, 3.6);
    F.mass(G, c0, c1, -4.4, 4.5, G1, G2, K.stucco, cream, { f: [hole(.7, 3.5, G1 + .25, G1 + 2.5, 9, { sill: CAP, nx: 2 }), hole(4.3, 6.3, G1 + .1, G1 + 2.6, 9)], r: [hole(1.4, 2.6, G1 + 1, G1 + 2.3, 8.9), hole(5.5, 7.4, G1 + .9, G1 + 2.4, 8.9)], l: [hole(3, 5.2, G1 + .9, G1 + 2.4, 8.9)], b: [hole(2, 3.6, G1 + .9, G1 + 2.4, 9, { sill: CAP }), hole(5.6, 7.2, G1 + .9, G1 + 2.4, 9, { sill: CAP })] }, far, { ao: true, drip: 100 });
    F.box(G, c0 - .25, c1 + .25, G1 - .12, G1 + .12, -4.65, 4.85, K.stucco, CAP, { bottom: true });
    F.box(G, -6.15, 6.15, G1 - .02, G1 + .06, -5.15, 3.2, K.paving, 0xbfae94);
    F.box(G, c0 - .25, c1 + .25, G2 - .08, G2 + .14, -4.65, 4.75, K.stucco, CAP, { bottom: true });
    for (const [u0, u1, w0, w1] of [[c0, c1, 4.3, 4.5], [c0, c1, -4.4, -4.2], [c0, c0 + .2, -4.2, 4.3], [c1 - .2, c1, -4.2, 4.3]]) F.box(G, u0, u1, G2 + .14, G2 + .62, w0, w1, K.stucco, cream);
    F.box(G, c0, c1, G2 + .1, G2 + .16, -4.2, 4.3, K.paving, 0x9d9486);
    if (far) H.box(G, 1.1, 3.4, G1 + .12, G2 - .08, 4.5, 4.62, K.wood, wood); else slatScreen(H, G, 1.1, 3.4, G1 + .12, G2 - .08, 4.5, wood, seed); // timber screen beside the upper window
    if (far) return;
    H.box(G, 5.4, 5.52, Y, G1, 4.2, 4.32, K.metal, DARK); // the porch column
    const [d0, d1] = U(3.6, 6); rail(G, F, d0, 2.95, d1, 2.95, G1 + .06); rail(G, F, m * 6, -4.9, m * 6, 2.95, G1 + .06);
    const [p0, p1] = U(-1, 3); pergola(G, F, p0, p1, -3.4, 1.6, G2 + .16, 2.25, wood);
    H.box(G, -4.8, -2.6, G2 + .16, G2 + 1.9, -3.8, -2.0, K.stucco, cream); // stair head
    for (const [u, w] of [[-4.6, 3.2], [2.6, 3.4]]) { const p = H.at(u, w); G.add(C.mod.planter, p[0], G2 + .14, p[1], 0, .75); }
    const t = H.at(5, -1); table(G, t[0], G1 + .06, t[1]); chair(G, t[0] + F.t[0] * .7, G1 + .06, t[1] + F.t[1] * .7, Math.atan2(-F.t[0], -F.t[1]));
    const wl = H.at(-2.3, 3.4); G.add(C.mod.walllight, wl[0], Y + 2.1, wl[1], faceYaw(H));
    corner(G, H, -6, 3.4, -1, 1, Y, G1 - .04, stone); corner(G, H, -2, 3.4, 1, 1, Y, G1 - .04, stone); corner(G, H, -6, -5, -1, -1, Y, G1 - .04, stone);
    onFace(H, -2.7, 3.4, 'f', (x, z, y) => { doorThings(C, G, x, z, y, seed); shoeRack(G, x, z, y, seed); });
    onFace(H, -5.4, 3.4, 'f', (x, z, y) => hose(G, x, z, y));
    onFace(H, 6, -2.2, 'p', (x, z, y) => acUnit(G, x, z, y, Y + 2.1, seed)); onFace(H, 3.6, -1, 'p', (x, z, y) => acUnit(G, x, z, y, G1 + .9, seed + 1));
    onFace(H, -3.5, -5, 'b', (x, z, y) => acUnit(G, x, z, y, Y + 2.2, seed + 2)); onFace(H, -.6, -4.4, 'b', (x, z, y) => acUnit(G, x, z, y, G1 + 1.0, seed + 3));
    onFace(H, -6, .8, 'n', (x, z, y) => cableBox(G, x, z, y, Y + 1.4));
    onFace(H, -3.7, -2.9, 'b', (x, z, y) => tank(G, x, G2 + 1.9, z)); onFace(H, 1.9, -3.5, 'b', (x, z, y) => dish(G, x, G2 + .16, z, y + .3)); onFace(H, 3, -3.6, 'b', (x, z, y) => dish(G, x, G2 + .16, z, y - .5, .34));
    onFace(H, 4.6, -5.45, 'b', (x, z, y) => { bin(G, x, z, y); }); onFace(H, .2, -5.8, 'b', (x, z, y) => laundry(G, x, z, y, seed));
    if (seed % 2) onFace(H, -3.3, 4.5, 'f', (x, z, y) => awning(G, x, z, y, G1 + 2.98, 3.0, seed % 3 ? 0x2f5d57 : 0x8a3b2c));
    onFace(H, -2.05, 3.75, 'f', (x, z) => pot(G, x, Y, z, .17, seed)); onFace(H, .0, 3.3, 'f', (x, z) => pot(G, x, Y, z, .2, seed + 1));
  });
  patch(C, H, -1.75, -.1, 3, 9.6, Y + .015, K.paving, 0xd4c7b0);
  for (const [u0, u1, w0, w1, h, fl] of [[-7.0, -6.45, -5, 6.5, .85, 0], [6.45, 7.0, -5, 6.5, .85, 0], [-6, -2.6, 3.9, 4.6, .5, 0xc8313f], [3.2, 6, 5.6, 6.3, .42, 0xe08a2e]]) hedgeAt(C, H, u0, u1, w0, w1, h, fl);
  const lp = prop(C, H, 'gardenlamp', .55, 8.3, Y, 0, .55); C.lamp(lp[0], Y + 1.6, lp[1]);
  const pm = prop(C, H, 'planter', 5.2, 4.9, Y); C.col(pm[0] - .5, pm[0] + .5, Y, Y + 1.5, pm[1] - .5, pm[1] + .5);
  F.col(C, -6, 6, 0, G1, -5, 3.4); F.col(C, -5.4, 3.6, G1, G2 + .6, -4.4, 4.5);
  // the slots between the hedges and the house are narrower than he is: closed, so that he cannot be squeezed into them
  for (const [u0, u1] of [[-6.45, -6], [6, 6.45]]) solidAt(C, H, u0, u1, -5, 3.4, .85);
  solidAt(C, H, -6, -2.6, 3.4, 3.9, .5); solidAt(C, H, 4.7, 5.7, 5.4, 5.6, 1.0);
  solidAt(C, H, 5.4, 5.52, 4.2, 4.32, 3.4); // the porch column
  solidAt(C, H, -5.77, -5.33, 2.98, 3.42, .5); solidAt(C, H, 4.27, 4.93, -5.78, -5, 1.03); solidAt(C, H, -.8, 1.2, -6.08, -5, 1.15); // bin and washing rack behind
  solidAt(C, H, -2.22, -1.88, 3.58, 3.92, .6); solidAt(C, H, -.2, .2, 3.3, 3.5, .7); // the pots by the door
  solidAt(C, H, 4.6, 6, -1.4, -.6, .8, G1 + .06);  // table and chair on the terrace
  for (const [u, w] of [[-4.6, 3.2], [2.6, 3.4]]) { const p = H.at(u, w); post(C, p[0], p[1], .38, 1.0, G2 + .14); } // roof planters
  post(C, lp[0], lp[1], .14, 1.6);
}

// 2. the cube house: a long dark-framed box flung out over the glass ground floor, a timber garage, a stone blade, a pool
function villaCube(C, cx, cz, n, seed) {
  const H = kit(cx, cz, n, seed), { F, cream, wood, U, hole } = H, G1 = Y + 3.2, G2 = Y + 6.5, white = 0xf1ede4, dark = 0x3d4246;
  C.add(cx, cz, (G, far) => {
    const [a0, a1] = U(-6.2, 1.8), [b0, b1] = U(1.8, 6.2);
    F.mass(G, a0, a1, -5, 1.6, Y, G1, K.stucco, dark, { f: [hole(.4, 7.6, Y + .05, Y + 2.85, 8, { nx: 6 })], l: [hole(2.5, 4.5, Y + .9, Y + 2.6, 6.6, { sill: CAP })] }, far, { ao: true, drip: 55 });
    F.mass(G, b0, b1, -5, 3.6, Y, G1, K.stucco, white, {}, far, { ao: true, drip: 70, [H.m > 0 ? 'll' : 'lr']: [{ u: 3.1, v: Y + 2.25 }] });
    garage(G, H, 2.3, 5.8, 3.6, wood, far);
    // the upper box, deeper than the floor below on the glass side
    const [c0, c1] = U(-6.4, 4.4);
    F.mass(G, c0, c1, -4.6, 4.2, G1 + .3, G2, K.stucco, white, { f: [hole(.6, 6.2, G1 + .65, G2 - .5, 10.8, { nx: 4, recess: .35 })], r: [hole(2, 4, G1 + 1.1, G2 - .7, 8.8)], l: [hole(1, 3, G1 + 1.1, G2 - .7, 8.8), hole(5, 7.5, G1 + .7, G2 - .5, 8.8)], b: [hole(2, 5, G1 + 1.1, G2 - .7, 10.8, { sill: CAP }), hole(7, 9, G1 + 1.1, G2 - .7, 10.8, { sill: CAP })] }, far, { ao: true, drip: 105 });
    F.box(G, c0 - .12, c1 + .12, G1 - .02, G1 + .3, -4.75, 4.34, K.stucco, white, { bottom: true });
    F.box(G, c0 - .12, c1 + .12, G2, G2 + .34, -4.75, 4.34, K.stucco, white);
    if (far) H.box(G, .8, 4.3, G1 + .3, G2, 4.2, 4.28, K.wood, wood); else slatScreen(H, G, .8, 4.3, G1 + .3, G2, 4.2, wood, seed); // fins across the right end
    H.box(G, 6.2, 6.55, Y, G2 + 1.0, -5.1, -.6, K.stone, 0xa99a82); // stone blade standing past the roof
    F.box(G, -6.2, 6.2, G1 - .02, G1 + .05, -5, 3.6, K.paving, 0x9d9486);
    if (far) return;
    H.box(G, -6.3, -6.16, Y, G1, 3.85, 3.99, K.metal, DARK); // one slim post under the overhang
    const [d0, d1] = U(4.4, 6.2); rail(G, F, d0, 3.55, d1, 3.55, G1 + .05); // terrace over the garage
    const t = H.at(5.3, 1); G.add(C.mod.lounger, t[0], G1 + .05, t[1], faceYaw(H));
    const s = H.at(1.8, 3.1); G.add(C.mod.walllight, s[0], Y + 2.2, s[1], yawOf(H, 'n'));
    H.box(G, -1.6, 0, Y, Y + .14, 1.6, 2.6, K.paving, 0xd9ccb4);
    onFace(H, 1.8, 2.95, 'n', (x, z, y) => doorThings(C, G, x, z, y, seed)); onFace(H, 1.8, 2.2, 'n', (x, z, y) => shoeRack(G, x, z, y, seed));
    onFace(H, -6.2, -4, 'n', (x, z, y) => acUnit(G, x, z, y, Y + 2.0, seed)); onFace(H, 6.2, -1.2, 'p', (x, z, y) => acUnit(G, x, z, y, Y + 1.9, seed + 1)); onFace(H, -1.5, -5, 'b', (x, z, y) => acUnit(G, x, z, y, Y + 2.1, seed + 2));
    onFace(H, -4.4, -3.2, 'f', (x, z) => tank(G, x, G2 + .34, z)); onFace(H, -3.0, -3.4, 'f', (x, z) => tank(G, x, G2 + .34, z, 0x3f5f86, .85));
    onFace(H, 2.6, -3.6, 'b', (x, z, y) => dish(G, x, G2 + .34, z, y - .35)); onFace(H, .2, -2, 'f', (x, z, y) => acUnit(G, x, z, y, G2 + .4, seed + 3));
    onFace(H, 6.2, 2.5, 'p', (x, z, y) => bin(G, x + Math.sin(y) * .36, z + Math.cos(y) * .36, y + Math.PI, 0x34506a)); onFace(H, 6.2, .6, 'p', (x, z, y) => cableBox(G, x, z, y, Y + 1.35));
    onFace(H, -6.2, .4, 'n', (x, z, y) => hose(G, x, z, y)); onFace(H, .4, -5.8, 'b', (x, z, y) => laundry(G, x, z, y, seed));
    onFace(H, 1.95, 3.95, 'f', (x, z) => pot(G, x, Y, z, .2, seed, 0x55575a)); onFace(H, -.25, 2.0, 'f', (x, z) => pot(G, x, Y + .05, z, .16, seed + 1));
    door(G, H, .4, 1.6, wood, far);
  });
  patch(C, H, 2.2, 6, 3.6, 9.8, Y + .014, K.setts, 0x8f877b); // drive to the garage
  patch(C, H, .2, 1.8, 1.6, 9.6, Y + .018, K.paving, 0xd9d2c4);
  pool(C, H, -5.6, -.9, 4.3, 7.2);
  patch(C, H, -6.2, -.3, 1.6, 4.3, Y + .02, K.deck, 0xb08458);
  for (const [u0, u1, w0, w1, h, fl] of [[-7.0, -6.45, -5, 7.6, .9, 0], [6.6, 7.1, -5, 6.5, .9, 0], [-6.2, -.6, 7.6, 8.2, .45, 0xe6e0d0]]) hedgeAt(C, H, u0, u1, w0, w1, h, fl);
  prop(C, H, 'lounger', -3.6, 2.1, Y + .02, faceYaw(H) + Math.PI / 2); solidAt(C, H, -4.56, -2.64, 1.6, 2.46, .6); // along the wall, leaving the deck open
  const lp = prop(C, H, 'gardenlamp', 1.95, 8.3, Y, 0, .55); C.lamp(lp[0], Y + 1.6, lp[1]);
  post(C, lp[0], lp[1], .14, 1.6);
  for (const [u0, u1, w1] of [[-6.45, -6.2, 1.6], [6.2, 6.6, 3.6]]) solidAt(C, H, u0, u1, -5, w1, .9);
  solidAt(C, H, -5.6, -.9, 7.2, 7.6, .45); solidAt(C, H, -6.45, -5.6, 4.3, 7.6, .45); // behind the pool, and the sliver beside it (narrower than he is)
  solidAt(C, H, -6.3, -6.16, 3.85, 3.99, 3.2); // the slim post
  solidAt(C, H, -.6, 1.4, -6.08, -5, 1.15); // washing rack
  solidAt(C, H, 6.2, 6.9, 2.15, 2.85, 1.03); // bin
  solidAt(C, H, 1.75, 2.15, 3.75, 4.15, .7); solidAt(C, H, -.41, -.09, 1.84, 2.16, .55); // pots
  { const t = H.at(5.3, 1); lounger(C, t[0], t[1], faceYaw(H), G1 + .05); }
  F.col(C, -6.2, 6.2, 0, G1, -5, 1.6); F.col(C, ...(H.m > 0 ? [1.8, 6.2] : [-6.2, -1.8]), 0, G1, -5, 3.6); F.col(C, ...(H.m > 0 ? [-6.4, 4.4] : [-4.4, 6.4]), G1, G2 + .4, -4.6, 4.2);
}

// 3. the courtyard-style house: clay tile roof, a tall stone entrance tower, a roof terrace over the low wing, pergola on the drive
function villaTile(C, cx, cz, n, seed) {
  const H = kit(cx, cz, n, seed), { F, stone, U, hole } = H, G1 = Y + 3.3, G2 = Y + 6.3, sand = [0xe3c9a0, 0xd9b98c, 0xead7b4][seed % 3], clay = 0xa4532f, wood = 0x6b4128;
  // a hipped roof over a rectangle, eaves at y
  const hip = (G, u0, u1, w0, w1, y, rise) => {
    const [a, b] = U(u0, u1), e = .45, P = (u, w, h) => { const p = F.P(u, w); return [p[0], h, p[1]]; }, mid = (w0 + w1) / 2, k = Math.min((w1 - w0) / 2, (b - a) / 2 - .2);
    const A = P(a - e, w1 + e, y), B = P(b + e, w1 + e, y), Cc = P(b + e, w0 - e, y), D = P(a - e, w0 - e, y), R0 = P(a + k, mid, y + rise), R1 = P(b - k, mid, y + rise);
    if (G.far) { G.quad(A, B, R1, R0, K.stucco, clay); G.quad(Cc, D, R0, R1, K.stucco, clay); G.tri(B, Cc, R1, K.stucco, clay); G.tri(D, A, R0, K.stucco, clay); }
    else { tiledHip(G, A, B, Cc, D, R0, R1, seed + (u0 * 7 | 0)); const [x0, x1, z0, z1] = F.span(a - e, b + e, w0 - e, w1 + e); gutter(G, x0, x1, z0, z1, y); }
    F.box(G, a - e, b + e, y - .14, y, w0 - e, w1 + e, K.slats, wood, { bottom: true, skip: 'Y' });
  };
  C.add(cx, cz, (G, far) => {
    G.far = far;
    const [a0, a1] = U(-6.2, -.4), [b0, b1] = U(2.2, 6.2), [t0, t1] = U(-.4, 2.2);
    F.mass(G, a0, a1, -5, 2.6, Y, G2, K.stucco, sand, { f: [hole(1, 2.5, Y + .9, Y + 2.6, 5.8, { nx: 2 }), hole(3.3, 4.8, Y + .9, Y + 2.6, 5.8, { nx: 2 }), hole(1, 2.5, G1 + .2, G1 + 2.3, 5.8, { sill: CAP }), hole(3.3, 4.8, G1 + .2, G1 + 2.3, 5.8, { sill: CAP })], l: [hole(2, 3.6, Y + .9, Y + 2.6, 7.6, { sill: CAP }), hole(2, 3.6, G1 + .6, G1 + 2.3, 7.6, { sill: CAP })] }, far, { ao: true, drip: 70 });
    hip(G, -6.2, -.4, -5, 2.6, G2, 1.7);
    // the entrance tower: stone, an arched door, a slot window above
    F.mass(G, t0, t1, -4, 3.7, Y, G2 + 1.3, K.stone, stone, { f: [hole(.95, 1.65, G1 + .2, G2 + .4, 2.6, { nx: 1, sill: CAP })] }, far, { ao: true, lf: [{ u: -.1 * H.m, v: Y + 2.15 }, { u: 1.75 * H.m, v: Y + 2.15 }] });
    hip(G, -.4, 2.2, -4, 3.7, G2 + 1.3, 1.1);
    door(G, H, .3, 3.7, wood, far, 2.6);
    if (!far) for (let i = 0; i < 11; i++) { // the arch over the door, stone by stone
      const P = (a, rx, ry, w) => { const p = F.P(.9 * H.m - Math.cos(a) * rx, w); return [p[0], Y + 2.7 + Math.sin(a) * ry, p[1]]; }, a0 = i / 11 * Math.PI, a1 = (i + 1) / 11 * Math.PI - .012, am = (a0 + a1) / 2, c = shadeHex(CAP, i % 2 ? .9 : 1.0), w = i === 5 ? 3.87 : 3.82;
      for (const [p, q] of [[a0, am], [am, a1]]) { G.quad(P(p, .8, .5, w), P(q, .8, .5, w), P(q, 1.04, .76, w), P(p, 1.04, .76, w), K.stucco, c); G.quad(P(p, .8, .5, 3.7), P(q, .8, .5, 3.7), P(q, .8, .5, w), P(p, .8, .5, w), K.stucco, c, { sh: [.6, .6, .8, .8] }); G.quad(P(p, 1.04, .76, w), P(q, 1.04, .76, w), P(q, 1.04, .76, 3.7), P(p, 1.04, .76, 3.7), K.stucco, c); }
      G.quad(P(a0, .8, .5, 3.7), P(a0, .8, .5, w), P(a0, 1.04, .76, w), P(a0, 1.04, .76, 3.7), K.stucco, c); G.quad(P(a1, .8, .5, w), P(a1, .8, .5, 3.7), P(a1, 1.04, .76, 3.7), P(a1, 1.04, .76, w), K.stucco, c); }
    // the low wing with the roof terrace on it
    F.mass(G, b0, b1, -5, 3.2, Y, G1, K.stucco, sand, { f: [hole(.5, 3.5, Y + .15, Y + 2.7, 4, { nx: 3 })], r: [hole(2, 4, Y + .9, Y + 2.6, 8.2, { sill: CAP })] }, far, { ao: true, drip: 80 });
    F.mass(G, b0, b1, -5, -1.2, G1, G2 - .4, K.stucco, sand, { f: [hole(.6, 3.4, G1 + .1, G1 + 2.3, 4, { nx: 2 })] }, far, { ao: true });
    hip(G, 2.2, 6.2, -5, -1.2, G2 - .4, 1.0);
    F.box(G, b0 - .1, b1 + .1, G1 - .02, G1 + .14, -1.2, 3.35, K.paving, 0xc9b597, { bottom: true });
    if (far) return;
    for (const [u0, u1, w0, w1] of [[2.2, 6.2, 3.05, 3.2], [6.05, 6.2, -1.2, 3.05]]) { H.box(G, u0, u1, G1 + .14, G1 + .95, w0, w1, K.stucco, sand); H.box(G, u0 - .05, u1 + .05, G1 + .95, G1 + 1.03, w0 - .05, w1 + .05, K.stone, CAP); }
    const [p0, p1] = U(2.6, 5.7); pergola(G, F, p0, p1, -.9, 2.3, G1 + .14, 2.2, wood);
    const t = H.at(4.1, .7); table(G, t[0], G1 + .14, t[1]); for (const s of [-1, 1]) chair(G, t[0] + F.t[0] * .75 * s, G1 + .14, t[1] + F.t[1] * .75 * s, Math.atan2(-F.t[0] * s, -F.t[1] * s));
    corner(G, H, -.4, 3.7, -1, 1, Y, G2 + 1.14, stone); corner(G, H, 2.2, 3.7, 1, 1, Y, G2 + 1.14, stone);
    for (const [u, w, s] of [[-6.2, 2.6, -1], [6.2, -5, 1]]) { const top = s < 0 ? G2 : G2 - .4, p = H.at(u + s * .07, w - s * .07 * (s < 0 ? 1 : -1)), q = H.at(u + s * .5, w + (s < 0 ? .5 : -.5)); G.cyl(p[0], p[1], Y, top - .45, .045, .045, 6, K.galv, 0x756c62, false); G.beam(Math.min(p[0], q[0]) - .035, Math.max(p[0], q[0]) + .035, top - .48, top - .41, Math.min(p[1], q[1]) - .035, Math.max(p[1], q[1]) + .035, K.galv, 0x756c62, .02); G.cyl(q[0], q[1], top - .45, top - .14, .045, .045, 6, K.galv, 0x756c62, false); }
    onFace(H, 1.9, 3.7, 'f', (x, z, y) => doorThings(C, G, x, z, y, seed)); onFace(H, -.95, 2.6, 'f', (x, z, y) => shoeRack(G, x, z, y, seed)); onFace(H, -5.6, 2.6, 'f', (x, z, y) => hose(G, x, z, y));
    onFace(H, -6.2, -3.5, 'n', (x, z, y) => { acUnit(G, x, z, y, Y + 2.1, seed); acUnit(G, x, z, y, G1 + 1.4, seed + 1); }); onFace(H, 6.2, -3, 'p', (x, z, y) => acUnit(G, x, z, y, Y + 2.0, seed + 2)); onFace(H, -3, -5, 'b', (x, z, y) => acUnit(G, x, z, y, G1 + 1.2, seed + 3));
    onFace(H, -6.2, .9, 'n', (x, z, y) => cableBox(G, x, z, y, Y + 1.4));
    onFace(H, 5.65, 2.55, 'f', (x, z) => tank(G, x, G1 + .14, z, 0xdcd8cc, .7)); onFace(H, 2.9, -.7, 'f', (x, z, y) => dish(G, x, G1 + .14, z, y + .6, .36));
    onFace(H, -4.6, -5.45, 'b', (x, z, y) => bin(G, x, z, y)); onFace(H, -1.6, -5.8, 'b', (x, z, y) => laundry(G, x, z, y, seed));
    onFace(H, -.1, 3.95, 'f', (x, z) => pot(G, x, Y, z, .14, seed));
    for (const u of [-.1, 1.75]) { const p = H.at(u, 3.75); G.add(C.mod.walllight, p[0], Y + 2.1, p[1], faceYaw(H)); }
    for (const u of [-5.2, -3.7, -2.9, -1.4]) slatScreen(H, G, u - .14, u + .28, G1 + .2, G1 + 2.3, 2.6, wood, seed); // shutters
    // timber car shade over the drive
    const [q0, q1] = U(2.6, 6); pergola(G, F, q0, q1, 4.4, 8.2, Y, 2.55, wood);
  });
  patch(C, H, 2.4, 6.2, 3.2, 9.8, Y + .014, K.setts, 0x9a8468);
  patch(C, H, .1, 1.7, 3.7, 9.6, Y + .018, K.paving, 0xc9a982);
  for (const [u0, u1, w0, w1, h, fl, to] of [[-7.0, -6.45, -5, 6.5, 1.0, 0], [6.6, 7.1, -5, 4, .9, 0, 3.6], [-6, -.6, 3.0, 3.7, .55, 0xc93a82], [-6, -.6, 7.0, 7.6, .45, 0xe0a02e]]) hedgeAt(C, H, u0, u1, w0, w1, h, fl, to);
  for (const u of [-.4, 2.0]) { const p = prop(C, H, 'planter', u, 4.3, Y, 0, .8); C.col(p[0] - .4, p[0] + .4, Y, Y + 1.2, p[1] - .4, p[1] + .4); }
  const lp = prop(C, H, 'gardenlamp', -.4, 8.3, Y, 0, .55); C.lamp(lp[0], Y + 1.6, lp[1]); post(C, lp[0], lp[1], .14, 1.6);
  solidAt(C, H, -6.45, -6.2, -5, 2.6, 1.0); solidAt(C, H, 6.2, 6.6, -5, 3.2, .9);
  solidAt(C, H, -6, -.6, 2.6, 3.0, .55); solidAt(C, H, -.8, 0, 3.7, 3.9, 1.0); solidAt(C, H, 1.6, 2.2, 3.7, 3.9, 1.0); // between the front hedge and the wall, and behind the planter
  solidAt(C, H, -4.93, -4.27, -5.78, -5, 1.03); solidAt(C, H, -2.6, -.6, -6.08, -5, 1.15); // bin and washing rack
  solidAt(C, H, -.24, .04, 3.81, 4.09, .5); // pot
  pergolaPosts(C, F, ...U(2.6, 6), 4.4, 8.2, Y, 2.55); // the car shade's posts
  solidAt(C, H, 3.0, 5.2, .3, 1.1, .85, G1 + .14); // table and chairs on the terrace
  F.col(C, -6.2, 6.2, 0, G1, -5, 3.2); F.col(C, ...U(-6.2, -.4), G1, G2, -5, 2.6); F.col(C, ...U(-.4, 2.2), 0, G2 + 1.3, -4, 3.7); F.col(C, ...U(2.2, 6.2), G1, G2 - .4, -5, -1.2);
  // the tiled roofs can be walked on: hip = the slope over the eaves (city.floor)
  for (const [u0, u1, w0, w1, y, rise] of [[-6.2, -.4, -5, 2.6, G2, 1.7], [-.4, 2.2, -4, 3.7, G2 + 1.3, 1.1], [2.2, 6.2, -5, -1.2, G2 - .4, 1.0]]) { const [a, b] = U(u0, u1), e = .45, k = Math.min((w1 - w0) / 2, (b - a) / 2 - .2), [x0, x1, z0, z1] = F.span(a - e, b + e, w0 - e, w1 + e), ru = k + e, rw = (w1 - w0) / 2 + e, wx = Math.abs(F.n[0]) > .5; C.col(x0, x1, y - .14, y, z0, z1, { rise, rx: wx ? rw : ru, rz: wx ? ru : rw }); }
}
const VILLAS = [villaStone, villaCube, villaTile];

// the low apartment blocks at the back
function block(C, cx, cz, seed) {
  const r = rng(seed), F = frame(cx, cz, [1, 0]), cream = [0xe6d9c0, 0xdccdb2, 0xeae2d2][(r() * 3) | 0], FL = 3.2, H = Y + 4 * FL;
  C.add(cx, cz, (G, far) => {
    const front = [], side = [];
    for (let f = 0; f < 4; f++) { const y = Y + f * FL; for (let i = 0; i < 5; i++) { const u = 1.2 + i * 5; front.push({ u0: u, u1: u + 2.9, v0: y + (f ? .15 : .9), v1: y + 2.65, glass: K.gHome, tint: 0x34464f, nx: 2 }); } for (const u of [2, 7]) side.push({ u0: u, u1: u + 1.6, v0: y + 1, v1: y + 2.5, glass: K.gHome, tint: 0x34464f, nx: 2 }); }
    F.mass(G, -13, 13, -6, 5, Y, H, K.stucco, cream, { f: front, r: side.map(h => ({ ...h })), l: side.map(h => ({ ...h })) }, far);
    F.box(G, -13, 13, H - .05, H + .02, -6, 5, K.paving, 0x9a9183);
    for (const [u0, u1, w0, w1] of [[-13.2, 13.2, 5, 5.2], [-13.2, 13.2, -6.2, -6], [-13.2, -13, -6, 5], [13, 13.2, -6, 5]]) F.box(G, u0, u1, H - .1, H + .7, w0, w1, K.stucco, 0xece4d2);
    F.box(G, -13.05, 13.05, Y, Y + .7, -6.05, 5.05, K.stone, STONE);
    for (let f = 1; f < 4; f++) for (let i = 0; i < 5; i++) { const u = -12.1 + i * 5, y = Y + f * FL; F.box(G, u, u + 3.5, y - .12, y + .08, 5, 6.25, K.stucco, 0xece4d2, { bottom: true }); if (!far) { rail(G, F, u + .03, 6.2, u + 3.47, 6.2, y + .08); if ((i + f) % 2) F.box(G, u + .15, u + .75, y + .08, y + .42, 5.7, 6.05, K.leaf, 0x55742c); } }
    for (const u of [-13.0, -2.9, 7.1]) F.box(G, u - .1, u + 1.0, Y, H + 1.3, 4.95, 5.35, K.stone, 0xbba888);
    if (!far) pergola(G, F, -9, -3, -4, 2, H + .02, 2.3);
  });
  F.col(C, -13, 13, 0, H, -6, 5.2);
}

function lagoonPts(cx, cz, grow) { const out = []; for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, k = 1 + .17 * Math.sin(3 * a + 1.2) + .09 * Math.sin(2 * a); out.push([cx + Math.cos(a) * (15 * k + grow), cz + Math.sin(a) * (10 * k + grow)]); } return out; }

function grounds(C) {
  const c = NC.compound, L = [232, -98], E = [245, -98], RX = 44, RZ = 33;
  const garden = C.garden, flag = (x0, x1, z0, z1, kind, color, y) => garden ? garden.slab(x0, x1, z0, z1, y, color, kind === K.setts ? 1 : 2) : C.ground(x0, x1, z0, z1, kind, color, y);
  if (!garden) C.ground(c.x0, c.x1, c.z0, c.z1, K.lawn, 0x66823a);
  // outer strips between the wall and the pavements
  C.ground(181, c.x0, -160.5, -40, K.soil, 0x8d7b5e); C.ground(c.x1, 311.5, -160.5, -101, K.soil, 0x8d7b5e); C.ground(c.x1, 311.5, -83, -40, K.soil, 0x8d7b5e); C.ground(c.x0, c.x1, -160.5, c.z0, K.soil, 0x8d7b5e);
  // the ring drive, its stone edges, and the entrance drive
  const ring = (rx, rz) => Array.from({ length: 72 }, (_, i) => { const a = i / 72 * TAU; return [E[0] + Math.cos(a) * rx, E[1] + Math.sin(a) * rz]; });
  const strip = (a, b, y, kind, color) => { for (let i = 0; i < 72; i++) { const j = (i + 1) % 72; C.add((a[i][0] + b[j][0]) / 2, (a[i][1] + b[j][1]) / 2, G => G.strip([a[i], a[j]], [b[i], b[j]], y, kind, color)); } };
  if (garden) garden.ring(); else { strip(ring(RX - 3, RZ - 3), ring(RX + 3, RZ + 3), Y + .02, K.setts, 0x8f877b); for (const d of [-3.3, 3]) strip(ring(RX + d, RZ + d), ring(RX + d + .3, RZ + d + .3), Y + .045, K.stucco, 0xe6dfd0); }
  flag(288, 308.5, -99, -93.6, K.setts, 0x938a7d, Y + .025); flag(288, 308.5, -90.4, -85, K.setts, 0x938a7d, Y + .025); flag(288, 312, -93.6, -90.4, K.paving, 0xd6c9b0, Y + .03);
  flag(308.5, 312, -99, -93.6, K.setts, 0x938a7d, Y + .03); flag(308.5, 312, -90.4, -85, K.setts, 0x938a7d, Y + .03);
  C.ground(305, 311.5, -112, -99, K.paving, 0xd9ccb4, Y + .018); C.ground(305, 311.5, -85, -72, K.paving, 0xd9ccb4, Y + .018);
  // lagoon: deck around it, raised stone coping, water
  const deck = lagoonPts(...L, 3.6), lip = lagoonPts(...L, .7), edge = lagoonPts(...L, 0), inner = lagoonPts(...L, .12);
  C.add(L[0], L[1], (G, far) => {
    G.strip(lip, deck, Y + .03, K.deck, 0xb08458, true);
    G.band(lip, Y, Y + .5, K.stone, 0xcdbb9c, true, true); G.strip(lagoonPts(...L, .3), lip, Y + .5, K.paving, 0xe4dac4, true); G.strip(edge, lagoonPts(...L, .3), Y + .5, K.paving, 0x9c937f, true); G.band(inner, Y + .3, Y + .38, K.stucco, 0x1d4a63, true, false); G.band(inner, Y + .38, Y + .5, K.stucco, 0x6f8c92, true, false);
    if (!garden) G.floor(inner, Y + .38, K.water, 0x2f7f86);
    if (far) return;
    for (const [a, rr] of [[-.5, 1], [-.2, 1], [.1, 1], [1.9, 1], [2.2, 1], [3.6, 1]]) { const p = lagoonPts(...L, 2.2)[((a / TAU * 44 + 44) | 0) % 44], yaw = Math.atan2(p[0] - L[0], p[1] - L[1]); G.add(C.mod.lounger, p[0], Y + .03, p[1], yaw); lounger(C, p[0], p[1], yaw); C.seats.push({ x: p[0], y: Y + .4, z: p[1], yaw: yaw + Math.PI }); }
    for (const a of [-.35, 2.05, 3.85]) { const p = lagoonPts(...L, 2.7)[((a / TAU * 44 + 44) | 0) % 44]; G.add(C.mod.umbrella, p[0], Y, p[1]); post(C, p[0], p[1], .12, 2.2); }
    for (let i = 2; i < 44; i += 7) { const p = lagoonPts(...L, 3.9)[i]; G.add(C.mod.gardenlamp, p[0], Y, p[1]); C.lamp(p[0], Y + 3, p[1]); post(C, p[0], p[1], .14, 2.2); }
  });
  garden?.water(inner, Y + .38, ...L);
  // colliders for the raised pool: slices across its outline
  for (let x = L[0] - 22; x < L[0] + 22; x += 2) { let z0 = 1e9, z1 = -1e9; for (let i = 0; i < 44; i++) { const a = lip[i], b = lip[(i + 1) % 44]; for (const xx of [x + .3, x + 1.7]) if ((a[0] - xx) * (b[0] - xx) <= 0 && a[0] !== b[0]) { const z = a[1] + (b[1] - a[1]) * (xx - a[0]) / (b[0] - a[0]); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } } if (z1 > z0) C.col(x, x + 2, 0, Y + .5, z0, z1); }
  // the garden pavilion east of the water
  const F = frame(266, -98, [-1, 0]);
  C.add(266, -98, (G, far) => { if (far) { F.box(G, -6, 6, Y, Y + .06, -4, 4, K.deck, 0xa87c50); pergola(G, F, -5, 5, -3, 3, Y + .06, 2.9, 0x8a5f3a); return; }
    boards(G, F, -6, 6, -4, 4, Y + .06, 0xa87c50, 7); pergola(G, F, -5, 5, -3, 3, Y + .06, 2.9, 0x8a5f3a); strings(G, F, -4.85, 4.85, [-2.3, 0, 2.3], Y + 2.93);
    for (const u of [-3, 0, 3]) { const p = F.P(u, 0); table(G, p[0], Y + .06, p[1]); for (const s of [-1, 1]) { const q = [p[0] + F.t[0] * s * .75, p[1] + F.t[1] * s * .75], yaw = Math.atan2(-F.t[0] * s, -F.t[1] * s); chair(G, q[0], Y + .06, q[1], yaw); C.seats.push({ x: q[0], y: Y + .5, z: q[1], yaw }); } } });
  for (const u of [-3, 0, 3]) { const p = F.P(u, 0); C.col(p[0] - .4, p[0] + .4, 0, Y + .8, p[1] - 1.0, p[1] + 1.0); }
  pergolaPosts(C, F, -5, 5, -3, 3, Y + .06, 2.9);
  C.spots.push({ x: 262, z: -93, yaw: Math.PI / 2, kind: 'cafe' }, { x: 270, z: -102, yaw: -1, kind: 'bench' });
  // benches round the drive, lamps, palms and trees on the lawn
  for (let i = 0; i < 12; i++) { const a = i ? (i + .5) / 12 * TAU : .42, x = E[0] + Math.cos(a) * (RX + 4.3), z = E[1] + Math.sin(a) * (RZ + 4.3);
    C.add(x, z, (G, far) => { if (!far) G.add(C.mod.gardenlamp, x, Y, z); }); C.lamp(x, Y + 3, z); C.col(x - .1, x + .1, 0, Y + 3, z - .1, z + .1); }
  for (const a of [.55, 2.35, 3.95, 5.5]) { const x = E[0] + Math.cos(a) * (RX - 4.4), z = E[1] + Math.sin(a) * (RZ - 4.4), yaw = Math.atan2(Math.cos(a), Math.sin(a));
    C.add(x, z, (G, far) => { if (!far) G.add(C.mod.bench, x, Y, z, yaw); }); C.col(x - .7, x + .7, 0, Y + .9, z - .7, z + .7); C.seats.push({ x, y: Y + .47, z, yaw }); C.spots.push({ x: x + Math.sin(yaw) * 1.3, z: z + Math.cos(yaw) * 1.3, yaw: yaw + Math.PI, kind: 'bench' }); }
  // gardens: stepping-stone walks from the drive to the water, beds of shrubs and flowers, bougainvillea on the walls
  const walk = (a, b, w) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .95); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; flag(x - w / 2, x + w / 2, z - .36, z + .36, K.paving, 0xd9cdb6, Y + .022 + (i & 1) * .002); } };
  walk([246, -128], [236, -115], 1.3); walk([214, -76], [222, -87], 1.3); walk([247, -68], [242, -83], 1.3); walk([272, -98], [285, -98], 2.2);
  // no bed on the paving: a shrub that would stand on the ring drive or a stepping-stone walk moves to the lawn beside it
  const WALKS = [[[246, -128], [236, -115], 1.3], [[214, -76], [222, -87], 1.3], [[247, -68], [242, -83], 1.3], [[272, -98], [285, -98], 2.2]];
  const offPaving = (x, z, r) => { for (let pass = 0; pass < 3; pass++) {
    let t = 0, best = 1e9; for (let i = 0; i < 720; i++) { const a = i / 720 * TAU, d = Math.hypot(E[0] + Math.cos(a) * RX - x, E[1] + Math.sin(a) * RZ - z); if (d < best) { best = d; t = a; } }
    const need = 3.35 + r; if (best < need) { const nx = Math.cos(t) / RX, nz = Math.sin(t) / RZ, side = (x - E[0] - Math.cos(t) * RX) * nx + (z - E[1] - Math.sin(t) * RZ) * nz < 0 ? -1 : 1, k = side * (need + .05) / Math.hypot(nx, nz); x = E[0] + Math.cos(t) * RX + nx * k; z = E[1] + Math.sin(t) * RZ + nz * k; }
    for (const [a, b, w] of WALKS) { const dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), qx = a[0] + dx * u, qz = a[1] + dz * u, d = Math.hypot(x - qx, z - qz), min = w / 2 + r;
      if (d < min) { const ux = d > .01 ? (x - qx) / d : -dz / Math.hypot(dx, dz), uz = d > .01 ? (z - qz) / d : dx / Math.hypot(dx, dz); x = qx + ux * (min + .05); z = qz + uz * (min + .05); } } }
    return [x, z]; };
  const R = rng(4242), bed = (x, z, n, s, fl) => { for (let i = 0; i < n; i++) { const qx = x + (R() - .5) * s * 3, qz = z + (R() - .5) * s * 3, rr = .35 + R() * .45, [px, pz] = offPaving(qx, qz, rr); garden?.bed(px, pz, rr * 1.15); C.add(px, pz, (G, far) => { if (!far && garden) mulch(G, px, pz, rr * 1.3); shrub(G, px, pz, rr, i % 3 === 0 ? fl : 0, far); }); if (rr >= .5) solidBox(C, px - rr * .65, px + rr * .65, pz - rr * .65, pz + rr * .65, rr * .8); } };
  for (const [x, z, fl] of [[214, -86, 0xc8313f], [212, -112, 0xe0a02e], [254, -117, 0xc93a82], [255, -78, 0xc8313f], [276, -110, 0xe6e0d0], [278, -85, 0xc93a82], [224, -124, 0xc8313f], [236, -72, 0xe0a02e], [259, -88, 0xc8313f], [259, -108, 0xc93a82], [279, -90, 0xc8313f], [279, -106, 0xc8313f], [203, -98, 0xe0a02e]]) bed(x, z, 9, 1.3, fl);
  for (let x = 208; x < 296; x += 7.5) for (const z of [-41.3, -155.6]) bed(x, z, 3, .8, (x | 0) % 2 ? 0xc93a82 : 0xe6e0d0);
  for (let z = -152; z < -112; z += 6) bed(307.6, z, 3, .6, 0xc93a82); for (let z = -68; z < -44; z += 6) bed(307.6, z, 3, .6, 0xc93a82);
  for (const x of [223, 241, 259, 277]) for (const [z, fl] of [[-54, 0xc8313f], [-142, 0xe0a02e]]) { C.add(x, z, (G, far) => palm(C, G, x, z + (z > -98 ? 2.5 : -2.5), 4.2, far)); bed(x, z, 5, .9, fl); }
  const palms = [[212, -84], [214, -116], [252, -116], [253, -80], [224, -122], [240, -73], [276, -112], [278, -83], [282, -102], [301, -103], [301, -80], [303, -144], [303, -48], [223, -50], [259, -50],  [195, -116], [195, -78], [192, -154], [192, -44]];
  for (const [x, z] of palms) { garden?.bed(x, z, .7); garden?.tree(x, z); C.add(x, z, (G, far) => { if (!far && garden && x > c.x0) mulch(G, x, z, .8); palm(C, G, x, z, 5.2 + ((x * 7 + z * 3) % 5 + 5) % 5 * .5, far); }); }
  for (const [x, z] of [[218, -76], [228.5, -72.5], [219.5, -118.5], [247, -123], [268, -84], [268, -114], [207.5, -90], [200.5, -113], [200, -60], [200, -136], [296, -46], [296, -148], [296, -79], [296, -110]]) { garden?.bed(x, z, .6); garden?.tree(x, z); C.add(x, z, (G, far) => { if (!far && garden) mulch(G, x, z, .7); roundTree(C, G, x, z, far, 1.1); }); }
  // trodden earth before the benches and under the tables
  for (const a of [.55, 2.35, 3.95, 5.5]) garden?.worn(E[0] + Math.cos(a) * (RX - 5.2), E[1] + Math.sin(a) * (RZ - 5.2), 1.3);
  garden?.worn(261.5, -98, 1.6); garden?.worn(222, -66, 1.5, .7); garden?.worn(262, -123, 1.6);
}

function gate(C) {
  const z = GZ;
  C.add(304, z, (G, far) => {
    // two stone pylons carry a long flat canopy over both lanes
    for (const [z0, z1] of [[-102.6, -99.6], [-84.4, -82.8], [-80.4, -79.2]]) {
      const P4 = [[299.5, z1], [309.6, z1], [309.6, z0], [299.5, z0]], inner = z1 === -99.6 ? 0 : z0 === -84.4 ? 2 : -1;
      for (let f = 0; f < 4; f++) { const lit = f === inner && !far; facade(G, P4[f], P4[(f + 1) % 4], Y, Y + 6.1, K.stone, 0xc2ad8c, [], { far, ao: true, grime: Y + 1.25, lamps: lit ? [{ u: 2.6, v: Y + 3.1 }, { u: 7.5, v: Y + 3.1 }] : [] });
        if (lit) for (const u of [2.6, 7.5]) { const x = f === 0 ? 299.5 + u : 309.6 - u, z = f === 0 ? z1 : z0; G.add(C.mod.walllight, x, Y + 3.0, z, f === 0 ? 0 : Math.PI, 1.3); } }
      if (!far) for (const [x, sx] of [[299.5, -1], [309.6, 1]]) for (const [z, sz] of [[z0, -1], [z1, 1]]) quoins(G, x, z, sx, sz, Y + .5, Y + 6.0, 0xcdb896, (x + z * 5) | 0);
      G.box(299.4, 309.7, Y, Y + .5, z0 - .08, z1 + .08, K.stone, 0x8d7c62, { skip: 'Y' });
      if (!far) for (let y = 1.6; y < 5.5; y += 1.3) G.box(309.6, 309.63, Y + y, Y + y + .06, z0 + .1, z1 - .1, K.metal, 0x8a7445); }
    G.box(297.6, 311.2, Y + 6.1, Y + 6.75, -104, -78.2, K.stucco, 0xefe8d8, { bottom: false });
    G.box(297.6, 311.2, Y + 6.75, Y + 6.87, -104, -78.2, K.metal, 0x6d5a35);
    if (far) G.quad([297.6, Y + 6.1, -104], [311.2, Y + 6.1, -104], [311.2, Y + 6.1, -78.2], [297.6, Y + 6.1, -78.2], K.wood, 0x9c6d42);
    else { // a boarded ceiling, warm round each of its lamps
      const g = (x, z) => { const dx = Math.abs(((x - 299.7) % 2.4 + 3.6) % 2.4 - 1.2), dz = Math.abs(((z + 100.8) % 3.1 + 4.65) % 3.1 - 1.55); return Math.round(210 * Math.max(0, 1 - Math.hypot(dx, dz) / 1.25)); };
      const R = rng(77), Z = []; for (let z = -104; z < -78.3; z += .31) Z.push(z); Z.push(-78.2);
      for (let j = 0; j < Z.length - 1; j++) { const c = shadeHex(0x9c6d42, .8 + R() * .35), za = Z[j] + .006, zb = Z[j + 1] - .006;
        for (let i = 0; i < 17; i++) { const xa = 297.6 + i * .8, xb = xa + .8; G.quad([xa, Y + 6.1, za], [xb, Y + 6.1, za], [xb, Y + 6.1, zb], [xa, Y + 6.1, zb], K.wood + 100, c, { g4: [g(xa, za), g(xb, za), g(xb, zb), g(xa, zb)] }); }
        G.quad([297.6, Y + 6.12, zb], [311.2, Y + 6.12, zb], [311.2, Y + 6.12, zb + .012], [297.6, Y + 6.12, zb + .012], K.soil, 0x201610); } }
    G.box(299, 310, Y + 5.86, Y + 6.1, -93, -91, K.stucco, 0xe4dccb, { bottom: true, skip: 'Y' });
    if (far) return;
    for (let x = 299.5; x < 310; x += 2.4) for (let zz = -101; zz < -80; zz += 3.1) { G.cyl(x + .2, zz + .2, Y + 6.03, Y + 6.1, .24, .26, 12, K.metal, 0x3a3226, false); G.cyl(x + .2, zz + .2, Y + 6.045, Y + 6.07, .17, .17, 12, K.lamp, 0xffd9a0, false, 190);
      G.quad([x + .08, Y + 6.05, zz + .08], [x + .32, Y + 6.05, zz + .08], [x + .32, Y + 6.05, zz + .32], [x + .08, Y + 6.05, zz + .32], K.lamp, 0xffe2b0, { glow: 230 }); }
    // rubber left by the tyres, heaviest where they brake for the bumps
    { const R = rng(515); for (const z of [-97.3, -95.5, -88.5, -86.7]) for (let x = 296.5; x < 311.6; x += .7) { const d = Math.min(Math.abs(x - 297.9), Math.abs(x - 310.5), Math.abs(x - 306.6)); if (R() < .12 + d * .06) continue; const c = shadeHex(0x6e675e, .82 + R() * .25 + Math.min(.16, d * .06)), w = .06 + R() * .05, o = (R() - .5) * .03;
        G.rect(x, x + .66, z - w + o, z + w + o, Y + .034, K.setts, c); }
      for (const x of [297.9, 310.5]) for (const z of [-97.3, -95.5, -88.5, -86.7]) G.rect(x - .06, x + .06, z - .11, z + .11, Y + .064, K.soil, 0x1d1b19); }
    // the security island with its cabin, barrier arms, bollards
    G.box(299, 309.2, Y, Y + .18, -93.5, -90.5, K.stone, 0xd8ceb8);
    if (!globalThis.KH_COMPOUND) G.add(C.mod.cabin, 301.8, Y + .18, z, Math.PI / 2);   // with the mod the guard sits in a cabin one can see into
    for (const [bz, dir] of [[-93.2, -1], [-90.8, 1]]) { G.add(C.mod.barrier, 306.6, Y + .18, bz); const len = 5.3;
      if (!globalThis.KH_COMPOUND) for (let i = 0; i < 11; i++) { const a = bz + dir * (.24 + i * len / 11), b = a + dir * len / 11; G.box(306.56, 306.64, Y + 1.0, Y + 1.11, Math.min(a, b), Math.max(a, b), K.paint, i % 2 ? 0xe8e4da : 0xb8231c, { bottom: true }); } }
    for (const zz of [-98.9, -85.1]) for (const x of [309.9, 310.9]) G.add(C.mod.bollard, x, Y, zz);
    C.sign(G, 304.45, Y + 2.9, z, [1, 0], 2.2, .55, CELL.stop, 60); G.box(304.3, 304.42, Y + 2.5, Y + 3.3, z - 1.2, z + 1.2, K.metal, DARK);
    C.sign(G, 309.66, Y + 4.2, -101.1, [1, 0], 2.6, .65, CELL.inway, 60); C.sign(G, 309.66, Y + 4.2, -83.6, [1, 0], 1.5, .4, CELL.visit, 60);
    // the name across the front of the canopy
    G.box(311.2, 311.32, Y + 5.55, Y + 7.45, -97.8, -86.2, K.metal, 0x2d3033);
    C.sign(G, 311.34, Y + 6.5, z, [1, 0], 7.4, 1.84, CELL.compbig, 90);
    G.beam(311.32, 311.75, Y + 7.45, Y + 7.53, -97.9, -86.1, K.metal, 0x2d3033, .02); // a hood with the lamps that light the letters
    for (let k = -97.4; k < -86.4; k += 1.2) G.quad([311.5, Y + 7.445, k], [311.68, Y + 7.445, k], [311.68, Y + 7.445, k + .5], [311.5, Y + 7.445, k + .5], K.lamp, 0xffe2b0, { glow: 220 });
  });
  C.lamp(305, Y + 5.6, -96); C.lamp(305, Y + 5.6, -88);
  for (const [z0, z1] of [[-102.6, -99.6], [-84.4, -82.8], [-80.4, -79.2]]) C.col(299.5, 309.6, 0, Y + 6.1, z0, z1);
  C.col(299, 309.2, 0, Y + 2.6, -93.5, -90.5); if (!globalThis.KH_COMPOUND) { C.col(306.4, 306.8, Y + .8, Y + 1.3, -99.6, -93.5); C.col(306.4, 306.8, Y + .8, Y + 1.3, -90.5, -84.4); }   // else compound-gate.js owns arms that move
  C.spots.push({ x: 303.5, z: -83.9 + 2.2, yaw: Math.PI / 2, kind: 'guard' }, { x: 308, z: -90, yaw: Math.PI / 2, kind: 'guard' }, { x: 297.5, z: -92, yaw: Math.PI / 2, kind: 'guard' });
  // name walls with water running into a basin, either side of the entrance
  for (const [z0, z1] of [[-111.4, -103.4], [-78.4, -72.6]]) {
    const zc = (z0 + z1) / 2;
    C.add(307, zc, (G, far) => {
      G.box(305.6, 306.3, Y, Y + 3.6, z0, z1, K.stone, 0x9c8a6d); G.box(305.5, 306.4, Y + 3.6, Y + 3.74, z0 - .08, z1 + .08, K.stucco, CAP);
      G.box(306.3, 308.9, Y, Y + .5, z0, z0 + .25, K.stone, 0xcfc0a2); G.box(306.3, 308.9, Y, Y + .5, z1 - .25, z1, K.stone, 0xcfc0a2); G.box(308.65, 308.9, Y, Y + .5, z0 + .25, z1 - .25, K.stone, 0xcfc0a2);
      G.rect(306.3, 308.65, z0 + .25, z1 - .25, Y + .42, K.water, 0x2f7f86);
      if (far) return;
      for (let k = z0 + .9; k < z1 - .6; k += .55) G.box(306.3, 306.34, Y + .44, Y + 1.5, k, k + .3, K.jet, 0xbfd3da);
      G.box(306.3, 306.55, Y + 1.5, Y + 1.58, z0 + .7, z1 - .7, K.metal, 0x777a7c, { bottom: true });
      C.sign(G, 306.33, Y + 2.55, zc, [1, 0], Math.min(5.6, z1 - z0 - .8), 1.4, CELL.compbig, 80);
    });
    C.col(305.5, 308.9, 0, Y + 3.6, z0, z1);
    C.add(310, zc, (G, far) => hedge(C, G, 309.3, 310.1, z0 + .2, z1 - .2, .42, far, 0xc8313f));
    solidBox(C, 308.9, 310.1, z0 + .2, z1 - .2, .5);
  }
  // the wall's returns into the recess
  boundary(C, [NC.compound.x1, -112], [305.8, -112]); boundary(C, [305.8, -72], [NC.compound.x1, -72]);
  for (const zz of [-98.9, -85.1]) for (const x of [309.9, 310.9]) post(C, x, zz, .14, .9); // bollards
}

export function makeCompound(C) {
  const c = NC.compound;
  grounds(C);
  // the wall, outer side outwards: east (street), south (october), west, north
  boundary(C, [c.x1, -40], [c.x1, -72], true); boundary(C, [c.x1, -112], [c.x1, c.z0], true); boundary(C, [c.x1, c.z0], [c.x0, c.z0], true); boundary(C, [c.x0, c.z0], [c.x0, c.z1], false); boundary(C, [c.x0, c.z1], [c.x1, c.z1], false);
  gate(C);
  // planting outside the walls
  for (const [z0, z1] of [[-156.6, -112.4], [-71.6, -40]]) for (let z = z0; z < z1 - .5; z += 6) C.add(309.8, z, (G, far) => hedge(C, G, 309.55, 310.5, z + .35, Math.min(z1, z + 5.65), .55, far, ((z / 6) | 0) % 3 === 0 ? 0xc8313f : 0));
  for (let x = c.x0 + 1; x < c.x1 - 4; x += 6) C.add(x, -157.9, (G, far) => hedge(C, G, x, x + 5.2, -158.5, -157.5, .55, far, ((x / 6) | 0) % 4 === 0 ? 0xe0a02e : 0));
  for (const [z0, z1] of [[-156.6, -112.4], [-71.6, -40]]) for (let z = z0; z < z1 - .5; z += 6) solidBox(C, c.x1 + .2, 310.5, z + .35, Math.min(z1, z + 5.65), .55);
  for (let x = c.x0 + 1; x < c.x1 - 4; x += 6) solidBox(C, x, x + 5.2, -158.5, c.z0 - .2, .55);
  let i = 0;
  for (const x of [214, 232, 250, 268, 286]) { VILLAS[i % 3](C, x, -50.5, [0, -1], 101 + i * 74); VILLAS[(i + 1) % 3](C, x, -145.5, [0, 1], 138 + i * 74); i++; }
  villaTile(C, 297.5, -130, [-1, 0], 977); villaCube(C, 297.5, -61, [-1, 0], 1234);
  block(C, 193, -135, 11); block(C, 193, -97, 23); block(C, 193, -59, 47);
}
