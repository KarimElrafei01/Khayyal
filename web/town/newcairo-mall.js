// New Cairo: Lovara Mall (84 m of front along x = 341.6) and its open plaza with dry fountains, palms and cafe tables.
import { makeFountain } from './newcairo-fountain.js';
import { K, facade, ledge, rng } from './newcairo-geo.js';
import { CELL, SHOPS } from './newcairo-mat.js';
import { palm, roundTree, hedge } from './newcairo-nature.js';
import { NC, KERB } from './plan.js';

const Y = KERB, FX = 341.6, BACK = 366, STONE = 0xd6c5a3, DEEP = 0xb49a74, CREAM = 0xefe6d2, DARK = 0x2a2b2d, BRONZE = 0x6d5737;
const Z0 = NC.mall.z0, Z1 = NC.mall.z1, ZC = (Z0 + Z1) / 2; // -112, -28, -70
const F = (z, out = 0) => [FX - out, z]; // a point on the front; facades run towards +z, so they face -x

// the canopy sweeps in and out along the front, and rises and falls a little
const deep = z => 2.0 + 1.15 * Math.sin((z - Z0) / 6.6 - .6);
const high = z => Y + 4.55 + .32 * Math.sin((z - Z0) / 12.5);
function canopy(C, z0, z1) {
  const n = Math.ceil((z1 - z0) / 1.5);
  for (let i = 0; i < n; i++) {
    const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n, da = deep(a), db = deep(b), ya = high(a), yb = high(b);
    C.add(FX, (a + b) / 2, (G, far) => {
      const A = [FX - da, ya, a], B = [FX - db, yb, b], up = (p, h) => [p[0], p[1] + h, p[2]];
      G.quad([FX, ya, a], A, B, [FX, yb, b], K.slats, 0x9a6a3e); // soffit (faces down)
      G.quad(A, up(A, .34), up(B, .34), B, K.paint, CREAM); G.quad([FX, ya + .34, a], [FX, yb + .34, b], up(B, .34), up(A, .34), K.panel, 0xcfc8b8);
      if (far) return;
      G.quad([A[0] - .02, ya + .02, a], [A[0] - .02, ya + .08, a], [B[0] - .02, yb + .08, b], [B[0] - .02, yb + .02, b], K.metal, BRONZE);
      if (i % 2 === 0) G.quad([FX - da + .5, ya - .012, a], [FX - da + .5, ya - .012, a + .22], [FX - da + .72, ya - .012, a + .22], [FX - da + .72, ya - .012, a], K.lamp, 0xffd9a0, { glow: 220 });
    });
  }
}

function bay(C, z, w, i) { // one shop bay from z to z + w: piers, window with its room, fascia, the floors above
  const zm = z + w / 2, shop = i % SHOPS.length;
  C.add(FX, zm, (G, far) => {
    facade(G, F(z), F(z + w), Y, Y + 5.6, K.stone, STONE, [{ u0: .4, u1: w - .4, v0: Y + .06, v1: Y + 3.65, glass: K.gShop, tint: 0x3a4448, recess: .45, nx: 3, frame: BRONZE, fw: .07, seed: i * 3 + 1 }], { far, reveal: DEEP });
    // upper floors: two tall windows between projecting stone piers
    facade(G, F(z), F(z + w), Y + 5.6, Y + 13.4, K.stone, CREAM, [
      { u0: .75, u1: w - .75, v0: Y + 5.9, v1: Y + 9.0, glass: K.gOffice, tint: 0x55707f, recess: .35, nx: 4, frame: DARK, seed: i * 5 + 2 },
      { u0: .75, u1: w - .75, v0: Y + 9.7, v1: Y + 12.6, glass: K.gOffice, tint: 0x55707f, recess: .35, nx: 4, frame: DARK, seed: i * 5 + 3 }], { far, reveal: DEEP });
    G.box(FX - .5, FX, Y + 5.2, Y + 13.4, z, z + .42, K.stone, DEEP, { bottom: true }); G.box(FX - .5, FX, Y + 5.2, Y + 13.4, z + w - .42, z + w, K.stone, DEEP, { bottom: true });
    // cornice and parapet
    G.box(FX - .75, FX, Y + 13.4, Y + 13.75, z, z + w, K.stucco, CREAM, { bottom: true });
    facade(G, F(z, .15), F(z + w, .15), Y + 13.75, Y + 14.75, K.stone, STONE, [], { far }); G.box(FX - .28, FX + .35, Y + 14.75, Y + 14.9, z, z + w, K.stucco, CREAM);
    C.sign(G, FX - .07, Y + 4.05, zm, [-1, 0], Math.min(3.4, w - 1.2), Math.min(3.4, w - 1.2) / 4, CELL['shop' + shop], 72);
    if (far) return;
    G.box(FX - .06, FX, Y + 3.6, Y + 4.55, zm - 1.85, zm + 1.85, K.metal, DARK);
    G.box(FX - .14, FX, Y, Y + .3, z, z + .45, K.stone, 0x8f7e62); G.box(FX - .14, FX, Y, Y + .3, z + w - .45, z + w, K.stone, 0x8f7e62);
    // a blade sign and a threshold mat
    if (i % 2) { G.box(FX - 1.0, FX - .12, Y + 3.1, Y + 3.5, z + .14, z + .22, K.metal, DARK); }
    G.rect(FX - 1.3, FX - .1, zm - .8, zm + .8, Y + .03, K.paint, 0x3c3630);
    for (let k = -1; k <= 1; k += 2) G.box(FX + .02, FX + .08, Y + 3.66, Y + 3.72, zm + k - .5, zm + k + .5, K.lamp, 0xffd9a0);
  });
  C.col(FX - .5, FX, 0, Y + 13, z, z + .42);
}

function portal(C) {
  const a = ZC - 7, b = ZC + 7;
  C.add(FX, ZC, (G, far) => {
    facade(G, F(a, 1.4), F(b, 1.4), Y, Y + 17.4, K.stone, 0xc7b494, [
      { u0: 1.6, u1: 12.4, v0: Y + .06, v1: Y + 4.1, glass: K.gShop, tint: 0x3a4448, recess: .9, nx: 8, frame: BRONZE, fw: .09, seed: 2 },
      { u0: 1.6, u1: 12.4, v0: Y + 4.9, v1: Y + 13.2, glass: K.gOffice, tint: 0x6b8a98, recess: .6, nx: 8, ny: 3, frame: BRONZE, fw: .1, seed: 9 }], { far, reveal: DEEP });
    for (const [za, zb] of [[a, a], [b, b]]) { const s = za === a ? 1 : -1; if (s > 0) facade(G, [FX, a], [FX - 1.4, a], Y, Y + 17.4, K.stone, 0xc7b494, [], { far }); else facade(G, [FX - 1.4, b], [FX, b], Y, Y + 17.4, K.stone, 0xc7b494, [], { far }); }
    G.box(FX - 1.75, FX + .5, Y + 17.4, Y + 17.75, a - .25, b + .25, K.stucco, CREAM, { bottom: true });
    facade(G, F(b, -.2), F(a, -.2), Y + 13.4, Y + 17.4, K.stone, DEEP, [], { far });
    C.sign(G, FX - 1.43, Y + 15.3, ZC, [-1, 0], 12, 3, CELL.mallbig, 66);
    // the door canopy, a thin bronze blade
    G.box(FX - 4.6, FX - 1.4, Y + 4.35, Y + 4.55, a + 1.2, b - 1.2, K.metal, BRONZE, { bottom: true });
    if (far) return;
    for (let z = a + 2; z < b - 1.5; z += 1.3) G.box(FX - 4.2, FX - 3.9, Y + 4.325, Y + 4.35, z, z + .3, K.lamp, 0xffd9a0, { bottom: true });
    for (let k = 0; k < 16; k++) { const z = a + .45 + k * .875; if (z > a + 1.4 && z < b - 1.4) G.box(FX - 1.5, FX - 1.38, Y + 4.55, Y + 4.95, z, z + .08, K.metal, BRONZE); }
    for (const z of [a + .8, b - .8]) { G.add(C.mod.walllight, FX - 1.4, Y + 2.6, z, Math.PI, 2.4); C.lamp(FX - 1.9, Y + 2.6, z); }
    for (const z of [a - .2, b + .2]) G.add(C.mod.planter, FX - 2.4, Y, z, 0, 1.3);
  });
  C.col(FX - 1.4, FX, 0, Y + 17, a, a + 1.6); C.col(FX - 1.4, FX, 0, Y + 17, b - 1.6, b);
  for (const z of [a - .2, b + .2]) C.col(FX - 3.1, FX - 1.7, 0, Y + 1.6, z - .7, z + .7);
}

function screen(C) { // the LED screen on the upper floors
  const z = -101;
  C.add(FX, z, (G, far) => {
    G.box(FX - .9, FX - .45, Y + 6.0, Y + 11.6, z - 5.4, z + 5.4, K.metal, 0x17181a, { bottom: true });
    C.sign(G, FX - .93, Y + 8.8, z, [-1, 0], 10.4, 5.2, CELL.screen, 90, K.led);
    if (!far) for (const k of [-4.5, 0, 4.5]) { G.box(FX - .5, FX, Y + 6.3, Y + 6.45, z + k, z + k + .12, K.metal, DARK); G.box(FX - .5, FX, Y + 11.1, Y + 11.25, z + k, z + k + .12, K.metal, DARK); }
  });
}

function shell(C) { // the ends, the back and the roof
  for (const [z, flip] of [[Z0 + .05, false], [Z1 - .05, true]]) {
    const a = flip ? [FX, z] : [BACK, z], b = flip ? [BACK, z] : [FX, z], W = BACK - FX;
    // flip false faces -z (south end), true faces +z (the north end, seen from the petrol station)
    C.add((FX + BACK) / 2, z, (G, far) => {
      const holes = [];
      for (let i = 0; i < 4; i++) { const u = 1.2 + i * (W - 1.6) / 4;
        holes.push({ u0: u, u1: u + 4.2, v0: Y + .06, v1: Y + 3.65, glass: K.gShop, tint: 0x3a4448, recess: .4, nx: 3, frame: BRONZE, seed: i + 4 });
        for (const [v, s] of [[5.9, 1], [9.7, 2]]) holes.push({ u0: u + .9, u1: u + 3.3, v0: Y + v, v1: Y + v + 2.9, glass: K.gOffice, tint: 0x55707f, recess: .35, nx: 2, frame: DARK, seed: i * 3 + s, sill: CREAM }); }
      facade(G, a, b, Y, Y + 13.4, K.stone, CREAM, holes, { far, reveal: DEEP });
      const n = flip ? 1 : -1;
      G.box(FX, BACK, Y + 13.4, Y + 13.75, z + Math.min(0, n * .6), z + Math.max(0, n * .6), K.stucco, CREAM, { bottom: true });
      facade(G, a, b, Y + 13.75, Y + 14.75, K.stone, STONE, [], { far });
      G.box(FX, BACK, Y + 4.55, Y + 4.85, z + Math.min(0, n * 1.3), z + Math.max(0, n * 1.3), K.paint, CREAM, { bottom: true });
      if (!far) for (let i = 0; i < 4; i++) { const u = 1.2 + i * (W - 1.6) / 4 + 2.1, x = flip ? FX + u : BACK - u; C.sign(G, x, Y + 4.1, z + n * .06, [0, n], 3, .75, CELL['shop' + ((i + (flip ? 5 : 9)) % SHOPS.length)], 70); }
    });
  }
  C.add(354, ZC, (G, far) => {
    facade(G, [BACK, Z1], [BACK, Z0], Y, Y + 14.75, K.stucco, STONE, [], { far });
    G.rect(FX + .3, BACK, Z0, Z1, Y + 13.8, K.paving, 0x8f877a);
    // plant rooms behind slat screens, and the sign on its frame
    for (const [z0, z1] of [[Z0 + 8, Z0 + 26], [ZC + 12, Z1 - 10]]) { G.box(350, 360, Y + 13.8, Y + 16.4, z0, z1, K.slats, 0x8b8578); G.box(349.8, 360.2, Y + 16.4, Y + 16.55, z0 - .2, z1 + .2, K.metal, 0x55575a); }
  });
  C.col(FX, BACK, 0, Y + 14.7, Z0, Z1);
}

function plaza(C) {
  const x0 = NC.plaza.x0;
  C.ground(x0, FX, Z0, Z1, K.setts, 0xcbbda4);
  // pale bands across the paving
  for (let z = Z0 + 2; z < Z1 - 1; z += 7) C.ground(x0, FX, z, z + .9, K.paving, 0xe8ddc6, Y + .009);
  C.ground(x0, x0 + .8, Z0, Z1, K.paving, 0xe8ddc6, Y + .01);
  // dry fountains: the paving under them; the water and its hardware are newcairo-fountain.js
  for (const fz of [-92, -70, -50]) C.add(334, fz, G => G.rect(331.2, 336.8, fz - 3.2, fz + 3.2, Y + .012, K.stone, 0x8c8576));
  C.root?.add(makeFountain([-92, -70, -50], Y));
  // palms in square stone planters along the street, benches between them
  for (let z = Z0 + 4; z < Z1 - 2; z += 9.6) {
    C.add(330.6, z, (G, far) => { G.box(329.6, 331.4, Y, Y + .48, z - .9, z + .9, K.stone, 0xcdbd9e); G.rect(329.75, 331.25, z - .75, z + .75, Y + .49, K.soil, 0x6b5a40); palm(C, G, 330.5, z, 6.6, far); if (!far) hedge(C, G, 329.8, 331.2, z - .7, z + .7, .62, false, 0xd4583a); });
    C.col(329.6, 331.4, 0, Y + .8, z - .9, z + .9);
    const bz = z + 4.8; if (bz > Z1 - 3) continue;
    C.add(330.3, bz, (G, far) => { if (!far) G.add(C.mod.bench, 330.4, Y, bz, Math.PI / 2); }); C.col(330, 330.8, 0, Y + .9, bz - 1, bz + 1);
    C.seats.push({ x: 330.45, y: Y + .47, z: bz - .5, yaw: Math.PI / 2 }, { x: 330.45, y: Y + .47, z: bz + .5, yaw: Math.PI / 2 });
    C.spots.push({ x: 331.6, z: bz, yaw: -Math.PI / 2, kind: 'bench' });
  }
  // cafe tables under umbrellas in front of the shops
  for (const z of [-108, -103.5, -90, -85.5, -55, -50.5, -40, -35.5]) {
    const x = 337.4;
    C.add(x, z, (G, far) => {
      if (far) { G.cyl(x, z, Y + 2.15, Y + 2.8, 1.5, .1, 6, K.paint, 0xd9cdb0, false); return; }
      G.add(C.mod.umbrella, x, Y, z); G.add(C.mod.table, x, Y, z);
      for (const [dx, dz] of [[-.75, 0], [.75, 0], [0, .75]]) { const yaw = Math.atan2(-dx, -dz); G.add(C.mod.chair, x + dx, Y, z + dz, yaw); C.seats.push({ x: x + dx, y: Y + .47, z: z + dz, yaw }); }
    });
    C.col(x - .45, x + .45, 0, Y + .76, z - .45, z + .45);
    C.spots.push({ x, z: z - 1.5, yaw: 0, kind: 'cafe' });
  }
  // long planters, lamps, bollards at the kerb
  for (const z of [-96.5, -80, -61, -45]) { C.add(337.5, z, (G, far) => { if (!far) G.add(C.mod.longplanter, 338.6, Y, z, Math.PI / 2); }); C.col(338.2, 339, 0, Y + .9, z - 1.2, z + 1.2); }
  for (let z = Z0 + 9; z < Z1; z += 19) { C.add(336, z, (G, far) => { if (!far) G.add(C.mod.gardenlamp, 338.4, Y, z, 0, 1.35); else G.box(338.35, 338.45, Y, Y + 4, z - .05, z + .05, K.metal, DARK); }); C.lamp(338.4, Y + 4, z); C.col(338.25, 338.55, 0, Y + 4, z - .15, z + .15); }
  for (let z = Z0 + 1; z < Z1; z += 2.4) { C.add(328.9, z, (G, far) => { if (!far) G.add(C.mod.bollard, 328.95, Y, z); }); }
  C.spots.push({ x: 339.4, z: -73.5, yaw: -Math.PI / 2, kind: 'guard' });
}

export function makeMall(C) {
  // fourteen metres in the middle for the portal, shop bays of equal width to both sides
  const side = (a, b, from) => { const n = 6, w = (b - a) / n; for (let i = 0; i < n; i++) bay(C, a + i * w, w, from + i); };
  side(Z0, ZC - 7, 0); side(ZC + 7, Z1, 6);
  canopy(C, Z0, ZC - 7); canopy(C, ZC + 7, Z1);
  portal(C); screen(C); shell(C); plaza(C);
  // between the mall and the petrol station: a low stone wall with planting
  for (let x = 329; x < 371.5; x += 5.3) { const b = Math.min(371.5, x + 5.3);
    C.add(x + 2, -25, (G, far) => { if (x >= FX - .5) { G.box(x, b, Y, Y + 1.7, -24.75, -24.45, K.stucco, 0xd8cbb2); G.box(x, b, Y + 1.7, Y + 1.82, -24.8, -24.4, K.stucco, CREAM); G.box(x, x + .35, Y, Y + 1.95, -24.85, -24.35, K.stone, 0xb7a284); }
      hedge(C, G, x + .1, b - .1, -26.2, -25.0, x < FX ? .6 : 1.0, far, (x | 0) % 2 ? 0xc8313f : 0, x < FX); }); }
  C.col(FX - .5, 371.5, 0, Y + 1.8, -24.8, -24.4);
  // the yard behind the mall is shut at both ends
  for (const z of [Z0 + .2, Z1 - .2]) { C.add(369, z, (G, far) => { G.box(BACK, 372, Y, Y + 4.2, z - .2, z + .2, K.stucco, 0xd8cbb2); G.box(BACK, 372, Y + 4.2, Y + 4.36, z - .26, z + .26, K.stucco, CREAM);
      if (!far) { G.box(368.2, 369.8, Y, Y + 2.3, z - .23, z + .23, K.slats, 0x6b4a30); G.box(BACK, 372, Y, Y + .7, z - .24, z + .24, K.stone, 0xb7a284); } }); C.col(BACK, 372.4, 0, Y + 4.3, z - .25, z + .25); }
  C.ground(328.5, 371.6, -28, -24, K.soil, 0x8d7b5e);
}
