// ============================================================================================================
// STYLE INTERFACE (frozen; web/town/styles.js depends on it). styles.js exports
//   export const STYLES = { name: {
//     setup(lc, r),                 // once per lot, before anything: set lc.wall, lc.trim, lc.stone, lc.balcCol, lc.frameCol, lc.shutCol, lc.shutP, lc.P ...
//     facade(C, lc, F, idx),        // once per face in l.faces (idx 0 = main face). Same C, lc, F as belleFacade
//     extras(C, lc),                // optional, once per lot, after the facades, side walls and roof. May be a generator: yield to split work over 8 ms
//     top: 21,                      // optional collider height: number or (l) => number. Default heightOf(l) - .95 (roof deck) if roof:true, else heightOf(l)
//     colliders(l) => [{x0,x1,y0,y1,z0,z1}],  // optional, replaces the default collider(s) completely
//     side: true|false,             // standard sideWalls(C, lc) on the sides not in l.faces (default true)
//     roof: true|false,             // standard walkable roof (deck at heightOf(l) - .95, parapet up to heightOf(l)) (default true)
//     far: {                        // the light version seen from 70-225 m. All fields optional
//       wall: [r,g,b],              // linear rgb; default lc.wall. setup() may set lc.far = {...} to override any field per lot
//       win: 'grid'|'bands'|'none', // window pattern (default 'grid')
//       trim: [r,g,b],              // cornice / parapet / belt colour
//       bay: 3.2, winW: 1.2, winH: 2.3, sill: .35,  // window rhythm in metres (floors are SHOP_H + k*FLOOR_H as near)
//       shops: true|false,          // lit shop floor (default l.shops)
//       build(K, lc),               // custom far shape INSTEAD of the default block (towers, domes, walls):
//     } } }                         //   K.box(x0,x1,y0,y1,z0,z1,col) K.cyl(cx,cz,y0,y1,r0,r1,col,seg) K.dome(cx,y,cz,r,h,col,seg)
//                                   //   K.face(F, y0, y1, {wall,win,bay,winW,winH,sill,floorH}) a windowed wall (F from makeFrame)
// C: B = buckets {plaster,concrete,brick,stone,wood,metal,paint,glow,goods,sign,awning,sglass,decal,soot} (Bucket, unchanged; no other materials can be added),
//    I = instance lists {glass,shutHi,shutLo,balcStone,balcStone2,balcIron,ac,dish,cloth,shirt,trou,sheet,plant,tank,gbox,gsph} (Inst.push / put, unchanged),
//    signLights[], stats.windowsLit, has, pc, lib, bake(key,pos,ry),
//    balcony({x,y,z,nx,nz,wd,D,top}) // report a balcony a style builds from its own boxes (instanced ones are reported automatically)
// A style with roof:true that also has colliders(l): its boxes reaching above the deck are kept free of standard roof clutter; the stair hut collider is added for it.
// lc: { l, r (the lot's seeded random), style, TOP (roof slab), H (= heightOf(l), parapet top), dist (always 0, deprecated), P:{lit,curtain}, stack }
// Lot colliders are complete when makeBuildings returns, independent of building. Unknown names fall back to an existing style.
// ============================================================================================================
// BUILDINGS module: every lot of plan.js becomes a real Cairo facade (belle epoque, modern slab, brick infill, old stone, mosque, gate).
// Geometry sits in BatchedMesh pages per material; a full page drops its CPU arrays once uploaded. Dishes, tanks and vents
// are round within 25 m of the hero and light beyond (update() swaps them).
import * as THREE from 'three';
import { LOTS, SHOP_H, FLOOR_H, heightOf, CHUNK, chunkKey } from './plan.js';
import { Bucket, Inst, Pack, Pages, CSCALE, packShared, vertsOf, quiet, makeFrame, box, wbox, put, col, mul, mixc, jit, pick, clamp, lerp, archRing, archFill, archApex } from './buildings-core.js';
import { ashlar, shutterTex, woodTex, louvreTex, awningTex, streakTex, sootTex, glowTex, signAtlas, goodsAtlas, rngOf, SHOPS } from './buildings-tex.js';
import { wear, glass as glassPatch, sign as signPatch, farMaterial } from './buildings-mat.js';
import { belleFacade, modernFacade, brickFacade, oldFacade, BELLE_WALLS, MODERN_WALLS, OLD_WALLS } from './buildings-facade.js';
import { loadPiece, makeDishGeo, makeTankGeo, makeVentGeo } from './buildings-models.js';
import { makeCloth, makeSheet, makeShirt, makeTrousers, makePlant } from './buildings-soft.js';
import { sideWalls, sideInfo, roof, roofPlan, setKeepOut, mosqueFacade, mosqueExtras } from './buildings-special.js';

const F0 = { P: (u, v, d) => [u, v, d], N: [0, 0, 1], Tn: [1, 0, 0], ry: 0 };
const TEX = new URL('../city/tex/', import.meta.url).href;

function loadSet(loader, name, anis) {
  const get = (suffix, srgb) => new Promise((res, rej) => loader.load(TEX + name + '_' + suffix + '.jpg', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis; if (srgb) t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, rej));
  return Promise.all([get('color', true), get('normal', false), get('rough', false)]).then(([map, normal, rough]) => ({ map, normal, rough }));
}
// mean linear colour of a texture: the far walls multiply by it, so they keep the colour of the near ones
function meanLin(img) { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) s[j] += Math.pow(d[i + j] / 255, 2.2); return s.map(v => v / 1024); }
// re-level a colour texture in sRGB space: mean -> m, contrast compressed, so the per-lot vertex colour reads as the real albedo
function levelTex(t, m, contrast) {
  const img = t.image, w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const id = x.getImageData(0, 0, w, h), d = id.data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 7) { s += (d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722) / 255; n++; }
  const k = m / (s / n);
  for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) { const v = d[i + j] / 255 * k; d[i + j] = Math.max(0, Math.min(255, (m + (v - m) * contrast) * 255)); }
  x.putImageData(id, 0, 0); t.image = c; t.needsUpdate = true;
}

// ------------------------------------------------------------------ instanced geometry (local +z is outward)
function geoOf(fn, S = 1) { const B = new Bucket(S); fn(B); const g = B.build(); g.userData.tris = B.tris; return g; }
const makeAC = () => geoOf(B => { // code fallback of the Sculta condenser: casing, dark recessed fan grille with rings, side louvres, pipe stub
  const W = .8, H = .6, D = .3, gx = -.12, gz = H / 2, dk = [.07, .07, .065];
  box(B, F0, -W / 2, W / 2, 0, H, 0, D, [1, 1, 1], 'fkltrb');
  const disc = new THREE.CircleGeometry(.215, 20); B.geo(disc, new THREE.Matrix4().makeTranslation(gx, gz, D + .004), dk);
  const ring = new THREE.RingGeometry(.13, .15, 20, 1); B.geo(ring, new THREE.Matrix4().makeTranslation(gx, gz, D + .012), [.3, .3, .28]);
  
  for (let k = 0; k < 4; k++) box(B, F0, .24, .36, .12 + k * .1, .135 + k * .1, D, D + .018, dk, 'f');
  box(B, F0, -W / 2 - .12, -W / 2, .1, .13, .1, .13, dk, 'ftb'); box(B, F0, -W / 2 - .12, -W / 2 - .09, .1, .13, 0, .13, dk, 'fl');
  box(B, F0, -W / 2 + .05, -W / 2 + .09, -.3, 0, -.03, 0, dk, 'f'); box(B, F0, W / 2 - .09, W / 2 - .05, -.3, 0, -.03, 0, dk, 'f');
});
const makeStoneBalcony = wd => geoOf(B => {
  const D = .95, c = [1, 1, 1], hw = wd / 2;
  box(B, F0, -hw, hw, 0, .16, 0, D, c, 'fltrb'); box(B, F0, -hw - .03, hw + .03, -.06, .16, D, D + .05, [.95, .95, .95], 'fltrb');
  const cs = wd > 2.2 ? [-hw + .22, -hw / 2, 0, hw / 2, hw - .22] : [-hw + .2, 0, hw - .2];
  for (const x of cs) for (let s = 0; s < 3; s++) box(B, F0, x - .1 + s * .02, x + .1 - s * .02, -.15 * (s + 1), -.15 * s, 0, D * (.86 - .22 * s), [.92, .92, .92], 'fltrb');
  const pz = D - .1;
  box(B, F0, -hw + .03, hw - .03, .16, .25, pz - .06, pz + .06, c, 'fltrb'); box(B, F0, -hw + .02, hw - .02, .93, 1.02, pz - .08, pz + .08, c, 'fltrb');
  for (const s of [-1, 1]) { const x = s * (hw - .09); box(B, F0, x - .08, x + .08, .16, 1.04, pz - .08, pz + .08, c, 'fltrb'); box(B, F0, x - .05, x + .05, .16, .25, .08, pz, c, 'fltrb'); box(B, F0, x - .06, x + .06, .93, 1.0, .08, pz, c, 'fltrb'); box(B, F0, x - .07, x + .07, .16, 1.0, .02, .1, c, 'fltrb'); }
  const nf = Math.floor((wd - .35) / .24); for (let k = 0; k <= nf; k++) { const x = -hw + .2 + k * (wd - .4) / nf; box(B, F0, x - .03, x + .03, .25, .93, pz - .03, pz + .03, c, 'fk'); }
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const z = .25 + k * (D - .5), x = s * (hw - .09); box(B, F0, x - .027, x + .027, .25, .93, z - .027, z + .027, c, 'lr'); }
}, 3.2);
const makeIronBalcony = () => geoOf(B => {
  const wd = 1.5, D = .45, hw = wd / 2, c = [.12, .12, .12];
  box(B, F0, -hw - .05, hw + .05, -.02, .06, 0, D + .05, [.55, .55, .5], 'fltrb'); box(B, F0, -hw, hw, .98, 1.02, D - .02, D + .02, c, 'fltrb'); box(B, F0, -hw, hw, .1, .14, D - .02, D + .02, c, 'fltrb'); box(B, F0, -hw, hw, .55, .57, D - .01, D + .01, c, 'ft');
  for (let k = 0; k <= 13; k++) { const x = -hw + .05 + k * (wd - .1) / 13; box(B, F0, x - .012, x + .012, .14, .98, D - .012, D + .012, c, 'fk'); }
  for (const s of [-1, 1]) { box(B, F0, s * hw - .02, s * hw + .02, .98, 1.02, 0, D, c, 'fltrb'); for (let k = 0; k < 4; k++) box(B, F0, s * hw - .012, s * hw + .012, .14, .98, .05 + k * .11, .07 + k * .11, c, 'lr'); }
}, 1);
const makeLeaf = hi => geoOf(B => {
  const W = 1, H = 1, z = .0;
  if (hi) {
    const st = .09, ch = .06; box(B, F0, 0, st, 0, H, 0, .05, [1, 1, 1], 'fltr'); box(B, F0, W - st, W, 0, H, 0, .05, [1, 1, 1], 'fltr'); box(B, F0, st, W - st, 0, ch, 0, .05, [1, 1, 1], 'ftf'); box(B, F0, st, W - st, H - ch, H, 0, .05, [1, 1, 1], 'fb');
    B.quad([st, ch, .01], [W - st, ch, .01], [W - st, H - ch, .01], [st, H - ch, .01], [0, 0, 1], [.12, .12, .12]); B.quad([st, ch, .01], [W - st, ch, .01], [W - st, H - ch, .01], [st, H - ch, .01], [0, 0, -1], [.12, .12, .12]);
    const n = 11, ph = (H - 2 * ch) / n; for (let k = 0; k < n; k++) { const y = ch + k * ph; for (const s of [1, -1]) B.quad([st, y + .004, s * .045], [W - st, y + .004, s * .045], [W - st, y + ph * 1.18, s * .012], [st, y + ph * 1.18, s * .012], [0, .55, s * .83], [1, 1, 1]); }
  } else {
    for (const s of [1, -1]) B.quad([0, 0, s * .03], [W, 0, s * .03], [W, H, s * .03], [0, H, s * .03], [0, 0, s], [1, 1, 1], [0, 0, 1, 0, 1, 1, 0, 1]);
    box(B, F0, 0, .07, 0, H, 0, .05, [.85, .85, .85], 'fr'); box(B, F0, W - .07, W, 0, H, 0, .05, [.85, .85, .85], 'fl'); box(B, F0, 0, W, 0, .05, 0, .05, [.85, .85, .85], 'ft'); box(B, F0, 0, W, H - .05, H, 0, .05, [.85, .85, .85], 'fb');
  }
}, 1);

// ------------------------------------------------------------------ styles: the built-in ones; styles.js adds to them
const SHUTS = ['#34573a', '#3f6a41', '#2c4a3a', '#5b3a22', '#6a4426', '#4d3220', '#7a5a38'].map(col);
const belle = {
  setup(lc, r) { lc.wall = jit(pick(r, BELLE_WALLS), r, .05); lc.trim = r() < .5 ? mul(lc.wall, 1.12) : mul(col('#e8dfc6'), .96 + r() * .08); lc.stone = jit(col('#e3d8bb'), r, .05); lc.frameCol = pick(r, [[.85, .83, .78], [.35, .22, .12], [.2, .35, .22], [.9, .9, .88]]); lc.shutP = .55 + r() * .35; lc.balcCol = mul(jit(mixc(lc.wall, [.8, .76, .68], .5), r, .05), .88); },
  facade(C, lc, F) { belleFacade(C, lc, F); },
  far: { win: 'grid', bay: 3.45, winW: 1.2, winH: 2.3, sill: .35, balc: .45, cornice: .6 }
};
const modern = {
  setup(lc, r) { lc.wall = jit(pick(r, MODERN_WALLS), r, .05); lc.trim = lc.wall; lc.stone = jit(col('#a8a496'), r, .05); lc.shutP = .08; lc.balcCol = lc.wall; lc.frameCol = [.6, .6, .58]; lc.P.curtain = .35; },
  facade(C, lc, F) { modernFacade(C, lc, F); },
  far: { win: 'bands', mat: 'concrete', bay: 3.1, winW: 1.75, winH: 1.9, sill: .3 }
};
const brick = {
  setup(lc, r) { lc.wall = col('#c8b8a0'); lc.trim = lc.wall; lc.stone = [.5, .5, .5]; lc.shutP = 0; lc.balcCol = lc.wall; lc.frameCol = null; lc.P.lit = .05 + r() * .12; lc.brickFar = jit(pick(r, [[1.1, .95, .85], [1, .85, .72], [1.15, 1, .9], [.95, .8, .7]]), r, .06); },
  facade(C, lc, F) { brickFacade(C, lc, F); },
  far: { win: 'grid', mat: 'brick', bay: 3.4, winW: 1.3, winH: 1.3, sill: .9, trim: [.6, .58, .54] }
};
const old = {
  setup(lc, r) { lc.wall = jit(pick(r, OLD_WALLS), r, .04); lc.trim = lc.wall; lc.stone = lc.wall; lc.shutP = .35; lc.woodCol = jit(pick(r, [[.34, .2, .1], [.28, .18, .1], [.4, .24, .12]]), r, .06); lc.frameCol = [.25, .15, .08]; lc.balcCol = lc.wall; },
  facade(C, lc, F) { oldFacade(C, lc, F); },
  far: { win: 'grid', mat: 'stone', bay: 3.6, winW: 1.4, winH: 1.5, sill: .7 }
};
const mosque = {
  setup(lc) { lc.wall = col('#e0cf9f'); lc.trim = lc.wall; lc.stone = lc.wall; lc.shutP = 0; lc.balcCol = lc.wall; lc.frameCol = null; },
  facade(C, lc, F, idx) { mosqueFacade(C, lc, F, idx === 0 ? 0 : 1); },
  extras(C, lc) { mosqueExtras(C, lc); }, side: true, roof: true,
  colliders: l => {
    const deck = heightOf(l) - .95, out = [{ x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1, y0: 0, y1: deck }];
    const round = (x, z, r, y0, y1) => { for (const [a, b] of [[r, .5 * r], [.5 * r, r], [.82 * r, .82 * r]]) out.push({ x0: x - a, x1: x + a, z0: z - b, z1: z + b, y0, y1 }); };
    const dome = heightOf(l) - 1 + .9; // drum, then the steps of the dome, then its finial
    for (const [r, a, b] of [[5, deck - dome, 3.3], [4.6, 3.3, 4.6], [4.2, 4.6, 6], [3.5, 6, 7.3], [2.6, 7.3, 8.3], [1.4, 8.3, 9.3]]) round(19.2, 60.5, r, dome + a, dome + b);
    for (const [r, y0, y1] of [[1.9, deck, 16], [2.1, 16, 24], [2.5, 24, 27], [1.35, 27, 30], [1.95, 30, 33], [1.05, 33, 35.9]]) round(11.2, 51.7, r, y0, y1);
    return out;
  },
  far: { win: 'grid', mat: 'stone', bay: 3.6, winW: 1.1, winH: 1.9, sill: 1, shops: false, build(K, lc) {
    const l = lc.l, w = lc.wall, T = lc.TOP;
    const cream = [.92, .87, .76], red = [.62, .36, .29];
    for (const f of l.faces) { const F = makeFrame(l, f); for (let y = 0, k = 0; y < T + 1; y += 1.2, k++) K.face(F, y, Math.min(T + 1, y + 1.2), { wall: k % 2 ? red : cream, win: 'none' }); for (let u = 1.8; u < F.L - 1; u += 3.6) for (const [v0, v1] of [[2.4, 4.5], [6.4, 8.4]]) K.quad(F.P(u - .55, v0, .03), F.P(u + .55, v0, .03), F.P(u + .55, v1, .03), F.P(u - .55, v1, .03), F.N, [.35, .17, .06]); }
    K.box(l.x0, l.x1, T - .1, T + .05, l.z0, l.z1, [.2, .18, .15]);
    for (const f of ['+x', '-x', '+z', '-z']) if (!l.faces.includes(f)) K.face(makeFrame(l, f), 0, T + 1, { win: 'none' });
    for (let y = 0, k = 0; y < 16.5; y += 1.2, k++) K.box(9.35, 13.05, y, Math.min(16.5, y + 1.2), 49.85, 53.55, k % 2 ? red : cream, 0); K.cyl(11.2, 51.7, 16.5, 27.6, 1.9, 1.8, w, 8); K.cyl(11.2, 51.7, 25.7, 27.6, 2.35, 2.35, w, 8); K.cyl(11.2, 51.7, 27.6, 34.6, 1.2, 1.1, w, 8); K.cyl(11.2, 51.7, 34.6, 36.4, 1.7, 1.7, w, 8); K.dome(11.2, 36.4, 51.7, 1, 2.6, w, 8);
    K.cyl(19.2, 60.5, T, T + 4.1, 4.7, 4.7, w, 14); K.dome(19.2, T + 4.1, 60.5, 4.5, 6.2, w, 14);
  } }
};
// plain houses without fronts in the middle of the blocks, seen from roofs and from the air
const infill = {
  setup(lc, r) {
    const z = lc.l.zone; lc.wall = z === 'old' ? jit(pick(r, OLD_WALLS), r, .08) : z === 'brick' ? jit(pick(r, [col('#b5a68e'), col('#c8b8a0'), col('#a89f8c'), col('#c4a27c')]), r, .07) : z === 'nile' ? jit(pick(r, [col('#e6dcc4'), col('#d6cab0'), col('#e8cfa8')]), r, .05) : jit(pick(r, [...BELLE_WALLS, ...MODERN_WALLS]), r, .06);
    lc.trim = lc.wall; lc.stone = lc.wall; lc.shutP = .2; lc.balcCol = lc.wall; lc.frameCol = null;
  },
  facade() {}, far: { win: 'grid' }
};
// stand-in gate until styles.js has one: two piers, a pointed arch over the lane and a room above it
const gate = {
  setup(lc, r) { old.setup(lc, r); lc.shutP = 0; },
  facade(C, lc, F) {
    const { B, I } = C, l = lc.l, g = l.pass, h = g.h, L = F.L, T = lc.TOP, wall = lc.wall, half = L / 2 - .65, uc = L / 2;
    box(B.stone, F, -.4, .6, 0, h, -1, 0, wall, 'fklr'); box(B.stone, F, L - .6, L + .4, 0, h, -1, 0, wall, 'fklr');
    const rise = Math.min(half, 1.9), vS = h - rise - .1;
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI, b = (k + 1) / 10 * Math.PI, ua = uc - Math.cos(a) * half, ub = uc - Math.cos(b) * half, va = vS + Math.sin(a) * rise, vb = vS + Math.sin(b) * rise;
      B.stone.quad(F.P(ua, va, 0), F.P(ub, vb, 0), F.P(ub, h, 0), F.P(ua, h, 0), F.N, k % 2 ? wall : mul(wall, 1.08)); B.stone.quad(F.P(ua, va, 0), F.P(ub, vb, 0), F.P(ub, vb, -1), F.P(ua, va, -1), [0, -1, 0], mul(wall, .7)); }
    box(B.stone, F, 0, L, h, T + .5, -.35, 0, wall, 'f');
    for (let u = 1.4; u < L - .8; u += 2.2) { const v = h + .9; box(B.wood, F, u - .45, u + .45, v, v + 1.5, 0, .28, mul(lc.woodCol, .9), 'fltrb'); put(I.glass, F, u, v + .75, .29, 0, .7, 1.2, 1, [.5, .32, .14]); }
    box(B.stone, F, 0, L, h - .05, h + .25, 0, .18, mul(wall, 1.1), 'fbt'); box(B.stone, F, 0, L, T + .1, T + .3, 0, .22, mul(wall, 1.1), 'fbt');
    for (let u = .1; u < L - .2; u += .7) box(B.stone, F, u, u + .36, T + .5, T + 1, -.3, .02, wall, 'fltr');
  },
  extras(C, lc) { const l = lc.l, g = l.pass; wbox(C.B.stone, l.x0, l.x1, g.h - .01, g.h, l.z0, l.z1, mul(lc.wall, .7), 'b'); },
  side: false, roof: true,
  far: { win: 'grid', mat: 'stone', build(K, lc) {
    const l = lc.l, g = l.pass, w = lc.wall;
    if (g.axis === 'x') { K.box(l.x0, l.x1, 0, g.h, l.z0 - .4, l.z0 + .6, w); K.box(l.x0, l.x1, 0, g.h, l.z1 - .6, l.z1 + .4, w); } else { K.box(l.x0 - .4, l.x0 + .6, 0, g.h, l.z0, l.z1, w); K.box(l.x1 - .6, l.x1 + .4, 0, g.h, l.z0, l.z1, w); }
    K.box(l.x0, l.x1, g.h, lc.H, l.z0, l.z1, w);
  } }
};
const BASE = { belle, modern, brick, old, mosque, infill, gate };
// stand-ins for the styles of the other module, used only while styles.js lacks them
const as = (s, o = {}) => ({ ...s, ...o, setup(lc, r) { s.setup(lc, r); o.also?.(lc); } });
const STAND = { villa: as(belle), tower: as(modern), oldhouse: as(old), sabil: as(old), grandmosque: as(old), redbrick: as(brick), palace: as(belle), citywall: as(old) };

// ------------------------------------------------------------------ the far version of one lot
const WIN = { none: 0, grid: 1, bands: 2, back: 3, frame: 4 }; // frame: grid with a concrete skeleton showing
class Far {
  constructor() { this.p = []; this.n = []; this.c = []; this.fw = []; this.fp = []; this.fs = []; this.fq = []; this.ft = []; this.i = []; this.v = 0; this.lc = null; this.K = [1, 1, 1]; }
  begin(lc, K) { for (const a of [this.p, this.n, this.c, this.fw, this.fp, this.fs, this.fq, this.ft, this.i]) a.length = 0; this.v = 0; this.lc = lc; this.K = K; }
  quad(a, b, c, d, n, color, u0 = 0, u1 = 0, w = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const flip = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0;
    const pts = [a, b, c, d], us = [u0, u1, u1, u0];
    for (let k = 0; k < 4; k++) { const p = pts[k]; this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(color[0], color[1], color[2]);
      if (w) { this.fw.push(us[k], 0, w.bay, w.seed); this.fp.push(w.winW, w.winH, w.sill, w.mode); this.fs.push(...w.shut); this.fq.push(w.balc, w.lit, w.floorH, w.shops); this.ft.push(...w.trim); }
      else { this.fw.push(0, 0, 1, 0); this.fp.push(0, 0, 0, 0); this.fs.push(0, 0, 0, 0); this.fq.push(0, 0, 3.3, 0); this.ft.push(0, 0, 0, 0); } }
    const o = this.v; if (flip) this.i.push(o, o + 2, o + 1, o, o + 3, o + 2); else this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); this.v += 4;
  }
  shade(c, k = 1) { k *= this.lift || 1; return [c[0] * this.K[0] * k, c[1] * this.K[1] * k, c[2] * this.K[2] * k]; }
  // a windowed wall on frame F from y0 to y1
  face(F, y0, y1, o = {}) {
    const lc = this.lc, f = { ...lc.far, ...o }, col = o.col || (o.wall ? this.shade(o.wall) : f.col), mode = f.frame && (f.win ?? 'grid') === 'grid' ? WIN.frame : WIN[f.win ?? 'grid'];
    const L = F.L, n = Math.max(1, Math.round((L - 1.2) / (f.bay || 3.2))), bay = (L - 1.2) / n;
    const w = mode ? { bay, seed: lc.seed01 + F.nx * .13 + F.nz * .37, winW: f.winW ?? 1.2, winH: f.winH ?? 1.6, sill: f.sill ?? .8, mode, shut: [...this.shade(lc.shutCol || [.1, .1, .1], 1.2), mode === 1 ? (lc.shutP || 0) * .8 : 0], balc: f.balc || 0, lit: lc.P.lit + .03, floorH: f.floorH || FLOOR_H, shops: f.shops ? 1 : 0, trim: [...(mode === 3 ? [0, 0, 0] : this.shade(mul(lc.trim || col, 1.02))), f.balcTint ?? (mode === 2 ? 1 : .9)] } : null;
    const top = Math.min(y1, lc.TOP);
    if (w && top > y0 + .5) { this.quad(F.P(.6, y0, 0), F.P(L - .6, y0, 0), F.P(L - .6, top, 0), F.P(.6, top, 0), F.N, col, 0, L - 1.2, w);
      this.quad(F.P(0, y0, 0), F.P(.6, y0, 0), F.P(.6, top, 0), F.P(0, top, 0), F.N, col); this.quad(F.P(L - .6, y0, 0), F.P(L, y0, 0), F.P(L, top, 0), F.P(L - .6, top, 0), F.N, col); }
    else this.quad(F.P(0, y0, 0), F.P(L, y0, 0), F.P(L, top, 0), F.P(0, top, 0), F.N, col);
    if (y1 > top) this.quad(F.P(0, top, 0), F.P(L, top, 0), F.P(L, y1, 0), F.P(0, y1, 0), F.N, col);
  }
  box(x0, x1, y0, y1, z0, z1, c, top) { this.box_(x0, x1, y0, y1, z0, z1, this.shade(c), top); }
  cyl(cx, cz, y0, y1, r0, r1, c, seg) { this.cyl_(cx, cz, y0, y1, r0, r1, this.shade(c), seg); }
  dome(cx, y, cz, r, h, c, seg) { this.dome_(cx, y, cz, r, h, this.shade(c), seg); }
  box_(x0, x1, y0, y1, z0, z1, c, top = 1) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], c); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], c);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], c); this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], c);
    if (top) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], c);
  }
  cyl_(cx, cz, y0, y1, r0, r1, c, seg = 10) { for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, b = (k + 1) / seg * Math.PI * 2, m = (a + b) / 2;
    this.quad([cx + Math.cos(a) * r0, y0, cz + Math.sin(a) * r0], [cx + Math.cos(b) * r0, y0, cz + Math.sin(b) * r0], [cx + Math.cos(b) * r1, y1, cz + Math.sin(b) * r1], [cx + Math.cos(a) * r1, y1, cz + Math.sin(a) * r1], [Math.cos(m), 0, Math.sin(m)], c); } }
  dome_(cx, y, cz, r, h, c, seg = 10) { const N = 4; for (let j = 0; j < N; j++) { const a = j / N * Math.PI / 2, b = (j + 1) / N * Math.PI / 2; this.cyl_(cx, cz, y + Math.sin(a) * h, y + Math.sin(b) * h, r * Math.cos(a), Math.max(.01, r * Math.cos(b)), c, seg); } }
  geometry() {
    const g = new THREE.BufferGeometry(), n = new Int8Array(this.v * 4);
    for (let k = 0; k < this.v; k++) for (let j = 0; j < 3; j++) n[k * 4 + j] = Math.round(this.n[k * 3 + j] * 127);
    // the shader reads the height from the position
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true));
    const half = a => new THREE.Float32BufferAttribute(a, 4);
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('fw', new THREE.Float32BufferAttribute(this.fw, 4));
    g.setAttribute('fp', half(this.fp)); g.setAttribute('fs', half(this.fs)); g.setAttribute('fq', half(this.fq)); g.setAttribute('ft', half(this.ft));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}
// the ordinary far block: windowed fronts, the sides that show, the roof with its parapet, hut and tanks
function farBlock(K, lc) {
  const l = lc.l, S = lc.def, f = lc.far, col = f.col, H = lc.H, deckY = lc.TOP + .05, shops = f.shops ?? l.shops;
  const trim = K.shade(f.trim || lc.trim || lc.wall);
  for (const face of l.faces) {
    const F = makeFrame(l, face); K.face(F, 0, H, { shops });
    const cor = f.cornice ?? .15, P = F.P, L = F.L; // cornice: a lit lip over a dark soffit
    K.quad(P(0, lc.TOP + .15, cor), P(L, lc.TOP + .15, cor), P(L, lc.TOP + .65, cor), P(0, lc.TOP + .65, cor), F.N, trim);
    K.quad(P(0, lc.TOP + .65, 0), P(L, lc.TOP + .65, 0), P(L, lc.TOP + .65, cor), P(0, lc.TOP + .65, cor), [0, 1, 0], trim);
    K.quad(P(0, lc.TOP + .15, 0), P(L, lc.TOP + .15, 0), P(L, lc.TOP + .15, cor), P(0, lc.TOP + .15, cor), [0, -1, 0], trim);
    K.quad(P(0, deckY, -.5), P(L, deckY, -.5), P(L, H, -.5), P(0, H, -.5), [-F.nx, 0, -F.nz], col);
    K.quad(P(0, H, -.5), P(L, H, -.5), P(L, H, 0), P(0, H, 0), [0, 1, 0], trim);
  }
  if (S.side !== false) for (const face of ['+x', '-x', '+z', '-z']) {
    if (l.faces.includes(face)) continue; const s = sideInfo(l, face); if (s.hmin >= H - .05) continue;
    const F = makeFrame(l, face), c = s.brick ? [s.tint[0] * lc.brickK[0], s.tint[1] * lc.brickK[1], s.tint[2] * lc.brickK[2]] : K.shade(lc.wall, .85);
    K.face(F, s.hmin, H, { col: c, win: s.hmin < 1 ? 'back' : 'none', bay: 3.6, winW: 1.1, winH: 1.25, sill: .9, shops: false });
    K.quad(F.P(0, deckY, -.25), F.P(F.L, deckY, -.25), F.P(F.L, H, -.25), F.P(0, H, -.25), [-F.nx, 0, -F.nz], c);
  }
  if (S.roof !== false) {
    const P = roofPlan(l), r = rngOf(l.seed + 99);
    const deck = (l.zone === 'old' ? [.5, .4, .28] : l.zone === 'brick' ? [.36, .33, .29] : l.zone === 'nile' ? [.45, .4, .34] : [.38, .35, .31]).map(v => v * .9);
    K.quad([l.x0, deckY, l.z0], [l.x1, deckY, l.z0], [l.x1, deckY, l.z1], [l.x0, deckY, l.z1], [0, 1, 0], deck);
    const h = P.hut; if (h) { const c = h.brick ? [1.05 * lc.brickK[0], .86 * lc.brickK[1], .72 * lc.brickK[2]] : h.col.map(v => v * .55); K.box_(h.x - h.w / 2, h.x + h.w / 2, deckY, deckY + h.h, h.z - h.d / 2, h.z + h.d / 2, c); }
    for (const t of P.tanks) { const R = .48 * t.s, y = deckY + t.stand; K.box_(t.x - R, t.x + R, y, y + 1.1 * t.s, t.z - R, t.z + R, t.col); if (t.stand > .5) K.box_(t.x - R * .7, t.x + R * .7, deckY, y, t.z - R * .7, t.z + R * .7, [.05, .045, .04], 0); }
    for (let k = 0; k < Math.min(5, P.cells.length); k++) { const c = P.cells[k], s = .25 + r() * .6, y = deckY + .2 + r() * .9; K.box_(c.x - s, c.x + s, y - .2, y, c.z - s * .7, c.z + s * .7, pick(r, [[.5, .5, .48], [.1, .08, .06], [.3, .2, .12], [.34, .3, .26], [.12, .15, .2]])); }
  }
}

// ------------------------------------------------------------------ module
export async function makeBuildings(scene, opts = {}) {
  const t0 = performance.now(), group = new THREE.Group(); group.name = 'buildings'; scene.add(group);
  const start = opts.start || { x: 0, z: 0 };
  const loader = new THREE.TextureLoader(), anis = 8;
  const [plaster, concrete, brickS] = await Promise.all(['plaster', 'concrete', 'brick'].map(n => loadSet(loader, n, anis)));
  let custom = {};
  try { custom = (await import('./styles.js')).STYLES || {}; } catch (e) { console.warn('styles.js not loaded:', String(e.message || e).slice(0, 160)); }
  const REG = { ...STAND, ...BASE, ...custom };
  const sootT = sootTex(), stoneT = ashlar(), shut = shutterTex(), wood = woodTex(), lou = louvreTex(), awn = awningTex(), streak = streakTex(), glowT = glowTex(), atlas = signAtlas(), goodsT = goodsAtlas();
  for (const t of [stoneT.map, stoneT.normal, stoneT.rough, shut.map, shut.normal, wood.map, wood.normal]) t.anisotropy = anis;
  levelTex(plaster.map, .82, .7); levelTex(concrete.map, .92, .62);

  // ---- materials, shared by the whole city
  const std = o => new THREE.MeshStandardMaterial(o), basic = o => new THREE.MeshBasicMaterial(o);
  const mats = {
    plaster: std({ map: plaster.map, normalMap: plaster.normal, roughnessMap: plaster.rough, vertexColors: true, roughness: 1 }),
    concrete: std({ map: concrete.map, normalMap: concrete.normal, roughnessMap: concrete.rough, vertexColors: true, roughness: 1 }),
    brick: std({ map: brickS.map, normalMap: brickS.normal, roughnessMap: brickS.rough, vertexColors: true, roughness: 1, normalScale: new THREE.Vector2(1.2, 1.2) }),
    stone: std({ map: stoneT.map, normalMap: stoneT.normal, roughnessMap: stoneT.rough, vertexColors: true, roughness: 1, normalScale: new THREE.Vector2(1.1, 1.1) }),
    wood: std({ map: wood.map, normalMap: wood.normal, vertexColors: true, roughness: .72 }),
    metal: std({ map: shut.map, normalMap: shut.normal, vertexColors: true, roughness: .5, metalness: .55 }),
    paint: std({ vertexColors: true, roughness: .75 }),
    glow: basic({ map: glowT, vertexColors: true }),
    goods: basic({ map: goodsT, vertexColors: true, alphaTest: .45, side: THREE.DoubleSide }),
    sign: std({ map: atlas, emissiveMap: atlas, emissive: 0xffffff, emissiveIntensity: .55, vertexColors: true, roughness: .55 }),
    awning: std({ map: awn, vertexColors: true, roughness: .9, side: THREE.DoubleSide }),
    sglass: std({ color: 0xb8cdd2, roughness: .06, metalness: 0, transparent: true, opacity: .2, depthWrite: false, envMapIntensity: 1.4 }),
    soot: basic({ map: sootT, vertexColors: true, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    decal: basic({ map: streak, vertexColors: true, transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    // small things that were instances: baked into the lot's geometry
    glass: std({ color: 0xffffff, vertexColors: true, roughness: .1, metalness: .15, envMapIntensity: 1.3 }),
    shutHi: std({ vertexColors: true, roughness: .62, map: wood.map }),
    shutLo: std({ vertexColors: true, roughness: .62, map: lou.map, normalMap: lou.normal }),
    kit: std({ vertexColors: true, roughness: .45, metalness: .18, side: THREE.DoubleSide }),
    soft: std({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }),
    gbox: basic({ vertexColors: true }),
  };
  wear(mats.plaster, { under: .35, patch: .3, crack: 1, edge: 1, edgeCol: [.7, .64, .54], desat: .3, soot: .45, patchRate: .12 }); wear(mats.concrete, { under: .4, crack: .7, edge: 1, edgeCol: [.62, .6, .55], desat: .15, soot: .4, patchRate: .1 });
  wear(mats.brick, { edge: .8, edgeCol: [.58, .52, .45], soot: .7, patchRate: .06 }); wear(mats.stone, { edge: .7, edgeCol: [.62, .56, .47], soot: .8, crack: .35, patchRate: .05 });
  wear(mats.wood, { fade: .6, peel: .4, soot: .6, dust: .6 }); wear(mats.metal, { rust: .3, soot: .6, dust: .8, patchRate: 0 }); wear(mats.paint, { soot: .7, fade: .4, peel: .25, rust: .2, patchRate: 0 }); signPatch(mats.sign, 1);
  glassPatch(mats.glass, 1.9); wear(mats.shutHi, { fade: .9, peel: .5, soot: .6, dust: .8, patchRate: 0 }); wear(mats.shutLo, { fade: .9, peel: .5, soot: .6, patchRate: 0 }); wear(mats.kit, { rust: .25, soot: .8, dust: .8, fade: .3, patchRate: 0 });
  mats.sign.map.anisotropy = anis;
  const S = { plaster: 3, concrete: 3, brick: 2.2, stone: 3.2, wood: 1.2, metal: .56, paint: 2, glow: 1, goods: 1, sign: 1, awning: 1, sglass: 1, decal: 1, soot: 1 };
  const BKEYS = Object.keys(S);
  const iMats = {
    stone: std({ map: stoneT.map, normalMap: stoneT.normal, roughnessMap: stoneT.rough, roughness: 1 }),
    iron: std({ vertexColors: true, roughness: .55, metalness: .5 }),
    plasterI: std({ map: plaster.map, normalMap: plaster.normal, roughnessMap: plaster.rough, roughness: 1 }),
    woodI: std({ map: wood.map, normalMap: wood.normal, roughness: .7 }),
    ironG: std({ color: 0x1a1816, roughness: .5, metalness: .6 }),
    paintI: std({ roughness: .6, metalness: .1 }), gold: std({ color: 0xb08a35, roughness: .35, metalness: .9 }),
  };
  wear(iMats.stone, { under: .7, soot: 1.1, edge: .5, edgeCol: [.6, .54, .45], dust: 1, patchRate: 0 }); wear(iMats.iron, { rust: .9, soot: .5, patchRate: 0 }); wear(iMats.ironG, { rust: .6, soot: .5, patchRate: 0 }); wear(iMats.plasterI, { crack: .8, edge: .6, edgeCol: [.6, .54, .45], desat: .42, soot: 1, patchRate: 0 }); wear(iMats.woodI, { fade: .8, peel: .5, soot: .6, patchRate: 0 }); wear(iMats.paintI, { rust: .3, soot: .7, dust: .8, patchRate: 0 });

  for (const m of [...Object.values(mats), ...Object.values(iMats)]) if (m.vertexColors) m.color.multiplyScalar(CSCALE); // colours are stored / CSCALE

  // ---- shared geometry of the baked small things, and of the instanced pieces
  const geos = { glass: new THREE.PlaneGeometry(1, 1), shutHi: makeLeaf(true), shutLo: makeLeaf(false), balcStone: makeStoneBalcony(1.8), balcStone2: makeStoneBalcony(3.1), balcIron: makeIronBalcony(), ac: makeAC(), cloth: makeCloth(), shirt: makeShirt(), trou: makeTrousers(), sheet: makeSheet(), plant: makePlant(), gbox: new THREE.BoxGeometry(1, 1, 1), gsph: new THREE.IcosahedronGeometry(.5, 0) };
  const BAKED = { glass: 'glass', shutHi: 'shutHi', shutLo: 'shutLo', ac: 'kit', cloth: 'soft', shirt: 'soft', trou: 'soft', sheet: 'soft', plant: 'soft', gbox: 'gbox', gsph: 'gbox' };
  const SHARED = { balcStone: 'stone', balcStone2: 'stone', balcIron: 'iron' };
  const PIECE = { balc18Lo: 'balcony-stone-18-lo', balc31Lo: 'balcony-stone-31-lo', balcIronLo: 'balcony-iron-lo', shutterLo: 'shutter-lo', surroundLo: 'surround-lo', acLo: 'ac-lo', balc18: 'balcony-stone-18', balc31: 'balcony-stone-31', balcIron: 'balcony-iron', shutter: 'shutter', surround: 'surround', ac: 'ac', door: 'door', mashrabiya: 'mashrabiya', portal: 'mosque-portal', dome: 'dome', minaret: 'minaret', gate: 'gate-arch' };
  const INSTANCED = ['balc18Lo', 'balc31Lo', 'balcIronLo', 'shutterLo', 'surroundLo', 'acLo', 'balc18', 'balc31', 'balcIron', 'shutter', 'surround', 'ac', 'door', 'mashrabiya'];
  const lib = {}, has = {};
  await Promise.all(Object.entries(PIECE).map(async ([k, n]) => { if (opts.noModels) return; const p = await loadPiece(n); if (p) { lib[k] = p; has[k] = true; } }));
  const shared = {}; for (const k in SHARED) shared[k] = packShared(geos[k]);
  const sharedPart = new Map(); for (const k of INSTANCED) if (lib[k]) for (const p of lib[k].parts) sharedPart.set(p, packShared(p.geo));
  const BAKE = { stone: ['stone', [.92, .87, .76]], stone_red: ['stone', [.62, .36, .29]], plaster: ['plaster', [.95, .9, .8]], wood: ['wood', [.62, .42, .26]], iron: ['paint', [.07, .066, .06]], paint: ['paint', [.035, .032, .028]], gold: ['paint', [.7, .5, .2]] };
  const tintMat = { stone: 'stone', plaster: 'plasterI', wood: 'woodI' }, flatMat = { iron: 'ironG', paint: 'paintI', gold: 'gold' };

  // ---- the batches: one draw call per material (and a few pages), however many chunks there are
  const pages = {}, ipages = {};
  const PV = { plaster: 17, stone: 17, concrete: 16, brick: 16, paint: 17, wood: 17, kit: 17, soft: 17, glass: 15, shutHi: 16, shutLo: 15, gbox: 15, metal: 15, glow: 15, decal: 15, soot: 13, goods: 13, sign: 13, awning: 13, sglass: 12 };
  const CAST = { plaster: 1, concrete: 1, brick: 1, stone: 1, shutHi: 1 };
  for (const k in mats) pages[k] = new Pages(group, k, mats[k], { maxV: 1 << (PV[k] + 1), maxI: 4096, cast: CAST[k], recv: !['glow', 'goods', 'soot', 'decal', 'sglass', 'gbox'].includes(k), order: k === 'sglass' ? 2 : k === 'decal' || k === 'soot' ? 1 : 0 });
  for (const k in iMats) ipages[k] = new Pages(group, 'i' + k, iMats[k], { maxV: k === 'stone' || k === 'woodI' ? 1 << 16 : 1 << 14, maxI: 4096, cast: k === 'stone' || k === 'woodI', inst: true });

  // ---- far batch
  const farMat = farMaterial(THREE, SHOP_H), farPages = new Pages(group, 'far', farMat, { maxV: 1 << 17, maxI: 1024, recv: false });
  const MK = {}; for (const [k, map, extra] of [['plaster', plaster.map, .72], ['concrete', concrete.map, .7], ['brick', brickS.map, .74], ['stone', stoneT.map, .74]]) MK[k] = meanLin(map.image).map(v => v * extra);

  // ---- lot contexts
  const defOf = l => REG[l.style] || BASE.belle;
  function makeLc(l) {
    const r = rngOf(l.seed * 7 + 13), TOP = SHOP_H + (l.floors - 1) * FLOOR_H, H = TOP + 1, def = defOf(l);
    const lc = { l, r, style: l.style, TOP, H, near: true, dist: 0, def, P: { lit: .06 + r() * .22, curtain: .25 }, stack: r() < .4, seed01: (l.seed % 997) / 997 };
    lc.wall = [.7, .6, .45]; lc.trim = lc.wall; lc.stone = lc.wall; lc.balcCol = lc.wall; lc.frameCol = null; lc.shutP = 0; lc.woodCol = [.3, .18, .09];
    lc.shutCol = jit(pick(r, SHUTS), r, .05);
    try { def.setup?.(lc, r); } catch (e) { console.warn('style setup', l.style, e.message); lc.def = BASE.belle; BASE.belle.setup(lc, r); }
    return lc;
  }

  // ---- colliders: complete now
  const colliders = [], deckOf = l => heightOf(l) - .95;
  // dry run of the roof with nothing drawn: it reports its solid things through C.solid (same seeds, same layout)
  const noB = {}; for (const k of BKEYS) noB[k] = { quad() {}, quadN() {}, tri() {}, geo() {}, mesh() {} }; // one each: roof() compares buckets (pm === B.brick)
  const solids = l => {
    const I = { dish: new Inst(), tank: new Inst(), vent: new Inst() }, pc = {}; for (const k in geos) I[k] = new Inst(); for (const k of INSTANCED) pc[k] = new Inst();
    roof({ B: noB, I, pc, has, lib, signLights: [], stats: {}, balcony() {}, bake() {}, solid: (x0, x1, y0, y1, z0, z1) => colliders.push({ x0, x1, y0, y1, z0, z1 }) }, makeLc(l));
  };
  for (const l of LOTS) {
    const def = defOf(l), push = (x0, x1, z0, z1, y0, y1) => colliders.push({ x0, x1, y0, y1, z0, z1 });
    const top = typeof def.top === 'function' ? def.top(l) : def.top ?? (def.roof === false ? heightOf(l) : deckOf(l));
    if (def.colliders) { const own = def.colliders(l); colliders.push(...own);
      if (def.roof !== false) setKeepOut(l, own.filter(b => b.y1 > deckOf(l) + .3 && (b.x1 - b.x0) * (b.z1 - b.z0) < .8 * (l.x1 - l.x0) * (l.z1 - l.z0))); }
    if (def.roof !== false) solids(l); // stair hut, tanks and the clutter of the deck
    if (def.colliders) continue; // the style's boxes are the whole building
    if (l.pass) { const g = l.pass;
      if (g.axis === 'x') { push(l.x0, l.x1, l.z0 - .4, l.z0 + .6, 0, g.h); push(l.x0, l.x1, l.z1 - .6, l.z1 + .4, 0, g.h); } else { push(l.x0 - .4, l.x0 + .6, l.z0, l.z1, 0, g.h); push(l.x1 - .6, l.x1 + .4, l.z0, l.z1, 0, g.h); }
      push(l.x0, l.x1, l.z0, l.z1, g.h, top); continue; }
    push(l.x0, l.x1, l.z0, l.z1, 0, top);
  }

  // ---- chunks
  const map = new Map(), chunks = [], listeners = [], done = [];
  for (const l of LOTS) {
    const k = chunkKey((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2);
    let c = map.get(k);
    if (!c) { c = { x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1, lots: [], next: 0, items: [], farItems: [], balconies: [], built: false, wantNear: false, wantFar: false, nearOn: false, farOn: false }; map.set(k, c); chunks.push(c); }
    c.x0 = Math.min(c.x0, l.x0); c.x1 = Math.max(c.x1, l.x1); c.z0 = Math.min(c.z0, l.z0); c.z1 = Math.max(c.z1, l.z1); c.lots.push(l);
  }
  const west = chunks.filter(c => c.lots.some(l => l.area === 'west')); // seen from the east bank the painted skyline stands in for these
  const flip = (items, on) => { for (let i = 0; i < items.length; i++) items[i][0].setVisibleAt(items[i][1], on); };
  const apply = c => {
    const near = c.wantNear && c.built, far = !c.away && (c.wantFar || (c.wantNear && !c.built)); // until a chunk is built, its far version stands in
    if (near !== c.nearOn) { c.nearOn = near; flip(c.items, near); }
    if (far !== c.farOn) { c.farOn = far; flip(c.farItems, far); }
  };
  const proxy = (c, key, name) => { const o = new THREE.Object3D(); o.name = name; Object.defineProperty(o, 'visible', { get: () => c[key], set: v => { v = !!v; if (c[key] !== v) { c[key] = v; apply(c); } }, enumerable: true, configurable: true }); group.add(o); return o; };

  // far version of every lot, at once
  const K = new Far();
  for (const c of chunks) {
    for (const l of c.lots) {
      const lc = makeLc(l), def = lc.def, f = { win: 'grid', ...(def.far || {}), ...(lc.far || {}) }, mk = MK[f.mat || 'plaster'];
      K.begin(lc, mk); lc.far = f;
      if (l.style === 'redbrick' || l.style === 'brick') { f.frame = true; if (f.wall && f.wall[0] < .36 && f.wall[0] > f.wall[2] * 2) f.wall = f.wall.map((v, i) => v / mk[i] * .9); } // that style gives the brick's final colour
      K.lift = f.build ? 1.2 : 1; f.col = K.shade(f.wall || (f.mat === 'brick' && lc.brickFar) || lc.wall); lc.brickK = MK.brick;
      try { if (f.build) f.build(K, lc); else farBlock(K, lc); } catch (e) { console.warn('far', l.style, e.message); K.begin(lc, mk); farBlock(K, lc); }
      if (K.v) c.farItems.push(farPages.add(K.geometry()));
    }
    c.near = proxy(c, 'wantNear', 'near'); c.far = proxy(c, 'wantFar', 'far'); apply(c);
  }

  // ---- dishes and tanks: one instance each, round when the hero is close, light beyond
  const ROUND = 25, LOD_GEO = { dish: [packShared(makeDishGeo(false)), packShared(makeDishGeo(true))], tank: [packShared(makeTankGeo(false)), packShared(makeTankGeo(true))], vent: [packShared(makeVentGeo(false)), packShared(makeVentGeo(true))] };
  const lodRecs = [], lodPages = [], eye = { x: 1e9, y: 0, z: 0 }, LOD_MAX = 4096;
  const lodAdd = (kind, matrix, color, x, y, z) => {
    let P = lodPages[lodPages.length - 1];
    if (!P || P.n >= LOD_MAX) {
      const all = Object.values(LOD_GEO).flat(), m = new THREE.BatchedMesh(LOD_MAX, all.reduce((s, g) => s + g.attributes.position.count, 0), all.reduce((s, g) => s + g.index.count, 0), iMats.paintI);
      m.name = 'b_round'; m.castShadow = m.receiveShadow = true; m.sortObjects = false; m.frustumCulled = false; quiet(m, true);
      P = { m, n: 0, id: {} }; for (const k in LOD_GEO) P.id[k] = LOD_GEO[k].map(g => m.addGeometry(g)); lodPages.push(P); group.add(m);
    }
    const id = P.m.addInstance(P.id[kind][0]); P.n++; P.m.setMatrixAt(id, matrix); P.m.setColorAt(id, color); P.m.setVisibleAt(id, false);
    lodRecs.push({ m: P.m, id, g: P.id[kind], x, y, z, near: 0 });
    return [P.m, id];
  };
  // swap geometry only for the pieces whose distance crossed the line (no allocation)
  const lodTo = (x, y, z) => {
    if (Math.abs(x - eye.x) + Math.abs(y - eye.y) + Math.abs(z - eye.z) < 1.5) return;
    eye.x = x; eye.y = y; eye.z = z;
    for (let i = 0; i < lodRecs.length; i++) { const r = lodRecs[i], dx = r.x - x, dy = r.y - y, dz = r.z - z, R = r.near ? ROUND + 4 : ROUND, near = dx * dx + dy * dy + dz * dz < R * R ? 1 : 0; if (near !== r.near) { r.near = near; r.m.setGeometryIdAt(r.id, r.g[near]); } }
  };

  // ---- building the near version, a small step at a time
  const signLights = [], stats = { windowsLit: 0, lots: 0, maxStepMs: 0, buildMs: 0, loadMs: 0, tris: 0, instances: 0 };
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), tint = new THREE.Color();
  function* lotSteps(c, l) {
    const lc = makeLc(l), def = lc.def, r = lc.r;
    const Bk = {}; for (const k of BKEYS) { Bk[k] = new Bucket(S[k]); Bk[k].uo = r() * 9; Bk[k].vo = r() * 9; }
    const I = { dish: new Inst(), tank: new Inst(), vent: new Inst() }; for (const k in geos) I[k] = new Inst();
    const pc = {}; for (const k of INSTANCED) pc[k] = new Inst();
    const C = { B: Bk, I, signLights, stats, has, pc, lib,
      balcony: b => c.balconies.push(b),
      bake(key, pos, ry) { const p = lib[key]; if (!p) return; const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1)); for (const part of p.parts) { const [b, col] = BAKE[part.mat] || BAKE.paint; C.B[b].mesh(part.geo, m, col); } } };
    for (let idx = 0; idx < l.faces.length; idx++) {
      try { def.facade?.(C, lc, makeFrame(l, l.faces[idx]), idx); } catch (err) { console.warn('style facade', l.style, err.message); }
      yield 'facade';
    }
    if (def.side !== false) sideWalls(C, lc);
    if (def.roof !== false) { yield 'side'; lc.plan = roofPlan(l); roof(C, lc); yield 'roof'; }
    try { const more = def.extras?.(C, lc); if (more?.next) yield* more; } catch (err) { console.warn('style extras', l.style, err.message); }
    yield 'extras';
    // balconies from instances
    for (const [list, wd, D, top] of [[I.balcStone, 1.8, .95, .16], [I.balcStone2, 3.1, .95, .16], [I.balcIron, 1.5, .45, .06], [pc.balc18Lo, 1.8, .95, .16], [pc.balc18, 1.8, .95, .16], [pc.balc31Lo, 3.1, .95, .16], [pc.balc31, 3.1, .95, .16], [pc.balcIronLo, 1.5, .45, .06], [pc.balcIron, 1.5, .45, .06]])
      for (const a of list.a) c.balconies.push({ x: a[0], y: a[1], z: a[2], nx: Math.round(Math.sin(a[3])), nz: Math.round(Math.cos(a[3])), wd: wd * a[4], D, top });
    // one geometry per material for this lot
    let since = 0;
    for (const key in mats) {
      const B = Bk[key]; let nv = B ? B.v : 0, ni = B ? B.i.length : 0;
      for (const k in BAKED) if (BAKED[k] === key && I[k].a.length) { const [a, b] = vertsOf(geos[k]); nv += a * I[k].a.length; ni += b * I[k].a.length; }
      if (!nv) continue;
      if (since + nv > 9000 && since) { yield; since = 0; }
      const P = new Pack(nv, ni); if (B?.v) P.bucket(B);
      for (const k in BAKED) if (BAKED[k] === key) for (const a of I[k].a) P.inst(geos[k], a);
      c.items.push(pages[key].add(P.geometry(true))); stats.tris += ni / 3; since += nv;
    }
    yield;
    const place = a => { e.set(0, a[3], a[8], 'YXZ'); mtx.compose(v1.set(a[0], a[1], a[2]), q.setFromEuler(e), v2.set(a[4], a[5], a[6])); };
    const col = a => a[7] ? tint.setRGB(a[7][0], a[7][1], a[7][2], THREE.LinearSRGBColorSpace) : tint.setRGB(1, 1, 1);
    for (const k in SHARED) for (const a of I[k].a) { place(a); c.items.push(ipages[SHARED[k]].addShared(shared[k], mtx, col(a))); stats.instances++; }
    for (const k in LOD_GEO) for (const a of I[k].a) { place(a); c.items.push(lodAdd(k, mtx, col(a), a[0], a[1], a[2])); stats.instances++; stats.tris += LOD_GEO[k][0].index.count / 3; }
    for (const k of INSTANCED) { const p = lib[k]; if (!p) continue;
      for (const a of pc[k].a) { place(a);
        for (const part of p.parts) { const tinted = !!tintMat[part.mat] || (part.mat === 'paint' && ['ac', 'acLo'].includes(k));
          c.items.push(ipages[tintMat[part.mat] || flatMat[part.mat] || 'paintI'].addShared(sharedPart.get(part), mtx, tinted ? col(a) : tint.setRGB(1, 1, 1))); stats.instances++; stats.tris += sharedPart.get(part).index.count / 3; } }
    }
    stats.lots++;
  }
  // new instances start hidden; show them if their chunk already shows the near version
  const finish = c => { c.built = true; c.nearOn = false; apply(c); done.push(c); for (const cb of listeners) cb({ balconies: c.balconies });
    if (done.length === chunks.length) for (const p of [...Object.values(pages), ...Object.values(ipages), farPages]) p.seal(); }; // nothing more to add: free the CPU arrays
  let cur = null, curC = null;
  const dist = (c, x, z) => Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1));
  const nextChunk = (x, z, max = 1e9) => { let best = null, bd = max; for (let i = 0; i < chunks.length; i++) { const c = chunks[i]; if (c.built) continue; const d = dist(c, x, z) + Math.hypot((c.x0 + c.x1) / 2 - x, (c.z0 + c.z1) / 2 - z) * .01; if (d < bd) { bd = d; best = c; } } return best; };
  const step = (x, z, max) => {
    if (!cur) { curC = nextChunk(x, z, max); if (!curC) return false; cur = lotSteps(curC, curC.lots[curC.next++]); }
    const t = performance.now(), res = cur.next(), d = performance.now() - t; stats.buildMs += d; if (d > stats.maxStepMs) stats.maxStepMs = d; if (d > 7) (stats.slow ||= []).push(curC.lots[curC.next - 1].style + ':' + (res.value || 'pack') + ':' + d.toFixed(1));
    if (res.done) { cur = null; if (curC.next >= curC.lots.length) finish(curC); }
    return true;
  };
  while (step(start.x, start.z, 110)); // what surrounds the start is there before the first frame
  // build the rest now too, so play has no building, page growth or first uploads; a slow machine leaves some to work()
  while (performance.now() - t0 < 1850 && step(start.x, start.z));
  stats.builtAtLoad = done.length;
  lodTo(start.x, 2, start.z);
  stats.loadMs = performance.now() - t0;
  const work = (ms, x, z) => { const t = performance.now(); do { if (!step(x, z)) return false; } while (performance.now() - t < ms); return !!cur || chunks.some(c => !c.built); };

  Object.defineProperties(stats, { pages: { enumerable: true, get: () => [...Object.values(pages), ...Object.values(ipages), farPages].filter(p => p.list.length).map(p => p.name + ':' + p.list.length + ':' + Math.round(p.list.reduce((s, q) => s + q.v, 0) / 1000) + 'k/' + Math.round(p.list.reduce((s, q) => s + q.maxV, 0) / 1000) + 'k').join(' ') }, drawCalls: { enumerable: true, get: () => { let n = 0; group.traverse(o => { if (o.isBatchedMesh) n++; }); return n; } }, built: { enumerable: true, get: () => done.length + '/' + chunks.length },
    memoryMB: { enumerable: true, get: () => { let n = 0; group.traverse(o => { if (o.isBatchedMesh) { for (const a of Object.values(o.geometry.attributes)) n += a.array.byteLength; n += o.geometry.index?.array.byteLength || 0; } }); return Math.round(n / 1048576); } } });
  return { group, colliders, chunks, signLights, stats, meshes: [], work, round: lodRecs,
    onBuilt(cb) { listeners.push(cb); for (const c of done) cb({ balconies: c.balconies }); },
    update(dt, time, hero) { if (hero) { const away = hero.x > -200; if (away !== west.away) { west.away = away; for (const c of west) { c.away = away; apply(c); } } } if (hero) lodTo(hero.x, (hero.base || 0) + (hero.y || 0) + 1, hero.z); } };
}
