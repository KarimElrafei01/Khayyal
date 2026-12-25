// BUILDINGS module: every lot of plan.js becomes a real Cairo facade (belle epoque, modern slab, brick infill, old stone, mosque, gate).
// Merged geometry per material (static), InstancedMesh for windows, shutters, balconies, AC units, dishes, clothes, goods.
import * as THREE from 'three';
import { LOTS, SHOP_H, FLOOR_H, heightOf } from './plan.js';
import { Bucket, Inst, makeFrame, box, wbox, put, col, mul, mixc, jit, pick, clamp, lerp } from './buildings-core.js';
import { ashlar, shutterTex, woodTex, louvreTex, awningTex, streakTex, sootTex, glowTex, signAtlas, goodsAtlas, rngOf, SHOPS } from './buildings-tex.js';
import { wear, glass as glassPatch, sign as signPatch } from './buildings-mat.js';
import { belleFacade, modernFacade, brickFacade, oldFacade, BELLE_WALLS, MODERN_WALLS, OLD_WALLS } from './buildings-facade.js';
import { loadPiece } from './buildings-models.js';
import { makeCloth, makeSheet, makeShirt, makeTrousers, makePlant } from './buildings-soft.js';
import { sideWalls, roof, mosqueFacade, mosqueExtras, gateFacade } from './buildings-special.js';

const F0 = { P: (u, v, d) => [u, v, d], N: [0, 0, 1], Tn: [1, 0, 0], ry: 0 };
const TEX = new URL('./tex/', import.meta.url).href;

function loadSet(loader, name, anis) {
  const get = (suffix, srgb) => new Promise((res, rej) => loader.load(TEX + name + '_' + suffix + '.jpg', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis; if (srgb) t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, rej));
  return Promise.all([get('color', true), get('normal', false), get('rough', false)]).then(([map, normal, rough]) => ({ map, normal, rough }));
}
function meanLum(img) { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722) / 255; return s / 256; }
const toLin = v => Math.pow(v, 2.2);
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
  box(B, F0, -W / 2, W / 2, 0, H, 0, D, [1, 1, 1], 'fltr');
  const disc = new THREE.CircleGeometry(.215, 12); B.geo(disc, new THREE.Matrix4().makeTranslation(gx, gz, D + .004), dk);
  const ring = new THREE.RingGeometry(.13, .15, 12, 1); B.geo(ring, new THREE.Matrix4().makeTranslation(gx, gz, D + .012), [.3, .3, .28]);
  
  for (let k = 0; k < 4; k++) box(B, F0, .24, .36, .12 + k * .1, .135 + k * .1, D, D + .018, dk, 'f');
  box(B, F0, -W / 2 - .12, -W / 2, .1, .13, .1, .13, dk, 'ftb'); box(B, F0, -W / 2 - .12, -W / 2 - .09, .1, .13, 0, .13, dk, 'fl');
  box(B, F0, -W / 2 + .05, -W / 2 + .09, -.3, 0, -.03, 0, dk, 'f'); box(B, F0, W / 2 - .09, W / 2 - .05, -.3, 0, -.03, 0, dk, 'f');
});
const makeDish = () => { const B = new Bucket(1); const g = new THREE.SphereGeometry(.4, 10, 3, 0, Math.PI * 2, 0, .8); g.rotateX(-Math.PI / 2); g.translate(0, .0, .23); g.userData.uvs = 1; B.geo(g, new THREE.Matrix4(), [.85, .85, .82]);
  box(B, F0, -.015, .015, -.3, .0, 0, .05, [.3, .3, .3], 'fr'); box(B, F0, -.01, .01, -.01, .01, .0, .5, [.25, .25, .25], 'fltrb'); box(B, F0, -.03, .03, -.03, .03, .5, .56, [.15, .15, .15], 'fltrb'); const o = B.build(); o.userData.tris = B.tris; return o; };
const makeTank = () => { const g = new THREE.CylinderGeometry(.5, .48, 1, 12); g.userData.tris = 48; return g; };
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

// ------------------------------------------------------------------ module
export async function makeBuildings(scene, opts = {}) {
  const t0 = performance.now(), group = new THREE.Group(); group.name = 'buildings';
  const loader = new THREE.TextureLoader(), anis = 8;
  const [plaster, plasterOld, concrete, brick, iron] = await Promise.all(['plaster', 'plasterold', 'concrete', 'brick', 'iron'].map(n => loadSet(loader, n, anis)));
  void plasterOld; void iron;
  const sootT = sootTex(), stoneT = ashlar(), shut = shutterTex(), wood = woodTex(), lou = louvreTex(), awn = awningTex(), streak = streakTex(), glowT = glowTex(), atlas = signAtlas(), goodsT = goodsAtlas();
  for (const t of [stoneT.map, stoneT.normal, stoneT.rough, shut.map, shut.normal, wood.map, wood.normal]) t.anisotropy = anis;
  levelTex(plaster.map, .82, .7); levelTex(concrete.map, .92, .62); const kPl = 1, kCo = 1; void meanLum;

  // ---- static materials
  const mats = {
    plaster: new THREE.MeshStandardMaterial({ map: plaster.map, normalMap: plaster.normal, roughnessMap: plaster.rough, vertexColors: true, color: new THREE.Color().setScalar(kPl), roughness: 1, normalScale: new THREE.Vector2(1, 1) }),
    concrete: new THREE.MeshStandardMaterial({ map: concrete.map, normalMap: concrete.normal, roughnessMap: concrete.rough, vertexColors: true, color: new THREE.Color().setScalar(kCo), roughness: 1 }),
    brick: new THREE.MeshStandardMaterial({ map: brick.map, normalMap: brick.normal, roughnessMap: brick.rough, vertexColors: true, color: new THREE.Color().setScalar(1.0), roughness: 1, normalScale: new THREE.Vector2(1.2, 1.2) }),
    stone: new THREE.MeshStandardMaterial({ map: stoneT.map, normalMap: stoneT.normal, roughnessMap: stoneT.rough, vertexColors: true, roughness: 1, normalScale: new THREE.Vector2(1.1, 1.1) }),
    wood: new THREE.MeshStandardMaterial({ map: wood.map, normalMap: wood.normal, vertexColors: true, roughness: .72 }),
    metal: new THREE.MeshStandardMaterial({ map: shut.map, normalMap: shut.normal, vertexColors: true, roughness: .5, metalness: .55 }),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 }),
    glow: new THREE.MeshBasicMaterial({ map: glowT, vertexColors: true }),
    goods: new THREE.MeshBasicMaterial({ map: goodsT, vertexColors: true, alphaTest: .45, side: THREE.DoubleSide }),
    sign: new THREE.MeshStandardMaterial({ map: atlas, emissiveMap: atlas, emissive: 0xffffff, emissiveIntensity: .55, vertexColors: true, roughness: .55 }),
    awning: new THREE.MeshStandardMaterial({ map: awn, vertexColors: true, roughness: .9, side: THREE.DoubleSide }),
    sglass: new THREE.MeshStandardMaterial({ color: 0xb8cdd2, roughness: .06, metalness: .0, transparent: true, opacity: .2, depthWrite: false, envMapIntensity: 1.4 }),
    soot: new THREE.MeshBasicMaterial({ map: sootT, vertexColors: true, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    decal: new THREE.MeshBasicMaterial({ map: streak, vertexColors: true, transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  };
  wear(mats.plaster, { under: .35, patch: .3, crack: 1, edge: 1, edgeCol: [.7, .64, .54], desat: .3, soot: .45, patchRate: .12 }); wear(mats.concrete, { under: .4, crack: .7, edge: 1, edgeCol: [.62, .6, .55], desat: .15, soot: .4, patchRate: .1 });
  wear(mats.brick, { edge: .8, edgeCol: [.58, .52, .45], soot: .7, patchRate: .06 }); wear(mats.stone, { edge: .7, edgeCol: [.62, .56, .47], soot: .8, crack: .35, patchRate: .05 });
  wear(mats.wood, { fade: .6, peel: .4, soot: .6, dust: .6 }); wear(mats.metal, { rust: .3, soot: .6, dust: .8, patchRate: 0 }); wear(mats.paint, { soot: .7, fade: .4, peel: .25, rust: .2, patchRate: 0 }); signPatch(mats.sign, 1);
  mats.sign.map.anisotropy = anis;
  for (const k of ['plaster', 'concrete', 'brick', 'stone']) mats[k].envMapIntensity = 1.0;
  const S = { plaster: 3, concrete: 3, brick: 2.2, stone: 3.2, wood: 1.2, metal: .56, paint: 2, glow: 1, goods: 1, sign: 1, awning: 1, sglass: 1, decal: 1, soot: 1 };
  const Bk = {}; for (const k of Object.keys(mats)) Bk[k] = new Bucket(S[k]);

  // ---- instance lists
  const I = { glass: new Inst(), shutHi: new Inst(), shutLo: new Inst(), balcStone: new Inst(), balcStone2: new Inst(), balcIron: new Inst(), ac: new Inst(), dish: new Inst(), cloth: new Inst(), shirt: new Inst(), trou: new Inst(), sheet: new Inst(), plant: new Inst(), tank: new Inst(), gbox: new Inst(), gsph: new Inst() };
  // ---- Sculta pieces (GLB). Missing files fall back to the code geometry.
  const PIECE = { balc18Lo: 'balcony-stone-18-lo', balc31Lo: 'balcony-stone-31-lo', balcIronLo: 'balcony-iron-lo', shutterLo: 'shutter-lo', surroundLo: 'surround-lo', acLo: 'ac-lo', dishLo: 'dish-lo', tankLo: 'tank-lo', balc18: 'balcony-stone-18', balc31: 'balcony-stone-31', balcIron: 'balcony-iron', shutter: 'shutter', surround: 'surround', ac: 'ac', dish: 'dish', tank: 'tank', door: 'door', mashrabiya: 'mashrabiya', portal: 'mosque-portal', dome: 'dome', minaret: 'minaret', gate: 'gate-arch' };
  const INSTANCED = ['balc18Lo', 'balc31Lo', 'balcIronLo', 'shutterLo', 'surroundLo', 'acLo', 'dishLo', 'tankLo', 'balc18', 'balc31', 'balcIron', 'shutter', 'surround', 'ac', 'dish', 'tank', 'door', 'mashrabiya'];
  const lib = {}, has = {}, pc = {};
  await Promise.all(Object.entries(PIECE).map(async ([k, n]) => { if (opts.noModels) return; const p = await loadPiece(n); if (p) { lib[k] = p; has[k] = true; } }));
  for (const tk of ['tank', 'tankLo']) if (lib[tk]) for (const p of lib[tk].parts) p.geo.translate(0, .5, 0);
  for (const k of INSTANCED) pc[k] = new Inst();
  const BAKE = { stone: ['stone', [.92, .87, .76]], stone_red: ['stone', [.62, .36, .29]], plaster: ['plaster', [.95, .9, .8]], wood: ['wood', [.62, .42, .26]], iron: ['paint', [.07, .066, .06]], paint: ['paint', [.035, .032, .028]], gold: ['paint', [.7, .5, .2]] };
  const C = { B: Bk, I, signLights: [], stats: { windowsLit: 0 }, has, pc, lib,
    bake(key, pos, ry) { const p = lib[key]; if (!p) return; const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1)); for (const part of p.parts) { const [b, c] = BAKE[part.mat] || BAKE.paint; Bk[b].mesh(part.geo, m, c); } } };

  // ---- build every lot
  const colliders = [], seed0 = opts.test ? 0 : 0;
  const statsLot = [];
  for (const l of LOTS) {
    const r = rngOf(l.seed * 7 + 13 + seed0), TOP = SHOP_H + (l.floors - 1) * FLOOR_H, H = TOP + 1;
    const lc = { l, r, style: l.style, TOP, H, near: true, dist: Math.hypot((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2), P: { lit: .06 + r() * .22, curtain: .25 }, stack: r() < .4 };
    for (const k of ['plaster', 'concrete', 'brick', 'stone', 'wood', 'metal', 'paint']) { Bk[k].uo = r() * 9; Bk[k].vo = r() * 9; }
    if (l.style === 'belle') { lc.wall = jit(pick(r, BELLE_WALLS), r, .05); lc.trim = r() < .5 ? mul(lc.wall, 1.12) : mul(col('#e8dfc6'), .96 + r() * .08); lc.stone = jit(col('#e3d8bb'), r, .05); lc.frameCol = pick(r, [[.85, .83, .78], [.35, .22, .12], [.2, .35, .22], [.9, .9, .88]]); lc.shutP = .55 + r() * .35; lc.balcCol = mul(jit(mixc(lc.wall, [.8, .76, .68], .5), r, .05), .88); }
    else if (l.style === 'modern') { lc.wall = jit(pick(r, MODERN_WALLS), r, .05); lc.trim = lc.wall; lc.stone = jit(col('#a8a496'), r, .05); lc.shutP = .08; lc.balcCol = lc.wall; lc.frameCol = [.6, .6, .58]; lc.P.curtain = .35; }
    else if (l.style === 'brick') { lc.wall = col('#c8b8a0'); lc.trim = lc.wall; lc.stone = [.5, .5, .5]; lc.shutP = 0; lc.balcCol = lc.wall; lc.frameCol = null; lc.P.lit = .05 + r() * .12; }
    else if (l.style === 'old') { lc.wall = jit(pick(r, OLD_WALLS), r, .04); lc.trim = lc.wall; lc.stone = lc.wall; lc.shutP = .35; lc.woodCol = jit(pick(r, [[.34, .2, .1], [.28, .18, .1], [.4, .24, .12]]), r, .06); lc.frameCol = [.25, .15, .08]; lc.balcCol = lc.wall; }
    else { lc.wall = col('#e0cf9f'); lc.trim = lc.wall; lc.stone = lc.wall; lc.shutP = 0; lc.balcCol = lc.wall; lc.frameCol = null; }
    lc.shutCol = jit(pick(r, [col('#34573a'), col('#3f6a41'), col('#2c4a3a'), col('#5b3a22'), col('#6a4426'), col('#4d3220'), col('#7a5a38')]), r, .05);
    const faces = l.faces;
    faces.forEach((face, idx) => {
      const F = makeFrame(l, face);
      if (l.style === 'belle') belleFacade(C, lc, F); else if (l.style === 'modern') modernFacade(C, lc, F); else if (l.style === 'brick') brickFacade(C, lc, F);
      else if (l.style === 'old') { if (l.gate) gateFacade(C, lc, F); else oldFacade(C, lc, F); } else if (l.style === 'mosque') mosqueFacade(C, lc, F, idx === 0 ? 0 : 1);
    });
    sideWalls(C, lc); roof(C, lc); if (l.style === 'mosque') mosqueExtras(C, lc);
    // collider: one box per lot, full height (incl. roof clutter; landmark heights for the mosque)
    colliders.push({ x0: l.x0, x1: l.x1, y0: 0, y1: l.style === 'mosque' ? 21 : H + 2.5, z0: l.z0, z1: l.z1 });
    statsLot.push(l.id);
  }

  // ---- finish: meshes
  const meshes = [];
  const addMesh = (name, bucket, mat, cast, recv = true, order = 0) => { if (!bucket.v) return; const m = new THREE.Mesh(bucket.build(), mat); m.name = name; m.castShadow = cast; m.receiveShadow = recv; m.renderOrder = order; group.add(m); meshes.push(m); };
  for (const k of ['plaster', 'concrete', 'brick', 'stone']) addMesh(k, Bk[k], mats[k], true);
  addMesh('wood', Bk.wood, mats.wood, false); addMesh('metal', Bk.metal, mats.metal, false); addMesh('paint', Bk.paint, mats.paint, false); addMesh('glow', Bk.glow, mats.glow, false, false); addMesh('goods', Bk.goods, mats.goods, false, false); addMesh('sign', Bk.sign, mats.sign, false); addMesh('awning', Bk.awning, mats.awning, false);
  addMesh('sglass', Bk.sglass, mats.sglass, false, false, 2); addMesh('decal', Bk.decal, mats.decal, false, false, 1); addMesh('soot', Bk.soot, mats.soot, false, false, 1);

  const iMats = {
    glass: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .1, metalness: .15, envMapIntensity: 1.3 }),
    shutHi: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, map: wood.map }),
    shutLo: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, map: lou.map, normalMap: lou.normal }),
    stone: new THREE.MeshStandardMaterial({ map: stoneT.map, normalMap: stoneT.normal, roughnessMap: stoneT.rough, roughness: 1, color: 0xffffff }),
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .5 }),
    ac: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .1 }),
    dish: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .3, side: THREE.DoubleSide }),
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }),
    plant: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }),
    tank: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .4, metalness: .0 }),
    gbox: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    plasterI: new THREE.MeshStandardMaterial({ map: plaster.map, normalMap: plaster.normal, roughnessMap: plaster.rough, color: new THREE.Color().setScalar(kPl), roughness: 1 }),
    woodI: new THREE.MeshStandardMaterial({ map: wood.map, normalMap: wood.normal, roughness: .7 }),
    ironG: new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: .5, metalness: .6 }),
    paintI: new THREE.MeshStandardMaterial({ roughness: .6, metalness: .1 }), gold: new THREE.MeshStandardMaterial({ color: 0xb08a35, roughness: .35, metalness: .9 }),
  };
  glassPatch(iMats.glass, 1.9); wear(iMats.shutHi, { fade: .9, peel: .5, soot: .6, dust: .8, patchRate: 0 }); wear(iMats.shutLo, { fade: .9, peel: .5, soot: .6, patchRate: 0 }); wear(iMats.stone, { under: .7, soot: 1.1, edge: .5, edgeCol: [.6, .54, .45], dust: 1, patchRate: 0 }); wear(iMats.iron, { rust: .9, soot: .5, patchRate: 0 }); wear(iMats.ironG, { rust: .6, soot: .5, patchRate: 0 }); wear(iMats.plasterI, { crack: .8, edge: .6, edgeCol: [.6, .54, .45], desat: .42, soot: 1, patchRate: 0 }); wear(iMats.woodI, { fade: .8, peel: .5, soot: .6, patchRate: 0 }); wear(iMats.paintI, { rust: .3, soot: .7, dust: .8, patchRate: 0 }); wear(iMats.ac, { rust: .25, soot: .8, dust: .8, fade: .3, patchRate: 0 });
  const geos = { glass: new THREE.PlaneGeometry(1, 1), shutHi: makeLeaf(true), shutLo: makeLeaf(false), balcStone: makeStoneBalcony(1.8), balcStone2: makeStoneBalcony(3.1), balcIron: makeIronBalcony(), ac: makeAC(), dish: makeDish(), cloth: makeCloth(), shirt: makeShirt(), trou: makeTrousers(), sheet: makeSheet(), plant: makePlant(), tank: makeTank(), gbox: new THREE.BoxGeometry(1, 1, 1), gsph: new THREE.IcosahedronGeometry(.5, 0) };
  geos.glass.userData.tris = 2; geos.gbox.userData.tris = 12; geos.gsph.userData.tris = 20;
  const spec = [['glass', 'glass', false], ['shutHi', 'shutHi', true], ['shutLo', 'shutLo', false], ['balcStone', 'stone', true], ['balcStone2', 'stone', true], ['balcIron', 'iron', false], ['ac', 'ac', false], ['dish', 'dish', false], ['cloth', 'cloth', false], ['shirt', 'cloth', false], ['trou', 'cloth', false], ['sheet', 'cloth', false], ['plant', 'plant', false], ['tank', 'tank', false], ['gbox', 'gbox', false], ['gsph', 'gbox', false]];
  let instTris = 0, instCount = 0;
  for (const [k, mk, cast] of spec) { const m = I[k].mesh(geos[k], iMats[mk], cast); if (!m) continue; m.name = 'i_' + k; group.add(m); meshes.push(m); instTris += geos[k].userData.tris * I[k].a.length; instCount += I[k].a.length; }
  const tintMat = { stone: iMats.stone, plaster: iMats.plasterI, wood: iMats.woodI }, flatMat = { iron: iMats.ironG, paint: iMats.paintI, gold: iMats.gold };
  for (const k of INSTANCED) { const p = lib[k], list = pc[k]; if (!p || !list.a.length) continue; const white = new Inst(); white.a = list.a.map(a => { const b = a.slice(); b[7] = null; return b; });
    for (const part of p.parts) { const tinted = !!tintMat[part.mat] || (part.mat === 'paint' && ['ac', 'dish', 'tank', 'acLo', 'dishLo', 'tankLo'].includes(k)), m = (tinted ? list : white).mesh(part.geo, tintMat[part.mat] || flatMat[part.mat] || iMats.paintI, k.startsWith('balc') || k.startsWith('shutter') || k === 'mashrabiya'); if (!m) continue; m.name = 'p_' + k + '_' + part.mat; group.add(m); meshes.push(m); instTris += part.geo.userData.tris * list.a.length; instCount += list.a.length; } }
  const pieceStats = {}; for (const k of INSTANCED) if (lib[k]) pieceStats[k] = { n: pc[k].a.length, tris: lib[k].tris, total: lib[k].tris * pc[k].a.length };
  // goods boxes use instanceColor as an unlit shop-lit colour: scale up slightly so they read as lit
  scene.add(group);
  let tris = instTris; for (const k of Object.keys(Bk)) tris += Bk[k].tris;
  const bucketTris = {}; for (const k of Object.keys(Bk)) bucketTris[k] = Bk[k].tris; const instBreak = {}; for (const [k] of spec) instBreak[k] = [I[k].a.length, geos[k].userData.tris * I[k].a.length];
  const stats = { bucketTris, instBreak, pieceStats, buildMs: performance.now() - t0, triangles: tris, instances: instCount, drawCalls: meshes.length, signLights: 0, windows: I.glass.a.length, balconies: I.balcStone.a.length + I.balcStone2.a.length + I.balcIron.a.length, shopSigns: SHOPS.length };
  // brightest shopfronts for the integrator
  const sl = C.signLights.sort((a, b) => b.w - a.w).filter((s, i, arr) => arr.findIndex(t => Math.hypot(t.x - s.x, t.z - s.z) < 7) === i).slice(0, 24).map(s => ({ x: s.x, y: s.y, z: s.z, color: new THREE.Color(s.color).getHex() }));
  stats.signLights = sl.length;
  return { group, colliders, signLights: sl, update(dt, time, hero) {}, stats, meshes };
}
