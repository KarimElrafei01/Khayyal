// The campus itself (footprints and places follow OpenStreetMap, map data (c) OpenStreetMap contributors, ODbL, at 0.42 of
// life size; see ./plan.js), built with New Cairo's own kit (geometry builder, walls with real windows, palms, trees, hedges and its
// one material), so it sits in the city like the rest. Massing and colours after photos of the real campus: terracotta blocks
// with ribbon windows, blue curtain walls under thin overhanging roofs, orange ground floors with deep openings, a round
// garden of thatched gazebos with a tall pointed hut, the splash fountain and the umbrella platform.
// Each zone is its own mesh pair (near, far) so what is out of view or far away costs little.
const TOWN = globalThis.KH_TOWN, imp = n => import(`../../${TOWN}/${n}.js`);
const [{ Geo, K, facade, ledge, rng }, { Leaves, palm, roundTree, hedge, shrub }, { KERB }] = await Promise.all([imp('newcairo-geo'), imp('newcairo-nature'), imp('plan')]);

import { BLOCKS, GATE, AREA, CIRCLE, PLATFORM, GARDEN, OCT, SCALE, FENCE, BOOTHS, inGateway } from './plan.js';
import { platformZone } from './platform.js';
export const Y = KERB;
export { BLOCKS, GATE, AREA, CIRCLE, PLATFORM, GARDEN, OCT };
const STONE = 0xdca46c, STONE2 = 0xc08a5a, BAND = 0x1d5aa8, ORANGE = 0xd9854a, GLASS = 0x3f9cff, WHITE = 0xdfe1df, EAVE = 0x55585e, DARK = 0x2a2b2d, ALU = 0x9aa2ab, ROOF = 0x928a7c;
const G0 = 4.4, FL = 3.45;
export const topOf = b => b.floors ? Y + G0 + b.floors * FL + .5 + (b.hub ? .9 : 0) : Y + 5.6;
export const insidePoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const covered = (self, x, z) => BLOCKS.some(o => o !== self && insidePoly(o.pts, x, z));
// the walls of a footprint, each run so that it faces out: [a, c, outward normal, length, is it against another block]
export function walls(b) {
  const out = [];
  for (let i = 0; i < b.pts.length; i++) {
    let a = b.pts[i], c = b.pts[(i + 1) % b.pts.length]; const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < .15) continue;
    let n = [-(c[1] - a[1]) / L, (c[0] - a[0]) / L]; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    if (insidePoly(b.pts, mx + n[0] * .2, mz + n[1] * .2)) { [a, c] = [c, a]; n = [-n[0], -n[1]]; }
    out.push([a, c, n, L, covered(b, mx + n[0] * .6, mz + n[1] * .6)]);
  }
  return out;
}

// ---- one block. 'stone' (B and C): masonry with ribbon windows and tall glass slots; 'glass' (D): curtain wall over an orange base, terracotta panels and white shades
function block(C, G, b, far, seed) {
  const style = b.style, H = topOf(b) - .5, r = rng(seed);
  let e = 0;
  for (const [a, c, n, W, shut] of walls(b)) {
    e++;
    const t = [(c[0] - a[0]) / W, (c[1] - a[1]) / W], at = (u, out = 0) => [a[0] + t[0] * u + n[0] * out, a[1] + t[1] * u + n[1] * out], yaw = Math.atan2(-t[1], t[0]);
    const bx = (u0, u1, o0, o1, y0, y1, kind, color, o) => { const p = at((u0 + u1) / 2, (o0 + o1) / 2); G.obox(p[0], p[1], y0, y1, u1 - u0, o1 - o0, yaw, kind, color, o); };
    const wallKind = K.stucco, wallCol = style === 'glass' ? ORANGE : STONE;
    if (shut) { continue; }
    if (W < 2.2) { facade(G, a, c, Y, H, wallKind, wallCol, [], { far }); bx(0, W, -.1, .2, H, H + .45, K.paint, 0xded3c0, { bottom: true }); continue; }
    // the ground floor: orange render with deep openings, round white columns before them. Where a walk-in room is
    // behind this face, the doorway is left open (the room itself is drawn by ./interiors/)
    const du = b.door != null && n[1] < -.9 ? Math.abs(b.door - a[0]) : null, nearDoor = (u, m) => du != null && Math.abs(u - du) < m;
    const bays = Math.max(1, Math.round(W / 3.6)), bw = W / bays, low = [];
    for (let i = 0; i < bays; i++) if (bw > 1.9) low.push({ u0: i * bw + .55, u1: (i + 1) * bw - .55, v0: Y + .06, v1: Y + 3.35, glass: K.gOffice, tint: 0x2c4050, recess: b.door != null ? .2 : .6, nx: 3, ny: 2, frame: DARK, fw: .09, seed: seed + i + e, sill: 0x8d8478 });
    const lowOpt = { far, reveal: 0xb4683a, ao: true, grime: Y + .9 };
    if (du == null) facade(G, a, c, Y, Y + G0, K.stucco, ORANGE, low, lowOpt);
    else { // the face in three runs, so nothing crosses the doorway
      const d0 = du - 1.5, d1 = du + 1.5, part = (u0, u1) => { const hs = low.map(h => ({ ...h, u0: Math.max(h.u0, u0 + .1) - u0, u1: Math.min(h.u1, u1 - .1) - u0 })).filter(h => h.u1 - h.u0 > .7); facade(G, at(u0), at(u1), Y, Y + G0, K.stucco, ORANGE, hs, lowOpt); };
      part(0, d0); part(d1, W); facade(G, at(d0), at(d1), Y + 3.2, Y + G0, K.stucco, ORANGE, [], { far });
      for (const u of [d0, d1]) bx(u - .1, u + .1, -.02, .12, Y, Y + 3.2, K.metal, ALU); bx(d0 - .1, d1 + .1, -.02, .12, Y + 3.2, Y + 3.34, K.metal, ALU, { bottom: true });
      bx(d0 - .9, d1 + .9, 0, 1.5, Y + 3.42, Y + 3.62, K.panel, EAVE, { bottom: true }); bx(du - .5, du + .5, .6, .9, Y + 3.36, Y + 3.42, K.lamp, 0xffd9a0, { bottom: true });
    }
    if (!far && W > 3) {
      for (let i = 0; i <= bays; i++) { const u0 = Math.max(0, i * bw - .5), u1 = Math.min(W, i * bw + .5); if (u1 > u0 && !nearDoor((u0 + u1) / 2, 2.2)) bx(u0, u1, 0, .07, Y, Y + .55, K.stone, 0x6f655c); }
      for (let i = 1; i < bays; i++) if (i % 2 && !nearDoor(i * bw, 2.4)) { const p = at(i * bw, .45); G.cyl(p[0], p[1], Y, Y + G0 - .2, .2, .18, 10, K.paint, WHITE, false); G.cyl(p[0], p[1], Y, Y + .22, .29, .26, 10, K.stone, 0x8d8478, false); C.col(p[0] - .2, p[0] + .2, 0, Y + G0 - .2, p[1] - .2, p[1] + .2); }
      for (let i = 0; i < bays; i++) if ((i + e) % 2 === 0 && !nearDoor((i + .5) * bw, 2.4)) { bx((i + .5) * bw - .09, (i + .5) * bw + .09, 0, .16, Y + 3.62, Y + 3.86, K.metal, DARK, { bottom: true }); bx((i + .5) * bw - .06, (i + .5) * bw + .06, .03, .13, Y + 3.56, Y + 3.62, K.lamp, 0xffd9a0, { bottom: true }); }
      if (W > 6 && !nearDoor(bw + .5, 2)) { const u = bw + .5; bx(u, u + .11, .02, .13, Y + .15, H - .1, K.metal, 0x8a8d90); for (let y = Y + 1.2; y < H - .5; y += 2.3) bx(u - .03, u + .14, 0, .15, y, y + .08, K.metal, DARK); }
    }
    bx(-.05, W + .05, 0, .6, Y + G0 - .25, Y + G0 + .15, K.paint, WHITE, { bottom: true });
    const up = [];
    if (style === 'stone') {
      const parts = Math.max(1, Math.round(W / 10)), pw = W / parts, slot = Math.min(4.2, pw * .42);
      for (let k = 0; k < parts; k++) {
        const s0 = k * pw + (pw - slot) / 2, s1 = s0 + slot;
        if (W > 4.5) up.push({ u0: s0, u1: s1, v0: Y + G0 + .35, v1: H - .3, glass: K.metal, tint: BAND, recess: .1, nx: Math.max(3, Math.round(slot / .8)), ny: b.floors * 3, frame: ALU, fw: .05 });
        for (let f = 0; f < b.floors; f++) { const y = Y + G0 + f * FL;
          for (const [u0, u1] of W > 4.5 ? [[k * pw + .35, s0 - .25], [s1 + .25, (k + 1) * pw - .35]] : [[.3, W - .3]]) if (u1 - u0 > .9) up.push({ u0, u1, v0: y + 1.35, v1: y + 2.45, glass: K.gOffice, tint: 0x2f6fb4, recess: .32, nx: Math.max(2, Math.round((u1 - u0) / .8)), frame: DARK, fw: .06, seed: seed + f * 7 + k + e, sill: 0xd5c3a6 }); }
      }
      facade(G, a, c, Y + G0, H, K.stucco, STONE, up, { far, reveal: STONE2, ao: true, drip: 110 });
      if (!far) up.forEach((h, q) => { if (!h.sill) return; bx(h.u0 - .06, h.u1 + .06, 0, .06, h.v1, h.v1 + .14, K.stone, 0xd5c3a6, { bottom: true });
        if ((q * 7 + seed) % 11 === 0) { bx(h.u1 - .9, h.u1 - .1, 0, .28, h.v0 - .6, h.v0 - .14, K.paint, 0xd4d6d4, { bottom: true }); bx(h.u1 - .76, h.u1 - .34, .28, .3, h.v0 - .55, h.v0 - .2, K.metal, DARK); } });
      if (!far) for (let y = Y + G0 + .55; y < H - .2; y += 1.15) for (let k = 0; k <= parts; k++) { const u0 = k ? (k - 1) * pw + (pw + slot) / 2 : 0, u1 = k < parts ? k * pw + (pw - slot) / 2 : W; if (W > 4.5 && u1 - u0 > .1 && Math.abs(((y - Y - G0) % FL) - 1.9) > .75) bx(u0, u1, 0, .008, y, y + .02, K.paint, 0xb98a62); }
      bx(-.1, W + .1, -.1, .22, H, H + .4 + (e % 3) * .003, K.stucco, 0xcf9d72, { bottom: true }); bx(-.14, W + .14, -.14, .28, H + .4 + (e % 3) * .003, H + .53 + (e % 3) * .003, K.paint, 0xded3c0, { bottom: true });
    } else {
      for (let f = 0; f < b.floors; f++) { const y = Y + G0 + f * FL;
        up.push({ u0: .12, u1: W - .12, v0: y + .2, v1: y + FL - .14, glass: K.gOffice, tint: GLASS, recess: .07, nx: Math.max(2, Math.round(W / 1.1)), ny: 2, frame: ALU, fw: .06, seed: seed + f + e }); }
      facade(G, a, c, Y + G0, H, K.metal, ALU, up, { far });
      bx(0, W, 0, .14, Y + G0 + .15, Y + G0 + 1.0, K.paint, WHITE, { bottom: true });
      const pans = W > 14 ? [.2, .29, .71, .8] : W > 6 ? [.7] : [];
      for (const p of pans) bx(W * p - .5, W * p + .5, 0, .3, Y + G0 + 1.0, H - .3, K.stucco, ORANGE, { bottom: true });
      if (!far) for (let f = 1; f < b.floors; f++) for (let u = .8; u < W - 2.2; u += 3.4) {
        if (pans.some(p => Math.abs(u + .8 - W * p) < 1.5)) continue; const y = Y + G0 + f * FL, q = r();
        if (q < .38) bx(u, u + 1.7, .05, .4, y - .12, y + .6, K.paint, WHITE, { bottom: true });
        else if (q < .55) { const P = (uu, v, o) => { const p = at(uu, o); return [p[0], v, p[1]]; }; G.quad(P(u + .3, y + .45, .55), P(u + 1.3, y + .45, .55), P(u + 1.3, y + 1.45, .1), P(u + .3, y + 1.45, .1), K.metal, 0x24415c); G.quad(P(u + .3, y + 1.45, .1), P(u + 1.3, y + 1.45, .1), P(u + 1.3, y + .45, .55), P(u + .3, y + .45, .55), K.metal, ALU); }
      }
      // the thin dark roof sailing past the glass
      const j = (e % 5) * .006; bx(-.9, W + .9, -.3, 1.0, H + .3 + j, H + .5 + j, K.panel, EAVE, { bottom: true }); bx(0, W, -.35, -.05, H, H + .3, K.metal, DARK);
    }
  }
  G.floor(b.pts, H + .02, K.paving, ROOF);
  // a stair head, air-conditioning units and a tank on top
  if (far) return;
  const cx = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, cz = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length, top = H + .02;
  if (!insidePoly(b.pts, cx, cz)) return;
  G.box(cx - 1.3, cx + 1.3, top, top + 1.8, cz - 1.1, cz + 1.1, K.stucco, ORANGE); G.box(cx - 1.45, cx + 1.45, top + 1.8, top + 1.93, cz - 1.25, cz + 1.25, K.panel, EAVE);
  for (const [dx, dz] of [[-3.6, -1], [-3.6, 1], [3.6, -1], [3.6, 1], [-1, -3.4], [1, 3.4]]) { const x = cx + dx, z = cz + dz; if (![[.8, .8], [-.8, .8], [.8, -.8], [-.8, -.8]].every(([u, v]) => insidePoly(b.pts, x + u, z + v))) continue;
    G.box(x - .65, x + .65, top + .16, top + .9, z - .48, z + .48, K.galv, 0xb6b9ba); for (const du of [-.32, .32]) G.cyl(x + du, z, top + .9, top + .95, .26, .26, 10, K.metal, DARK);
    for (const du of [-.5, .5]) G.box(x + du - .07, x + du + .07, top, top + .16, z - .44, z + .44, K.metal, DARK); }
  G.cyl(cx + .6, cz - .4, top + 1.9, top + 4.4, .035, .02, 6, K.metal, ALU); for (const y of [3.2, 3.8, 4.2]) G.box(cx + .35, cx + .85, top + y, top + y + .03, cz - .41, cz - .39, K.metal, ALU);
}
// the semicircle of lecture halls in the south-west: low fan-shaped wedges, clerestory windows, white roofs stepping up
function hall(G, b, far, k) {
  const H = Y + 4.6 + k * .35; let e = k;
  for (const [a, c, n, W, shut] of walls(b)) { if (shut) continue; const holes = W > 1.1 ? [{ u0: .18, u1: W - .18, v0: Y + 3.0, v1: Y + 3.9, glass: K.gOffice, tint: 0x35607f, recess: .2, nx: Math.max(2, Math.round(W)), frame: DARK }] : [];
    if (W > 1.7) holes.push({ u0: W / 2 - .55, u1: W / 2 + .55, v0: Y + .08, v1: Y + 2.4, glass: K.gOffice, tint: 0x24384a, recess: .3, nx: 2, frame: ALU, fw: .08, seed: e++, sill: 0x8d8478 });
    facade(G, a, c, Y, H, K.stucco, ORANGE, holes, { far, reveal: 0xb4683a, ao: true, grime: Y + .9 });
    const t = [(c[0] - a[0]) / W, (c[1] - a[1]) / W], mx = (a[0] + c[0]) / 2 + n[0] * .15, mz = (a[1] + c[1]) / 2 + n[1] * .15; G.obox(mx, mz, H, H + .35, W + .1, .5, Math.atan2(-t[1], t[0]), K.paint, 0xe9e6de, { bottom: true }); }
  G.floor(b.pts, H + .3, K.panel, 0xe4e1d8);
}

function ring(G, x, z, r0, r1, y, kind, color, n = 72, a0 = 0, a1 = Math.PI * 2) {
  const L = [], R = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; L.push([x + Math.cos(a) * r0, z + Math.sin(a) * r0]); R.push([x + Math.cos(a) * r1, z + Math.sin(a) * r1]); }
  G.strip(L, R, y, kind, color);
}
function bench(C, G, x, z, yaw, far) {
  if (far) return; const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  for (const u of [-.75, .75]) { const p = P(u, 0); G.obox(p[0], p[1], Y, Y + .44, .08, .5, yaw, K.metal, DARK); const q = P(u, -.25); G.obox(q[0], q[1], Y + .4, Y + .9, .08, .08, yaw, K.metal, DARK); }
  for (const v of [-.16, 0, .16]) { const p = P(0, v); G.obox(p[0], p[1], Y + .44, Y + .5, 1.8, .13, yaw, K.wood, 0xb07b42); }
  for (const h of [.62, .8]) { const p = P(0, -.27); G.obox(p[0], p[1], Y + h, Y + h + .12, 1.8, .05, yaw, K.wood, 0xb07b42); }
  C.col(x - (Math.abs(c) * .9 + Math.abs(s) * .3), x + (Math.abs(c) * .9 + Math.abs(s) * .3), Y, Y + .48, z - (Math.abs(s) * .9 + Math.abs(c) * .3), z + (Math.abs(s) * .9 + Math.abs(c) * .3));
}
const gr = (G, x0, x1, z0, z1, kind, color, y = Y + .004) => { // ground in slabs no larger than 8 m, so light falls evenly on it
  for (let x = x0; x < x1 - .01; x += 8) for (let z = z0; z < z1 - .01; z += 8) G.rect(x, Math.min(x1, x + 8), z, Math.min(z1, z + 8), y, kind, color);
};

// a tall clipped cypress, and the red flame trees of the garden
function cypress(C, G, x, z, h, far) {
  if (far) { G.cyl(x, z, Y, Y + h, .45, .05, 6, K.leaf, 0x2f4a22); return; }
  C.col(x - .25, x + .25, Y, Y + h, z - .25, z + .25);
  G.cyl(x, z, Y, Y + .5, .09, .08, 7, K.soil, 0x5d4a36, false); G.cyl(x, z, Y + .4, Y + h - .3, .26, .05, 8, K.leaf, 0x2c4620, false);
  if (!G.leaf) return; const r = rng(5 + (Math.abs(x * 31 + z * 17) | 0) % 997);
  for (let i = 0; i < 150; i++) { const t = i / 150, a = i * 2.399, w = .5 * Math.sin(Math.min(1, t * 1.25 + .12) * Math.PI) + .05, ux = Math.cos(a), uz = Math.sin(a), sh = .55 + r() * .3;
    G.leaf.card([x + ux * w, Y + .5 + t * (h - .8), z + uz * w], [ux * .25, 1, uz * .25], .3 + r() * .16, [ux, .2, uz], [.62 * sh, .82 * sh, .5 * sh], r, .15, true); }
}
function flame(C, G, x, z, s, far) {
  roundTree(C, G, x, z, far, s); if (far) return; const r = rng(9 + (Math.abs(x * 13 + z * 7) | 0) % 997);
  for (let i = 0; i < 480; i++) { const a = r() * 6.283, u = r() * 2 - .7, q = Math.sqrt(Math.max(0, 1 - u * u)), k = s * (1.05 + r() * .3), p = [x + Math.cos(a) * q * k, Y + 2.75 * s + u * .85 * s, z + Math.sin(a) * q * k], w = .05 + r() * .05;
    G.tri([p[0] - w, p[1], p[2]], [p[0] + w * .4, p[1] + w * .5, p[2] - w], [p[0] + w * .5, p[1] + w * .3, p[2] + w], K.paint, [0xd9431c, 0xc22d16, 0xe8661f, 0xb3241c][r() * 4 | 0], true); }
}
function flowers(G, x0, x1, z0, z1, color, far) {
  G.box(x0, x1, Y, Y + .09, z0, z1, K.soil, 0x6b5138); G.box(x0 - .08, x1 + .08, Y, Y + .13, z0 - .08, z0, K.stone, 0xbcae96); G.box(x0 - .08, x1 + .08, Y, Y + .13, z1, z1 + .08, K.stone, 0xbcae96);
  if (far) return; const r = rng(13 + (Math.abs(x0 * 7 + z0 * 3) | 0) % 997), n = Math.min(900, (x1 - x0) * (z1 - z0) * 24 | 0);
  for (let i = 0; i < n; i++) { const x = x0 + .08 + r() * (x1 - x0 - .16), z = z0 + .08 + r() * (z1 - z0 - .16), h = Y + .14 + r() * .14, w = .05 + r() * .04;
    G.tri([x - w, h, z], [x + w, h + .02, z - w], [x + w * .6, h + .04, z + w], K.paint, i % 7 ? color : 0xf0c22a, true);
    if (G.leaf && i % 3 === 0) G.leaf.card([x, Y + .07, z], [r() - .5, 1, r() - .5], .18 + r() * .08, [0, 1, 0], [.5, .66, .36], r, .2); }
}
// a drain grate and a cast manhole cover set into the paving
const grate = (G, x, z) => { G.rect(x - .28, x + .28, z - .5, z + .5, Y + .011, K.metal, 0x34363a); for (let k = -.42; k < .45; k += .14) G.rect(x - .24, x + .24, z + k - .025, z + k + .025, Y + .014, K.metal, 0x0d0e10); };
const manhole = (G, x, z) => { G.cyl(x, z, Y, Y + .012, .46, .46, 16, K.metal, 0x55585c); G.cyl(x, z, Y, Y + .016, .34, .34, 16, K.metal, 0x3d3f43); };

const paving = (G, pts, y, kind, color) => G.floor(pts, y, kind, color);
function pergola(C, G, x0, x1, z0, z1, far) { // the low orange food court with its open concrete frame
  const H = Y + 3.6;
  for (const [a, c, n] of [[[x0, z0], [x0, z1], [-1, 0]], [[x0, z1], [x1, z1], [0, 1]], [[x1, z1], [x1, z0], [1, 0]], [[x1, z0], [x0, z0], [0, -1]]]) { const W = Math.hypot(c[0] - a[0], c[1] - a[1]), bays = Math.round(W / 3.4), bw = W / bays, holes = [];
    for (let i = 0; i < bays; i++) holes.push({ u0: i * bw + .4, u1: (i + 1) * bw - .4, v0: Y + .85, v1: Y + 2.6, glass: K.gShop, tint: 0x2f4a5c, recess: .3, nx: 4, frame: DARK, seed: i });
    facade(G, a, c, Y, H, K.stucco, ORANGE, holes, { far, reveal: 0xb4683a, ao: true, grime: Y + .7 }); }
  G.rect(x0, x1, z0, z1, H, K.paving, ROOF); G.box(x0 - .2, x1 + .2, Y + 2.8, Y + 3.0, z0 - .9, z1 + .2, K.stucco, 0xe29256, { bottom: true });
  for (let x = x0 + .3; x <= x1; x += (x1 - x0 - .6) / 4) { G.box(x - .15, x + .15, H, H + 1.1, z0 - .1, z0 + .2, K.stucco, ORANGE); G.box(x - .12, x + .12, H + 1.1, H + 1.32, z0 - .9, z1 - 1.5, K.stucco, ORANGE, { bottom: true }); }
  C.col(x0, x1, 0, H, z0, z1);
}

export const GAZEBOS = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * Math.PI * 2 + .52; return { x: GARDEN.x + Math.cos(a) * 6.1, z: GARDEN.z + Math.sin(a) * 6.1, yaw: -a + Math.PI / 2 }; });
export const HUT = { x: GARDEN.x, z: GARDEN.z };
export const FOUNT = { x: OCT.x, z: OCT.z };
export const TABLES = [[-9, -6], [9, -6], [-10, 4], [10, 4], [-4, 12.6], [4, -12.6], [-3.5, -.2], [4, 2]].map(([x, z]) => [CIRCLE.x + x, CIRCLE.z + z]);
export const UMBRELLAS = []; { const r = rng(5); for (const [rad, n, off] of [[3.6, 5, 0], [8, 10, .3], [11.8, 13, .1]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + off; UMBRELLAS.push({ x: CIRCLE.x + Math.cos(a) * rad + r() - .5, z: CIRCLE.z + Math.sin(a) * rad + r() - .5, navy: r() < .35 }); } }
export const BAGS = []; { const r = rng(91); UMBRELLAS.forEach((u, i) => { for (let k = 0; k < 2; k++) { const a = r() * 6.28; BAGS.push({ x: u.x + Math.cos(a) * 1.4, z: u.z + Math.sin(a) * 1.4, yaw: r() * 6.28, c: [0x2b3f86, 0x2f6b4a, 0x1d1f24, 0x3652a8][r() * 4 | 0] }); } }); }
export const CARS = []; for (const [z, yaw] of [[92, 0], [104, Math.PI], [122, 0]]) for (let i = 0; i < 12; i++) if ((i * 5 + (z | 0)) % 9 < 5) CARS.push({ x: 316 + i * 3.1, z, yaw });

export const ZONES = [];
const zone = (id, x, z, fn, o) => ZONES.push({ id, x, z, fn, ...o });
const lawnBed = (C, G, x0, x1, z0, z1) => { gr(G, x0, x1, z0, z1, K.lawn, 0x5d7c2e, Y + .02); for (const [a, b, c, d] of [[x0 - .15, x1 + .15, z0 - .15, z0], [x0 - .15, x1 + .15, z1, z1 + .15], [x0 - .15, x0, z0, z1], [x1, x1 + .15, z0, z1]]) G.box(a, b, Y, Y + .16, c, d, K.stone, 0xc2ac8c);
  plant(C, G, x0 + .2, x1 - .2, z0 + .2, z1 - .2); };
// what grows in a bed: a clipped hedge round its edge, a band of flowers, and clumps of shrubs down the middle
const plant = (C, G, x0, x1, z0, z1, far = false) => { if (x1 - x0 < 1.6 || z1 - z0 < 1.6) return; const long = x1 - x0 > z1 - z0;
  hedge(C, G, x0, x1, z0, z0 + .5, .45, far, 0); hedge(C, G, x0, x1, z1 - .5, z1, .45, far, 0); hedge(C, G, x0, x0 + .5, z0 + .5, z1 - .5, .45, far, 0xc8313f); hedge(C, G, x1 - .5, x1, z0 + .5, z1 - .5, .45, far, 0xc8313f);
  for (let x = x0 + 1.4, i = 0; x < x1 - 1; x += long ? 2.3 : 2.6) for (let z = z0 + 1.4; z < z1 - 1; z += long ? 2.6 : 2.3, i++) { if (i % 4 === 1) flowers(G, x - .8, x + .8, z - .8, z + .8, i % 8 === 1 ? 0xd8341f : 0xe8a01e, far); else shrub(G, x, z, .55 + (i % 3) * .2, i % 5 === 2 ? 0xd2341c : i % 7 === 3 ? 0xc0307a : 0, far); } };
// the planted border that runs along the foot of a building, clear of its doorway
const border = (C, G, b, far) => { if (far) return; for (const [a, c, n, W, shut] of walls(b)) { if (shut || W < 5) continue; for (let u = 1.6, i = 0; u < W - 1.4; u += 1.5, i++) { const x = a[0] + (c[0] - a[0]) * u / W + n[0] * 1.25, z = a[1] + (c[1] - a[1]) * u / W + n[1] * 1.25;
      if ((b.door != null && Math.abs(x - b.door) < 3.2 && n[1] < -.9) || BLOCKS.some(o => insidePoly(o.pts, x, z) || insidePoly(o.pts, x + n[0], z + n[1]))) continue; shrub(G, x, z, .42 + (i % 3) * .12, i % 4 === 2 ? 0xd2341c : 0, far); } } };
const wallRun = (G, far, x0, x1, z0, z1) => { G.box(x0, x1, Y, Y + 2.3, z0, z1, K.stone, STONE); G.box(x0 - .06, x1 + .06, Y + 2.3, Y + 2.45, z0 - .06, z1 + .06, K.paint, 0xd8cdb8);
  if (far) return; const long = x1 - x0 > z1 - z0, L = long ? x1 - x0 : z1 - z0;
  for (let u = 0; u <= L; u += 4) { const x = long ? Math.min(x1 - .5, x0 + u) : x0 - .08, z = long ? z0 - .08 : Math.min(z1 - .5, z0 + u); G.box(x, x + (long ? .5 : x1 - x0 + .16), Y, Y + 2.75, z, z + (long ? z1 - z0 + .16 : .5), K.stone, STONE2); }
  for (let u = .4; u < L - .2; u += .34) { const x = long ? x0 + u : (x0 + x1) / 2, z = long ? (z0 + z1) / 2 : z0 + u; G.box(x - .018, x + .018, Y + 2.45, Y + 2.95, z - .018, z + .018, K.metal, DARK); }
  G.box(long ? x0 : (x0 + x1) / 2 - .03, long ? x1 : (x0 + x1) / 2 + .03, Y + 2.9, Y + 2.96, long ? (z0 + z1) / 2 - .03 : z0, long ? (z0 + z1) / 2 + .03 : z1, K.metal, DARK); };
export const WALLS = [[298, GATE.x - 11.5, 71.2, 71.6], [GATE.x + 11.5, AREA.x1, 71.2, 71.6], [298, 298.4, 71.6, AREA.z1], [AREA.x1 - .4, AREA.x1, 71.6, AREA.z1], [298.4, AREA.x1 - .4, AREA.z1 - .4, AREA.z1]];

// the street front: the end of the avenue turns east along the wall to the gate
zone('front', 340, 61, (C, G, far) => {
  gr(G, 298.3, 312, 50.5, 71.2, K.paving, 0xd6cab2, Y + .008); gr(G, 312, 323, 50.5, 57, K.setts, 0x77726a, Y + .008); gr(G, 312, AREA.x1, 57, 65, K.setts, 0x66645f, Y + .009);
  gr(G, 323, AREA.x1, 52.5, 57, K.paving, 0xd6cab2, Y + .008); gr(G, 312, GATE.x - 6, 65, 71.2, K.paving, 0xd6cab2, Y + .008); gr(G, GATE.x - 6, GATE.x + 6, 65, 74, K.setts, 0x9a9084, Y + .01); gr(G, GATE.x + 6, AREA.x1, 65, 71.2, K.paving, 0xd6cab2, Y + .008);
  if (!far) for (let x = 326; x < AREA.x1 - 3; x += 3.2) G.rect(x, x + 1.6, 60.95, 61.07, Y + .015, K.paint, 0xdedbd2);
  for (let x = 330; x < AREA.x1 - 2; x += 8.5) if (Math.abs(x - GATE.x) > 8) { palm(C, G, x, 68.2, 8.2, far); shrub(G, x + 4.2, 68.4, .75, x % 3 < 1.5 ? 0xd8341f : 0, far); }
  for (let x = 334; x < AREA.x1 - 2; x += 12) palm(C, G, x, 53.6, 7, far);
  for (const z of [54, 68]) { palm(C, G, 302, z, 8, far); palm(C, G, 309.5, z, 7.4, far); }
  flowers(G, 300, 311, 58.5, 60.5, 0xd8341f, far); flowers(G, 300, 311, 63, 65, 0xe07a1e, far);
  for (const x of [GATE.x - 18, GATE.x + 18]) { G.box(x - 5, x + 5, Y, Y + .35, 69.6, 70.5, K.stone, 0x6f655c); G.box(x - 4.7, x + 4.7, Y + .35, Y + 1.7, 69.75, 70.35, K.stone, STONE); G.box(x - 4.85, x + 4.85, Y + 1.7, Y + 1.86, 69.65, 70.45, K.paint, 0xded3c0); C.col(x - 5, x + 5, 0, Y + 1.86, 69.6, 70.5); }
  for (let x = GATE.x - 5.6; x <= GATE.x + 5.7; x += 11.2) for (let z = 66; z < 72; z += 2) { G.cyl(x, z, Y, Y + .7, .09, .09, 8, K.metal, DARK); G.cyl(x, z, Y + .7, Y + .78, .11, .06, 8, K.lamp, 0xffd9a0); C.col(x - .1, x + .1, Y, Y + .75, z - .1, z + .1); }
});
zone('gate', GATE.x, 74, (C, G, far) => {
  for (const [x0, x1, z0, z1] of WALLS.slice(0, 2)) wallRun(G, far, x0, x1, z0, z1);
  const x = GATE.x;
  for (const s of [-1, 1]) { G.box(x + s * 3.3 - .18, x + s * 3.3 + .18, Y, Y + 1.05, 77, 77.4, K.paint, 0xd9d9d6); for (let i = 0; i < 6; i++) G.box(x + s * 3.2 - .05, x + s * 3.2 + .05, Y + 1 + i * .5, Y + 1.5 + i * .5, 77.14, 77.24, K.paint, i & 1 ? 0xc0392b : 0xf0ede4); }
  // the shaded waiting shelter inside the gate
  { const sx = x + 13.6, z0 = 74.6, z1 = 78.4; for (const [u, v] of [[-2, z0], [2, z0], [-2, z1], [2, z1], [0, z0], [0, z1]]) { G.box(sx + u - .06, sx + u + .06, Y, Y + 2.55, v - .06, v + .06, K.metal, WHITE); C.col(sx + u - .07, sx + u + .07, 0, Y + 2.55, v - .07, v + .07); }
    G.box(sx - 2.3, sx + 2.3, Y + 2.55, Y + 2.66, z0 - .3, z1 + .3, K.deck, 0x8d7a58, { bottom: true }); G.box(sx - 2.35, sx + 2.35, Y + 2.44, Y + 2.57, z1 + .24, z1 + .32, K.paint, 0x5a5042, { bottom: true });
    for (const u of [-1, 1]) bench(C, G, sx + u, z0 + .5, 0, far); }
  // the five flagpoles stand in a round bed facing the gate
  { const fz = 81.5, S = far ? 16 : 40; ring(G, x, fz, 0, 2.5, Y + .32, K.lawn, 0x55803f, S); ring(G, x, fz, 2.5, 2.85, Y + .34, K.stone, 0xcfc8ba, S); G.cyl(x, fz, Y, Y + .335, 2.85, 2.85, S, K.stone, 0x9c5a3c, false);
    if (!far) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + .2; shrub(G, x + Math.cos(a) * 1.8, fz + Math.sin(a) * 1.8, .34 + (i % 3) * .08, i % 3 ? 0 : 0xc8313f, far); }
    C.col(x - 2.4, x + 2.4, 0, Y + .33, fz - 1.5, fz + 1.5); C.col(x - 1.5, x + 1.5, 0, Y + .33, fz - 2.4, fz + 2.4); }
});
// from the gate to the round: two walks either side of a long water channel, lawns, palms and clipped trees
zone('axis', GATE.x, 100, (C, G, far) => {
  const x = GATE.x - 1;
  gr(G, x - 9, x + 9, 72, 122, K.paving, 0xd2c6ae, Y + .008);
  for (const s of [-1, 1]) { lawnBed(C, G, x + s * 15.5 - 5, x + s * 15.5 + 5, 82, 118);
    for (let z = 84; z < 120; z += 7) palm(C, G, x + s * 10.2, z, 7.6, far); for (let z = 86; z < 117; z += 6) cypress(C, G, x + s * 19, z, 4.2, far); for (let z = 89; z < 116; z += 9) flame(C, G, x + s * 14.5, z, 1.0, far);
    for (let z = 84.5; z < 115; z += 9) flowers(G, x + s * 11.8 - .8, x + s * 11.8 + .8, z, z + 2.4, z % 2 < 1 ? 0xd8341f : 0xe07a1e, far);
    for (let z = 92; z < 112; z += 8) bench(C, G, x + s * 5.6, z, -s * Math.PI / 2, far); }
  G.box(x - 1.9, x + 1.9, Y, Y + .3, 86, 112, K.stone, 0xcfc8ba); G.rect(x - 1.55, x + 1.55, 86.35, 111.65, Y + .31, K.water, 0x3a8aa0); C.col(x - 1.9, x + 1.9, 0, Y + .3, 86, 112);
  if (!far) for (let z = 75; z < 120; z += 8) { grate(G, x - 7.8, z); grate(G, x + 7.8, z + 4); }
});
// the round, "The Social Hub": the road circling it, the fenced turf court with its parasols and booths, a planted rim
zone('circle', CIRCLE.x, CIRCLE.z, (C, G, far) => {
  const { x, z, r } = CIRCLE, S = far ? 32 : 80;
  gr(G, x - 24, x + 24, 121, 173, K.paving, 0xcdbfa4, Y + .006);
  ring(G, x, z, r + .4, r + 4.6, Y + .016, K.setts, 0x66645f, S); ring(G, x, z, 0, FENCE.r - .1, Y + .026, K.lawn, 0x557a68, S); ring(G, x, z, FENCE.r - .1, r + .4, Y + .026, K.paving, 0xcdbfa4, S); // the grey-green turf carpet inside the fence
  for (const a of FENCE.gates) G.rect(x - 1.7, x + 1.7, z + Math.sin(a) * FENCE.r - 2.2, z + Math.sin(a) * FENCE.r + 2.2, Y + .032, K.setts, 0xa99a80);
  { const STEEL = 0x848a8f, N = 36, post = (a, h, rad) => { const px = x + Math.cos(a) * FENCE.r, pz = z + Math.sin(a) * FENCE.r; G.cyl(px, pz, Y, Y + h, rad, rad, 8, K.metal, STEEL); G.cyl(px, pz, Y + h, Y + h + .07, rad * 1.3, rad * .4, 8, K.metal, STEEL); C.col(px - rad, px + rad, 0, Y + h, pz - rad, pz + rad); };
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 + .03; if (!inGateway(a, .05)) post(a, FENCE.h + .05, .055); }
    // the two gateways: heavier posts and a head beam for the name, the mesh carrying on above it
    for (const g of FENCE.gates) { for (const d of [-1, 1]) post(g + d * FENCE.gap, FENCE.h + .15, .09);
      const hw = Math.sin(FENCE.gap) * FENCE.r, gz = z + Math.sin(g) * Math.cos(FENCE.gap) * FENCE.r; G.box(x - hw, x + hw, Y + FENCE.door, Y + FENCE.door + .56, gz - .06, gz + .06, K.metal, STEEL, { bottom: true }); C.col(x - hw, x + hw, Y + FENCE.door, Y + FENCE.h, gz - .08, gz + .08); }
    // the fence itself is solid, in short pieces that follow the round
    const M = 140; for (let i = 0; i < M; i++) { const a = (i + .5) / M * Math.PI * 2; if (inGateway(a, .012)) continue; const px = x + Math.cos(a) * FENCE.r, pz = z + Math.sin(a) * FENCE.r, hl = Math.PI * FENCE.r / M, hx = Math.abs(Math.sin(a)) * hl + .05, hz = Math.abs(Math.cos(a)) * hl + .05; C.col(px - hx, px + hx, 0, Y + FENCE.h, pz - hz, pz + hz); } }
  // white booths with flat roofs inside the fence, the serving side turned to the middle
  for (const b of BOOTHS) { const sideZ = Math.abs(Math.sin(b.a)) > .5, fx = sideZ ? 0 : -Math.sign(Math.cos(b.a)), fz = sideZ ? -Math.sign(Math.sin(b.a)) : 0, bx = (u0, u1, v0, v1, y0, y1, kind, color, o) => { const xa = b.x + fx * u0 - fz * v0, xb = b.x + fx * u1 - fz * v1, za = b.z + fz * u0 + fx * v0, zb = b.z + fz * u1 + fx * v1; G.box(Math.min(xa, xb), Math.max(xa, xb), Y + y0, Y + y1, Math.min(za, zb), Math.max(za, zb), kind, color, o); };
    bx(-.8, -.66, -1.3, 1.3, 0, 2.3, K.stucco, 0xf1eee6); for (const v of [-1.3, 1.16]) bx(-.66, .66, v, v + .14, 0, 2.3, K.stucco, 0xf1eee6);
    bx(.5, .66, -1.16, 1.16, 0, .98, K.stucco, 0xf1eee6); bx(.44, .86, -1.2, 1.2, .98, 1.05, K.wood, 0x8a5a2e, { bottom: true }); bx(.56, .7, -1.16, 1.16, 1.85, 2.3, K.paint, 0x23485f, { bottom: true });
    bx(-.95, 1.05, -1.55, 1.55, 2.3, 2.45, K.paint, 0xf4f1ea, { bottom: true }); bx(-.62, -.3, -1.0, 1.0, 0, .9, K.metal, 0xaab0b6);
    if (!far) for (let i = 0; i < 4; i++) bx(-.55, -.36, -.9 + i * .5, -.66 + i * .5, .9, 1.14, K.metal, i % 2 ? 0x777c82 : 0xd9dcdf);
    const hx = sideZ ? 1.32 : .9, hz = sideZ ? .9 : 1.32; C.col(b.x - hx, b.x + hx, 0, Y + 2.45, b.z - hz, b.z + hz); }
  const gap = a => Math.abs(((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2) - Math.PI / 4) > Math.PI / 4 - .16; // open where the four ways cross it
  for (const [tx, tz] of TABLES) { G.box(tx - 1.5, tx + 1.5, Y + .68, Y + .76, tz - .42, tz + .42, K.slats, 0x8a5a32, { bottom: true });
    for (const s of [-1, 1]) { G.box(tx - 1.5, tx + 1.5, Y + .42, Y + .48, tz + s * .8 - .18, tz + s * .8 + .18, K.slats, 0x7c5030, { bottom: true });
      if (!far) for (const du of [-1.2, 1.2]) { G.box(tx + du - .04, tx + du + .04, Y, Y + .68, tz + s * .24 - .04, tz + s * .24 + .04, K.metal, DARK); G.box(tx + du - .04, tx + du + .04, Y, Y + .42, tz + s * .8 - .04, tz + s * .8 + .04, K.metal, DARK); G.box(tx + du - .03, tx + du + .03, Y + .1, Y + .16, tz - .8, tz + .8, K.metal, DARK); } }
    C.col(tx - 1.5, tx + 1.5, 0, Y + .76, tz - .42, tz + .42); }
  for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * Math.PI * 2; if (gap(a)) continue; cypress(C, G, x + Math.cos(a) * (r + 5.6), z + Math.sin(a) * (r + 5.6), 3.4, far); }
  // the two low stages on the platform
  for (const [a, b, c, d] of [[x - 9, x - 3, z - 13, z - 11.2], [x + 3, x + 9, z + 11.2, z + 13]]) { G.box(a, b, Y, Y + .42, c, d, K.slats, 0x8a6a44); C.col(a, b, 0, Y + .42, c, d); }
});
// the gazebo garden in front of B: thatched gazebos round the tall pointed hut
zone('garden', GARDEN.x, GARDEN.z, (C, G, far) => {
  const { x, z, r } = GARDEN, S = far ? 32 : 64;
  ring(G, x, z, 3.4, r, Y + .02, K.lawn, 0x5f8034, S); ring(G, x, z, r, r + .8, Y + .024, K.paving, 0xdccfb4, S); ring(G, x, z, 0, 3.4, Y + .032, K.setts, 0xa99a80, S);
  for (let i = 0; i < 4; i++) ring(G, x, z, 3.4, r, Y + .034, K.paving, 0xdccfb4, 1, i * Math.PI / 2 - .12, i * Math.PI / 2 + .12);
  for (let i = 0; i < 20; i++) { const a = (i + .5) / 20 * Math.PI * 2, d = i & 1 ? 8.5 : 4.3; if (Math.abs(((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2) - Math.PI / 4) > Math.PI / 4 - .22 || GAZEBOS.some(g => Math.hypot(g.x - x - Math.cos(a) * d, g.z - z - Math.sin(a) * d) < 2.5)) continue; shrub(G, x + Math.cos(a) * d, z + Math.sin(a) * d, .45 + (i % 3) * .13, i % 3 ? 0 : 0xe2a21e, far); }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .9; if (i % 2) flame(C, G, x + Math.cos(a) * 9.6, z + Math.sin(a) * 9.6, .8, far); else palm(C, G, x + Math.cos(a) * 9.6, z + Math.sin(a) * 9.6, 7, far); }
});
zone('platform', PLATFORM.x, PLATFORM.z, (C, G, far) => platformZone(C, G, far, { Y, K, palm, hedge, shrub }));
// the car park in the south-east corner and the food court by the D buildings
zone('parking', 334, 106, (C, G, far) => {
  gr(G, 312, 356, 84, 132, K.setts, 0x55565a, Y + .008);
  if (!far) for (const z of [92, 104, 122]) for (let i = 0; i <= 12; i++) { const x = 314.45 + i * 3.1; G.rect(x, x + .12, z - 2.7, z + 2.7, Y + .016, K.paint, 0xe8e6de); }
  for (let x = 316; x < 354; x += 9) { roundTree(C, G, x, 98, far, 1.1); roundTree(C, G, x, 113, far, 1.1); palm(C, G, x + 4, 135, 7.6, far); }
  for (let z = 80; z < 134; z += 7) { palm(C, G, 303, z, 8, far); cypress(C, G, 359, z, 4.2, far); }
  lawnBed(C, G, 300, 309, 82, 132);
});
zone('food', 312, 190, (C, G, far) => {
  pergola(C, G, 303, 318, 186, 198, far); gr(G, 300, 322, 179, 186, K.deck, 0x8a6a48, Y + .012);
  for (let x = 302; x < 322; x += 7) palm(C, G, x, 201.5, 7.4, far); hedge(C, G, 300, 302.4, 180, 199, .8, far, 0xc8313f, true);
});
// the octagon fountain court behind C, and the lawns round the wings
zone('oct', OCT.x, OCT.z, (C, G, far) => {
  const oct = (r, y, kind, color) => G.floor([0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (i + .5) * Math.PI / 4; return [OCT.x + Math.cos(a) * r, OCT.z + Math.sin(a) * r]; }), y, kind, color);
  oct(10.2, Y + .02, K.paving, 0xd2c6ae); 
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (i % 2) palm(C, G, OCT.x + Math.cos(a) * 8.6, OCT.z + Math.sin(a) * 8.6, 7.2, far); else bench(C, G, OCT.x + Math.cos(a) * 7.4, OCT.z + Math.sin(a) * 7.4, -a - Math.PI / 2, far); }
  for (let x = 434; x < 462; x += 7) { roundTree(C, G, x, 210 - 8, far, 1.0); palm(C, G, x, 156, 7, far); }
  for (let z = 80; z < 200; z += 7) palm(C, G, 460, z, 8.2, far);
  lawnBed(C, G, 449, 457, 112, 160);
});
// the ground under everything else, the lawns between the wings, and the small gardens
zone('ground', 376, 140, (C, G, far) => {
  gr(G, 298.3, AREA.x1 - .3, 71.6, AREA.z1 - .3, K.paving, 0xb9ae99, Y + .002);
  for (const [x0, x1, z0, z1] of [[433, 442, 118, 132], [433, 442, 104, 113], [432, 440, 140, 148], [347.5, 357, 156, 164], [306, 318, 140, 147], [390, 396, 180, 196]]) { lawnBed(C, G, x0, x1, z0, z1);
    for (let x = x0 + 1.5; x < x1 - 1; x += 3.2) { shrub(G, x, z0 + 1.4, .7, (x | 0) % 3 ? 0 : 0xd2341c, far); } palm(C, G, (x0 + x1) / 2, (z0 + z1) / 2 + 1, 6.6, far); }
  for (const [x, z] of [[341, 156], [343.5, 160.5], [338, 160.5]]) { G.cyl(x, z, Y, Y + .45, 1.5, 1.6, 20, K.stone, 0xcfc8ba); G.cyl(x, z, Y + .45, Y + .47, 1.3, 1.3, 20, K.water, 0x3a8aa0); C.col(x - 1.4, x + 1.4, 0, Y + .45, z - 1.4, z + 1.4); }
  for (const [x0, x1, z0, z1] of WALLS.slice(2)) wallRun(G, far, x0, x1, z0, z1);
});
// the blocks, grouped by the building they make up
const group = (id, x, z, letters, seed) => zone(id, x, z, (C, G, far) => BLOCKS.filter(b => letters.includes(b.name[0])).forEach((b, i) => { block(C, G, b, far, seed + i * 13); border(C, G, b, far); }));
group('B', 423, 112, 'B', 17); group('C', 423, 174, 'C', 43); group('D', 330, 175, 'D', 71);
zone('H', 442, 94, (C, G, far) => { BLOCKS.filter(b => b.name[0] === 'H').forEach((b, i) => hall(G, b, far, i));
  for (const [x0, x1, z0, z1] of [[453, 462, 74, 108], [433, 450, 74, 80]]) { lawnBed(C, G, x0, x1, z0, z1); for (let x = x0 + 2; x < x1 - 1; x += 5) for (let z = z0 + 3; z < z1 - 2; z += 8) { palm(C, G, x, z, 7, far); shrub(G, x + 2, z + 3, .8, (x + z) % 3 < 1.5 ? 0xd2341c : 0, far); } } });
const sides = ({ x0, x1, z0, z1 }) => [[[x0, z0], [x0, z1]], [[x0, z1], [x1, z1]], [[x1, z1], [x1, z0]], [[x1, z0], [x0, z0]]];
function flats(G, x0, x1, z0, z1, floors, seed) {
  const H = Y + floors * 3.2 + .8, r = rng(seed), wall = [0xd9c7a6, 0xcdb592, 0xe3d6bd, 0xc7a784][r() * 4 | 0];
  for (const [a, c] of sides({ x0, x1, z0, z1 })) { const W = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(W / 4)), holes = [];
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) holes.push({ u0: i * W / n + .9, u1: (i + 1) * W / n - .9, v0: Y + 1 + f * 3.2, v1: Y + 2.7 + f * 3.2, glass: K.gHome, tint: 0x3a4a55, recess: .1, seed: seed + i + f * 9 });
    facade(G, a, c, Y, H, K.stucco, wall, holes, { far: true }); }
  G.rect(x0, x1, z0, z1, H, K.paving, ROOF); G.box(x0 - .25, x1 + .25, H, H + .4, z0 - .25, z1 + .25, K.stucco, 0xefe6d2, { skip: 'Y' });
  for (let i = 0; i < 3; i++) { const x = x0 + 2 + r() * (x1 - x0 - 5), z = z0 + 2 + r() * (z1 - z0 - 5); G.box(x, x + 2.4, H, H + 1.2 + r(), z, z + 2, K.stucco, wall); }
}
// round the outside: streets, verges and neighbouring apartment blocks, so the campus sits in a district (out of his reach)
zone('surround', 380, 135, (C, G) => {
  const g = (x0, x1, z0, z1, kind, color, y) => { for (let x = x0; x < x1 - .01; x += 24) for (let z = z0; z < z1 - .01; z += 24) G.rect(x, Math.min(x1, x + 24), z, Math.min(z1, z + 24), y, kind, color); };
  const E = AREA.x1, N = AREA.z1;
  g(E, E + 13, 50, N + 13, K.setts, 0x55565a, Y + .006); g(296, E, N, N + 12, K.setts, 0x55565a, Y + .006); g(296, 298, 71, N, K.paving, 0xbdb29c, Y + .006);
  g(E + 13, E + 90, 30, 310, K.soil, 0xa89474, Y + .003); g(200, E + 13, N + 13, 310, K.soil, 0xa89474, Y + .003); g(200, 296, 118, N + 13, K.soil, 0xa89474, Y + .003);
  g(E + 13, E + 18, 50, N + 13, K.lawn, 0x66823a, Y + .012); g(296, E + 13, N + 12, N + 18, K.lawn, 0x66823a, Y + .012); g(288, 296, 118, N, K.lawn, 0x66823a, Y + .012);
  for (let z = 56, i = 0; z < N; z += 25, i++) flats(G, E + 22, E + 38, z, z + 19, 5 + (i % 3), 900 + i);
  for (let x = 250, i = 0; x < E + 30; x += 27, i++) flats(G, x, x + 21, N + 24, N + 40, 5 + ((i + 1) % 3), 940 + i);
  for (let z = 126, i = 0; z < N; z += 25, i++) flats(G, 262, 282, z, z + 19, 4 + (i % 3), 970 + i);
  for (let z = 78; z < N; z += 12) palm(C, G, E + 15.5, z, 8, false);
  for (let x = 300; x < E; x += 10) palm(C, G, x, N + 15, 7.5, false);
}, { always: true });
export { Geo, Leaves };
