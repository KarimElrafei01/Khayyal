// New Cairo compound: what makes the buildings look lived in. Curved roof tiles, stone corner blocks, timber built
// member by member, doors with their furniture, the things of Egyptian roofs and walls, the pavilion and its furniture.
// Everything here is near-distance work except the pavilion's far frame.
import { K, rng } from './newcairo-geo.js';
import { CELL } from './newcairo-mat.js';
import { KERB } from './plan.js';

const Y = KERB, TAU = Math.PI * 2;
const DARK = 0x2a2b2d, STEEL = 0x8d9194, WHITE = 0xe4e2da, TIMBER = 0x9a6a3e;
export const shadeHex = (c, k) => [16, 8, 0].reduce((a, s) => a | (Math.min(255, (c >> s & 255) * k | 0) << s), 0);

// ---------------------------------------------------------------- roof tiles
const CLAY = [0xb05a35, 0xa4532f, 0x97492b, 0xbb6a42, 0xa85c3c, 0x8e4a31];
const PROF = [[0, -.038], [.27, .012], [.5, .028], [.73, .012], [1, -.038]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const L = Math.hypot(...a) || 1; return [a[0] / L, a[1] / L, a[2] / L]; };
const along = (p, ...terms) => { const o = [...p]; for (const [v, k] of terms) for (let i = 0; i < 3; i++) o[i] += v[i] * k; return o; };

// one slope: eave A->B, ridge end R0 above the A side, R1 above the B side (equal for a triangle)
function slope(G, A, B, R1, R0, r) {
  const e = unit(sub(B, A)), L = Math.hypot(...sub(B, A)), s0 = sub(R0, A), sv = along(s0, [e, -dot(s0, e)]), Ls = Math.hypot(...sv), s = unit(sv);
  const up = cross(e, s), ccw = up[1] > 0, n = ccw ? up : up.map(v => -v);
  const in0 = dot(s0, e) / Ls, in1 = dot(sub(B, R1), e) / Ls, top = x => Math.max(0, Math.min(Ls, in0 > .01 ? x / in0 : Ls, in1 > .01 ? (L - x) / in1 : Ls));
  const nc = Math.max(1, Math.round(L / .25)), w = L / nc, P = (x, t, h) => along(A, [e, x], [s, t], [n, h]);
  for (let i = 0; i < nc; i++) for (let t0 = 0; t0 < Ls; t0 += .42) {
    const col = CLAY[(r() * CLAY.length) | 0];
    for (let k = 0; k < 4; k++) { const [pa, ha] = PROF[k], [pb, hb] = PROF[k + 1], xa = (i + pa) * w, xb = (i + pb) * w, ma = top(xa), mb = top(xb); if (t0 >= Math.max(ma, mb) - .01) continue;
      const q = [P(xa, Math.min(t0, ma), ha + .009), P(xb, Math.min(t0, mb), hb + .009), P(xb, Math.min(t0 + .42, mb), hb), P(xa, Math.min(t0 + .42, ma), ha)];
      if (!ccw) q.reverse(); G.quad(q[0], q[1], q[2], q[3], K.stucco, col, { sh: [1, 1, .86, .86] }); }
  }
}
// the half-round ridge and hip tiles, in short lengths
function cap(G, a, b, r) {
  const d = sub(b, a), L = Math.hypot(...d); if (L < .1) return; const t = unit(d), side = unit([-t[2], 0, t[0]]), up = [0, 1, 0], k = Math.max(1, Math.round(L / .42));
  const prof = [[-.11, -.045], [-.06, .019], [0, .033], [.06, .019], [.11, -.045]];
  for (let j = 0; j < k; j++) { const p = along(a, [d, j / k]), q = along(a, [d, (j + 1) / k]), col = CLAY[(r() * 3) | 0];
    for (let i = 0; i < 4; i++) { const [x0, y0] = prof[i], [x1, y1] = prof[i + 1];
      G.quad(along(p, [side, x0], [up, y0 + .008]), along(p, [side, x1], [up, y1 + .008]), along(q, [side, x1], [up, y1 - .004]), along(q, [side, x0], [up, y0 - .004]), K.stucco, col); } }
}
export function tiledHip(G, A, B, C, D, R0, R1, seed) {
  G = G.fine || G; const r = rng(seed + 17); // tiles cast no shadow of their own: the eave under them does
  slope(G, A, B, R1, R0, r); slope(G, C, D, R0, R1, r); slope(G, B, C, R1, R1, r); slope(G, D, A, R0, R0, r);
  cap(G, R0, R1, r); cap(G, A, R0, r); cap(G, D, R0, r); cap(G, B, R1, r); cap(G, C, R1, r);
}
// half-round gutter round the eaves [x0..x1] x [z0..z1] at y, with downpipes at the given corners
export function gutter(G, x0, x1, z0, z1, y, pipes = []) {
  G = G.fine || G;
  for (const [a, b, c, d] of [[x0 - .1, x1 + .1, z0 - .1, z0], [x0 - .1, x1 + .1, z1, z1 + .1], [x0 - .1, x0, z0, z1], [x1, x1 + .1, z0, z1]]) {
    G.box(a, b, y - .15, y - .12, c, d, K.galv, 0x6f665c, { bottom: true });
    if (b - a > d - c) { const o = c < z0 ? c : d - .015; G.box(a, b, y - .12, y - .05, o, o + .015, K.galv, 0x7b7268); }
    else { const o = a < x0 ? a : b - .015; G.box(o, o + .015, y - .12, y - .05, c, d, K.galv, 0x7b7268); }
  }
  for (const [x, z, down] of pipes) { G.cyl(x, z, down, y - .15, .045, .045, 6, K.galv, 0x756c62, false); for (let h = down + .3; h < y - .3; h += 1.3) G.cyl(x, z, h, h + .05, .06, .06, 6, K.metal, DARK); }
}

// ---------------------------------------------------------------- stone corner blocks, long and short, wrapping the corner
export function quoins(G, x, z, sx, sz, y0, y1, color, seed) {
  const r = rng(seed + 3); // (sx, sz) points out of the building at this corner
  for (let y = y0, i = 0; y < y1 - .12; i++) { const h = Math.min(y1 - y, .27 + r() * .07), a = i % 2 ? .52 : .3, b = i % 2 ? .3 : .52, o = .028 + r() * .012;
    G.beam(Math.min(x + sx * o, x - sx * a), Math.max(x + sx * o, x - sx * a), y + .008, y + h - .008, Math.min(z + sz * o, z - sz * b), Math.max(z + sz * o, z - sz * b), K.stone, shadeHex(color, .9 + r() * .18), .025); y += h; }
}

// ---------------------------------------------------------------- things on walls: (x, z) on the wall face, yaw = atan2 of its outward normal
export function onWall(G, x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, y, w) => [x + u * c + w * s, y, z - u * s + w * c];
  const box = (u0, u1, y0, y1, w0, w1, kind, color, o) => { const p = P((u0 + u1) / 2, 0, (w0 + w1) / 2); G.obox(p[0], p[2], y0, y1, u1 - u0, w1 - w0, yaw, kind, color, o); };
  const quad = (pts, kind, color, o) => G.quad(P(...pts[0]), P(...pts[1]), P(...pts[2]), P(...pts[3]), kind, color, o);
  const disc = (u, y, w, rad, kind, color, n = 10) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; G.tri(P(u, y, w), P(u + Math.cos(a) * rad, y + Math.sin(a) * rad, w), P(u + Math.cos(b) * rad, y + Math.sin(b) * rad, w), kind, color); } };
  return { P, box, quad, disc };
}
// an outdoor air conditioner unit on brackets, its lagged pipes, and the rusty drip it leaves on the wall
export function acUnit(G, x, z, yaw, y, seed = 1) {
  G = G.small || G;
  const r = rng(seed + 5), W = onWall(G, x, z, yaw), h = .56, body = r() < .5 ? WHITE : 0xcfcbbf;
  W.box(-.4, .4, y, y + h, .07, .36, K.paint, body, { bottom: true });
  W.disc(-.13, y + h / 2, .362, .22, K.metal, 0x303336);
  for (const k of [.11, .18]) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU, p = (t, q) => [-.13 + Math.cos(t) * q, y + h / 2 + Math.sin(t) * q, .366]; W.quad([p(a, k), p(a, k + .012), p(b, k + .012), p(b, k)], K.metal, 0x8a8d90); }
  for (let v = .1; v < .5; v += .07) W.box(.17, .36, y + v, y + v + .022, .36, .368, K.metal, 0x5a5e62);
  for (const u of [-.3, .28]) { W.box(u, u + .04, y - .05, y, 0, .38, K.metal, DARK, { bottom: true }); W.box(u, u + .04, y - .3, y - .05, 0, .03, K.metal, DARK); }
  W.box(.43, .47, y - .9, y + .3, .03, .07, K.paint, 0xd8d4c8); W.box(.4, .47, y + .3, y + .34, .03, .07, K.paint, 0xd8d4c8); // lagged pipes
  W.box(.49, .505, y - 1.5, y + .1, .02, .035, K.metal, 0x3a3c3e);
  W.quad([[.31, y - 1.9, .006], [.36, y - 1.9, .006], [.4, y - .02, .006], [.25, y - .02, .006]], K.stucco, 0x9a7e58, { sh: [1, 1, .72, .72] }); // drip stain
}
export function cableBox(G, x, z, yaw, y) {
  G = G.small || G;
  const W = onWall(G, x, z, yaw);
  W.box(-.17, .17, y, y + .42, 0, .1, K.paint, 0xb9b7ae, { bottom: true }); W.box(-.13, .13, y + .04, y + .38, .1, .105, K.paint, 0xa8a69d); W.box(.07, .09, y + .2, y + .24, .105, .12, K.metal, DARK);
  for (const [u, to] of [[-.1, y - 1.4], [-.03, y - 1.4], [.06, y + 1.9]]) W.box(u, u + .016, Math.min(y, to), Math.max(y + .42, to), .012, .028, K.metal, 0x1b1c1e);
  W.box(-.9, -.1, y - .72, y - .704, .012, .028, K.metal, 0x1b1c1e);
}
export function dish(G, x, y, z, yaw, rad = .42) {
  const W = onWall(G, x, z, yaw), n = 12, cy = y + .75;
  G.cyl(x, z, y, cy - .1, .03, .03, 6, K.galv, STEEL); W.box(-.16, .16, y, y + .03, -.16, .16, K.galv, STEEL);
  const rim = a => [Math.cos(a) * rad, cy + Math.sin(a) * rad * .94, .14 - Math.sin(a) * rad * .4], mid = [0, cy, .03];
  for (let i = 0; i < n; i++) { const a = rim(i / n * TAU), b = rim((i + 1) / n * TAU); G.tri(W.P(...mid), W.P(...a), W.P(...b), K.paint, 0xd2d0c8, true); }
  W.box(-.012, .012, cy - rad, cy - rad + .025, .1, .62, K.metal, DARK); W.box(-.05, .05, cy - rad, cy - rad + .12, .58, .66, K.metal, 0x46484c);
  W.quad([[.02, cy - rad, .03], [.035, cy - rad, .03], [.035, y, .2], [.02, y, .2]], K.metal, DARK);
}
export function tank(G, x, y, z, color = 0xdcd8cc, s = 1) {
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.box(x + a * .34 * s - .03, x + a * .34 * s + .03, y, y + .45 * s, z + b * .34 * s - .03, z + b * .34 * s + .03, K.galv, 0x6a6e72);
  G.cyl(x, z, y + .45 * s, y + 1.5 * s, .48 * s, .48 * s, 12, K.paint, color, false);
  for (const h of [.6, .95, 1.3]) G.cyl(x, z, y + h * s, y + (h + .05) * s, .495 * s, .495 * s, 12, K.paint, color, false);
  G.cyl(x, z, y + 1.5 * s, y + 1.66 * s, .48 * s, .2 * s, 12, K.paint, color); G.cyl(x, z, y + 1.66 * s, y + 1.72 * s, .15 * s, .15 * s, 8, K.metal, DARK);
  G.cyl(x + .52 * s, z, y, y + 1.2 * s, .022, .022, 5, K.paint, 0x8a8d90, false); G.box(x + .44 * s, x + .54 * s, y + 1.18 * s, y + 1.22 * s, z - .02, z + .02, K.metal, 0x8a8d90);
}
// a striped canvas awning over an opening, centred on the wall point
export function awning(G, x, z, yaw, y, width, color = 0x2f5d57) {
  const W = onWall(G, x, z, yaw), n = Math.round(width / .22), w = width / n, out = .85;
  for (let i = 0; i < n; i++) { const a = -width / 2 + i * w, b = a + w, c = i % 2 ? 0xe8e0cc : color;
    W.quad([[a, y - .38, out], [b, y - .38, out], [b, y, .02], [a, y, .02]], K.paint, c); W.quad([[a, y - .012, .02], [b, y - .012, .02], [b, y - .392, out - .005], [a, y - .392, out - .005]], K.paint, c, { sh: [.55, .55, .55, .55] });
    W.quad([[a, y - .54 + (i % 2) * .02, out], [b, y - .54 + (i % 2) * .02, out], [b, y - .38, out], [a, y - .38, out]], K.paint, c); }
  for (const u of [-width / 2, width / 2 - .025]) { W.box(u, u + .025, y - .42, y - .395, 0, out, K.metal, DARK, { bottom: true }); G.tri(W.P(u, y, .02), W.P(u, y - .38, .02), W.P(u, y - .38, out), K.paint, color, true); }
}
export function pot(G, x, y, z, r, seed, color = 0xa9603c) {
  const leaf = G.leaf; G = G.small || G;
  G.cyl(x, z, y, y + r * 1.5, r * .68, r, 10, K.stucco, color, false); G.cyl(x, z, y + r * 1.5, y + r * 1.66, r * 1.1, r * 1.1, 10, K.stucco, color, false);
  G.cyl(x, z, y + r * 1.4, y + r * 1.55, r * .95, r * .95, 10, K.soil, 0x4a3a2a);
  const R = rng(seed * 13 + 7); if (leaf) leaf.bush(x, y + r * 2.5, z, r * 1.15, r * 1.1, 26, .15, R);
  else for (let i = 0; i < 30; i++) { const a = R() * TAU, k = R() * r, h = y + r * 1.5 + R() * r * 2; G.tri([x, y + r * 1.5, z], [x + Math.cos(a) * k - .05, h, z + Math.sin(a) * k], [x + Math.cos(a) * k + .05, h - .04, z + Math.sin(a) * k], K.leaf, 0x54782c, true); }
}
export function shoeRack(G, x, z, yaw, seed) {
  G = G.small || G;
  const r = rng(seed + 9), W = onWall(G, x, z, yaw), C = [0x1d1d20, 0x6a4a32, 0xe8e4da, 0x8a2c24, 0x2c3e5c];
  for (const u of [-.4, .37]) W.box(u, u + .03, Y, Y + .5, .02, .3, K.wood, 0x7d5432);
  for (const h of [.14, .42]) { W.box(-.37, .37, Y + h, Y + h + .025, .02, .3, K.wood, TIMBER, { bottom: true });
    for (let u = -.34; u < .26; u += .26) if (r() < .8) { const c = C[(r() * C.length) | 0]; for (const k of [0, .1]) { W.box(u + k, u + k + .08, Y + h + .025, Y + h + .065, .05, .27, K.paint, c); W.box(u + k, u + k + .08, Y + h + .065, Y + h + .11, .05, .15, K.paint, c); } } }
}
export function hose(G, x, z, yaw) {
  G = G.small || G;
  const W = onWall(G, x, z, yaw), y = Y + .75;
  W.box(-.05, .05, y + .22, y + .3, 0, .14, K.metal, DARK, { bottom: true }); W.box(-.015, .015, y + .45, y + .5, 0, .1, K.metal, 0xb8964a);
  for (let k = 0; k < 4; k++) { const R = .24 - k * .012, w = .03 + k * .022; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, b = (i + 1) / 14 * TAU, p = (t, q) => [Math.cos(t) * q + k * .008, y + Math.sin(t) * q * 1.1, w]; W.quad([p(a, R), p(a, R + .028), p(b, R + .028), p(b, R)], K.paint, 0x2f6b45); } }
  W.box(.2, .23, Y + .045, y, .05, .08, K.paint, 0x2f6b45); W.box(.2, .9, Y + .016, Y + .045, .06, .09, K.paint, 0x2f6b45);
}
export function bin(G, x, z, yaw, color = 0x2f4a3a) {
  G = G.small || G;
  const W = onWall(G, x, z, yaw);
  W.box(-.28, .28, Y + .07, Y + .92, -.3, .3, K.paint, color); W.box(-.31, .31, Y + .92, Y + .99, -.33, .34, K.paint, color, { bottom: true }); W.box(-.24, .24, Y + .99, Y + 1.03, -.27, .24, K.paint, color);
  W.box(-.22, .22, Y + .86, Y + .9, -.36, -.3, K.metal, DARK, { bottom: true }); for (const u of [-.3, .23]) W.box(u, u + .07, Y, Y + .15, -.34, -.2, K.metal, 0x141416);
}
// washing on a folding rack, behind the house
export function laundry(G, x, z, yaw, seed) {
  G = G.small || G;
  const r = rng(seed + 11), W = onWall(G, x, z, yaw), C = [0xe8e4da, 0x6d86a8, 0xc96f5a, 0x39404c, 0xd9c48f, 0x8fae9a];
  for (const u of [-1, .97]) { W.box(u, u + .03, Y, Y + 1.15, -.28, -.25, K.galv, STEEL); W.box(u, u + .03, Y, Y + 1.15, .25, .28, K.galv, STEEL); W.box(u, u + .03, Y + 1.12, Y + 1.15, -.25, .25, K.galv, STEEL); }
  for (const w of [-.24, 0, .24]) { W.box(-.97, .97, Y + 1.13, Y + 1.145, w, w + .012, K.galv, STEEL, { bottom: true });
    for (let u = -.95; u < .65;) { const k = .2 + r() * .35, h = .3 + r() * .45, c = C[(r() * C.length) | 0], s = (r() - .5) * .08; if (r() < .85) { G.tri(W.P(u, Y + 1.14, w), W.P(u + k, Y + 1.14, w), W.P(u + k, Y + 1.14 - h, w + s), K.paint, c, true); G.tri(W.P(u, Y + 1.14, w), W.P(u + k, Y + 1.14 - h, w + s), W.P(u + .02, Y + 1.14 - h * .93, w + s), K.paint, c, true); } u += k + .05; } }
}
// number plate, bell and letter box beside a front door
export function doorThings(C, G, x, z, yaw, n) {
  G = G.small || G;
  const W = onWall(G, x, z, yaw), nz = [Math.sin(yaw), Math.cos(yaw)], p = W.P(0, Y + 1.78, .016);
  W.box(-.12, .12, Y + 1.63, Y + 1.93, 0, .012, K.metal, DARK); C.sign(G, p[0], p[1], p[2], nz, .22, .28, CELL['num' + (n % 10)], 45);
  W.box(-.045, .045, Y + 1.3, Y + 1.45, 0, .025, K.metal, 0xb9bcc0); W.box(-.018, .018, Y + 1.35, Y + 1.385, .025, .04, K.lamp, 0xffe6b0); // bell
  W.box(-.19, .19, Y + .92, Y + 1.2, 0, .13, K.metal, 0x34373a, { bottom: true }); W.box(-.13, .13, Y + 1.13, Y + 1.15, .13, .136, K.metal, 0x0c0d0e); W.box(-.21, .21, Y + 1.2, Y + 1.23, 0, .16, K.metal, 0x46494c, { bottom: true });
  W.quad([[-.09, Y + 1.04, .1305], [.07, Y + 1.0, .1305], [.08, Y + 1.09, .1305], [-.08, Y + 1.12, .1305]], K.paint, 0xe8e2cf); // a leaflet left in the slot
}
// ---------------------------------------------------------------- joinery in house coordinates (H: kit of the villa)
function slat(H, G, u0, u1, y0, y1, w0, w1, color) { const [a, b] = H.U(u0, u1), [x0, x1, z0, z1] = H.F.span(a, b, w0, w1); G.beam(x0, x1, y0, y1, z0, z1, K.wood, color, .012); }
// a front door built of boards, with its handle and lock, step and mat
export function frontDoor(H, G, u, w, color, h) {
  H.box(G, u - .09, u, Y, Y + h + .1, w - .02, w + .11, K.metal, DARK); H.box(G, u + 1.2, u + 1.29, Y, Y + h + .1, w - .02, w + .11, K.metal, DARK); H.box(G, u, u + 1.2, Y + h, Y + h + .1, w - .02, w + .11, K.metal, DARK, { bottom: true });
  H.box(G, u, u + 1.2, Y + .02, Y + h, w - .02, w + .035, K.wood, shadeHex(color, .8));
  for (let k = .025; k < 1.1; k += .235) slat(H, G, u + k, u + k + .218, Y + .28, Y + h - .1, w + .025, w + .058, color);
  H.box(G, u + .02, u + 1.18, Y + .04, Y + .24, w + .035, w + .048, K.metal, 0x77736a); // kick plate
  H.box(G, u + .96, u + 1.0, Y + .8, Y + 1.7, w + .095, w + .125, K.metal, 0xc4a66a); for (const y of [.86, 1.6]) H.box(G, u + .965, u + .995, Y + y, Y + y + .03, w + .056, w + .095, K.metal, 0xc4a66a);
  H.box(G, u + .95, u + 1.01, Y + .66, Y + .72, w + .056, w + .068, K.metal, 0xc4a66a);
  H.box(G, u - .15, u + 1.35, Y, Y + .035, w + .05, w + .5, K.paving, 0xcabda4); H.box(G, u + .2, u + 1.0, Y + .035, Y + .05, w + .09, w + .45, K.soil, 0x6b4a2c);
}
// a sectional garage door of boards: gaps, a worn foot, handle and hinges
export function garageBoards(H, G, u0, u1, w, color, seed) {
  const r = rng(seed + 21);
  H.box(G, u0 - .02, u1 + .02, Y, Y + 2.55, w - .02, w + .012, K.metal, 0x17181a);
  for (let y = .025; y < 2.45; y += .21) slat(H, G, u0 + .03, u1 - .03, Y + y, Y + y + .197, w + .005, w + .05, shadeHex(color, .86 + r() * .2 - (y < .25 ? .2 : 0)));
  for (const u of [u0 - .12, u1 + .02]) H.box(G, u, u + .1, Y, Y + 2.55, w, w + .14, K.metal, DARK);
  for (const u of [u0 + .08, u1 - .12]) for (const y of [.45, 1.3, 2.15]) H.box(G, u, u + .04, Y + y, Y + y + .14, w + .048, w + .064, K.metal, 0x222325);
  const c = (u0 + u1) / 2; H.box(G, c - .25, c + .25, Y + .95, Y + 1.0, w + .09, w + .12, K.metal, 0xb9bcc0); for (const d of [-.23, .2]) H.box(G, c + d, c + d + .03, Y + .955, Y + .995, w + .048, w + .09, K.metal, 0xb9bcc0);
}
// vertical timber slats standing off the wall on two steel rails
export function slatScreen(H, G, u0, u1, y0, y1, w, color, seed) {
  const r = rng(seed + 31);
  for (const y of [y0 + .25, y1 - .3]) H.box(G, u0, u1, y, y + .05, w, w + .045, K.metal, DARK, { bottom: true });
  for (let u = u0; u < u1 - .06; u += .14) slat(H, G, u, u + .085, y0 + r() * .012, y1 - r() * .012, w + .045, w + .105, shadeHex(color, .84 + r() * .3));
}

// ---------------------------------------------------------------- timber pergola: chamfered posts in steel shoes, paired beams, rafters
export function timber(G, F, u0, u1, w0, w1, y0, y1, color, ch) { const [x0, x1, z0, z1] = F.span(u0, u1, w0, w1); G.beam(x0, x1, y0, y1, z0, z1, K.wood, color, ch); }
export function pergola(G, F, u0, u1, w0, w1, y, h, color = TIMBER) {
  const us = [u0 + .09], nu = Math.max(1, Math.ceil((u1 - u0 - .18) / 5.2)); for (let i = 1; i <= nu; i++) us.push(u0 + .09 + (u1 - u0 - .18) * i / nu);
  for (const u of us) for (const w of [w0 + .09, w1 - .09]) {
    timber(G, F, u - .08, u + .08, w - .08, w + .08, y + .1, y + h, color, .025);
    F.box(G, u - .11, u + .11, y, y + .025, w - .11, w + .11, K.galv, 0x55585c); F.box(G, u - .09, u + .09, y + .025, y + .2, w - .09, w + .09, K.metal, 0x3a3c40); // shoe
    for (const d of [-.095, .095]) F.box(G, u - .015, u + .015, y + .12, y + .15, w + d - .008, w + d + .008, K.metal, 0xb9bcc0);
    for (const d of [-.15, .15]) F.box(G, u - .015, u + .015, y + h + .065, y + h + .095, w + d - .006, w + d + .006, K.metal, 0x26272a); // bolt heads
    for (const s of [-1, 1]) if (u + s * .7 > u0 && u + s * .7 < u1) { const a = F.P(u + s * .075, w), b = F.P(u + s * .6, w), t = F.n, o = .035;
      const A = (p, y_, d) => [p[0] + t[0] * d, y_, p[1] + t[1] * d], lo = y + h - .62, hi = y + h - .02;
      for (const [p, q, r, v] of [[A(a, lo, o), A(b, hi - .1, o), A(b, hi, o), A(a, lo + .12, o)], [A(b, hi - .1, -o), A(a, lo, -o), A(a, lo + .12, -o), A(b, hi, -o)], [A(a, lo + .12, o), A(b, hi, o), A(b, hi, -o), A(a, lo + .12, -o)], [A(a, lo, -o), A(b, hi - .1, -o), A(b, hi - .1, o), A(a, lo, o)]]) { G.quad(p, q, r, v, K.wood, color); G.quad(v, r, q, p, K.wood, color); } } // knee brace
  }
  for (const w of [w0 + .09, w1 - .09]) for (const d of [-.135, .085]) timber(G, F, u0 - .22, u1 + .22, w + d, w + d + .05, y + h - .02, y + h + .18, color, .012);
  const n = Math.max(2, Math.round((u1 - u0) / .7));
  for (let i = 0; i <= n; i++) { const u = u0 + .04 + (u1 - u0 - .08) * i / n; timber(G, F, u - .035, u + .035, w0 - .3, w1 + .3, y + h + .18, y + h + .33, color, .018); }
}
// ---------------------------------------------------------------- the garden pavilion: boards with gaps and screws, strung lamps
export function deck(G, F, u0, u1, w0, w1, y, color, seed) {
  G = G.fine || G;
  const r = rng(seed + 41);
  F.box(G, u0, u1, y - .06, y - .03, w0, w1, K.soil, 0x2a2119);
  for (let w = w0; w < w1 - .1; w += .16) for (let u = u0; u < u1 - .01;) { let v = Math.min(u1, u + 1.8 + r() * 2.6); if (u1 - v < .8) v = u1;
    timber(G, F, u + .004, v - .004, w, w + .148, y - .03, y + (r() - .5) * .004, shadeHex(color, .82 + r() * .3), .007);
    for (const a of [u + .07, v - .07]) for (const b of [.035, .11]) F.box(G, a - .007, a + .007, y - .004, y + .0045, w + b - .007, w + b + .007, K.metal, 0x55504a); u = v; }
  for (const w of [w0 - .056, w1]) timber(G, F, u0 - .05, u1 + .05, w, w + .05, y - .06, y + .005, shadeHex(color, .7), .01);
}
export function strings(G, F, u0, u1, ws, y) {
  G = G.fine || G;
  for (const w of ws) { const n = 24; let prev = null;
    for (let i = 0; i <= n; i++) { const t = i / n, u = u0 + (u1 - u0) * t, sag = Math.abs(Math.sin(t * 4 * Math.PI)) * .15, p = F.P(u, w), q = [p[0], y - sag, p[1]];
      if (prev) { const up = v => [v[0], v[1] + .012, v[2]]; G.quad(prev, q, up(q), up(prev), K.metal, 0x18191b); G.quad(q, prev, up(prev), up(q), K.metal, 0x18191b); }
      prev = q; G.box(q[0] - .012, q[0] + .012, q[1] - .045, q[1], q[2] - .012, q[2] + .012, K.metal, DARK); G.cyl(q[0], q[2], q[1] - .11, q[1] - .045, .02, .034, 6, K.lamp, 0xffc877, true, 215); } }
}
// a slatted chair facing yaw (a quarter turn), and a round table; every edge chamfered
export function chair(G, x, y, z, yaw, color = 0x7d5432) {
  const fx = Math.round(Math.sin(yaw)), fz = Math.round(Math.cos(yaw));
  const b = (u0, u1, y0, y1, w0, w1, kind, c) => { const xa = x + fz * u0 + fx * w0, xb = x + fz * u1 + fx * w1, za = z - fx * u0 + fz * w0, zb = z - fx * u1 + fz * w1; G.beam(Math.min(xa, xb), Math.max(xa, xb), y + y0, y + y1, Math.min(za, zb), Math.max(za, zb), kind, c, .012); };
  for (const u of [-.25, .21]) { b(u, u + .04, 0, .43, .18, .22, K.metal, DARK); b(u, u + .04, 0, .86, -.26, -.22, K.metal, DARK); b(u, u + .04, .63, .66, -.22, .23, K.wood, color); b(u, u + .04, .43, .63, .18, .22, K.metal, DARK); }
  for (let w = -.21; w < .2; w += .086) b(-.21, .21, .43, .462, w, w + .074, K.wood, color);
  for (const h of [.6, .7, .8]) b(-.21, .21, h, h + .07, -.256, -.226, K.wood, color);
}
export function table(G, x, y, z) {
  G.cyl(x, z, y, y + .02, .26, .26, 14, K.metal, DARK); G.cyl(x, z, y + .02, y + .05, .24, .05, 14, K.metal, DARK, false); G.cyl(x, z, y + .05, y + .69, .032, .032, 8, K.metal, DARK, false);
  G.cyl(x, z, y + .69, y + .71, .36, .4, 20, K.paving, 0xd9d2c4, false); G.cyl(x, z, y + .71, y + .735, .4, .4, 20, K.paving, 0xd9d2c4, false); G.cyl(x, z, y + .735, y + .748, .4, .385, 20, K.paving, 0xe4ded0);
  G.cyl(x + .12, z - .08, y + .748, y + .84, .032, .04, 8, K.paint, 0xf2ece0); G.cyl(x - .1, z + .1, y + .748, y + .755, .065, .07, 10, K.paint, 0xf2ece0); G.cyl(x - .1, z + .1, y + .755, y + .8, .03, .04, 8, K.paint, 0xf2ece0);
}
