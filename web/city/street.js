// STREET module: ground, kerbs, street furniture, trees, overhead wires, cafes, kiosks, carts, alley market, scooters.
// makeStreet(scene, opts) -> { group, colliders, update(dt, time, hero), stats, lampPositions, seats, spots, signal() }
import * as THREE from 'three';
import { MAIN, CROSS, ALLEY, KERB, ground } from './plan.js';
import { buildGroundGeometry, makeGroundMaterial } from './street-ground.js';
import { Mesher, lcg, colBox } from './street-util.js';
import { makeMaterials, makeSignAtlas, makeClothAtlas, makeLeafAtlas, makeHaloTexture, U } from './street-mat.js';
import { loadModels, MODELS } from './street-models.js';
import * as P from './street-props.js';
import * as L from './street-life.js';
import * as A from './street-alley.js';
import { ficusTemplate, palmTemplate, instanceTree } from './street-trees.js';

const TEX = new URL('./tex/', import.meta.url).href;
async function loadTex(name, o = {}) {
  const l = new THREE.TextureLoader(), go = (f, srgb) => l.loadAsync(TEX + f).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const r = { c: await go(name + '_color.jpg', true) }; if (o.n !== false) r.n = await go(name + '_normal.jpg', false); if (o.r) r.r = await go(name + '_rough.jpg', false); return r;
}
const KB = KERB, PI = Math.PI;
const rgb = (r, g, b) => (r << 16) | (g << 8) | b;

// pavement strips: local frame origin on the kerb line, +z towards the road. u = distance from the kerb.
const STRIPS = {
  E: { w: (a, u) => [6 + u, a], yaw: -PI / 2, depth: 3.5, sg: 1 }, W: { w: (a, u) => [-(6 + u), a], yaw: PI / 2, depth: 3.5, sg: -1 },
  N: { w: (a, u) => [a, 39 - u], yaw: 0, depth: 3, sg: 1 }, S: { w: (a, u) => [a, 47 + u], yaw: PI, depth: 3, sg: -1 },
};
const valid = (s, a0, a1) => (s === 'E' || s === 'W') ? (a1 <= 35.5 && a0 >= -148) || (a0 >= 50.5 && a1 <= 148) : (a0 >= 6.3 && a1 <= 93) || (a1 <= -6.3 && a0 >= -93);

export async function makeStreet(scene, opts = {}) {
  const T0 = performance.now();
  const group = new THREE.Group(); group.name = 'street'; scene.add(group);
  const colliders = [], lampPositions = [], seats = [], spots = [];
  const [asphalt, asphalt2, pavers, cobble, concrete] = await Promise.all([loadTex('asphalt', { r: true }), loadTex('asphalt2', { n: false }), loadTex('pavers'), loadTex('cobble', { n: false }), loadTex('concrete')]);
  const gm = makeGroundMaterial({ asphalt, asphalt2, pavers, cobble, concrete }, { baseline: opts.baseline });
  const ground_ = new THREE.Mesh(buildGroundGeometry(), gm); ground_.receiveShadow = true; ground_.name = 'street-ground'; group.add(ground_);
  if (opts.baseline) return { group, colliders, update() {}, setSignal() {}, stats: { baseline: true }, lampPositions, seats, spots, signal: () => ({}) };

  await loadModels();
  const sign = makeSignAtlas(), cloth = makeClothAtlas(), leaf = makeLeafAtlas();
  Object.assign(P.SIGN_UV, sign.uv); Object.assign(L.CLOTH_UV, cloth.uv);
  const mats = makeMaterials({ sign, cloth, leaf });
  const r = lcg(opts.seed ?? 20240611), M = new Mesher(); M.cc = 12345;

  // ---------- helpers
  const occ = { E: [], W: [], N: [], S: [] };
  const free = (s, a0, a1, u0, u1) => valid(s, a0, a1) && !occ[s].some(o => a0 < o[1] && a1 > o[0] && u0 < o[3] && u1 > o[2]);
  const take = (s, a0, a1, u0, u1) => occ[s].push([a0, a1, u0, u1]);
  const loc = (s, a, lx, lz) => { const [ox, oz] = STRIPS[s].w(a, 0), Y = STRIPS[s].yaw, c = Math.cos(Y), sn = Math.sin(Y); return [ox + lx * c + lz * sn, oz - lx * sn + lz * c]; };
  const putAt = (s, a, fn, extra = 0) => { const [x, z] = STRIPS[s].w(a, 0); M.at(x, KB, z, STRIPS[s].yaw + extra, fn); };
  const ar = (s, a, lx0, lx1) => { const p = a + STRIPS[s].sg * lx0, q = a + STRIPS[s].sg * lx1; return [Math.min(p, q), Math.max(p, q)]; };
  const rsv = (s, a, lx0, lx1, u0, u1) => { const [p, q] = ar(s, a, lx0, lx1); take(s, p, q, u0, u1); };
  const colW = (x, z, sx, sz, h, y0 = KB) => colliders.push(colBox(x, z, sx, sz, y0, y0 + h));
  const colL = (s, a, lx, lz, sx, sz, h) => { const [x, z] = loc(s, a, lx, lz); colliders.push(colBox(x, z, sx, sz, KB, KB + h, STRIPS[s].yaw)); };
  const seatW = (s, a, q, bench) => { const [x, z] = loc(s, a, q.x, q.z); seats.push({ x, y: KB + (bench ? .44 : .46), z, yaw: STRIPS[s].yaw + q.yaw, bench: !!bench }); };
  const spotW = (s, a, lx, lz, ly, kind) => { const [x, z] = loc(s, a, lx, lz); spots.push({ x, z, yaw: STRIPS[s].yaw + ly, kind }); };
  const pit = (s, a, u) => { // tree pit: stone kerb and bare earth
    putAt(s, a, () => { const z = -u; for (const [x, zz, sx, sz] of [[-.5, z, .07, 1], [.5, z, .07, 1], [0, z - .5, 1, .07], [0, z + .5, 1, .07]]) M.box('vc', x, .05, zz, sx, .1, sz, rgb(140, 134, 122), 0); M.box('vc', 0, .04, z, .93, .06, .93, rgb(70, 54, 40)); for (let k = 0; k < 6; k++) M.box('vc', (r() - .5) * .7, .075, z + (r() - .5) * .7, .08, .02, .06, pick([0x9a9a8c, 0x6f6a58, 0x7d6f52]), r() * 3); });
  };
  const pick = a => a[(r() * a.length) | 0];

  // ---------- junction: traffic signals, 4 corners
  const discs = [];
  for (const [x, z, yaw, grp] of [[-6.55, 33.2, PI, 'main'], [6.55, 52.4, 0, 'main'], [-13.8, 47.5, -PI / 2, 'cross'], [13.8, 38.5, PI / 2, 'cross']]) { M.at(x, KB, z, yaw, () => P.signal(M, discs, grp)); colW(x, z, .3, .3, 3.5); }
  take('W', 32.3, 34.3, 0, 1.2); take('E', 51.4, 53.4, 0, 1.2); take('S', -14.8, -12.8, 0, 1.2); take('N', 12.8, 14.8, 0, 1.2);

  // ---------- kiosks (window faces along the street so customers queue on the kerb side, never across the walk)
  for (const [s, a0, v] of [['E', -18, 0], ['W', -58, 1], ['E', 72, 1]]) {
    const x = s === 'E' ? 6.9 : -6.9, yaw = s === 'E' ? 0 : PI;
    if (!free(s, a0 - 1.5, a0 + 1.5, 0, 1.9)) continue; take(s, a0 - 1.6, a0 + 2.4, 0, 3.5 - 1.65 + 0);
    M.at(x, KB, a0, yaw, () => L.kiosk(M, r, v)); colW(x, a0, 1.6, 1.5, 2.4);
    const f = yaw === 0 ? 1 : -1; spots.push({ x, z: a0 + f * .0, yaw: yaw, kind: 'kiosk-vendor' }, { x: x + .0, z: a0 + f * 1.6, yaw: yaw + PI, kind: 'kiosk-customer' }, { x: x + .5, z: a0 + f * 2.2, yaw: yaw + PI, kind: 'kiosk-customer' });
  }
  // ---------- carts, cafes
  const cartAt = (s, a, kind, v) => {
    if (!free(s, a - 1.5, a + 1.5, 0, 1.4)) return;
    take(s, a - 1.7, a + 1.7, 0, 1.4);
    putAt(s, a, () => M.at(0, 0, -.6, PI, () => kind === 'fruit' ? L.fruitCart(M, r) : L.fulCart(M, r, v)));
    colL(s, a, 0, -.6, kind === 'fruit' ? 2.0 : 1.62, .95, 1.2);
    spotW(s, a, kind === 'fruit' ? 1.25 : 1.2, -.7, -PI / 2 * STRIPS[s].sg * 0 + PI / 2, kind + '-vendor'); spotW(s, a, -.4, -1.75, 0, kind + '-customer'); spotW(s, a, .5, -1.8, 0, kind + '-customer');
  };
  cartAt('W', -30, 'fruit'); cartAt('E', 84, 'fruit'); cartAt('E', 26, 'ful', 0); cartAt('W', 66, 'ful', 1);
  const cafeAt = (s, a, n) => {
    let [p, q] = [null, null]; const sim = new Mesher(); // dry run for the extent: tables 1.55-1.8 apiece
    const len = n * 1.7 + 2.0, [lo, hi] = ar(s, a, -1.7, len); if (!free(s, lo - .2, hi + .2, 0, 3.5)) return;
    take(s, lo - .3, hi + .3, 0, 3.5);
    let res; putAt(s, a, () => { res = L.cafe(M, n, r, -3.5); });
    for (const q of res.seats) seatW(s, a, q, q.bench);
    for (const t of res.tables) colL(s, a, t.x, t.z, .64, .64, .75);
    spotW(s, a, -1.3, -2.6, PI, 'cafe-waiter'); spotW(s, a, res.maxX - 1.4, -2.8, PI, 'cafe-customer');
  };
  cafeAt('E', -96, 4); cafeAt('W', 16, 4); cafeAt('W', -64, 3); cafeAt('E', 118, 3);

  // ---------- scooters: parked along the facade
  const scootAt = (s, a, n) => { for (let i = 0; i < n; i++) { const aa = a + STRIPS[s].sg * i * 2.1; if (!free(s, aa - 1, aa + 1, 2.5, 3.5)) continue; take(s, aa - 1, aa + 1, 2.5, 3.5);
    putAt(s, aa, () => M.at(0, 0, -3.1, PI / 2 + (r() < .5 ? 0 : PI) + (r() - .5) * .25, () => L.scooter(M, r, pick([0xf2ead6, 0x9fc3d6, 0xc8402e, 0x7a9a62, 0xe0c060, 0xd9d4c8, 0x5a7ea8])))); colL(s, aa, 0, -3.1, 1.8, .66, 1.0); } };
  scootAt('E', -8, 1); scootAt('W', -21, 1); scootAt('W', -84, 1); scootAt('E', 58, 1); scootAt('W', 94, 1); scootAt('E', -118, 1);

  // ---------- lamp posts
  const lampList = { E: [], W: [], N: [], S: [] };
  const lamp = (s, a, plates) => { if (!free(s, a - .5, a + .5, .15, .8)) return false; take(s, a - 3, a + 3, 0, 1.3);
    const [x, z] = STRIPS[s].w(a, .45); putAt(s, a, () => M.at(0, 0, -.45, 0, () => { P.lampPost(M); if (plates) { P.plate(M, plates[0], .64, .2, 2.5, 0, .11); M.at(0, 0, 0, PI / 2, () => P.plate(M, plates[1], .64, .2, 2.85, 0, .11)); } }));
    colliders.push(P.lampCollider(x, z)); lampPositions.push({ x, y: KB + 4.68, z }); lampList[s].push([x, z]); return true; };
  lamp('E', 34, ['plate0', 'plate1']); lamp('W', 52.5, ['plate1', 'plate0']); lamp('E', -46.5, ['plate3', 'plate3']); lamp('E', 55, null);
  for (const s of ['E', 'W']) for (let a = s === 'E' ? -140 : -126; a < 148; a += 44) { if (a > 26 && a < 60) continue; lamp(s, a, null); }
  for (const [s, list] of [['N', [-86, -58, -30, 24, 52, 80]], ['S', [-80, -54, -26, 30, 58, 86]]]) for (const a of list) lamp(s, a, null);

  // ---------- trees: ficus (space colonization templates) and date palms
  const FIC = [ficusTemplate(11, leaf.uv), ficusTemplate(29, leaf.uv), ficusTemplate(47, leaf.uv), ficusTemplate(83, leaf.uv)], PAL = [palmTemplate(5, leaf.uv), palmTemplate(17, leaf.uv), palmTemplate(41, leaf.uv)];
  const fPlace = [[], [], [], []], pPlace = [[], [], []];
  const tree = (s, a, palm) => { if (!free(s, a - .6, a + .6, 0, 1.3)) return false; take(s, a - 1.3, a + 1.3, 0, 1.3); pit(s, a, .62);
    const [x, z] = STRIPS[s].w(a, .62), t = palm ? [.9 + r() * .15, .93 + r() * .08, .85 + r() * .15] : [.8 + r() * .2, .85 + r() * .15, .65 + r() * .25], rot = r() * 6.28;
    if (palm) pPlace[(r() * 3) | 0].push({ x, y: KB, z, s: .85 + r() * .3, rot, tint: t }); else fPlace[(r() * 4) | 0].push({ x, y: KB, z, s: .85 + r() * .3, sy: .9 + r() * .2, rot, tint: t });
    colW(x, z, .4, .4, 3.2); return true; };
  for (const [s, list] of [['E', [56, 63, 70, 101, -131, -109, -88]], ['W', [-110, -85, 72, 100, 126, -138, 5]], ['N', [-34, 34]], ['S', [-40, 40]]]) for (const a of list) tree(s, a, true);
  for (const s of ['E', 'W', 'N', 'S']) { const lim = (s === 'E' || s === 'W') ? [-146, 146] : [-92, 92]; for (let a = lim[0] + 2 + r() * 6; a < lim[1]; a += 15 + r() * 7) { if (r() < .5) continue; tree(s, a, false); } }

  // ---------- railings, barriers, bollards, bins, boxes
  const railAt = (s, a0, a1, u = .22) => { const n = Math.round(Math.abs(a1 - a0) / 1.7); if (n < 1) return; const [lo, hi] = [Math.min(a0, a1), Math.max(a0, a1)]; if (!free(s, lo, hi, u - .1, u + .2)) return; take(s, lo, hi, u - .1, u + .2);
    const start = STRIPS[s].sg > 0 ? lo : hi; putAt(s, start, () => M.at(0, 0, -u, 0, () => P.railing(M, n * 1.7))); const end = start + STRIPS[s].sg * n * 1.7; const [p, q] = [Math.min(start, end), Math.max(start, end)];
    const [x0, z0] = STRIPS[s].w(p, u), [x1, z1] = STRIPS[s].w(q, u); colliders.push({ x0: Math.min(x0, x1) - .1, x1: Math.max(x0, x1) + .1, y0: KB, y1: KB + 1.1, z0: Math.min(z0, z1) - .1, z1: Math.max(z0, z1) + .1 }); };
  railAt('E', 19, 33.5); railAt('W', 21, 32.5);
  railAt('N', 11, 22, .2); railAt('S', 12, 24, .2);
  for (const [s, a] of [['E', -41], ['N', 38], ['S', -45], ['W', -40], ['E', 100], ['N', -60]]) { if (!free(s, a - 1, a + 1, .1, .5)) continue; take(s, a - 1, a + 1, .1, .5); putAt(s, a, () => M.at(0, 0, -.3, PI / 2 * ((s === 'E' || s === 'W') ? 1 : 0) * 0, () => P.stripedBarrier(M))); const [x, z] = STRIPS[s].w(a, .3); colliders.push(colBox(x, z, (s === 'E' || s === 'W') ? .3 : 1.8, (s === 'E' || s === 'W') ? 1.8 : .3, KB, KB + 1.0)); }
  for (const [s, a0, n] of [['E', 23, 0], ['E', 57, 0]]) { } // reserved for later
  for (const [x, z] of [[9.2, -43.7], [9.2, -38.3]]) { M.at(x, KB, z, 0, () => P.bollard(M)); colW(x, z, .24, .24, .8); }
  for (const s of ['E', 'W']) for (let a = -146; a < 148; a += 6) { }
  for (const [s, list] of [['E', [-100, -26, 48, 110]], ['W', [-124, -36, 60, 118]], ['N', [18]], ['S', [-60]]]) for (const a of list) { if (!free(s, a - .4, a + .4, .1, .9)) continue; take(s, a - .5, a + .5, 0, .9); putAt(s, a, () => M.at(0, 0, -.5, r() * 6, () => P.bin(M))); }
  for (const [s, list] of [['E', [-136, -104, -76, -52, -30, -12, 16, 44, 62, 92, 122]], ['W', [-120, -94, -66, -46, -14, 28, 46, 76, 104, 132]], ['N', [-72, -42, 28, 70]], ['S', [-70, -36, 36, 76]]]) for (const a of list) {
    const d = STRIPS[s].depth; if (!free(s, a - .5, a + .5, d - .45, d)) continue; take(s, a - .5, a + .5, d - .45, d);
    putAt(s, a, () => M.at(0, 0, -d, 0, () => P.elecBox(M, { poster: (r() * 8) | 0, poster2: r() < .5 ? (r() * 8) | 0 : undefined }))); colL(s, a, 0, -d + .15, .86, .3, 1.7); }
  // scooters, cafes etc. above are in place; seed a few extra vendors' spots on the cross street
  spots.push({ x: -20, z: 37.5, yaw: 0, kind: 'lookout' }, { x: 22, z: 48.5, yaw: PI, kind: 'lookout' });

  // ---------- litter scattered by cause: gutters, wall bases, bins, alley
  for (let i = 0; i < 560; i++) {
    const k = r(); let x, z;
    if (k < .34) { x = (r() < .5 ? -1 : 1) * (5.2 + r() * .75); z = -148 + r() * 296; }
    else if (k < .62) { x = (r() < .5 ? -1 : 1) * (6.2 + r() * 3.2); z = -148 + r() * 296; }
    else if (k < .8) { x = -90 + r() * 180; z = r() < .5 ? 36.5 + r() * 2.5 : 47.5 + r() * 2.3; }
    else { x = 11 + r() * 49; z = -43.5 + r() * 5; }
    if (Math.abs(x) < 4.2 && Math.abs(z) < 4.2) continue;
    const y = ground(x, z); M.at(x, y, z, 0, () => P.litterPiece(M, (r() * 8) | 0, r() * 6.28));
  }

  // ---------- alley market
  const stalls = [['S', 14.2, 'clothes'], ['S', 19.8, 'lantern'], ['S', 27, 'rug'], ['S', 33.5, 'clothes'], ['S', 40.5, 'spice'], ['S', 47.5, 'clothes'], ['S', 54.5, 'rug'],
    ['N', 16.5, 'spice'], ['N', 23, 'rug'], ['N', 29.5, 'lantern'], ['N', 37, 'clothes'], ['N', 44, 'rug'], ['N', 50.5, 'spice'], ['N', 57, 'rug']];
  for (const [side, x, type] of stalls) {
    const zw = side === 'S' ? ALLEY.z0 : ALLEY.z1, yaw = side === 'S' ? 0 : PI, f = side === 'S' ? 1 : -1; let res;
    M.at(x, 0, zw, yaw, () => { res = type === 'clothes' ? A.clothesStall(M, r) : type === 'lantern' ? A.lanternStall(M, r) : type === 'spice' ? A.spiceStall(M, r) : A.rugStall(M, r); });
    colliders.push(colBox(x, zw + f * res.d / 2, res.w, res.d, 0, 2.3));
    spots.push({ x: x + .5, z: zw + f * 1.05, yaw: side === 'S' ? 0 : PI, kind: 'stall-vendor' }, { x: x - .4, z: zw + f * 1.9, yaw: side === 'S' ? PI : 0, kind: 'stall-customer' });
  }
  for (const [x, side] of [[19.7, 'N'], [26.3, 'N'], [23.4, 'S']]) { const zw = side === 'S' ? ALLEY.z0 : ALLEY.z1, f = side === 'S' ? 1 : -1;
    M.at(x, 0, zw + f * .45, f > 0 ? PI / 2 : -PI / 2, () => L.scooter(M, r, pick([0xf2ead6, 0x9fc3d6, 0xc8402e, 0x7a9a62, 0xe0c060]))); colliders.push(colBox(x, zw + f * .45, 1.8, .66, 0, 1.0)); }
  for (const [x, side] of [[33.2, 'N'], [37, 'S']]) { const zw = side === 'S' ? ALLEY.z0 : ALLEY.z1, f = side === 'S' ? 1 : -1; M.at(x, 0, zw + f * .4, 0, () => A.zeer(M)); colliders.push(colBox(x, zw + f * .4, .7, .7, 0, 1.3)); }
  for (const [x, side] of [[31.3, 'N'], [58.6, 'S'], [13, 'N']]) { const zw = side === 'S' ? ALLEY.z0 : ALLEY.z1, f = side === 'S' ? 1 : -1; M.at(x, 0, zw + f * .3, side === 'S' ? 0 : PI, () => A.crates(M, r, 4)); }
  A.alleyOverhead(M, r, ALLEY.z0, ALLEY.z1, 13, 60);

  // ---------- overhead cables
  const wire = 0x16161a;
  for (let z = -142; z < 146; z += 24 + r() * 8) { if (z > 28 && z < 56) continue; const y0 = 6.2 + r() * 2.6, y1 = y0 + (r() - .5) * 1.2, n = 2 + ((r() * 3) | 0);
    for (let k = 0; k < n; k++) M.cable('vc', [-9.4, y0 + k * .1, z + k * .13], [9.4, y1 + k * .1, z + k * .13], .45 + r() * .5, .011, wire);
    for (const x of [-9.4, 9.4]) M.box('paint', x, (x < 0 ? y0 : y1) + .1, z + .1, .12, .35, .3, 0x3a3a38); }
  for (let x = -90; x < 92; x += 22 + r() * 8) { if (Math.abs(x) < 10) continue; const y0 = 6 + r() * 2;
    for (let k = 0; k < 2; k++) M.cable('vc', [x + k * .12, y0, 35.8], [x + k * .12, y0 + (r() - .5), 50.2], .5 + r() * .3, .011, wire); }
  for (const s of ['E', 'W']) { const L2 = lampList[s].slice().sort((p, q) => p[1] - q[1]); for (let i = 0; i < L2.length; i++) { const [x, z] = L2[i];
      const fx = s === 'E' ? 9.4 : -9.4; M.cable('vc', [x, KB + 3.55, z], [fx, 5.4 + r() * 1.5, z + (r() - .5) * 3], .25, .01, wire);
      if (i + 1 < L2.length && L2[i + 1][1] - z < 32) { M.cable('vc', [x, KB + 3.5, z], [L2[i + 1][0], KB + 3.5, L2[i + 1][1]], .35, .01, wire); M.cable('vc', [x + (s === 'E' ? .04 : -.04), KB + 3.4, z], [L2[i + 1][0] + (s === 'E' ? .04 : -.04), KB + 3.4, L2[i + 1][1]], .3, .009, wire); } } }

  // ---------- build meshes
  const meshes = [], zoneShadow = { a: true, b: true, c: true, al: false }; let tris = 0;
  for (const { mat, zone, geo } of M.build()) {
    const m = new THREE.Mesh(geo, mats[mat]); m.castShadow = mat !== 'emis' && zoneShadow[zone]; m.receiveShadow = mat !== 'emis'; m.name = `street-${mat}-${zone}`; m.frustumCulled = true;
    group.add(m); meshes.push(m); tris += geo.index.count / 3;
  }
  const inst = [];
  FIC.forEach((t, i) => { if (fPlace[i].length) inst.push(...instanceTree(t, fPlace[i], mats, group)); }); PAL.forEach((t, i) => { if (pPlace[i].length) inst.push(...instanceTree(t, pPlace[i], mats, group)); });
  for (const m of inst) tris += (m.geometry.index.count / 3) * m.count;
  // traffic light lenses: instanced discs whose colour changes with the signal phase
  const dg = new THREE.CircleGeometry(.092, 16), dm = new THREE.MeshBasicMaterial({ color: 0xffffff }), lens = new THREE.InstancedMesh(dg, dm, discs.length), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  discs.forEach((d, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.yaw); mm.compose(new THREE.Vector3(...d.p), q, new THREE.Vector3(1, 1, 1)); lens.setMatrixAt(i, mm); lens.setColorAt(i, col.setRGB(.1, .1, .1)); });
  lens.frustumCulled = false; group.add(lens); meshes.push(lens);
  const ON = [[3, .25, .15], [3, 1.9, .1], [.2, 2.6, .8]], OFF = [[.22, .03, .03], [.22, .14, .02], [.02, .16, .06]];
  const state = { main: 'green', cross: 'red' }; let applied = '';
  const apply = (m, c) => { const key = m + c; if (key === applied) return; applied = key; state.main = m; state.cross = c;
    discs.forEach((d, i) => { const st = d.group === 'main' ? m : c, on = (st === 'red' && d.slot === 0) || (st === 'amber' && d.slot === 1) || (st === 'green' && d.slot === 2), c3 = (on ? ON : OFF)[d.slot]; lens.setColorAt(i, col.setRGB(c3[0], c3[1], c3[2])); }); lens.instanceColor.needsUpdate = true; };
  // own cycle (used when no external signal function is set): main green 14 s, amber 2, red 1, cross green 8, amber 2, red 1
  const ownCycle = t => { const c = t % 28; if (c < 14) apply('green', 'red'); else if (c < 16) apply('amber', 'red'); else if (c < 17) apply('red', 'red'); else if (c < 25) apply('red', 'green'); else if (c < 27) apply('red', 'amber'); else apply('red', 'red'); };
  let sigFn = null, lastGreen = 'main', noneSince = -1;
  const extCycle = t => { const v = sigFn(t);
    if (v === 'main' || v === 'cross') { lastGreen = v; noneSince = -1; apply(v === 'main' ? 'green' : 'red', v === 'cross' ? 'green' : 'red'); }
    else { if (noneSince < 0) noneSince = t; const amber = t - noneSince < 2; apply(lastGreen === 'main' && amber ? 'amber' : 'red', lastGreen === 'cross' && amber ? 'amber' : 'red'); } };
  ownCycle(0);
  // soft halos around the lamp globes
  const hp = new Float32Array(lampPositions.length * 3); lampPositions.forEach((l, i) => { hp[i * 3] = l.x; hp[i * 3 + 1] = l.y; hp[i * 3 + 2] = l.z; });
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3));
  const halo = new THREE.Points(hg, new THREE.PointsMaterial({ map: makeHaloTexture(), size: 2.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55, sizeAttenuation: true })); halo.frustumCulled = false; group.add(halo); meshes.push(halo);

  const stats = { draws: meshes.length + inst.length, tris: Math.round(tris), buildMs: Math.round(performance.now() - T0), colliders: colliders.length, lamps: lampPositions.length, seats: seats.length, spots: spots.length, trees: fPlace.flat().length + pPlace.flat().length };
  return { group, colliders, lampPositions, seats, spots, stats, signal: () => state, setSignal(fn) { sigFn = typeof fn === 'function' ? fn : null; applied = ''; noneSince = -1; },
    update(dt, time, hero) { U.uTime.value = time; if (sigFn) extCycle(time); else ownCycle(time); } };
}
