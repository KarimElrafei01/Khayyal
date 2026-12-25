// The "Fuel Up" petrol station on NC.fuel (New Cairo). Layout (metres, x east, the street is to the west):
//   forecourt and canopy with six pump islands (x 333..351, z -7..18); drive in at z -18..-8, out at z 20..30
//   shop row along the back (x 362..371): two cafes and the mart; a drive-through kiosk in the south; a cafe terrace
//   hang-out corner (x 353..371, z 19..38); car wash tunnel (x 341..355, z 43..49) and vacuum bay (north-east)
// makeStation(opts) -> { group, colliders, chunks, lampPositions, seats, spots, music, update(dt, time, hero), stats }
import * as THREE from 'three';
import { NC, KERB } from './plan.js';
import { Leaves, hedge as leafHedge } from './newcairo-nature.js';
import { makeLeafAtlas, makeMaterials } from './street-mat.js';
import { Geo, K, rng } from './station-geo.js';
import { makeMaterial, groundMap, lightMap, makeSigns, CELL } from './station-mat.js';
import { loadModels, stamp, sign, rod, rounded, ring, trisOf } from './station-kit.js';
import { makeMart } from './mart.js';
import { makeWash } from './station-wash.js';
import { makeCafes } from './mart-cafe.js';
import { loadExtra, placeUnit } from './mart-extras.js';

const Y = KERB, PI = Math.PI;
const ORANGE = 0xff5212, CHAR = 0x2a2c30, BRONZE = 0x9a5c34, CREAM = 0xd8d0c0, WARM = 0xffd9a0;
const CAN = { x0: 333.4, x1: 350.8, z0: -7, z1: 18, ceil: 5.4 };
const ISL_X = [337.2, 342.4, 347.6], ISL_Z = [0, 11.5];
const WASH = { x0: 341, x1: 355, z0: 43.4, z1: 48.25, mid: 45.8 };
const PARK_Z = [22.6, 27.1, 31.6, 36.1];
const HANG = [{ g: 1, x: 358.6, z: 24.8, n: 4 }, { g: 2, x: 359.4, z: 34, n: 3 }, { g: 3, x: 363.6, z: 29.4, n: 3 }];

export async function makeStation(opts = {}) {
  const T0 = performance.now(), mod = await loadModels(), T1 = performance.now(), signTex = makeSigns();
  const colliders = [], lampPositions = [], seats = [], spots = [], lights = [], shades = [], brushes = [];
  const col = (x0, x1, z0, z1, y0 = 0, y1 = Y + 2) => colliders.push({ x0, x1, y0, y1, z0, z1 });
  const lamp = (x, y, z) => lampPositions.push({ x, y, z });
  const chunk = () => { const c = { near: new Geo(), far: new Geo() }; c.near.leaf = new Leaves(); return c; }, south = chunk(), north = chunk();
  // planting: leaf cards with the street's leaf picture and material over a dark core, as New Cairo's; without its near-camera dissolve
  const mats = opts.mats || (atlas => makeMaterials(atlas, atlas))(makeLeafAtlas()), leafMat = mats.leaf.clone(); leafMat.name = 'station-leaf';
  leafMat.onBeforeCompile = (sh, rd) => { mats.leaf.onBeforeCompile(sh, rd); sh.fragmentShader = sh.fragmentShader.replace(/\{ float nd = length\(vViewPosition\);[^\n]*discard; \}/, ''); };
  leafMat.customProgramCacheKey = () => mats.leaf.customProgramCacheKey() + '-station';
  const bush = (x, y, z, rx, ry, n, size, tone = 1) => nearOnly(z).leaf.bush(x, y, z, rx, ry, n, size, r, tone);
  // fn(G, far): the same builder for both distances
  const add = (z, fn) => { const c = z < 19 ? south : north; fn(c.near, false); fn(c.far, true); };
  const nearOnly = z => (z < 19 ? south : north).near;
  const box = (x0, x1, y0, y1, z0, z1, kind, color, o) => add((z0 + z1) / 2, G => G.box(x0, x1, y0, y1, z0, z1, kind, color, o));
  const put = (name, x, y, z, yaw = 0, s = 1) => stamp(nearOnly(z), mod[name], x, y, z, yaw, s);
  const face = (x, y, z, n, w, h, cell, glow) => add(z, G => sign(G, x, y, z, n, w, h, CELL[cell], glow));
  const solid = (x0, x1, y0, y1, z0, z1, kind, color, o) => { box(x0, x1, y0, y1, z0, z1, kind, color, o); col(x0, x1, z0, z1, 0, y1); };
  const glow = (x0, x1, y0, y1, z0, z1, color, g = 110) => box(x0, x1, y0, y1, z0, z1, K.neon, color, { glow: g, bottom: true });
  const r = rng(90210);
  // the cash machine has its own module; the painted one stands only while it is missing
  const atmUnit = await loadExtra('./station-atm.js', 'makeAtm'), atm = { x: 361.5, y: Y, z: 12.5, yaw: -PI / 2, obj: atmUnit };
  if (atmUnit) colliders.push(...placeUnit(atmUnit, atm.x, atm.y, atm.z, atm.yaw));

  // ------------------------------------------------------------------ ground
  const groundKind = (x, z) => {
    if (x < 332 || (x > 357.4 && z < -9) || (x > 352.6 && z > 19 && z < 38.4) || (x > 359.6 && z < 19)) return [K.pavers, x < 332 ? 0x8b8780 : 0x9d8f7e];
    return [K.concrete, 0x9b978f];
  };
  { const xs = [NC.fuel.x0, 332, 336, 352.6, 357.4, 359.6, 361, 365, NC.fuel.x1], zs = [NC.fuel.z0, -16, -9, 0, 10, 19, 30, 38.4, 42, 50, NC.fuel.z1];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const [k, c] = groundKind((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2); add((zs[j] + zs[j + 1]) / 2, G => G.rect(xs[i], xs[i + 1], zs[j], zs[j + 1], Y, k, c)); } }
  // the drive aprons across the pavement, with a short ramp down to the road
  for (const [a, b] of NC.fuel.drives) {
    add(a, G => { G.rect(325, 328.5, a, b, Y + .007, K.concrete, 0x7f7c76); G.quad([324.5, .006, b], [325, Y + .007, b], [325, Y + .007, a], [324.5, .006, a], K.concrete, 0x6f6c67); });
    for (const z of [a, b]) box(325, 328.5, Y, Y + .012, z - .08, z + .08, K.paint, 0xd8a81c);
  }

  // ------------------------------------------------------------------ canopy
  {
    const n = 7, outer = rounded(CAN.x0, CAN.x1, CAN.z0, CAN.z1, 2.6, n), inner = rounded(CAN.x0 + 1.8, CAN.x1 - 1.8, CAN.z0 + 1.8, CAN.z1 - 1.8, .9, n), c = CAN.ceil;
    add(0, (G, far) => {
      // the dark ceiling: slats, seen from below (the floor polygon turned over)
      const s = G.v; G.floor(inner, c, K.slats, 0x45474c); for (let i = s; i < G.v; i++) { G.n[i * 3 + 1] = -127; const u = G.uv[i * 2]; G.uv[i * 2] = G.uv[i * 2 + 1]; G.uv[i * 2 + 1] = u; }
      for (let i = G.i.length - (inner.length - 2) * 3; i < G.i.length; i += 3) { const t = G.i[i + 1]; G.i[i + 1] = G.i[i + 2]; G.i[i + 2] = t; }
      ring(G, inner, c, inner, c + .34, K.paint, 0x17181a, true);                    // dark frame of the dropped ceiling
      ring(G, inner, c + .34, outer, c + 1.02, K.wood, BRONZE, true);                // bronze soffit rising to the rim
      ring(G, outer, c + 1.02, outer, c + 1.1, K.neon, 0xffc27a, true, { glow: far ? 90 : 135 }); // warm line
      ring(G, outer, c + 1.1, outer, c + 1.68, K.wood, BRONZE, true);                // fascia
      ring(G, outer, c + 1.68, outer, c + 1.8, K.neon, 0xff4a14, true, { glow: far ? 100 : 150 }); // orange-red line
      G.floor(outer, c + 1.8, K.paint, 0x3b3733);
    });
    col(CAN.x0 + 1, CAN.x1 - 1, CAN.z0 + 1, CAN.z1 - 1, c - .05, c + 1.8);
    // downlights
    for (let x = 336.4; x < 349; x += 2.6) for (let z = -3.8; z < 16; z += 2.9) {
      if (x > 339.4 && x < 344 && z > 0 && z < 11) continue;
      add(z, (G, far) => { if (far && ((x * 10 + z * 10) | 0) % 2) return; G.quad([x - .22, c - .012, z - .22], [x + .22, c - .012, z - .22], [x + .22, c - .012, z + .22], [x - .22, c - .012, z + .22], K.lamp, 0xfff1d8, { glow: 190 }); });
      lights.push([x, z, 3.6, [255, 222, 176], .2]);
    }
    // the big letters fixed under the ceiling, read from the street: right is +z, the top of the letters is to the east
    add(5.5, G => { G.box(340, 343.3, c - .1, c - .02, -.2, 11.2, K.paint, 0x121315, { bottom: true });
      const P = (u, v) => [341.65 - v, c - .11, 5.5 + u], uv = CELL.logo; G.quad(P(-5.3, -1.33), P(5.3, -1.33), P(5.3, 1.33), P(-5.3, 1.33), K.sign, 0xffffff, { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], glow: 80 }); });
    // roof letters and the red rail, on the street edge
    box(334, 334.16, c + 1.95, c + 3.05, -3.4, 1.8, K.paint, 0x17181a, { bottom: true });
    face(333.98, c + 2.5, -.8, [-1, 0], 5.1, 1.08, 'logo', 90); face(334.18, c + 2.5, -.8, [1, 0], 5.1, 1.08, 'logo', 60);
    box(334, 334.14, c + 2.25, c + 2.45, 1.8, 16.4, K.neon, 0xd9301a, { glow: 80, bottom: true });
    for (let z = -2.8; z < 16; z += 3.1) box(334.03, 334.11, c + 1.8, c + 2.25, z, z + .08, K.metal, 0x8d9096);
    face(CAN.x0 - .02, c + 1.39, 5.5, [-1, 0], 2.3, .5, 'logo', 70);
    lamp(342, 5.1, 0); lamp(342, 5.1, 11);
  }

  // ------------------------------------------------------------------ pump islands
  ISL_X.forEach((x, ix) => ISL_Z.forEach((z, iz) => {
    add(z, (G, far) => {
      const base = rounded(x - .62, x + .62, z - 2.95, z + 2.95, .55, far ? 2 : 6);
      ring(G, base, Y, base, Y + .17, K.concrete, 0xb5b0a6, true); G.floor(base, Y + .17, K.concrete, 0xa9a49b);
      G.box(x - .2, x + .2, Y + .17, CAN.ceil, z - .24, z + .24, K.ribbed, 0x34373d);                           // column
      for (const s of [-1, 1]) {
        const pier = rounded(x - .27, x + .27, z + s * 2.15 - .4, z + s * 2.15 + .4, .25, far ? 1 : 5);
        ring(G, pier, Y + .17, pier, Y + 3.05, K.gloss, ORANGE, true, { glow: 24 }); G.floor(pier, Y + 3.05, K.gloss, ORANGE, { glow: 24 });
        // a lit seam down each face of the pier, as on the real ones
        for (const t of [-1, 1]) G.box(x + t * .268 - .012, x + t * .268 + .012, Y + .4, Y + 2.5, z + s * 2.15 - .03, z + s * 2.15 + .03, K.neon, 0xffc070, { glow: 120, bottom: true });
      }
      G.box(x - .23, x + .23, Y + 2.62, Y + 3.0, z - 1.9, z + 1.9, K.gloss, ORANGE, { bottom: true, glow: 30 });          // the portal beam
      for (const yy of [2.56, 3.03]) G.box(x - .25, x + .25, Y + yy, Y + yy + .035, z - 1.85, z + 1.85, K.neon, 0xfff3e2, { glow: 150, bottom: true });
      if (far) { for (const s of [-1.05, 1.05]) G.box(x - .25, x + .25, Y + .17, Y + 1.85, z + s - .4, z + s + .4, K.paint, 0xd6d4ce); return; }
      for (const s of [-1, 1]) sign(G, x + s * .245, Y + 2.81, z + s * -1.0, [s, 0], .62, .31, CELL[ix === 1 ? 'n95' : 'n92'], 60);
      // hoop rails at both ends, and the black and yellow kerb ends
      for (const s of [-1, 1]) { const ze = z + s * 2.78; rod(G, [x - .4, Y + .17, ze], [x - .4, Y + .72, ze], .035, K.metal, 0xc9ccd1); rod(G, [x + .4, Y + .17, ze], [x + .4, Y + .72, ze], .035, K.metal, 0xc9ccd1); rod(G, [x - .43, Y + .72, ze], [x + .43, Y + .72, ze], .035, K.metal, 0xc9ccd1);
        for (let k = 0; k < 5; k++) G.box(x - .45 + k * .18, x - .45 + k * .18 + .09, Y + .171, Y + .176, z + s * 2.9 - .05, z + s * 2.9 + .05, K.paint, 0xe8b417); }
      // an emergency stop and the island number
      G.box(x - .06, x + .06, Y + 1.25, Y + 1.45, z + .241, z + .3, K.gloss, 0xc0180e);
      sign(G, x, Y + 1.85, z + .245, [0, 1], .34, .17, CELL.nosmoke, 30); sign(G, x, Y + 1.85, z - .245, [0, -1], .34, .17, CELL.nosmoke, 30);
    });
    for (const s of [-1, 1]) put('pump', x, Y + .17, z + s * 1.08, PI / 2);
    put('extinguisher', x, Y + .17, z + (iz ? -1 : 1) * 2.68 - .02, (iz ? PI : 0), .82);
    put('bin', x, Y + .17, z + (iz ? .52 : -.52), PI / 2, .8);
    // squeegee bucket with its squeegees
    { const G = nearOnly(z), zz = z + (iz ? -.5 : .5); G.cyl(x, zz, Y + .17, Y + .52, .14, .17, 10, K.paint, 0x2b5f9e); G.cyl(x, zz, Y + .5, Y + .505, .15, .15, 10, K.paint, 0x1b2a33);
      for (const d of [-.05, .06]) { rod(G, [x + d, Y + .4, zz], [x + d * 3, Y + 1.05, zz + d], .012, K.paint, 0x222222); G.box(x + d * 3 - .12, x + d * 3 + .12, Y + 1.04, Y + 1.09, zz + d - .025, zz + d + .025, K.rubber, 0x1b1b1b); } }
    col(x - .58, x + .58, z - 2.9, z + 2.9, 0, Y + 3.05);
    shades.push([x, z, 1.7, 6.4, .55]); lights.push([x - 1.1, z, 2.4, [255, 110, 40], .22], [x + 1.1, z, 2.4, [255, 110, 40], .22]);
    if (iz === 0) spots.push({ x, z: z + 3.6 + .0, yaw: PI / 2, kind: 'attendant' });
    else spots.push({ x, z: z - 3.6, yaw: -PI / 2, kind: 'attendant' });
  }));
  for (const x of [334.9, 339.8, 345, 350]) for (const z of ISL_Z) spots.push({ x, z, yaw: 0, kind: 'pump' });
  // cones, tank lids and drains
  for (const [x, z] of [[336.2, -4.6], [336.4, -5.3], [348.8, 15.6]]) { put('cone', x, Y, z, r() * 3); col(x - .2, x + .2, z - .2, z + .2, 0, Y + .7); }
  for (let i = 0; i < 6; i++) add(5.8, (G, far) => { if (far) return; const x = 338.9 + (i % 3) * .95, z = 5.2 + ((i / 3) | 0) * 1.3; G.cyl(x, z, Y, Y + .012, .33, .33, 18, K.metal, 0x46494d); G.cyl(x, z, Y, Y + .016, .25, .25, 18, K.metal, 0x6a6e73); G.cyl(x, z, Y, Y + .019, .07, .07, 10, K.paint, [0x2f7a48, 0x9c3a20, 0x9a7a1c][i % 3]); for (let k = 0; k < 4; k++) G.cyl(x + Math.cos(k * 1.57 + .8) * .29, z + Math.sin(k * 1.57 + .8) * .29, Y, Y + .02, .022, .022, 6, K.metal, 0x2c2e30); });
  for (const z of [-7.6, 18.6]) add(z, (G, far) => { if (far) return; G.box(333.6, 350.6, Y, Y + .008, z - .13, z + .13, K.rubber, 0x17181a); for (let x = 333.7; x < 350.5; x += .18) G.box(x, x + .05, Y, Y + .014, z - .12, z + .12, K.metal, 0x6d7075); });

  // ------------------------------------------------------------------ totem, way-finding post, front planting
  { const x = 330.7, z = 16.6; add(z, (G, far) => { if (!far) return; G.box(x - .9, x + .9, Y, Y + 6.4, z - .24, z + .24, K.paint, CHAR); G.box(x - .68, x + .68, Y + 6.9, Y + 8.2, z - .14, z + .14, K.paint, CHAR); });
    put('totem', x, Y, z);
    for (const s of [-1, 1]) { face(x, Y + 3.55, z + s * .252, [0, s], 1.56, 2.34, 'price', 75); face(x, Y + 7.5, z + s * .158, [0, s], .93, .93, 'disc', 80); }
    col(x - 1.02, x + 1.02, z - .36, z + .36, 0, Y + 8); shades.push([x, z, 2.6, 1.1, .6]); lights.push([x, z - 1.4, 2.6, [255, 190, 110], .5], [x, z + 1.4, 2.6, [255, 190, 110], .5]); lamp(x, 3.5, z); }
  { const x = 330.2, z = -6.3; solid(x - .1, x + .1, Y, Y + 2.1, z - .36, z + .36, K.paint, 0x141518); face(x - .105, Y + 1.25, z, [-1, 0], .66, 1.6, 'way', 70); face(x + .105, Y + 1.25, z, [1, 0], .66, 1.6, 'way', 50); }
  for (const [z0, z1] of [[-5.2, 14.6], [31.4, 39]]) {
    add((z0 + z1) / 2, (G, far) => { G.box(328.9, 331.3, Y, Y + .14, z0, z1, K.concrete, 0xbcb6aa); G.rect(329.05, 331.15, z0 + .15, z1 - .15, Y + .145, K.leaf, 0x4b6a2b);
      for (let z = z0 + 1.2; z < z1 - .8; z += 2.3) { if (far) { G.box(329.7, 330.5, Y, Y + .6, z - .4, z + .4, K.leaf, 0x3f5c28); continue; } bush(330.1, Y + .28, z, .55, .48, 48, .3, z % 4.6 < 2.3 ? 1.1 : .85); } });
    for (let z = z0 + 2.3; z < z1; z += 4.6) { add(z, (G, far) => { if (far) return; G.box(329.3, 329.42, Y, Y + .62, z - .06, z + .06, K.paint, CHAR); G.box(329.29, 329.43, Y + .5, Y + .6, z - .07, z + .07, K.lamp, WARM, { glow: 200 }); }); lights.push([329.4, z, 1.6, [255, 190, 110], .7]); }
  }

  // ------------------------------------------------------------------ shop row along the back
  const front = 362;
  {
    const bays = [[-23.6, -9.2, K.gCafe, 'cafeA'], [-9.2, 11.6, K.gShop, 'mart'], [11.6, 18.4, K.gCafe, 'cafeB']];
    for (const [z0, z1, kind, name] of bays) {
      add((z0 + z1) / 2, (G, far) => {
        G.box(front - .02, 371.2, Y + 3.3, Y + 4.45, z0, z1, K.stucco, name === 'mart' ? 0x3a3d42 : 0x6d5a4a, { skip: 'X' });
        G.box(front - .28, front + .1, Y, Y + 4.45, z0 - .16, z0 + .16, K.stucco, 0x44474d);
        // the mart is a real room (mart.js); behind it, the outer walls that also keep the low sun out of it
        if (name === 'mart') { for (const [a, b] of [[z0, z0 + .13], [z1 - .13, z1]]) G.box(front + .1, 371.2, Y, Y + 3.3, a, b, K.stucco, 0x8a8378); G.box(371.05, 371.2, Y, Y + 3.3, z0, z1, K.stucco, 0x8a8378); return; }
        if (far) return;
        G.box(front - .06, front, Y, Y + .12, z0, z1, K.metal, 0x303236);
        for (let z = z0 + 1.4; z < z1 - .6; z += 1.4) if (Math.abs(z - (name === 'cafeA' ? -15 : 14.5)) > 1.1) G.box(front - .045, front - .005, Y, Y + 3.3, z - .022, z + .022, K.metal, 0x2a2c30);
      });
      const zm = (z0 + z1) / 2;
      face(front - .06, Y + 3.86, zm, [-1, 0], Math.min(4.4, z1 - z0 - 1), 1.05, name, 70);
      // awning with a warm line under its lip
      box(front - 1.25, front, Y + 3.18, Y + 3.3, z0 + .5, z1 - .5, K.paint, 0x1d1f22, { bottom: true });
      glow(front - 1.22, front - 1.16, Y + 3.16, Y + 3.18, z0 + .6, z1 - .6, 0xffd29a, 170);
      for (let z = z0 + 1.6; z < z1 - 1; z += 3) lights.push([front - 1.1, z, 3, [255, 200, 135], .42]);
      lamp(front - 1, 3, zm);
    }
    // the bronze louvre crown of the whole row, and the roof
    add(-8, G => { for (let k = 0; k < 4; k++) G.box(front - .34, front + .1, Y + 4.55 + k * .25, Y + 4.68 + k * .25, -23.7, 18.6, K.wood, BRONZE, { bottom: true });
      G.box(front - .02, 371.2, Y + 4.45, Y + 5.5, -23.7, 18.6, K.stucco, 0x2e3035); G.box(371.2, front, 0, 0, 0, 0, K.paint, 0); });
    box(front, 371.2, Y, Y + 3.3, 18.25, 18.55, K.stucco, 0x8a8378); box(front, 371.2, Y, Y + 3.3, -23.7, -23.5, K.stucco, 0x8a8378);
    // the colliders of the row are with the rooms themselves (mart.js, mart-cafe.js)
    col(front - .05, 371.6, -24, -23.4, 0, Y + 5.5);
    // in front of the glass: ATM, ice chest, water packs, menu boards, planters
    if (!atmUnit) solid(front - .5, front, Y, Y + 2.0, 12.0, 13.0, K.paint, 0x1c5a8c);
    if (!atmUnit) face(front - .51, Y + 1.15, 12.5, [-1, 0], .86, 1.4, 'atm', 70);
    solid(front - .72, front - .06, Y, Y + .9, -8.3, -6.6, K.gloss, 0xe4e6e8); box(front - .7, front - .08, Y + .9, Y + .94, -8.25, -6.65, K.gDark, 0x9fc4d8);
    add(9.3, (G, far) => { // shrink-wrapped packs of six bottles, stacked three high
      for (let i = 0; i < 9; i++) { const x = front - .29 + (i % 2) * .012, z = 8.83 + ((i / 3) | 0) * .52, y = Y + (i % 3) * .285;
        if (far) { G.box(x - .16, x + .16, y, y + .28, z - .23, z + .23, K.gloss, 0x9fc4dc); continue; }
        for (let k = 0; k < 6; k++) { const bx = x - .075 + (k % 2) * .15, bz = z - .15 + ((k / 2) | 0) * .15;
          G.cyl(bx, bz, y, y + .09, .068, .072, 8, K.gloss, 0xa9cfe2, false); G.cyl(bx, bz, y + .09, y + .165, .074, .074, 8, K.gloss, 0x1d62ad, false);
          G.cyl(bx, bz, y + .165, y + .215, .072, .066, 8, K.gloss, 0xb4d8e8, false); G.cyl(bx, bz, y + .215, y + .258, .066, .022, 8, K.gloss, 0xc4e0ee, false); G.cyl(bx, bz, y + .258, y + .283, .024, .024, 8, K.paint, 0xf4f4f2); }
        G.box(x - .165, x + .165, y - .004, y + .012, z - .235, z + .235, K.wood, 0xb08a58);                                                          // card tray
        for (const t of [-1, 1]) G.box(x + t * .148 - .003, x + t * .148 + .003, y + .235, y + .241, z - .22, z + .22, K.gloss, 0xe8f2f8, { bottom: true });   // the film's edges
        G.box(x - .02, x + .02, y + .282, y + .286, z - .15, z + .15, K.gloss, 0xd8e6ee);                                                                     // its carrying strap
      } });
    col(front - .5, front, 8.6, 10.1, 0, Y + .8);
    for (const [z, cell] of [[-19.5, 'menuA'], [16.3, 'menuB']]) { box(front - .1, front - .03, Y + .9, Y + 2.3, z - .48, z + .48, K.paint, 0x0d0d0e); face(front - .11, Y + 1.6, z, [-1, 0], .9, 1.35, cell, 55); }
    spots.push({ x: front - .9, z: -15, yaw: PI / 2, kind: 'queue' }, { x: front - 1.7, z: -15, yaw: PI / 2, kind: 'queue' }, { x: front - .9, z: -4.6, yaw: PI / 2, kind: 'queue' }, { x: front - .9, z: 14.5, yaw: PI / 2, kind: 'queue' });
    spots.push({ x: front - 1.2, z: 5.5, yaw: -PI / 2, kind: 'lean' }, { x: front - 1.2, z: -3, yaw: -PI / 2, kind: 'lean' });
  }

  // ------------------------------------------------------------------ drive-through kiosk, open counter on its north side
  {
    const x0 = 353.6, x1 = 357.2, z0 = -23.7, zb = -20.3, z1 = -18.4;
    add(-21, (G, far) => {
      G.box(x0, x1, Y, Y + 1.0, z0, zb, K.wood, BRONZE);
      for (const [a, b] of [[[x0, zb], [x0, z0]], [[x1, z0], [x1, zb]]]) G.quad([a[0], Y + 1.0, a[1]], [b[0], Y + 1.0, b[1]], [b[0], Y + 2.75, b[1]], [a[0], Y + 2.75, a[1]], K.gCafe, 0x8899aa, { uv: [[a[1], 1], [b[1], 1], [b[1], 2.75], [a[1], 2.75]] });
      G.quad([x0, Y, zb + .012], [x1, Y, zb + .012], [x1, Y + 2.75, zb + .012], [x0, Y + 2.75, zb + .012], K.gCafe, 0x8899aa, { uv: [[0, 0], [3.6, 0], [3.6, 2.75], [0, 2.75]] });
      G.box(x0 - .35, x1 + .35, Y + 2.75, Y + 3.4, z0, z1 + .25, K.stucco, 0x2e3035, { bottom: true });
      G.box(x0 - .37, x1 + .37, Y + 2.7, Y + 2.75, z0, z1 + .27, K.neon, 0xffc27a, { glow: 120, bottom: true, skip: 'Y' });
      if (far) return;
      for (const x of [x0, x1 - .1]) G.box(x, x + .1, Y, Y + 2.75, z1 - .1, z1, K.metal, 0x2a2c30);
      G.box(x0 + .1, x1 - .1, Y, Y + 1.0, z1 - .28, z1 - .05, K.wood, 0xb27a48); G.box(x0, x1, Y + 1.0, Y + 1.06, z1 - .42, z1 + .06, K.gloss, 0xe8e2d4);
      G.box(x0 - .14, x0, Y + 1.05, Y + 1.12, -22.6, -21.2, K.metal, 0xc9ccd1, { bottom: true }); // window ledge on the lane
    });
    face((x0 + x1) / 2, Y + 3.07, z1 + .27, [0, 1], 2.4, .6, 'cafeC', 80); face(x0 - .37, Y + 3.07, -21, [-1, 0], 2.4, .6, 'cafeC', 80); face(x1 + .37, Y + 3.07, -21, [1, 0], 2.4, .6, 'cafeC', 70);
    put('espresso', 354.6, Y + 1.06, -18.62, 0, .9); put('espresso', 356.3, Y + 1.06, -18.62, 0, .75);
    col(x0, x1, z0, zb, 0, Y + 3.4); col(x0, x1, z1 - .45, z1 + .06, 0, Y + 1.06); col(x0, x0 + .12, zb, z1, 0, Y + 2.7); // the east end of the bar is the staff way in: left open, so there is no closed pocket
    spots.push({ x: 355.4, z: -19.5, yaw: 0, kind: 'barista' }, { x: 355, z: -17.6, yaw: PI, kind: 'queue' }, { x: 355.6, z: -16.7, yaw: PI, kind: 'queue' }, { x: 351.6, z: -21.6, yaw: 0, kind: 'drivethru' });
    lights.push([355.4, -17.5, 3.4, [255, 200, 135], .8], [352.8, -21.5, 2.6, [255, 200, 135], .5]); shades.push([355.4, -22, 4.2, 3.9, .5]); lamp(355.4, 2.6, -17.8);
    // the drive-through menu post
    solid(349.9, 350.25, Y, Y + 2.1, -23.6, -23.0, K.paint, CHAR); face(350.07, Y + 1.55, -22.99, [0, 1], .34, .9, 'menuA', 60); face(349.89, Y + 1.55, -23.3, [-1, 0], .58, .9, 'menuA', 60);
    box(350, 350.15, Y + 2.1, Y + 2.3, -23.5, -23.1, K.paint, CHAR); face(349.99, Y + 2.55, -23.3, [-1, 0], 1.3, .33, 'drive', 80);
  }

  // ------------------------------------------------------------------ cafe terrace: tables, umbrellas, string lights
  const bulbs = (a, b, n = 12, sag = .35) => { let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], G = nearOnly(a[2]);
    rod(G, p, q, .007, K.rubber, 0x161616, 3); if (i < n) { G.cyl(q[0], q[2], q[1] - .075, q[1] - .02, .024, .016, 5, K.paint, 0x222222, false); G.cyl(q[0], q[2], q[1] - .14, q[1] - .075, .018, .038, 6, K.lamp, 0xff9a36, false, 150); G.cyl(q[0], q[2], q[1] - .175, q[1] - .14, .006, .018, 6, K.lamp, 0xff9a36, false, 150); } p = q; } };
  {
    const set = (x, z, umb) => { put('table', x, Y, z, r() * 6); if (umb) put('umbrella', x, Y, z, r()); col(x - .36, x + .36, z - .36, z + .36, 0, Y + .76); shades.push([x, z, 1.0, 1.0, .45]);
      for (const [dx, dz] of [[-.68, .06], [.68, -.05], [.04, .7]].slice(0, umb ? 3 : 2)) { const yaw = Math.atan2(-dx, -dz) + (r() - .5) * .4; put('chair', x + dx, Y, z + dz, yaw); seats.push({ x: x + dx, y: Y + .47, z: z + dz, yaw, bench: false }); } };
    set(358.9, -16.3, true); set(359.2, -12.4, true); set(358.8, -8.0, false); set(359.3, 16.6, false); set(358.9, 13.2, true);
    for (const z of [-17.6, -10.6]) { add(z, G => G.cyl(357.7, z, Y, Y + 3.4, .05, .04, 8, K.metal, 0x33353a)); col(357.62, 357.78, z - .08, z + .08, 0, Y + 3.4); }
    bulbs([357.7, Y + 3.38, -17.6], [front - .3, Y + 3.5, -14]); bulbs([front - .3, Y + 3.5, -14], [357.7, Y + 3.38, -10.6]); bulbs([357.7, Y + 3.38, -17.6], [357.7, Y + 3.38, -10.6]); bulbs([355.4, Y + 3.3, -18.3], [357.7, Y + 3.38, -10.6]);
    lights.push([359.4, -14, 4.2, [255, 190, 110], .55], [359, -8, 2.6, [255, 190, 110], .35]); lamp(359.4, 3, -14);
  }

  // ------------------------------------------------------------------ hang-out corner
  const planter = (x, z, tree) => { add(z, (G, far) => { G.box(x - .55, x + .55, Y, Y + .55, z - .55, z + .55, K.stucco, 0xc9c2b3); if (far) { if (tree) G.box(x - .8, x + .8, Y + 1.8, Y + 3.2, z - .8, z + .8, K.leaf, 0x47692c); return; }
      G.box(x - .6, x + .6, Y + .55, Y + .62, z - .6, z + .6, K.wood, 0x8a5a34); G.rect(x - .5, x + .5, z - .5, z + .5, Y + .625, K.leaf, 0x3a2b1c); bush(x, Y + .68, z, .5, .5, 64, .28, 1.05); });
    if (tree) treeTop(x, z, Y + .6, 2.0, .9); col(x - .6, x + .6, z - .6, z + .6, 0, Y + .62); lights.push([x, z, 1.8, [255, 185, 100], .45]); shades.push([x, z, 1.5, 1.5, .5]); };
  // a small tree: trunk and clumps of leaves
  function treeTop(x, z, y, h, rad) {
    add(z, (G, far) => { if (far) return; G.cyl(x, z, y, y + h, .07, .045, 7, K.wood, 0x5d4a38);
      // one full round crown with a few smaller lobes to break its outline
      const cy = y + h + .55; bush(x, cy, z, rad * 1.05, rad * .86, 190, .54 * rad, 1.05);
      for (let i = 0; i < 4; i++) { const a = i * 1.7 + x, cx = x + Math.cos(a) * rad * .72, cz = z + Math.sin(a) * rad * .72, ly = cy - .25 + (i % 3) * .28; rod(G, [x, y + h - .45, z], [cx, ly, cz], .025, K.wood, 0x5d4a38, 4); bush(cx, ly, cz, rad * .55, rad * .46, 38, .4 * rad, .9 + (i % 2) * .2); } });
    add(z, (G, far) => { if (far) G.box(x - rad, x + rad, y + h - .2, y + h + 1, z - rad, z + rad, K.leaf, 0x4b6e2c); });
  }
  {
    // low walls with timber tops to sit on, open gaps between them
    for (const [z0, z1] of [[22.2, 26.6], [30.4, 35.4]]) {
      box(353.9, 354.5, Y, Y + .42, z0, z1, K.stucco, 0xc9c2b3); box(353.85, 354.55, Y + .42, Y + .49, z0 - .04, z1 + .04, K.wood, 0x8a5a34);
      col(353.85, 354.55, z0, z1, 0, Y + .5); shades.push([354.2, (z0 + z1) / 2, 1.1, z1 - z0 + .4, .45]); glow(354.51, 354.54, Y + .36, Y + .39, z0 + .1, z1 - .1, 0xffb869, 150); lights.push([355, (z0 + z1) / 2, 2.4, [255, 170, 90], .6]);
      for (let z = z0 + .7; z < z1; z += 1.5) seats.push({ x: 354.35, y: Y + .49, z, yaw: PI / 2, bench: true });
    }
    planter(354.2, 20.4, true); planter(354.2, 28.5, true); planter(354.2, 37.4, true);
    put('speaker', 354.25, Y + .49, 31.6, -PI / 2, 1.25);
    // parking bays: a rubber wheel stop at the head of each
    for (const z of PARK_Z) { solid(370.45, 370.65, Y, Y + .12, z - .9, z + .9, K.rubber, 0x1d1d1e); for (const d of [-.6, 0, .6]) box(370.44, 370.66, Y + .121, Y + .126, z + d - .12, z + d + .12, K.paint, 0xe8b417);
      spots.push({ x: 368.3, z, yaw: PI / 2, kind: 'park' }); shades.push([368.3, z, 5.0, 2.2, .3]); }
    spots.push({ x: 365.6, z: PARK_Z[1], yaw: -PI / 2, kind: 'lean' }, { x: 365.6, z: PARK_Z[2] + .5, yaw: -PI / 2, kind: 'lean' }, { x: 355.2, z: 24, yaw: PI / 2, kind: 'lean' });
    for (const h of HANG) for (let i = 0; i < h.n; i++) { const a = i / h.n * PI * 2 + h.g, x = h.x + Math.cos(a) * .85, z = h.z + Math.sin(a) * .85; spots.push({ x, z, yaw: Math.atan2(h.x - x, h.z - z), kind: 'hang', g: h.g }); }
    // a standing table with cups beside the second group
    add(31, G => { G.cyl(361.2, 31.3, Y, Y + 1.05, .04, .04, 8, K.metal, 0x33353a); G.cyl(361.2, 31.3, Y, Y + .04, .25, .25, 14, K.metal, 0x33353a); G.cyl(361.2, 31.3, Y + 1.05, Y + 1.09, .32, .32, 18, K.wood, 0xa06c40);
      for (const [dx, dz] of [[.12, 0], [-.1, .1], [-.02, -.14]]) G.cyl(361.2 + dx, 31.3 + dz, Y + 1.09, Y + 1.22, .032, .044, 9, K.paint, 0xe8e2d4); });
    col(360.95, 361.45, 31.05, 31.55, 0, Y + 1.1);
    // string lights overhead between four posts
    const posts = [[353.4, 19.6], [353.4, 38.2], [364.6, 19.6], [364.6, 38.2]];
    for (const [x, z] of posts) { add(z, (G, far) => { if (!far) G.cyl(x, z, Y, Y + 3.7, .06, .045, 8, K.metal, 0x33353a); }); col(x - .09, x + .09, z - .09, z + .09, 0, Y + 3.7); }
    const P = i => [posts[i][0], Y + 3.66, posts[i][1]];
    for (const [a, b] of [[0, 1], [0, 3], [2, 1], [2, 3], [0, 2], [1, 3]]) bulbs(P(a), P(b), a + b === 1 || a + b === 5 ? 20 : 16, .45);
    lights.push([358.6, 24.8, 4.6, [255, 190, 110], .5], [359.4, 34, 4.6, [255, 190, 110], .5], [364, 29, 4.2, [255, 190, 110], .4]); lamp(358.5, 3.2, 29);
  }

  // ------------------------------------------------------------------ car wash: its own module (station-wash*.js)
  const wash = await makeWash({ KERB });
  colliders.push(...wash.colliders); spots.push(...wash.spots); lights.push(...wash.lights); for (const l of wash.lampPositions) lamp(l.x, l.y, l.z);
  shades.push([(WASH.x0 + WASH.x1) / 2, WASH.mid, WASH.x1 - WASH.x0, 4.6, .25]);

  // ------------------------------------------------------------------ vacuum bay and air point
  for (const x of [361.6, 366.8]) { put('vacuum', x, Y, 50.6, PI); col(x - .45, x + .45, 50.25, 51.5, 0, Y + 2.4); face(x, Y + 3.0, 51.44, [0, -1], 2.4, .6, 'vac', 60); shades.push([x, 50.6, 1.2, 1.0, .5]);
    add(47, (G, far) => { if (!far) rod(G, [x - .36, Y + 2.85, 50.5], [x - .3, Y + 2.4, 49.4], .02, K.rubber, 0x141414); }); if (x > 362) spots.push({ x, z: 46.6, yaw: 0, kind: 'vacuum' }); lights.push([x, 48.5, 3.6, [255, 215, 160], .45]); }
  spots.push({ x: 363.6, z: 48.6, yaw: 0, kind: 'attendant' });
  // car mats hung up to dry on a rail
  for (let i = 0; i < 6; i++) add(44, (G, far) => { if (far) return; const z = 41.6 + i * .75; G.box(370.55, 370.6, Y + .75 + (i % 2) * .08, Y + 1.6, z, z + .6, K.rubber, i % 3 ? 0x1c1c1e : 0x55504a, { bottom: true }); });
  solid(370.5, 371.2, Y + 1.6, Y + 1.66, 41.4, 46.2, K.metal, 0xb9bdc3);
  { const x = 332.4, z = -22.9; put('air', x, Y, z); col(x - .3, x + .45, z - .25, z + .25, 0, Y + 1.55); face(x, Y + 2.0, z, [0, 1], .9, .45, 'air', 55); box(x - .03, x + .03, Y + 1.55, Y + 1.8, z - .05, z - .01, K.metal, 0x8d9096); shades.push([x, z, .9, .7, .5]); }
  for (const [a, b] of NC.fuel.drives) for (const z of [a - .5, b + .5]) { put('bollard', 329, Y, z); col(328.9, 329.1, z - .1, z + .1, 0, Y + .95); }
  for (let z = -3.6; z < 15; z += 3.6) { put('bollard', 332.3, Y, z); col(332.2, 332.4, z - .1, z + .1, 0, Y + .95); }

  // ------------------------------------------------------------------ the closed back and sides
  const wall = (x0, x1, z0, z1, h) => { const alongZ = z1 - z0 > x1 - x0;
    for (let a = alongZ ? z0 : x0; a < (alongZ ? z1 : x1) - .05; a += 4) { const b = Math.min(a + 4, alongZ ? z1 : x1);
      const q = alongZ ? [x0, x1, a, b] : [a, b, z0, z1];
      add(alongZ ? (a + b) / 2 : z0, (G, far) => { G.box(q[0], q[1], 0, h, q[2], q[3], K.stucco, 0xcdc5b4); if (far) return; G.box(q[0] - .05, q[1] + .05, h, h + .1, q[2] - (alongZ ? 0 : .05), q[3] + (alongZ ? 0 : .05), K.concrete, 0x8e887c);
        if (alongZ) G.box(q[0] - .07, q[1], 0, h, a, a + .3, K.stucco, 0xb7ae9c); else G.box(a, a + .3, 0, h, q[2] - .07, q[3] + .07, K.stucco, 0xb7ae9c); });
    }
    col(x0, x1, z0, z1, 0, h + .1); shades.push([(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + .7, z1 - z0 + .7, .4]); };
  wall(371.55, 372, -24, 51.5, 3.2); wall(328.6, 372, 51.5, 52, 3.0); wall(333, 353.4, -24, -23.7, 2.2);
  // a clipped hedge along the walls, and trees showing above them
  const hedge = (x0, x1, z0, z1) => { const alongX = x1 - x0 > z1 - z0, lo = alongX ? x0 : z0, hi = alongX ? x1 : z1, n = Math.ceil((hi - lo) / 3.5);
    for (let i = 0; i < n; i++) { const a = lo + (hi - lo) * i / n, b = lo + (hi - lo) * (i + 1) / n, q = alongX ? [a, b, z0, z1] : [x0, x1, a, b];
      add((q[2] + q[3]) / 2, (G, far) => leafHedge(null, G, q[0], q[1], q[2], q[3], 1.12, far)); }
    col(x0, x1, z0, z1, 0, Y + 1.1); };
  hedge(371.0, 371.55, 18.6, 40.4); hedge(371.0, 371.55, 46.6, 51.5); hedge(333.2, 348.6, -23.7, -23.25); hedge(329.4, 340, 50.8, 51.5); hedge(344, 357, 50.8, 51.5);
  for (const z of [22, 28, 34, 48.6]) treeTop(371.35, z, Y + .9, 2.6, 1.0);
  for (const x of [331, 346, 355]) treeTop(x, 50.9, Y + .9, 2.4, .95);
  for (const x of [336, 343]) treeTop(x, -23.3, Y + .9, 2.2, .85);

  // ------------------------------------------------------------------ the painted ground and the light map
  const ground = groundMap((g, rnd) => {
    const line = (x0, z0, x1, z1, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); };
    // oil and drip stains: under every pump stand, the queue and the bays
    const stain = (x, z, rad, a) => { const gr = g.createRadialGradient(x, z, 0, x, z, rad); gr.addColorStop(0, `rgba(14,11,8,${a})`); gr.addColorStop(.55, `rgba(16,13,10,${a * .65})`); gr.addColorStop(1, 'rgba(16,13,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, z, rad, 0, 7); g.fill(); };
    for (const x of [334.9, 339.8, 345, 350]) for (const z of ISL_Z) { for (let i = 0; i < 7; i++) stain(x + (rnd() - .5) * 1.3, z + (rnd() - .5) * 3, .12 + rnd() * .4, .25 + rnd() * .4); for (let i = 0; i < 24; i++) stain(x + (rnd() - .5) * 2, z + (rnd() - .5) * 5, .03 + rnd() * .06, .7); }
    for (const z of PARK_Z) for (let i = 0; i < 5; i++) stain(369 + (rnd() - .5) * 1.5, z + (rnd() - .5), .1 + rnd() * .35, .35);
    for (let i = 0; i < 130; i++) stain(330 + rnd() * 40, -22 + rnd() * 72, .03 + rnd() * .12, .5);
    // tyre marks: in through the south drive, round to the lanes, out at the north
    g.lineCap = 'round';
    const tyre = (p, a) => { for (const d of [-.78, .78]) { g.strokeStyle = `rgba(20,18,16,${a})`; g.lineWidth = .24; g.beginPath(); g.moveTo(p[0] + d, p[1]); g.bezierCurveTo(p[2] + d, p[3], p[4] + d, p[5], p[6] + d, p[7]); g.stroke(); } };
    const turn = (x, z, cx, cz, x2, z2, a) => { for (const d of [-.8, .8]) { g.strokeStyle = `rgba(20,18,16,${a})`; g.lineWidth = .24; g.beginPath(); g.moveTo(x, z + d); g.quadraticCurveTo(cx - d * .7, cz + d * .7, x2 - d, z2); g.stroke(); } };
    for (const x of [334.9, 339.8, 345, 350]) { turn(328.5, -13 + (rnd() - .5) * 3, x, -13, x, -5, .16); tyre([x, -6, x + .3, 2, x - .3, 10, x, 17], .14); turn(328.5, 25 + (rnd() - .5) * 3, x, 25, x, 17, .13); }
    for (let i = 0; i < 6; i++) tyre([352 + rnd() * 3, -20 + rnd() * 8, 353, 0, 351 + rnd() * 3, 14, 352, 30 + rnd() * 8], .07);
    turn(364, 29, 357, 29, 356, 19, .18); turn(337, 45.8, 331, 45.8, 328.5, 41, .12);
    // lane arrows
    const arrow = (x, z, ang) => { g.save(); g.translate(x, z); g.rotate(ang); g.fillStyle = 'rgba(232,230,220,.85)'; g.beginPath(); for (const [a, b] of [[-.14, -1.2], [.14, -1.2], [.14, .3], [.48, .3], [0, 1.3], [-.48, .3], [-.14, .3]]) g.lineTo(a, b); g.closePath(); g.fill(); g.restore(); };
    for (const x of [334.9, 339.8, 345, 350]) { arrow(x, -5.2, 0); arrow(x, 17.6, 0); }
    arrow(332.3, -13, -PI / 2); arrow(332.3, 25, PI / 2); arrow(351.9, -13, PI); arrow(337.5, 40.2, -PI / 2);
    // the yellow line along the front, parking bays, wash lane and keep-clear hatching
    line(332.05, -18, 332.05, -8, .12, 'rgba(226,170,20,.35)'); line(332.05, -7.6, 332.05, 19.6, .14, 'rgba(226,170,20,.95)'); line(332.05, 31, 332.05, 43, .14, 'rgba(226,170,20,.95)');
    for (const z of [20.35, 24.85, 29.35, 33.85, 38.35]) line(365.8, z, 370.9, z, .11, 'rgba(235,233,224,.85)');
    for (const z of [43.5, 48.2]) line(328.8, z, 339.4, z, .11, 'rgba(226,170,20,.85)');
    for (const x of [359, 364.2, 369.3]) line(x, 43.2, x, 49.6, .11, 'rgba(235,233,224,.8)');
    for (let k = 0; k < 9; k++) line(355.8 + k * .5, 37, 357 + k * .5, 39.6, .1, 'rgba(226,170,20,.7)');
    g.fillStyle = 'rgba(232,230,220,.8)'; for (const [x, z, t, a] of [[336.9, 45.8, 'WASH', PI / 2], [362, -2, 'MART', PI / 2]]) { g.save(); g.translate(x, z); g.rotate(a); g.font = 'bold 1px Arial'; g.textAlign = 'center'; g.fillText(t, 0, .35); g.restore(); }
    // scuffed paint and grit
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < .5 ? 'rgba(40,34,26,.22)' : 'rgba(170,150,110,.16)'; const s = .02 + rnd() * .07; g.fillRect(328.6 + rnd() * 43, -23.8 + rnd() * 75, s, s * (.5 + rnd())); }
  });
  const [light, shade] = lightMap(lights, shades);
  const material = makeMaterial({ ground, light, shade }, signTex);

  // ------------------------------------------------------------------ meshes
  const group = new THREE.Group(); group.name = 'station';
  const chunks = [], stats = { nearTris: 0, farTris: 0 };
  [south, north].forEach((c, ci) => {
    const near = new THREE.Group(), far = new THREE.Group(), bb = new THREE.Box3(); near.name = 'station-near ' + ci; far.name = 'station-far ' + ci; near.visible = far.visible = false;
    for (const [list, parent, cast, key] of [[c.near, near, true, 'nearTris'], [c.far, far, false, 'farTris']]) { const g = list.geometry(); if (!g) continue; const m = new THREE.Mesh(g, material); m.name = 'station'; m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; parent.add(m); bb.union(g.boundingBox); stats[key] += g.index.count / 3; }
    { const g = c.near.leaf.geometry(); if (g) { const m = new THREE.Mesh(g, leafMat); m.name = 'station-leaf'; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; near.add(m); bb.union(g.boundingBox); stats.nearTris += g.index.count / 3; stats.leafTris = (stats.leafTris || 0) + g.index.count / 3; } }
    group.add(near, far); chunks.push({ x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z, near, far });
  });
  // the brushes, one instanced draw
  let spin = null, turn = 0;
  if (mod.brush?.length && brushes.length) {
    const brushTris = trisOf(mod.brush) * brushes.length;
    const G = new Geo(); stamp(G, mod.brush, 0, 0, 0);
    const im = new THREE.InstancedMesh(G.geometry(), material, brushes.length); im.name = 'station-brushes'; im.receiveShadow = true;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), lie = new THREE.Vector3(1, 0, 0);
    spin = () => { brushes.forEach((b, i) => { Q.setFromAxisAngle(up, turn * b.dir + i); if (b.lie) { Q2.setFromAxisAngle(lie, PI / 2); Q.premultiply(Q2); } M.compose(P.set(b.x, b.y, b.z), Q, S.set(.95, b.s, .95)); im.setMatrixAt(i, M); }); im.instanceMatrix.needsUpdate = true; };
    spin(); im.computeBoundingSphere(); im.visible = false; group.add(im); stats.brushTris = brushTris; spin.mesh = im;
  }
  // the store: its own room, doors, fixtures, goods and light
  const mart = await makeMart({ mod });
  group.add(mart.group, wash.group); if (atmUnit) group.add(atmUnit.group);
  const cafes = makeCafes({ material: mart.material, glassMaterial: mart.glassMaterial, models: mart.models });
  group.add(cafes.group); colliders.push(...cafes.colliders); spots.push(...cafes.spots); stats.cafeTris = cafes.tris;
  // where coffee can be had on foot: the unit in the mart, the kiosk window and the two cafe counters (position of the counter, yaw = the way it faces)
  const coffee = [...(mart.coffee ? [mart.coffee] : []), { kind: 'barista', x: 355.4, y: Y, z: -18.34, yaw: 0 }, { kind: 'barista', x: front, y: Y, z: -15, yaw: -PI / 2 }, { kind: 'barista', x: front, y: Y, z: 14.5, yaw: -PI / 2 }];
  colliders.push(...mart.colliders); spots.push(...mart.spots); stats.mart = mart.stats;
  // the meshes hold their own typed copies: let go of the build arrays (update() keeps this whole scope alive)
  for (const c of [south, north]) for (const G of [c.near, c.far]) for (const k of ['p', 'n', 'c', 'k', 'uv', 'i']) G[k] = null;
  south.near.leaf = north.near.leaf = null;
  for (const k of Object.keys(mod)) delete mod[k];
  const music = [{ x: 368, y: 1.1, z: PARK_Z[1], kind: 'car' }, { x: 354.25, y: .9, z: 31.6, kind: 'car' }, { x: 360, y: 2.8, z: -13, kind: 'cafe' }];
  Object.assign(stats, { colliders: colliders.length, lamps: lampPositions.length, seats: seats.length, spots: spots.length, loadMs: Math.round(T1 - T0), buildMs: Math.round(performance.now() - T1) });
  return { group, colliders, chunks, lampPositions, seats, spots, music, stats, mart, atm: atmUnit ? atm : null, coffee, wash,
    update(dt, time, hero) {
      material.userData.U.uTime.value = time;
      mart.update(dt, hero);
      wash.update(dt, hero, wash.people, wash.traffic);
      if (hero) cafes.group.visible = Math.hypot(hero.x - 362, hero.z - 0) < 90;
      if (atmUnit && hero) atmUnit.group.visible = Math.hypot(hero.x - atm.x, hero.z - atm.z) < 90;
      if (!spin) return;
      const d = hero ? Math.hypot(hero.x - 348, hero.z - WASH.mid) : 0; spin.mesh.visible = d < 110;
      if (d < 55) { turn += Math.min(dt, .05) * 4.2; spin(); }
    } };
}
