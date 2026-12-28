// New Cairo: the office buildings, the cafe strip by the hill, and the rows that close the views south and north.
import { K, facade, ledge, rng } from './newcairo-geo.js';
import { CELL, SHOPS } from './newcairo-mat.js';
import { palm, roundTree, hedge } from './newcairo-nature.js';
import { NC, KERB } from './plan.js';

const Y = KERB, DARK = 0x2a2b2d, BRONZE = 0x6d5737, CREAM = 0xefe6d2;
// corners of a footprint as four wall runs, each facing out: [a, b, outward normal]
const sides = (x0, x1, z0, z1) => [[[x0, z0], [x0, z1], [-1, 0]], [[x0, z1], [x1, z1], [0, 1]], [[x1, z1], [x1, z0], [1, 0]], [[x1, z0], [x0, z0], [0, -1]]];
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// a tower: glass curtain wall with slim verticals, or stone with ribbon windows. front: index of the entrance side
function office(C, x0, x1, z0, z1, floors, o) {
  const FL = o.fl || 3.6, G0 = 4.8, H = Y + G0 + floors * FL, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  C.add(cx, cz, (G, far) => {
    sides(x0, x1, z0, z1).forEach(([a, b, n], s) => {
      const W = len(a, b), t = [(b[0] - a[0]) / W, (b[1] - a[1]) / W], at = (u, out = 0) => [a[0] + t[0] * u + n[0] * out, a[1] + t[1] * u + n[1] * out];
      // the lobby: a tall glazed ground floor behind square columns
      facade(G, at(0), at(W), Y, Y + G0, K.stone, o.base, [{ u0: 1.0, u1: W - 1.0, v0: Y + .08, v1: Y + 4.0, glass: K.gShop, tint: 0x34444c, recess: .6, nx: Math.round(W / 2.4), ny: 1, frame: DARK, seed: s + 3 }], { far, reveal: 0x8d806a });
      if (!far) for (let u = .7; u <= W - .6; u += (W - 1.4) / Math.max(1, Math.round(W / 6))) { const p = at(u, .05); G.box(p[0] - .28, p[0] + .28, Y, Y + G0, p[1] - .28, p[1] + .28, K.stone, o.base); }
      const holes = [], margin = o.glass ? .12 : 1.0;
      for (let f = 0; f < floors; f++) { const y = Y + G0 + f * FL; holes.push({ u0: margin, u1: W - margin, v0: y + (o.glass ? .12 : .95), v1: y + FL - (o.glass ? .7 : .45), glass: K.gOffice, tint: o.tint, recess: o.glass ? .06 : .4, nx: Math.round((W - margin * 2) / 1.5), frame: o.frame, fw: o.glass ? .07 : .08, seed: f * 7 + s }); }
      if (o.glass) for (let f = 0; f < floors; f++) { const y = Y + G0 + f * FL; holes.push({ u0: margin, u1: W - margin, v0: y + FL - .62, v1: y + FL + .04, glass: K.gOffice, tint: o.spandrel, recess: .05, nx: Math.round((W - margin * 2) / 1.5), frame: o.frame, fw: .06, seed: 90 + f }); }
      facade(G, at(0), at(W), Y + G0, H, o.glass ? K.metal : K.panel, o.glass ? o.frame : o.wall, holes, { far, reveal: o.glass ? undefined : 0x9b907c });
      // verticals in front of the glass, or a ledge per floor on the stone
      if (o.fin) { const k = Math.max(1, Math.round(W / o.fin)); for (let i = 0; i <= k; i++) { const u = i / k * (W - .14); const p = at(u, 0), q = at(u + .14, .34); G.box(Math.min(p[0], q[0]), Math.max(p[0], q[0]), Y + G0, H + .5, Math.min(p[1], q[1]), Math.max(p[1], q[1]), K.paint, o.finColor, { bottom: true }); } }
      else if (!far) for (let f = 0; f <= floors; f++) ledge(G, [at(0)[0], Y + G0 + f * FL - .12, at(0)[1]], [at(W)[0], Y + G0 + f * FL - .12, at(W)[1]], n, .3, .16, K.paint, CREAM);
      ledge(G, [at(-.0)[0], Y + G0 - .25, at(0)[1]], [at(W)[0], Y + G0 - .25, at(W)[1]], n, .55, .3, K.paint, o.cornice || CREAM);
    });
    // the flat roof plane sails past the walls
    const e = 1.1; G.box(x0 - e, x1 + e, H + .55, H + .95, z0 - e, z1 + e, K.panel, o.cornice || CREAM, { bottom: true });
    G.box(x0, x1, H, H + .55, z0, z1, K.metal, o.frame);
    G.box(x0 + 3, x1 - 6, H + .95, H + 3.1, z0 + 3, z1 - 8, K.slats, 0x8a8474);
    if (o.core) { const [u0, u1, v0, v1] = o.core; G.box(u0, u1, Y, H + 2.2, v0, v1, K.stone, o.base); }
    // entrance on the west: a thin canopy on two rods, name over it
    G.box(x0 - 3.6, x0, Y + 3.95, Y + 4.15, cz - 4, cz + 4, K.metal, BRONZE, { bottom: true });
    if (o.name) { G.box(x0 - .5, x0 - .02, Y + 4.55, Y + 5.95, cz - 3.2, cz + 3.2, K.metal, DARK, { bottom: true }); C.sign(G, x0 - .53, Y + 5.25, cz, [-1, 0], 5.6, 1.4, CELL[o.name], 75);
      C.sign(G, x0 - .36, H - 1.0, cz, [-1, 0], 8, 2, CELL[o.name], 70); G.box(x0 - .34, x0 - .02, H - 2.1, H + .1, cz - 4.2, cz + 4.2, K.metal, DARK, { bottom: true }); }
    if (far) return;
    for (let z = cz - 3.4; z < cz + 3.5; z += 1.7) G.box(x0 - 3.0, x0 - 2.7, Y + 3.925, Y + 3.95, z, z + .3, K.lamp, 0xffd9a0, { bottom: true });
    for (const z of [cz - 3.8, cz + 3.8]) G.box(x0 - 3.45, x0 - 3.33, Y, Y + 3.95, z - .06, z + .06, K.metal, BRONZE);
  });
  C.col(x0, x1, 0, H, z0, z1);
  for (const z of [cz - 3.8, cz + 3.8]) C.col(x0 - 3.5, x0 - 3.3, 0, Y + 3.9, z - .1, z + .1);
}

function forecourt(C, z0, z1) { // between the street and an office: drop-off, lawns, clipped trees
  const cz = (z0 + z1) / 2;
  C.ground(328.5, 372, z0, z1, K.paving, 0xcfc4ae);
  C.ground(330, 333.6, z0 + 3, cz - 6, K.lawn, 0x66823a, Y + .03); C.ground(330, 333.6, cz + 6, z1 - 3, K.lawn, 0x66823a, Y + .03);
  C.ground(334.6, 338, z0 + 1, z1 - 1, K.setts, 0x8d857a, Y + .012);
  for (const [a, b] of [[z0 + 3, cz - 6], [cz + 6, z1 - 3]]) {
    for (let z = a; z < b - .5; z += 5) C.add(330.2, z, (G, far) => hedge(C, G, 329.9, 330.7, z, Math.min(b, z + 5), .5, far, 0xc8313f));
    for (let z = a + 3; z < b - 1; z += 7) C.add(332.3, z, (G, far) => roundTree(C, G, 332.3, z, far, 1.15));
  }
  for (let z = z0 + 6; z < z1; z += 14) if (Math.abs(z - cz) > 5) C.add(339, z, (G, far) => palm(C, G, 339.2, z, 7, far));
  for (let z = cz - 5; z <= cz + 5; z += 2.5) C.add(334, z, (G, far) => { if (!far) G.add(C.mod.bollard, 334, Y, z); });
  C.spots.push({ x: 338.8, z: cz + 2, yaw: -Math.PI / 2, kind: 'guard' });
}

function offices(C) {
  office(C, 341, 364, -174, -148, 7, { glass: true, tint: 0x6f98ad, spandrel: 0x2c4352, frame: 0x59636a, base: 0xc9bb9e, fin: 3.1, finColor: 0xe9e6de, name: 'qimma' });
  office(C, 343, 368, -141, -121, 5, { glass: false, tint: 0x4f6470, frame: DARK, base: 0x9d8d70, wall: 0xd5c5a4, cornice: 0x3b3d40, name: 'midad', core: [364, 369, -141.4, -132] });
  forecourt(C, -175.5, -116);
  // the gap to the mall's end
  C.ground(328.5, 372, -116, -112, K.paving, 0xcfc4ae);
  for (let x = 331; x < 370; x += 6.5) C.add(x, -114, (G, far) => hedge(C, G, x, x + 5, -114.7, -113.5, .8, far, 0, true));
  C.add(368, -145, (G, far) => { // a taller neighbour behind, part of the same park
    facade(G, [372, -175], [372, -117], Y, Y + 2.6, K.stucco, 0xd8cbb2, [], { far });
  });
  C.col(371.6, 372.4, 0, Y + 2.6, -175, -117);
}

// low pavilions with terraces along the street, between the compound end and the tunnel road
function cafes(C) {
  const c = NC.cafes;
  C.ground(297, 311.5, c.z0, 36, K.paving, 0xcdbfa4); C.ground(297, 311.5, -40, c.z0, K.soil, 0x8d7b5e); C.ground(181, 297, -40, -39, K.soil, 0x8d7b5e);
  [-22, 0, 22].forEach((zc, i) => {
    const z0 = zc - 8.6, z1 = zc + 8.6, H = Y + 4.1, x = 303.2, wall = [0xe9ddc4, 0x3c4045, 0xdccbab][i], name = 'cafe' + i;
    C.add(300, zc, (G, far) => {
      facade(G, [x, z1], [x, z0], Y, H, i === 1 ? K.panel : K.stucco, wall, [
        { u0: .5, u1: 6.3, v0: Y + .05, v1: Y + 3.15, glass: K.gShop, tint: 0x34444c, recess: .25, nx: 4, frame: DARK, seed: i * 4 + 1 },
        { u0: 7.0, u1: 10.2, v0: Y + .05, v1: Y + 3.15, glass: K.gShop, tint: 0x34444c, recess: .5, nx: 2, frame: BRONZE, seed: i * 4 + 2 },
        { u0: 10.9, u1: 16.7, v0: Y + .75, v1: Y + 3.15, glass: K.gShop, tint: 0x34444c, recess: .25, nx: 4, frame: DARK, seed: i * 4 + 3 }], { far });
      facade(G, [297.6, z0], [297.6, z1], Y, H, K.stucco, wall, [], { far }); facade(G, [297.6, z1], [x, z1], Y, H, K.stone, 0xb7a284, [], { far }); facade(G, [x, z0], [297.6, z0], Y, H, K.stone, 0xb7a284, [], { far });
      G.box(297.3, 304.9, H, H + .32, z0 - .3, z1 + .3, K.paint, CREAM, { bottom: false }); G.quad([297.3, H, z0 - .3], [304.9, H, z0 - .3], [304.9, H, z1 + .3], [297.3, H, z1 + .3], K.slats, 0x9a6a3e);
      G.box(297.8, 303.0, H + .32, H + 1.0, z0 + .2, z1 - .2, i === 1 ? K.slats : K.stucco, i === 1 ? 0x9a6a3e : wall);
      G.box(303.18, 303.34, Y + 3.2, Y + 4.05, zc - 2.3, zc + 2.3, K.metal, DARK);
      C.sign(G, 303.36, Y + 3.62, zc, [1, 0], 3.3, .82, CELL[name], 90);
      // terrace deck
      G.box(x, 309.4, Y, Y + .06, z0, z1, K.deck, 0xa87c50);
      if (far) { for (const z of [zc - 5, zc, zc + 5]) G.cyl(307, z, Y + 2.2, Y + 2.8, 1.5, .1, 6, K.paint, [0xd9cdb0, 0x39524a, 0xa4512f][i], false); return; }
      for (let z = z0 + 1.5; z < z1 - 1; z += 2.4) G.box(304.2, 304.45, H - .025, H, z, z + .25, K.lamp, 0xffd9a0, { bottom: true });
      // string lights over the terrace
      for (const z of [z0 + .3, z1 - .3]) { G.box(309.2, 309.3, Y, Y + 3.3, z - .05, z + .05, K.metal, DARK); }
      for (let k = 0; k < 3; k++) { const za = z0 + .3 + k * 5.5, zb = za + 5.6; let prev = null; for (let j = 0; j <= 11; j++) { const t = j / 11, z = za + (zb - za) * t, y = Y + 3.25 - Math.sin(Math.PI * t) * .32, xx = 305.2 + 3.9 * ((k + t) % 2 > 1 ? 2 - (k + t) % 2 : (k + t) % 2); G.box(xx - .022, xx + .022, y - .05, y - .006, z - .022, z + .022, K.lamp, 0xffc877, { bottom: true }); if (prev) G.tri(prev, [xx, y, z], [xx, y + .014, z], K.metal, 0x2a2b2d, true); prev = [xx, y, z]; } }
    });
    C.col(297.6, x, 0, H + 1, z0, z1);
    for (const [k, dz] of [-5.2, .2, 5.4].entries()) {
      const tx = 305.6 + (k % 2) * 1.7, tz = zc + dz;
      C.add(tx, tz, (G, far) => { if (far) return; G.add(C.mod.table, tx, Y + .06, tz); if (k !== 1 || i !== 1) G.add(C.mod.umbrella, tx, Y + .06, tz, k);
        for (const [dx, ez] of [[-.75, 0], [.75, 0], [0, -.75], [0, .75]].slice(0, 2 + (k + i) % 3)) { const yaw = Math.atan2(-dx, -ez); G.add(C.mod.chair, tx + dx, Y + .06, tz + ez, yaw); C.seats.push({ x: tx + dx, y: Y + .52, z: tz + ez, yaw }); } });
      C.col(tx - .45, tx + .45, 0, Y + .8, tz - .45, tz + .45);
    }
    C.spots.push({ x: 308.4, z: zc + 2.6, yaw: -Math.PI / 2, kind: 'cafe' }, { x: 304.2, z: zc - 1.4, yaw: Math.PI / 2, kind: 'cafe' });
    C.lamp(306, Y + 3, zc);
  });
  for (let z = -30; z < 34; z += 5.6) { C.add(310.6, z, (G, far) => { if (!far) G.add(C.mod.longplanter, 310.4, Y, z, Math.PI / 2); }); C.col(310.05, 310.75, 0, Y + .9, z - 1.2, z + 1.2); }
  // closing wall between the pavilions and the hill
  C.add(297, 0, (G, far) => { for (const [z0, z1] of [[-39, -30.6], [-13.4, -8.6], [8.6, 13.4], [30.6, 36]]) { G.box(297.2, 297.6, Y, Y + 2.6, z0, z1, K.stone, 0xb7a284); if (!far) hedge(C, G, 297.6, 298.6, z0 + .2, z1 - .2, 1.1, far, 0, false); } });
  C.col(296.5, 297.6, 0, Y + 2.6, -40, 36);
  for (const z of [-32, -11, 11, 32.5]) C.add(300, z, (G, far) => palm(C, G, 300.5, z, 6, far));
}

// a modern block in one of the closing rows. n: the way its front faces
function row(C, x0, x1, z0, z1, n, seed, shops) {
  const r = rng(seed), floors = 4 + ((r() * 3) | 0), FL = 3.3, G0 = shops ? 4.3 : 3.4, H = Y + G0 + floors * FL, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, style = (seed % 3);
  const wall = [0xe7dcc5, 0xd9c8a8, 0xeeeae0, 0xcdb694, 0xd2d0c8][(r() * 5) | 0], accent = [0x6e5334, 0x3f464c, 0x9a7b55, 0x8d8272][(r() * 4) | 0];
  const front = n > 0 ? [[x0, z1], [x1, z1]] : [[x1, z0], [x0, z0]];
  C.add(cx, cz, (G, far) => {
    const r = rng(seed * 7 + 3), holes = [], bays = Math.round(W / 4), bw = W / bays;
    if (shops) for (let i = 0; i < bays; i++) holes.push({ u0: i * bw + .35, u1: (i + 1) * bw - .35, v0: Y + .08, v1: Y + 3.3, glass: K.gShop, tint: 0x34444c, recess: .35, nx: 3, frame: DARK, seed: seed + i });
    else for (let i = 0; i < bays; i++) holes.push({ u0: i * bw + .9, u1: (i + 1) * bw - .9, v0: Y + .7, v1: Y + 2.8, glass: K.gHome, tint: 0x34464f, nx: 2, frame: DARK, seed: seed + i });
    for (let f = 0; f < floors; f++) { const y = Y + G0 + f * FL;
      if (style === 0) holes.push({ u0: .9, u1: W - .9, v0: y + .85, v1: y + 2.75, glass: K.gOffice, tint: 0x55707f, nx: Math.round(W / 1.6), frame: DARK, seed: f * 9 + seed });
      else for (let i = 0; i < bays; i++) { const wide = (i + (style === 2 ? f : 0)) % 2 === 0; holes.push({ u0: i * bw + (wide ? .5 : 1.1), u1: (i + 1) * bw - (wide ? .5 : 1.1), v0: y + (wide ? .15 : .95), v1: y + 2.7, glass: K.gHome, tint: 0x34464f, nx: wide ? 3 : 2, frame: DARK, seed: f * 9 + i + seed }); } }
    facade(G, ...front, Y, H, K.stucco, wall, holes, { far, reveal: 0xb5a78e });
    const s = sides(x0, x1, z0, z1);
    for (const [a, b, nn] of s) { if (nn[1] === n) continue; const L = len(a, b), hs = []; for (let f = 0; f < floors; f++) for (let u = 2; u < L - 2.5; u += 4.5) hs.push({ u0: u, u1: u + 1.8, v0: Y + G0 + f * FL + .95, v1: Y + G0 + f * FL + 2.55, glass: K.gHome, tint: 0x34464f, nx: 2, frame: DARK });
      facade(G, a, b, Y, H, K.stucco, wall, nn[0] ? hs : [], { far }); }
    G.box(x0, x1, H - .05, H, z0, z1, K.paving, 0x928a7c); G.box(x0 - .25, x1 + .25, H, H + .35, z0 - .25, z1 + .25, K.stucco, CREAM, { bottom: true, skip: 'Y' }); G.rect(x0 - .25, x1 + .25, z0 - .25, z1 + .25, H + .35, K.paving, 0x928a7c);
    const zf = n > 0 ? z1 : z0, out = d => [Math.min(zf, zf + n * d), Math.max(zf, zf + n * d)];
    // accent bay in stone or timber, and balconies or ledges
    const ax = x0 + bw * ((r() * bays) | 0), [p0, p1] = out(.45);
    G.box(ax, ax + .5, Y, H + 1.2, p0, p1, style === 2 ? K.slats : K.stone, accent); G.box(ax + bw - .5, ax + bw, Y, H + 1.2, p0, p1, style === 2 ? K.slats : K.stone, accent); G.box(ax, ax + bw, H + .9, H + 1.2, p0, p1, K.stone, accent, { bottom: true });
    for (let f = 0; f < floors; f++) { const y = Y + G0 + f * FL; if (style === 0) { const [q0, q1] = out(.35); G.box(x0, x1, y + .55, y + .75, q0, q1, K.paint, CREAM, { bottom: true }); continue; }
      for (let i = 0; i < bays; i++) if ((i + (style === 2 ? f : 0)) % 2 === 0) { const [q0, q1] = out(1.15), a = x0 + i * bw + .25, b = a + bw - .5; G.box(a, b, y - .05, y + .14, q0, q1, K.stucco, CREAM, { bottom: true }); if (!far) { const [e0, e1] = [zf + n * 1.08, zf + n * 1.12].sort((u, v) => u - v); G.box(a, b, y + .14, y + .95, e0, e1, K.gHome, 0x5a7885); G.box(a, b, y + .95, y + 1.02, e0 - .02, e1 + .02, K.metal, 0x55575a); } } }
    if (shops) { const [q0, q1] = out(1.0); G.box(x0, x1, Y + 3.55, Y + 3.75, q0, q1, K.paint, accent, { bottom: true });
      for (let i = 0; i < bays; i += 2) C.sign(G, x0 + (i + 1) * bw - bw / 2 + (i + 1 < bays ? bw / 2 : 0), Y + 4.05, zf + n * .06, [0, n], 2.6, .65, CELL['shop' + ((seed + i * 5) % SHOPS.length)], 70); }
    if (!far) for (let u = x0 + 2; u < x1 - 2; u += 3.3) if (r() < .5) G.box(u, u + 1.4, H + .35, H + 1.1, cz - 1, cz + .4, K.metal, 0x9a9c9e);
  });
  C.col(x0, x1, 0, H, z0, z1);
}

function rows(C) {
  const S = NC.south, N = NC.north;
  C.ground(S.x0, 328.5, S.z0, -175.5, K.paving, 0xbcb19d); C.ground(328.5, 372, S.z0, -175.5, K.paving, 0xbcb19d);
  let x = S.x0, i = 0; for (const w of [22, 19, 24, 18, 23, 21, 25, 20, 24]) { const b = Math.min(372, x + w); if (b - x < 10) break; row(C, x + .3, b - .3, S.z0, -179.5 + (i % 3) * .7, 1, 301 + i * 13, false); x = b; i++; }
  if (x < 371) row(C, x + .3, 372, S.z0, -179, 1, 555, false);
  for (let px = S.x0 + 8; px < 370; px += 13) C.add(px, -177, (G, far) => { if (((px / 13) | 0) % 3 === 0) palm(C, G, px, -176.8, 6, far); else hedge(C, G, px - 4, px + 4, -177.6, -176.4, .5, far, 0); });
  C.ground(N.x0, 328.5, 50, N.z1, K.paving, 0xcdbfa4); C.ground(328.5, 372, 52, N.z1, K.paving, 0xcdbfa4);
  let j = 0; for (const [a, b] of [[297, 311], [311, 324], [324, 336], [336, 349], [349, 361], [361, 372]]) { const k = j++; if (a > 999) row(C, a + .25, b - .25, 53.2, N.z1, -1, 811 + k * 7, true); } // (the whole north row left out: the avenue and the university's street front take its place)
  for (const px of []) C.add(px, 52.4, (G, far) => hedge(C, G, px - 1.4, px + 1.4, 52.1, 52.8, .55, far, 0xc8313f));
}

export function makeBlocks(C) { offices(C); cafes(C); rows(C); }
