// STREET module of the big city: ground, the Nile and bridge, street furniture, trees, wires, cafes, kiosks, carts, markets, square, promenade.
// makeStreet(group, opts) -> { group, colliders, chunks, work(ms, x, z), update(dt, time, hero), stats, lampPositions, seats, spots, signal(), setSignal(fn) }
// Layout (where everything is, what is solid, where people sit) is made at once; geometry is built chunk by chunk, one small item per step.
import * as THREE from 'three';
import { MQ, DECK, HILL, NC, inNewCairo, KERB, ROADS, LANES, LOTS, GATES, SQUARE, CHUNK, chunkKey, ground, surface, zoneAt } from './plan.js';
import { buildGroundTiles, makeGroundMaterial } from './street-ground.js';
import { Mesher, NOMESH, lcg, colBox } from './street-util.js';
import { makeMaterials, makeAtlas, makeSignAtlas, makeClothAtlas, makeLeafAtlas, makeHaloTexture, U } from './street-mat.js';
import { loadModels, MODELS } from './street-models.js';
import * as P from './street-props.js';
import * as L from './street-life.js';
import * as A from './street-alley.js';
import * as I from './street-items.js';
import { makeRiver, loadBoats } from './street-water.js';
import { setHull } from './river-shared.js';
import { parkedScooters } from './cars-net.js';
import { ficusTemplate, palmTemplate, instanceTree, makeRoyal, instanceRoyal } from './street-trees.js';

const TEX = new URL('../city/tex/', import.meta.url).href;
async function loadTex(name, o = {}) {
  const l = new THREE.TextureLoader(), go = (f, srgb) => l.loadAsync(TEX + f).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const [c, n, r] = await Promise.all([go(name + '_color.jpg', true), o.n !== false ? go(name + '_normal.jpg', false) : null, o.r ? go(name + '_rough.jpg', false) : null]); return { c, n, r };
}
const KB = KERB, PI = Math.PI;
const rgb = (r, g, b) => (r << 16) | (g << 8) | b;
const WIRE = 0x16161a;

export async function makeStreet(group_, opts = {}) {
  const T0 = performance.now(), start = opts.start || { x: 0, z: 0 };
  const group = new THREE.Group(); group.name = 'street'; group_.add(group);
  const colliders = [], lampPositions = [], seats = [], spots = [];
  const [asphalt, asphalt2, pavers, cobble, concrete] = await Promise.all([loadTex('asphalt', { r: true }), loadTex('asphalt2', { n: false }), loadTex('pavers'), loadTex('cobble', { n: false }), loadTex('concrete', { n: false })]);
  const gm = makeGroundMaterial({ asphalt, asphalt2, pavers, cobble, concrete }); gm.polygonOffset = true; gm.polygonOffsetFactor = 1; gm.polygonOffsetUnits = 2;   // thin paving laid on the ground stays on top at any distance
  for (const g of buildGroundTiles()) { const m = new THREE.Mesh(g, gm); m.receiveShadow = true; m.name = 'street-ground'; m.matrixAutoUpdate = false; group.add(m); }
  await loadModels();
  const sign = makeSignAtlas(), cloth = makeClothAtlas(), leaf = makeLeafAtlas();
  Object.assign(P.SIGN_UV, sign.uv); Object.assign(L.CLOTH_UV, cloth.uv); Object.assign(I.LEAF_UV, leaf.uv);
  const atlas = makeAtlas(sign, cloth), shrink = c => { if (c) c.width = c.height = 1; };
  shrink(sign.canvas); shrink(cloth.canvas); shrink(cloth.alphaCanvas);
  for (const t of [atlas.tex, atlas.alpha, leaf.tex, leaf.alpha]) t.onUpdate = () => { t.onUpdate = null; shrink(t.image); };
  const mats = makeMaterials(atlas, leaf);
  const boats = await loadBoats(), river = makeRiver(group, mats, U, { boats, test: opts.test });
  let r = lcg(opts.seed ?? 20240611); // the wider city takes its own stream further down, so the first city stays as it was
  const pick = a => a[(r() * a.length) | 0];

  // ====================================================================== chunks and placements
  const chunks = [], byKey = new Map();
  const chunkAt = (x, z) => { const k = chunkKey(x, z); let c = byKey.get(k); if (!c) { const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK); c = { x0: i * CHUNK, x1: (i + 1) * CHUNK, z0: j * CHUNK, z1: (j + 1) * CHUNK, near: new THREE.Group(), far: new THREE.Group(), items: [], fars: [], fic: [], pal: [], roy: [], id: chunks.length, step: 0, M: null, done: false }; c.near.name = 'st-near ' + k; c.far.name = 'st-far ' + k; c.near.visible = c.far.visible = false; group.add(c.near, c.far); byKey.set(k, c); chunks.push(c); } return c; };
  let seedN = 1;
  // put(x, y, z, yaw, fn(M, r, far), o): o.far = also draw fn in the far version; o.only = far version only
  const put = (x, y, z, yaw, fn, o = {}) => { const c = chunkAt(x, z), it = { x, y, z, yaw, fn, detail: o.detail, seed: o.seed ?? (seedN = (seedN * 48271) % 2147483647) }; c.items.push(it); if (o.far) c.fars.push(o.far === true ? it : { x, y, z, yaw, fn: o.far, seed: it.seed }); return it; };
  const col = (x, z, sx, sz, h, y0 = KB, yaw = 0) => colliders.push(colBox(x, z, sx, sz, y0, y0 + h, yaw));
  const seat = (x, y, z, yaw, bench) => seats.push({ x, y, z, yaw, bench: !!bench, zone: zoneAt(x, z) });
  const spot = (x, z, yaw, kind) => spots.push({ x, z, yaw, kind, zone: zoneAt(x, z) });

  // ---------- what is already standing somewhere
  const occ = new Map(), OC = 8;
  const cells = (b, fn) => { for (let i = Math.floor(b[0] / OC); i <= Math.floor(b[1] / OC); i++) for (let j = Math.floor(b[2] / OC); j <= Math.floor(b[3] / OC); j++) if (fn(i * 4096 + j)) return true; return false; };
  const taken = b => cells(b, k => (occ.get(k) || []).some(o => b[0] < o[1] && b[1] > o[0] && b[2] < o[3] && b[3] > o[2]));
  const take = b => cells(b, k => { (occ.get(k) || occ.set(k, []).get(k)).push(b); return false; });
  const solidLots = LOTS.filter(l => !l.pass);
  // the older streets are laid out as before the city grew: with their own list of roads, and with the east rim houses that made way for the tunnel
  // still counted as walls (so every random choice falls the same way). What then stands in the new opening is taken out again further down.
  const NEWER = new Set(['october', 'wallS', 'tunnel', 'wcorn', 'dokki', 'wsouth', 'newc']), OLD = ROADS.filter(o => !NEWER.has(o.id));
  const oldWalls = [{ x0: 168, x1: 176, z0: -8.5, z1: 36 }, { x0: 168, x1: 180, z0: 36, z1: 60 }];
  let older = true;
  const hasWall = (x, z) => solidLots.some(l => x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1) || (older && oldWalls.some(l => x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1));
  const onNewRoad = (x, z) => ROADS.some(o => NEWER.has(o.id) && Math.abs((o.axis === 'z' ? x : z) - o.c) < o.road && (o.axis === 'z' ? z : x) > o.a && (o.axis === 'z' ? z : x) < o.b);
  for (const g of GATES) take([g.x0 - 1.5, g.x1 + 1.5, g.z0 - 1.5, g.z1 + 1.5]);

  // ---------- strips: a straight edge with the facade (or the wall) behind it. point(a, u): a along the street, u from the edge towards the back
  const strip = (axis, line, s, depth) => {
    const yaw = axis === 'z' ? (s > 0 ? -PI / 2 : PI / 2) : (s > 0 ? PI : 0), sg = axis === 'z' ? (s > 0 ? 1 : -1) : (s > 0 ? -1 : 1);
    const S = { axis, line, s, depth, yaw, sg, iv: [],
      w: (a, u) => axis === 'z' ? [line + s * u, a] : [a, line + s * u],
      loc: (a, lx, lz) => { const [x, z] = S.w(a, 0), c = Math.cos(yaw), sn = Math.sin(yaw); return [x + lx * c + lz * sn, z - lx * sn + lz * c]; },
      rect: (a0, a1, u0, u1) => { const p = line + s * u0, q = line + s * u1, lo = Math.min(p, q), hi = Math.max(p, q); return axis === 'z' ? [lo, hi, a0, a1] : [a0, a1, lo, hi]; },
      span: (a, l0, l1) => { const p = a + sg * l0, q = a + sg * l1; return [Math.min(p, q), Math.max(p, q)]; },
      inside: (a0, a1) => S.iv.some(v => a0 >= v[0] && a1 <= v[1]),
      free: (a0, a1, u0, u1) => S.inside(a0, a1) && !taken(S.rect(a0, a1, u0, u1)),
      take: (a0, a1, u0, u1) => take(S.rect(a0, a1, u0, u1)),
      wall: a => hasWall(...S.w(a, S.depth + .4)) };
    return S;
  };
  const subtract = (iv, lo, hi) => iv.flatMap(([a, b]) => hi <= a || lo >= b ? [[a, b]] : [[a, lo], [hi, b]].filter(([p, q]) => q - p > .5));
  const stripIv = (rd, s, list, iv) => {
    for (const o of list) if (o.axis !== rd.axis && o.c >= rd.a - .1 && o.c <= rd.b + .1 && (s > 0 ? o.b > rd.c + 1 : o.a < rd.c - 1)) iv = subtract(iv, o.c - o.walk - .2, o.c + o.walk + .2);
    return iv; };
  const roadStrips = [];
  for (const rd of OLD) {
    if (rd.id === 'bridge') continue;
    for (const s of [-1, 1]) {
      const S = strip(rd.axis, rd.c + s * rd.road, s, rd.walk - rd.road); S.road = rd; S.zoneMid = null;
      let iv = stripIv(rd, s, OLD.filter(o => o.id !== 'bridge'), [[rd.a - rd.ea, rd.b + rd.eb]]);
      if (rd.id === 'corniche' && s < 0) iv = subtract(iv, 33, 53);
      const E = rd.c + s * rd.walk;
      for (const l of LANES) if (l.axis !== rd.axis && E >= l.a - 1.2 && E <= l.b + 1.2) iv = subtract(iv, l.c - l.w - .3, l.c + l.w + .3);
      for (const g of GATES) if (rd.axis === 'x' && g.axis === 'z' && Math.abs(E - g.z0) < 2) iv = subtract(iv, g.x0 - .5, g.x1 + .5);
      S.iv = iv; roadStrips.push(S);
    }
  }
  const stripOf = (id, s) => roadStrips.find(S => S.road.id === id && S.s === s);
  const E = stripOf('main', 1), W = stripOf('main', -1), N = stripOf('cross', -1), So = stripOf('cross', 1);

  // ====================================================================== junctions: signals on every arm
  const discs = [], posts = new Set();
  const junctions = (list, isRoad) => { for (const z of list.filter(o => o.axis === 'z')) for (const x of list.filter(o => o.axis === 'x')) {
    if (z.c < x.a - .1 || z.c > x.b + .1 || x.c < z.a - .1 || x.c > z.b + .1) continue;
    const cx = z.c, cz = x.c, hz = z.road, hx = x.road;
    const post = (px, pz, yaw, grp) => { const key = Math.round(px) + ',' + Math.round(pz); if (surface(px, pz) !== 'walk' || posts.has(key)) return; posts.add(key); const b = [px - .5, px + .5, pz - .5, pz + .5]; take(b); col(px, pz, .3, .3, 3.5);
      const own = []; const it = put(px, KB, pz, yaw, M => P.signal(M, own, grp), { far: M => { M.cyl('vc', 0, 0, 0, .06, .08, 3.3, 0x222622, 5); M.box('vc', 0, 3.0, .1, .26, .8, .2, 0x222622); } });
      const c = Math.cos(yaw), s = Math.sin(yaw); for (let i = 0; i < 3; i++) discs.push({ p: [px + .3 * s, KB + 3.3 - i * .3, pz + .3 * c], yaw, group: grp, slot: i }); return it; };
    // no lights where only two roads meet (a corner of the grid): cars do not stop there
    if ([[cx, cz - hx - .5], [cx, cz + hx + .5], [cx - hz - .5, cz], [cx + hz + .5, cz]].filter(p => isRoad(p[0], p[1])).length < 3) continue;
    const dz = x.walk + 2.8, dx = z.walk + 2.8;
    if (isRoad(cx, cz - hx - .5)) post(cx - hz - .55, cz - dz, PI, 'main');
    if (isRoad(cx, cz + hx + .5)) post(cx + hz + .55, cz + dz, 0, 'main');
    if (isRoad(cx - hz - .5, cz)) post(cx - dx, cz + hx + .55, -PI / 2, 'cross');
    if (isRoad(cx + hz + .5, cz)) post(cx + dx, cz - hx - .55, PI / 2, 'cross');
  } };
  junctions(OLD.filter(o => o.id !== 'bridge'), (x, z) => surface(x, z) === 'road' && !onNewRoad(x, z));

  // ====================================================================== street furniture builders (layout side)
  const pit = (M, r) => { for (const [x, z, sx, sz] of [[-.5, 0, .07, 1], [.5, 0, .07, 1], [0, -.5, 1, .07], [0, .5, 1, .07]]) M.box('vc', x, .05, z, sx, .1, sz, rgb(140, 134, 122)); M.box('vc', 0, .04, 0, .93, .06, .93, rgb(70, 54, 40)); for (let k = 0; k < 6; k++) M.box('vc', (r() - .5) * .7, .075, (r() - .5) * .7, .08, .02, .06, [0x9a9a8c, 0x6f6a58, 0x7d6f52][(r() * 3) | 0], r() * 3); };
  const farTree = (palm, s) => (M, r) => {
    if (palm) { M.cyl('vc', 0, 0, 0, .16, .24, 8.6 * s, 0x6a5638, 5); for (let f = 0; f < 8; f++) { const a = f / 8 * 6.283 + r(), c = Math.cos(a), q = Math.sin(a), y = 8.7 * s, len = 3.2 * s; M.quad('vc', [[c * .2, y, q * .2], [c * len * .55 - q * .5, y + .5, q * len * .55 + c * .5], [c * len, y - 1.0 - r() * .5, q * len], [c * len * .55 + q * .5, y + .5, q * len * .55 - c * .5]], 0x42582a, [0, 0, 1, 1], true); } }
    else { M.cyl('vc', 0, 0, 0, .1, .15, 2.8 * s, 0x4a3a28, 5); M.ico('vc', 0, 3.7 * s, 0, 1.9 * s, 0x34441f, 1); M.ico('vc', .7 * s, 4.4 * s, .3, 1.2 * s, 0x3f5226, 0); M.ico('vc', -.8 * s, 3.5 * s, -.4, 1.2 * s, 0x2d3b1c, 0); }
  };
  // a tree standing at (x, z); pit on pavements
  const tree = (x, z, palm, y = KB, withPit = true, scale = 1) => {
    const t = palm ? [.9 + r() * .15, .93 + r() * .08, .85 + r() * .15] : [.62 + r() * .2, .8 + r() * .18, .42 + r() * .2], s = (.85 + r() * .3) * scale, c = chunkAt(x, z);
    (palm ? c.pal : c.fic).push({ x, y, z, s, sy: palm ? 1 : .9 + r() * .2, rot: r() * 6.28, tint: t });
    if (withPit) put(x, y, z, 0, pit);
    c.fars.push({ x, y, z, yaw: 0, fn: farTree(palm, s), seed: (x * 31 + z * 7) | 0 });
    col(x, z, .4, .4, 3.2, y); take([x - .9, x + .9, z - .9, z + .9]);
  };
  const stripTree = (S, a, palm) => { if (!S.free(a - .9, a + .9, 0, 1.3)) return false; const [x, z] = S.w(a, .62); tree(x, z, palm); return true; };

  const farLamp = M => { M.cyl('vc', 0, 0, 0, .05, .1, 4.5, 0x232a26, 5); M.sph('emis', 0, 4.68, 0, .16, .22, .16, rgb(255, 196, 110), 6, 4); };
  const lampAt = (x, z, plates, y = KB) => { if (inNewCairo(x, z)) return ledAt(x, z, y); put(x, y, z, 0, M => { P.lampPost(M); if (plates) { P.plate(M, plates[0], .64, .2, 2.5, 0, .11); M.at(0, 0, 0, PI / 2, () => P.plate(M, plates[1], .64, .2, 2.85, 0, .11)); } }, { far: farLamp }); colliders.push(colBox(x, z, .34, .34, y, y + 4.8)); lampPositions.push({ x, y: y + 4.68, z }); take([x - .5, x + .5, z - .5, z + .5]); };
  const ledAt = (x, z, y = KB) => { put(x, y, z, 0, M => I.ledPost(M), { far: M => I.ledPost(M, true) }); colliders.push(colBox(x, z, .26, .26, y, y + 4.45)); lampPositions.push({ x, y: y + 4.34, z }); take([x - .4, x + .4, z - .4, z + .4]); };
  const lamp = (S, a, plates) => { if (!S.free(a - .5, a + .5, 0, 1.1)) return false; S.take(a - 1.5, a + 1.5, 0, 1.3); const [x, z] = S.w(a, .45);
    if (S.road.zone === 'brick' && S.road.id === 'north') { const [fx, fz] = [Math.sin(S.yaw), Math.cos(S.yaw)]; put(x, KB, z, S.yaw, I.poleLamp, { far: I.poleLamp }); col(x, z, .3, .3, 6); lampPositions.push({ x: x + fx * 1.1, y: KB + 6.3, z: z + fz * 1.1 }); }
    else lampAt(x, z, plates); return true; };

  const kioskAt = (S, a, v) => { if (!S.free(a - 2.4, a + 2.4, 0, 1.7)) return; S.take(a - 2.4, a + 2.4, 0, S.depth);
    const [x, z] = S.w(a, .9), yaw = S.axis === 'z' ? 0 : PI / 2, f = [Math.sin(yaw), Math.cos(yaw)];
    put(x, KB, z, yaw, (M, r) => L.kiosk(M, r, v), { far: M => M.box('vc', 0, 1.2, 0, 1.6, 2.4, 1.5, v ? 0x7a3a30 : 0x2e5c44) }); col(x, z, 1.6, 1.5, 2.4);
    spot(x, z, yaw, 'kiosk-vendor'); spot(x + f[0] * 1.6, z + f[1] * 1.6, yaw + PI, 'kiosk-customer'); spot(x + f[0] * 2.2 + .5 * f[1], z + f[1] * 2.2 + .5 * f[0], yaw + PI, 'kiosk-customer'); };
  const cartAt = (S, a, kind, v = 0) => { if (S.depth < 2.6 || !S.free(a - 1.7, a + 1.7, 0, 1.4)) return; S.take(a - 1.8, a + 1.8, 0, 1.5);
    const [x, z] = S.w(a, .65);
    put(x, KB, z, S.yaw + PI, (M, r) => kind === 'fruit' ? L.fruitCart(M, r) : L.fulCart(M, r, v), { far: M => M.box('vc', 0, .8, 0, 1.7, 1.0, .9, 0x8a5a3a) });
    col(x, z, kind === 'fruit' ? 2.0 : 1.62, .95, 1.2, KB, S.yaw);
    spot(...S.loc(a, 1.25, -.7), S.yaw + PI / 2, kind + '-vendor'); spot(...S.loc(a, -.4, -1.75), S.yaw, kind + '-customer'); spot(...S.loc(a, .5, -1.8), S.yaw, kind + '-customer'); };
  const cafeAt = (S, a, n) => {
    const len = n * 1.7 + 2.0, [lo, hi] = S.span(a, -1.7, len); if (!S.wall(a) || !S.wall(a + S.sg * (len - 2)) || !S.free(lo - .2, hi + .2, 0, S.depth)) return false;
    S.take(lo - .3, hi + .3, 0, S.depth);
    const [x, z] = S.w(a, 0), seed = 1000 + (seedN = (seedN * 48271) % 2147483647) % 1e6, d = Math.max(S.depth, 2.9);
    const res = L.cafe(NOMESH, n, lcg(seed), -d);
    put(x, KB, z, S.yaw, (M, r) => L.cafe(M, n, r, -d), { seed });
    for (const q of res.seats) seat(...((p) => [p[0], KB + (q.bench ? .44 : .46), p[1]])(S.loc(a, q.x, q.z)), S.yaw + q.yaw, q.bench);
    for (const t of res.tables) { const [tx, tz] = S.loc(a, t.x, t.z); col(tx, tz, .64, .64, .75, KB, S.yaw); }
    spot(...S.loc(a, -1.3, -2.6), S.yaw + PI, 'cafe-waiter'); spot(...S.loc(a, res.maxX - 1.4, -S.depth + .8), S.yaw + PI, 'cafe-customer'); return true;
  };
  const SCOOT = [0xf2ead6, 0x9fc3d6, 0xc8402e, 0x7a9a62, 0xe0c060, 0xd9d4c8, 0x5a7ea8];
  const scooterAt = (x, z, yaw, y) => { pick(SCOOT); parkedScooters.push({ x, y, z, yaw }); colliders.push(colBox(x, z, .72, 1.84, y, y + 1.1, yaw)); }; // the vehicle module draws them
  const scootStrip = (S, a, n) => { for (let i = 0; i < n; i++) { const aa = a + S.sg * i * 2.1, u = S.depth - .45; if (!S.wall(aa) || !S.free(aa - 1, aa + 1, u - .4, S.depth)) continue; S.take(aa - 1, aa + 1, u - .4, S.depth); const [x, z] = S.w(aa, u); scooterAt(x, z, S.yaw + PI / 2 + (r() < .5 ? 0 : PI) + (r() - .5) * .25, KB); } };
  const railAt = (S, a0, a1, u = .22) => { const [lo, hi] = [Math.min(a0, a1), Math.max(a0, a1)], n = Math.round((hi - lo) / 1.7); if (n < 1 || !S.free(lo, hi, u - .1, u + .2)) return; S.take(lo, hi, u - .1, u + .2);
    for (let i = 0; i < n; i += 3) { const k = Math.min(3, n - i), first = S.sg > 0 ? lo + i * 1.7 : hi - i * 1.7; const [x, z] = S.w(first, u); put(x, KB, z, S.yaw, M => P.railing(M, k * 1.7), { far: M => M.box('vc', k * .85, .95, 0, k * 1.7, .08, .06, 0x2c3a30) }); }
    colliders.push(((b) => ({ x0: b[0], x1: b[1], y0: KB, y1: KB + 1.1, z0: b[2], z1: b[3] }))(S.rect(lo, lo + n * 1.7, u - .1, u + .1))); };
  const barrierAt = (S, a) => { if (!S.free(a - 1, a + 1, .05, .55)) return; S.take(a - 1, a + 1, .05, .55); const [x, z] = S.w(a, .3); put(x, KB, z, S.yaw, M => P.stripedBarrier(M)); col(x, z, 1.8, .3, 1.0, KB, S.yaw); };
  const binAt = (S, a) => { if (!S.free(a - .5, a + .5, 0, .9)) return; S.take(a - .5, a + .5, 0, .9); const [x, z] = S.w(a, .5); put(x, KB, z, r() * 6, M => P.bin(M), { detail: true }); col(x, z, .5, .5, 1.0); };
  const boxAt = (S, a) => { const d = S.depth; if (!S.wall(a) || !S.free(a - .5, a + .5, d - .45, d)) return; S.take(a - .5, a + .5, d - .45, d);
    const p1 = (r() * 8) | 0, p2 = r() < .5 ? (r() * 8) | 0 : undefined, [x, z] = S.w(a, d - .02); put(x, KB, z, S.yaw, M => P.elecBox(M, { poster: p1, poster2: p2 }), { detail: true }); const [bx, bz] = S.w(a, d - .17); col(bx, bz, .86, .3, 1.7, KB, S.yaw); };
  const benchAt = (x, z, yaw, y = KB) => { put(x, y, z, yaw, I.bench, { far: M => { M.box('vc', 0, .45, 0, 1.76, .1, .45, 0x6a462a); M.box('vc', 0, .72, -.24, 1.76, .34, .06, 0x6a462a); } }); col(x, z, 1.8, .55, .45, y, yaw); take([x - 1, x + 1, z - 1, z + 1]);
    const s = Math.sin(yaw), c = Math.cos(yaw); for (const k of [-.45, .45]) seat(x + k * c, y + .47, z - k * s, yaw, true); };
  // two chairs and a little table against a wall
  const chairsAt = (x, z, yaw, y) => { const c = Math.cos(yaw), s = Math.sin(yaw), W2 = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], seed = (seedN = (seedN * 48271) % 2147483647);
    put(x, y, z, yaw, (M, r) => { for (const k of [-.55, .55]) M.at(k, 0, 0, -k * 1.4, () => I.plasticChair(M, r)); M.at(0, 0, .12, 0, () => M.model(MODELS['table-square'], 0x8a7a62, .06)); M.at(.06, .72, .1, r() * 6, () => M.model(MODELS.tea, null, .05), .9); }, { seed, detail: true });
    for (const k of [-.55, .55]) { const p = W2(k, 0); seat(p[0], y + .46, p[1], yaw - k * 1.4); } col(x, z, 1.5, .5, .5, y, yaw); };

  // the ways into the microbus station stay clear
  for (const g of MQ.gates) take(g.side === '+x' ? [g.x, 0, g.z - 4.6, g.z + 4.6] : [-66, g.x, g.z - 4.6, g.z + 4.6]);

  // ====================================================================== downtown, near the start: the first street's own arrangement
  for (const [S, a, v] of [[E, -18, 0], [W, -58, 1], [E, 72, 1]]) kioskAt(S, a, v);
  cartAt(W, -30, 'fruit'); cartAt(E, 84, 'fruit'); cartAt(E, 26, 'ful', 0); cartAt(W, 66, 'ful', 1);
  cafeAt(E, -96, 4); cafeAt(W, 16, 4); cafeAt(W, -64, 3); cafeAt(E, 118, 3);
  scootStrip(E, -8, 1); scootStrip(W, -21, 1); scootStrip(W, -84, 1); scootStrip(E, 58, 1); scootStrip(W, 94, 1);
  lamp(E, 34, ['plate0', 'plate1']); lamp(W, 52.5, ['plate1', 'plate0']); lamp(E, -46.5, ['plate3', 'plate3']); lamp(E, 55);
  for (const S of [E, W]) for (let a = S === E ? -96 : -82; a < 140; a += 44) { if (a > 26 && a < 60) continue; lamp(S, a); }
  for (const [S, list] of [[N, [-86, -52, -30, 24, 52, 80]], [So, [-80, -54, -26, 30, 58, 86]]]) for (const a of list) lamp(S, a);
  for (const [S, list] of [[E, [56, 63, 70, 101, -109, -88]], [W, [-85, 72, 100, 126, 5]], [N, [-34, 34]], [So, [-40, 40]]]) for (const a of list) stripTree(S, a, true);
  for (const S of [E, W, N, So]) { const lim = S.axis === 'z' ? [-108, 138] : [-92, 92]; for (let a = lim[0] + 2 + r() * 6; a < lim[1]; a += 15 + r() * 7) if (r() >= .5) stripTree(S, a, false); }
  railAt(E, 19, 33.5); railAt(W, 21, 32.5); railAt(N, 11, 22, .2); railAt(So, 12, 24, .2);
  for (const [S, a] of [[E, -36], [N, 38], [So, -45], [W, -34], [E, 100], [N, -55]]) barrierAt(S, a);
  for (const x of [9.2]) for (const z of [-43.7, -38.3]) { put(x, KB, z, 0, M => P.bollard(M)); col(x, z, .24, .24, .8); }
  for (const [S, list] of [[E, [-100, -26, 48, 110]], [W, [-24, -96, 60, 118]], [N, [18]], [So, [-60]]]) for (const a of list) binAt(S, a);
  for (const [S, list] of [[E, [-104, -76, -52, -30, -12, 16, 62, 92, 122]], [W, [-104, -94, -66, -46, -14, 28, 46, 76, 104, 132]], [N, [-72, -42, 28, 70]], [So, [-70, -36, 36, 76]]]) for (const a of list) boxAt(S, a);
  spot(-20, 37.5, 0, 'lookout'); spot(22, 48.5, PI, 'lookout');

  // ====================================================================== every other pavement, by neighbourhood
  const DENS = { corniche: 1, garden: .8, wall: .85, south: .8, north: 1, cross: .7, main: .25 };
  for (const S of roadStrips) {
    const rd = S.road, id = rd.id, dense = DENS[id], len = [rd.a - 8, rd.b + 8];
    const zoneA = a => zoneAt(...S.w(a, S.depth * .5));
    // lamps
    if (id !== 'main' && id !== 'cross') for (let a = len[0] + (S.s > 0 ? 16 : 5); a < len[1]; a += 25) lamp(S, a);
    else if (id === 'cross') for (let a = 100 + (S.s > 0 ? 6 : 18); a < 158; a += 24) lamp(S, a);
    // cafes, carts, kiosks
    if (id !== 'main') for (let a = len[0] + 14 + r() * 20; a < len[1]; a += (id === 'corniche' || id === 'north' ? 34 : 44) + r() * 26) {
      const zn = zoneA(a), k = r(); if (k > dense) continue;
      if (S.wall(a) && k < .42) cafeAt(S, a, 2 + (r() < .4 ? 1 : 0)); else if (k < .6) kioskAt(S, a, r() < .5 ? 0 : 1); else if (zn !== 'nile' || r() < .5) cartAt(S, a, r() < .55 ? 'fruit' : 'ful', r() < .5 ? 0 : 1); }
    // trees
    for (let a = len[0] + 6 + r() * 6; a < len[1]; a += ({ downtown: 14, nile: 9.5, old: 28, brick: 24 }[zoneA(a)] + r() * 6) * (id === 'main' || id === 'cross' ? 1.3 : 1)) {
      const zn = zoneA(a), palm = r() < { downtown: .2, nile: id === 'corniche' ? .8 : .35, old: .7, brick: .25 }[zn]; if (id === 'main' && a > -110) continue; if (id === 'cross' && Math.abs(a) < 92) continue; stripTree(S, a, palm); }
    // small things
    for (let a = len[0] + 4 + r() * 10; a < len[1]; a += 13 + r() * 14) {
      const zn = zoneA(a), k = r(); if ((id === 'main' && a > -110) || (id === 'cross' && Math.abs(a) < 92)) continue;
      if (zn === 'nile') { if (k < .3) { if (S.free(a - 1.1, a + 1.1, S.depth - .7, S.depth)) { S.take(a - 1.1, a + 1.1, S.depth - .7, S.depth); const [x, z] = S.w(a, S.depth - .45); benchAt(x, z, S.yaw); } } else if (k < .5) binAt(S, a); else if (k < .65) boxAt(S, a); }
      else if (zn === 'brick') { if (k < .25) scootStrip(S, a, 1 + (r() * 2 | 0)); else if (k < .45 && S.wall(a) && S.free(a - 1, a + 1, S.depth - .9, S.depth)) { S.take(a - 1, a + 1, S.depth - .9, S.depth); const [x, z] = S.w(a, S.depth - .45), kk = r(); put(x, KB, z, S.yaw, kk < .4 ? (M, r) => A.crates(M, r, 4) : kk < .7 ? I.rubble : I.cementBags, { detail: true }); col(x, z, 1.2, .7, .5, KB, S.yaw); } else if (k < .6) binAt(S, a); else if (k < .7 && S.wall(a) && S.free(a - 1.2, a + 1.2, S.depth - 1, S.depth)) { S.take(a - 1.2, a + 1.2, S.depth - 1, S.depth); chairsAt(...S.w(a, S.depth - .35), S.yaw, KB); } }
      else if (zn === 'old') { if (k < .25 && S.wall(a) && S.free(a - 1.2, a + 1.2, S.depth - 1, S.depth)) { S.take(a - 1.2, a + 1.2, S.depth - 1, S.depth); chairsAt(...S.w(a, S.depth - .35), S.yaw, KB); } else if (k < .45 && S.wall(a) && S.free(a - .6, a + .6, S.depth - .8, S.depth)) { S.take(a - .6, a + .6, S.depth - .8, S.depth); const [x, z] = S.w(a, S.depth - .45); put(x, KB, z, S.yaw, M => A.zeer(M)); col(x, z, .7, .7, 1.3); } else if (k < .6) binAt(S, a); else if (k < .72) scootStrip(S, a, 1); }
      else { if (k < .2) boxAt(S, a); else if (k < .4) binAt(S, a); else if (k < .55) scootStrip(S, a, 1); else if (k < .65) barrierAt(S, a); else if (k < .72) railAt(S, a, a + 8.5); }
    }
    // somebody to talk to and somebody waiting at the kerb
    for (let a = len[0] + 20 + r() * 30; a < len[1]; a += 55 + r() * 40) { if (S.free(a - 1.2, a + 1.2, .9, 2.0)) spot(...S.w(a, 1.3), S.yaw + PI / 2, 'talk'); if (S.free(a + 5, a + 6, .2, .8)) spot(...S.w(a + 5.5, .5), S.yaw, 'lookout'); }
  }

  // ====================================================================== overhead cables on the roads
  const wireAcross = (axis, v, c, half, n, sag, y0 = 6.2, boxes = true) => {
    const p = a => axis === 'x' ? [c + a, v] : [v, c + a]; // strung across along `axis`
    if (!hasWall(...p(-half - .4)) || !hasWall(...p(half + .4))) return;
    const ya = y0 + r() * 2.6, yb = ya + (r() - .5) * 1.2, jit = [...Array(n)].map(() => [r() * .4, r() * .8]), [mx, mz] = p(0);
    put(mx, 0, mz, 0, M => { for (let k = 0; k < n; k++) { const [x0, z0] = p(-half), [x1, z1] = p(half), o = k * .13, ox = axis === 'x' ? 0 : o, oz = axis === 'x' ? o : 0; M.cable('vc', [x0 - mx + ox, ya + k * .1 + jit[k][0], z0 - mz + oz], [x1 - mx + ox, yb + k * .1, z1 - mz + oz], sag + jit[k][1] * .5, .011, WIRE); }
      if (boxes) for (const [a, y] of [[-half, ya], [half, yb]]) { const [x, z] = p(a); M.box('paint', x - mx, y + .1, z - mz, .12, .35, .3, 0x3a3a38); } });
  };
  for (let z = -106; z < 138; z += 24 + r() * 8) { if (z > 28 && z < 56) continue; wireAcross('x', z, 0, 9.4, 2 + (r() * 3 | 0), .45); }
  for (let x = -112; x < 150; x += 22 + r() * 8) { if (Math.abs(x) < 10 || Math.abs(x + 66) < 8) continue; wireAcross('z', x, 43, 6.9, 2, .5, 6, false); }
  for (let x = -55; x < 152; x += 6 + r() * 7) wireAcross('z', x, 140, 6.9, x > -20 ? 3 + (r() * 3 | 0) : 2, .5, 5.2, false);
  for (let z = -108; z < 138; z += 12 + r() * 9) wireAcross('x', z, 160, 7.9, 2, .6, 5.4, false);

  // ====================================================================== the promenade and the river wall
  const PX = -146;
  for (const [z0, z1] of [[-126, 36], [50, 148.6]]) for (let z = z0; z < z1 - .5; z += 9.6) { const len = Math.min(9.6, z1 - z); put(PX - .2, KB, z, -PI / 2, M => I.parapet(M, len, false), { far: M => I.parapet(M, len, true) }); }
  colliders.push({ x0: -146.4, x1: -145.75, y0: -4, y1: KB + 1.1, z0: -127, z1: 36.1 }, { x0: -146.4, x1: -145.75, y0: -4, y1: KB + 1.1, z0: 49.9, z1: 149 });
  for (const [z0, z1] of [[-330, 36.1], [49.9, 330]]) for (let z = z0; z < z1 - .5; z += 12) { const len = Math.min(12, z1 - z), near = z > -150 && z < 175; put(PX - .15, 0, z, -PI / 2, (M, r) => I.embankment(M, len, r, !near), { far: (M, r) => I.embankment(M, len, r, true) }); }
  const inPromEnd = z => z > -123 && z < 145 && (z < 32 || z > 54);
  for (let z = -119; z < 146; z += 10.5) if (inPromEnd(z)) tree(-138.6, z + (r() - .5), true, KB, true, 1.05);
  for (let z = -114; z < 146; z += 10.5) { if (!inPromEnd(z)) continue; const k = r(); if (k < .72) benchAt(-143.7 + r() * .2, z, -PI / 2); else { put(-143.6, KB, z, -PI / 2, (M, r) => I.bed(M, r, 3.2, 1.2, false)); take([-144.4, -142.8, z - 1.8, z + 1.8]); } }
  for (let z = -119.5; z < 147; z += 17) if (inPromEnd(z)) lampAt(-145.25, z, null);
  // tea carts, and the three carts that sell food (drawn by food.js; web/mods/quests/food.js does the buying)
  const foodCarts = [];
  for (const [z, kind] of [[-96, 'tea'], [-61.25, 'corn'], [-19.25, 'hommos'], [12.25, 'potato'], [64.75, 'corn'], [85.75, 'hommos'], [106.75, 'potato'], [130, 'tea']]) {
    const x = -141.4, yaw = -PI / 2, food = kind !== 'tea';
    if (food) foodCarts.push({ kind, x, y: KB, z, yaw: yaw + PI }); else put(x, KB, z, yaw + PI, I.teaCart, { far: M => M.box('vc', 0, .8, 0, 1.6, 1.0, .9, 0x3a708c) });
    col(x, z, food ? 2 : 1.7, 1.0, 1.15, KB, yaw); take([x - 1.4, x + (food ? 2.6 : 1.2), z - 1.6, z + 1.6]);
    spot(x - .95, z + (food ? 0 : .3), yaw + PI, kind + '-vendor'); if (food) spots[spots.length - 1].must = true;
    spot(x + 1.0, z - (food ? 1.15 : .4), yaw, kind + '-customer'); if (!food) spot(x + 1.1, z + .6, yaw, kind + '-customer');
    if (kind === 'tea') for (const dz of [-3, 3]) chairsAt(x - .4, z + dz, PI / 2 * (dz > 0 ? 1 : 1) - PI, KB);
  }
  for (let z = -108; z < 140; z += 31) if (inPromEnd(z)) { spot(-142, z + 4, 0, 'talk'); spot(-145, z + 9, -PI / 2, 'lookout'); }
  // under the bridge the quay runs on as its abutment, with a barred arch
  put(PX - .15, 0, 43, -PI / 2, (M, r) => I.abutment(M, 13.8, r), { far: (M, r) => I.abutment(M, 13.8, r, true) });
  // stand-in houseboats until boats.js is there, moored clear of the bridge
  if (!boats) [-108, -84, -46, -12, 14, 78, 108, 134].forEach((z, i) => { const x = -150.8 - r() * 1.2, yaw = (r() - .5) * .06; put(x, 0, z, yaw, (M, r) => I.houseboat(M, r, false), { far: (M, r) => I.houseboat(M, r, true) }); put(-148.2, 0, z - 3, -PI / 2 * -1 - PI, I.gangway); setHull(i, x, z, yaw, 7.65, 2.8, 0, .6); });

  // ====================================================================== the bridge, from the promenade to the far bank
  for (let x = -146; x > -299; x -= 11) { const x0 = Math.max(-300, x - 11), len = x - x0; put(x0, 0, 43, 0, M => I.bridgeSpan(M, len, false), { far: M => I.bridgeSpan(M, len, true) }); }
  for (let x = -166; x > -300; x -= 23) put(x, 0, 43, 0, (M, r) => I.pier(M, r, false), { far: (M, r) => I.pier(M, r, true) });
  colliders.push({ x0: -300.2, x1: -145.9, y0: -4, y1: KB + 1.1, z0: 35.75, z1: 36.35 }, { x0: -300.2, x1: -145.9, y0: -4, y1: KB + 1.1, z0: 49.65, z1: 50.25 });
  for (let x = -152; x > -300; x -= 18) for (const z of [36.6, 49.4]) lampAt(x, z, null);
  seedN = (seedN * 48271) % 2147483647; // where the works barrier stood before the bridge was opened
  spot(-168, 37.6, PI, 'lookout'); spot(-182, 48.4, 0, 'lookout'); spot(-160, 48.2, -PI / 2, 'talk');

  // ====================================================================== where the promenade and the corniche stop
  for (const [zz, yaw] of [[148.9, PI], [-127, 0]]) {
    const f = yaw === 0 ? 1 : -1;
    // promenade: a shut gate with fencing; beyond the road side: works hoarding
    put(-141.7, KB, zz, yaw, M => I.ironGate(M, 3.6, false), { far: M => I.ironGate(M, 3.6, true) });
    for (const [x0, x1] of [[-146, -144.2], [-139.2, -118.5]]) put(f > 0 ? x0 : x1, KB, zz, yaw, (M, r) => I.hoarding(M, x1 - x0, r, false), { far: (M, r) => I.hoarding(M, x1 - x0, r, true) });
    colliders.push({ x0: -146.4, x1: -118.3, y0: 0, y1: 3, z0: zz - .4, z1: zz + .4 });
    for (let x = -144; x < -119; x += 4.2) tree(x + r(), zz - f * (2.6 + r() * 3), r() < .45, KB, false, 1.1);
  }

  // ====================================================================== the square (midan)
  const beds = (x0, x1, cx, cz, hole) => { // four beds round a crossing of paths
    for (const [bx0, bx1] of [[x0 + 3, cx - 1.8], [cx + 1.8, x1 - 3]]) for (const [bz0, bz1] of [[SQUARE.z0 + 3, cz - 1.5], [cz + 1.5, SQUARE.z1 - 3]]) {
      const inX = bx0 < cx ? 1 : -1, w = bx1 - bx0 - hole, d = bz1 - bz0, mx = inX > 0 ? bx0 + w / 2 : bx1 - w / 2, mz = (bz0 + bz1) / 2;
      put(mx, KB, mz, 0, (M, r) => I.bed(M, r, w, d, false), { far: (M, r) => I.bed(M, r, w, d, true) }); colliders.push({ x0: mx - w / 2, x1: mx + w / 2, y0: KB, y1: KB + .2, z0: mz - d / 2, z1: mz + d / 2 }); take([mx - w / 2, mx + w / 2, mz - d / 2, mz + d / 2]);
      tree(mx - inX * (w / 2 - 2.2), mz, true, KB + .1, false, 1.1); tree(cx === 41 && inX > 0 ? 37.6 : mx + inX * (w / 2 - 3), mz + (r() - .5), false, KB + .1, false, .95); /* by the ahwa they stand at its far end, clear of its sign */ /* the beds west of the monument keep their ficus well back, so it shows from the west */ if (w > 12 && !(cx === 41 && inX > 0)) tree(mx + (r() - .5) * 3, mz + (r() - .5) * 2, r() < .6, KB + .1, false); }
  };
  { const cz = -98.75, fx = -34.25, mx = 41;
    beds(SQUARE.x0, -9.5, fx, cz, 3.4); beds(9.5, SQUARE.x1, mx, cz, 3.4);
    put(fx, KB, cz, 0, (M, r) => I.fountain(M, r, false), { far: (M, r) => I.fountain(M, r, true) }); col(fx, cz, 6.6, 6.6, .55); take([fx - 4, fx + 4, cz - 4, cz + 4]);
    put(mx, KB, cz, PI / 4, (M, r) => I.monument(M, r, false), { far: (M, r) => I.monument(M, r, true) }); col(mx, cz, 5.2, 5.2, .7); col(mx, cz, 2.3, 2.3, 9); take([mx - 3.5, mx + 3.5, cz - 3.5, cz + 3.5]);
    for (const [cx, rr] of [[fx, 5.4], [mx, 4.8]]) { for (const [dx, dz, yaw] of [[-2.1, -rr, 0], [2.1, -rr, 0], [-2.1, rr, PI], [2.1, rr, PI]]) benchAt(cx + dx, cz + dz, yaw); spot(cx - rr, cz - 1, PI / 2, 'talk'); spot(cx + rr, cz + 1.5, -PI / 2, 'lookout'); }
    for (let x = SQUARE.x0 + 5; x < SQUARE.x1 - 4; x += 9) { if (Math.abs(x) < 13) continue; if (r() < .7) benchAt(x + 2, SQUARE.z1 - 1.4, PI); lampAt(x - 1.5, SQUARE.z0 + 1.3, null); if (r() < .6) lampAt(x + 2.5, SQUARE.z1 - 2.6, null); }
    for (const x of [-56.8, -11.8, 11.8, 71.8]) for (const z of [-106, -91]) tree(x, z, true, KB, true);
    for (const [x, z, v] of [[-12.6, -98, 0], [70.6, -98.8, 1]]) { put(x, KB, z, x < 0 ? -PI / 2 : -PI / 2, (M, r) => L.kiosk(M, r, v), { far: M => M.box('vc', 0, 1.2, 0, 1.6, 2.4, 1.5, 0x2e5c44) }); col(x, z, 1.5, 1.6, 2.4); spot(x, z, -PI / 2, 'kiosk-vendor'); spot(x - 1.7, z, PI / 2, 'kiosk-customer'); }
    for (const [x, z] of [[-48, -90.4], [24, -107.5]]) { put(x, KB, z, z > -100 ? PI : 0, (M, r) => L.fulCart(M, r, 1)); col(x, z, 1.7, 1, 1.2); spot(x, z + (z > -100 ? .9 : -.9), z > -100 ? PI : 0, 'ful-vendor'); spot(x, z + (z > -100 ? -1.3 : 1.3), z > -100 ? 0 : PI, 'ful-customer'); }
  }
  // villa gardens along the Nile side: low hedges at the foot of the walls on the garden street
  for (const s of [-1, 1]) { const S = stripOf('garden', s); for (let a = -116; a < 138; a += 5.2) if (S.wall(a) && r() < .7 && S.free(a - 1.8, a + 1.8, S.depth - .6, S.depth)) { S.take(a - 1.8, a + 1.8, S.depth - .6, S.depth); const [x, z] = S.w(a, S.depth - .3); put(x, KB, z, S.yaw, (M, r) => { M.box('vc', 0, .14, 0, 3.4, .28, .5, rgb(170, 154, 128)); M.box('hedge', 0, .46, 0, 3.3, .38, .42, rgb(62, 92, 34)); for (let k = -1.5; k <= 1.5; k += .3) I.tuft(M, r, k, .56, 0, .16, .7 + r() * .3); }, { far: M => M.box('vc', 0, .35, 0, 3.4, .7, .5, 0x3a4c24) }); col(x, z, 3.4, .5, .5, KB, S.yaw); } }

  // ====================================================================== lanes
  for (const l of LANES) {
    const minFree = l.tuktuk ? 3 : 2, sides = [-1, 1].map(s => { const S = strip(l.axis, l.c + s * l.w, -s, l.w); // u is measured from the wall towards the middle
      let iv = [[l.a + 1, l.b - 1]]; for (const o of LANES) if (o.axis !== l.axis && l.c >= o.a - 1 && l.c <= o.b + 1) iv = subtract(iv, o.c - o.w - .4, o.c + o.w + .4);
      for (const g of GATES) if (g.axis === l.axis && Math.abs((l.axis === 'x' ? (g.z0 + g.z1) : (g.x0 + g.x1)) / 2 - l.c) < 2) iv = subtract(iv, (l.axis === 'x' ? g.x0 : g.z0) - .5, (l.axis === 'x' ? g.x1 : g.z1) + .5);
      S.yaw += PI; S.iv = iv; S.used = []; S.wallAt = a => hasWall(...S.w(a, -.4)); return S; });
    // takes `len` of wall on side S, `d` deep, if the middle of the lane stays clear; returns the point at distance u from the wall
    const fit = (S, a, len, d) => { const other = sides[0] === S ? sides[1] : sides[0], a0 = a - len / 2, a1 = a + len / 2;
      let od = 0; for (const u of other.used) if (u[0] < a1 + .6 && u[1] > a0 - .6) od = Math.max(od, u[2]);
      if (2 * l.w - d - od < minFree + .1 || !S.wallAt(a0 + .1) || !S.wallAt(a1 - .1) || !S.free(a0, a1, 0, d)) return false;
      S.take(a0, a1, 0, d); S.used.push([a0, a1, d]); return true; };
    const [p0, p1] = sides, both = () => sides[r() < .5 ? 0 : 1];
    const stallAt = (S, a, type) => { if (!fit(S, a, 2.9, 1.3)) return false; const [x, z] = S.w(a, .02), [fx, fz] = [Math.sin(S.yaw), Math.cos(S.yaw)];
      const fn = { clothes: A.clothesStall, lantern: A.lanternStall, spice: A.spiceStall, rug: A.rugStall, copper: I.copperStall }[type];
      put(x, 0, z, S.yaw, (M, r) => fn(M, r), { far: M => { M.box('vc', 0, .45, .6, 2.3, .9, .9, type === 'copper' ? 0x8a5a36 : 0x7a5a40); M.box('vc', 0, 2.65, .65, 2.6, .12, 1.3, [0x9a4a3c, 0x3f6a80, 0xb08030][(a | 0) % 3 === 0 ? 0 : (a | 0) & 1 ? 1 : 2]); } });
      const [bx, bz] = S.w(a, .65); col(bx, bz, 2.4, 1.3, 2.3, 0, S.yaw); spot(x + fx * 1.05, z + fz * 1.05, S.yaw, 'stall-vendor'); const q = S.w(a - .4, 1.9); spot(q[0], q[1], S.yaw + PI, 'stall-customer'); return true; };
    const wallThing = (S, a, kind) => { // small clutter against a wall
      const size = { crates: [1.1, .6], zeer: [.8, .75], scooter: [1.9, .75], chairs: [1.8, .8], barrel: [.7, .65], rubble: [1.6, .9], bags: [1, .7], rebar: [3.2, .4], bench: [1.9, .6], plant: [1.2, .5] }[kind];
      if (!fit(S, a, size[0], size[1])) return false; const [x, z] = S.w(a, size[1] / 2), yaw = S.yaw;
      if (kind === 'chairs') { const [cx, cz] = S.w(a, .35); chairsAt(cx, cz, yaw, 0); return true; }
      if (kind === 'scooter') { scooterAt(x, z, yaw + PI / 2 + (r() < .5 ? 0 : PI), 0); return true; }
      if (kind === 'bench') { benchAt(x, z, yaw, 0); return true; }
      put(x, 0, z, yaw + (kind === 'barrel' || kind === 'zeer' ? r() * 6 : 0), { crates: (M, r) => A.crates(M, r, 3 + (r() * 3 | 0)), zeer: M => A.zeer(M), barrel: I.barrel, rubble: I.rubble, bags: I.cementBags, rebar: I.rebar, plant: (M, r) => { for (const k of [-.35, .3]) { M.cyl('vc', k, 0, 0, .2, .15, .34, rgb(160, 92, 60), 8); I.tuft(M, r, k, .3, 0, .3 + r() * .2); } } }[kind], { detail: kind !== 'zeer' });
      if (kind !== 'rebar') colliders.push(colBox(x, z, size[0], size[1], 0, kind === 'zeer' ? 1.3 : .6, yaw)); return true; };
    const along = (step, jit, fn) => { for (let a = l.a + 3 + r() * jit; a < l.b - 2; a += step + r() * jit) fn(a); };
    const overheadCables = (step, n, lo, hi) => along(step, step * .6, a => { const S = p0; if (!S.wallAt(a)) return; const ys = [...Array(n + (r() * 3 | 0))].map(() => [lo + r() * (hi - lo), lo + r() * (hi - lo), (r() - .5) * 3, .15 + r() * .6]);
      const [mx, mz] = l.axis === 'z' ? [l.c, a] : [a, l.c]; put(mx, 0, mz, l.axis === 'z' ? 0 : -PI / 2, M => { for (const [ya, yb, skew, sag] of ys) M.cable('vc', [-l.w, ya, 0], [l.w, yb, skew], sag, .009, WIRE); }); });
    // cloth shades and strings of bulbs, in pieces so each belongs to one chunk
    const shades = (from, to, step, kind) => { let k = 0; for (let a = from; a < to; a += step, k++) { const len = Math.min(step * (.45 + r() * .15), to - a); if (len < 2) break; const id = k, [mx, mz] = l.axis === 'z' ? [l.c, a] : [a, l.c];
      put(mx, 0, mz, l.axis === 'z' ? -PI / 2 : 0, (M, r) => shade(M, r, len, l.w, id, kind), { far: M => M.quad('vc', [[0, 3.6 + id % 19 * .02, -l.w], [len, 3.6 + id % 19 * .02, -l.w], [len, 3.6 + id % 19 * .02, l.w], [0, 3.6 + id % 19 * .02, l.w]], [0x8a4438, 0x3a5c70, 0x8a6c30][id % 3], [0, 0, 1, 1], true) }); } };

    if (l.id === 'alley') { // the downtown market alley, as before
      const stalls = [[-1, 14.2, 'clothes'], [-1, 19.8, 'lantern'], [-1, 27, 'rug'], [-1, 33.5, 'clothes'], [-1, 40.5, 'spice'], [-1, 47.5, 'clothes'], [-1, 54.5, 'rug'], [1, 16.5, 'spice'], [1, 23, 'rug'], [1, 29.5, 'lantern'], [1, 37, 'clothes'], [1, 44, 'copper'], [1, 50.5, 'spice'], [1, 57, 'rug']];
      for (const [s, a, t] of stalls) stallAt(sides[s < 0 ? 0 : 1], a, t);
      for (const [a, s] of [[19.7, 1], [26.3, 1], [23.4, 0]]) wallThing(sides[s], a, 'scooter'); for (const [a, s] of [[33.2, 1], [37, 0]]) wallThing(sides[s], a, 'zeer'); for (const [a, s] of [[31.3, 1], [58.6, 0], [13, 1], [70, 0]]) wallThing(sides[s], a, 'crates');
      shades(13.5, 56, 17, 'cloth'); shades(21, 60, 4.4, 'bulbs');
    } else if (l.zone === 'old') {
      const main = l.w > 3, market = !!l.market;
      if (market) along(main ? 4.2 : 6.5, 3, a => { const S = both(); if (r() < .75) stallAt(S, a, pick(['spice', 'copper', 'lantern', 'rug', 'spice', 'copper', 'clothes'])); if (main && r() < .7) stallAt(sides[0] === S ? p1 : p0, a + 1.4, pick(['spice', 'copper', 'lantern', 'rug'])); });
      along(market ? 7 : 4.5, 4, a => { const S = both(), k = r(); wallThing(S, a, k < .22 ? 'zeer' : k < .42 ? 'crates' : k < .62 ? 'chairs' : k < .72 ? 'bench' : k < .85 ? 'plant' : 'barrel'); });
      along(8.5, 2, a => { const S = sides[Math.abs((a / 8.5) | 0) % 2]; if (!S.wallAt(a) || !S.inside(a - .5, a + .5)) return; const [x, z] = S.w(a, 0); put(x, 0, z, S.yaw, I.wallLantern, { far: M => M.sph('emis', 0, 3.0, .66, .09, .13, .09, rgb(255, 170, 80), 6, 4) }); const [lx, lz] = S.w(a, .66); lampPositions.push({ x: lx, y: 3.0, z: lz }); });
      shades(l.a + 6, l.b - 5, main ? 13 : 16, 'cloth'); shades(l.a + 11, l.b - 5, main ? 10 : 14, market ? 'lanterns' : 'bulbs');
      along(18, 14, a => { if (p0.inside(a - 1, a + 1)) { const [x, z] = p0.w(a, l.w * .8); spot(x, z, l.axis === 'z' ? 0 : PI / 2, 'talk'); } });
    } else if (l.zone === 'brick') {
      if (l.market) along(6, 3, a => { const S = both(); if (r() < .7) stallAt(S, a, pick(['spice', 'clothes', 'clothes', 'copper'])); });
      if (l.id === 'brick5') { const a = l.b - 1.6, [x, z] = [l.c, a]; put(x, 0, z, PI, I.goal); col(x, z + .2, 2.1, .4, 1.3, 0); }
      along(2.3, 1.8, a => { if (l.id === 'brick5' && a > l.b - 8) return; const S = both(), k = r(); wallThing(S, a, k < .25 ? 'chairs' : k < .42 ? 'scooter' : k < .56 ? 'crates' : k < .68 ? 'barrel' : k < .78 ? 'rubble' : k < .86 ? 'bags' : k < .92 ? 'rebar' : 'plant'); });
      overheadCables(3.4, 3, 3.6, 7.2);
      along(20, 12, a => { const S = both(); if (!S.wallAt(a)) return; const [x, z] = S.w(a, .2); put(x, 0, z, S.yaw, I.poleLamp, { far: I.poleLamp }); colliders.push(colBox(x, z, .3, .3, 0, 6)); const [lx, lz] = S.w(a, 1.3); lampPositions.push({ x: lx, y: 6.3, z: lz }); S.take(a - .3, a + .3, 0, .4); });
      along(22, 16, a => { if (p0.inside(a - 1, a + 1)) { const [x, z] = p0.w(a, l.w * .75); spot(x, z, l.axis === 'z' ? 0 : PI / 2, 'talk'); } });
    } else { // the quiet lane by the river, with trees
      along(9, 3, a => { const S = sides[Math.abs((a / 9) | 0) % 2]; if (!fit(S, a, 1.6, .9)) return; const [x, z] = S.w(a, .5); tree(x, z, r() < .35, 0, true, .85); });
      along(17, 8, a => wallThing(both(), a, 'bench'));
      along(13, 7, a => wallThing(both(), a, 'plant'));
      along(30, 10, a => { const S = both(); if (!fit(S, a, .6, .6)) return; const [x, z] = S.w(a, .3); lampAt(x, z, null, 0); });
    }
  }
  function shade(M, r, len, w, id, kind) { // local +x along the lane, walls at z = -w and +w
    if (kind === 'cloth') {
      const y = 3.5 + r() * .25, sag = .34 + r() * .15, ph = r() * 6, z0 = -w + .05, z1 = w - .05;
      for (let x = 0, k = 0; x < len - .01; x += 1.35, k++) { const xe = Math.min(len, x + 1.35); M.sw = .5;
        M.surface('cloth', (u, v) => { const X = x + (xe - x) * u; return [X, y - sag * 4 * v * (1 - v) + (.045 * Math.sin(X * 2.3 + ph + v * 2.2) + .03 * Math.sin(X * 5.1 - v * 3)) * Math.sin(Math.PI * v), z0 + (z1 - z0) * v]; }, 3, 5, 0xffffff, L.CLOTH_UV['stripe' + ((id + k) % 6)], true); M.sw = 0; }
      for (const xe of [0, len]) M.cable('vc', [xe, y, -w + .02], [xe, y, w - .02], sag, .008, 0x33281c, 7);
      for (let i = 0; i < 10; i++) { const t = (i + .5) / 10, yy = y - sag * 4 * t * (1 - t), zz = z0 + (z1 - z0) * t; M.sw = .8; M.quad('cloth', [[0, yy, zz - .05], [0, yy, zz + .05], [-.015, yy - .06 - r() * .12, zz + .045], [-.015, yy - .1, zz - .045]], 0xcfc4a6, L.CLOTH_UV['stripe' + (id % 6)], true); M.sw = 0; }
    } else {
      const y = 4.1 + r() * .4, sag = .25, cols = [rgb(255, 210, 120), rgb(255, 238, 190), rgb(255, 120, 80), rgb(120, 190, 255), rgb(255, 170, 60)];
      M.cable('vc', [0, y, -w + .02], [.4, y, w - .02], sag, .006, 0x1a1a18, 9);
      for (let i = 1; i < 9; i++) { const t = i / 9, bz = -w + 2 * w * t, by = y - sag * 4 * t * (1 - t) - .06; M.cyl('vc', .4 * t, by, bz, .012, .012, .05, 0x222222, 4); M.sph('emis', .4 * t, by - .03, bz, .032, .04, .032, cols[(r() * 5) | 0], 5, 3); }
      if (kind === 'lanterns') for (const t of [.32, .68]) { const zz = -w + 2 * w * t, yy = y - sag * 4 * t * (1 - t); M.tube('vc', [[.4 * t, yy, zz], [.4 * t, 3.55, zz]], .004, 0x222222); L.lantern(M, .4 * t, 3.05 + r() * .1, zz, 1.3, r() < .2); }
    }
  }
  // washing across the brick lanes and the market alley
  for (const l of LANES) if (l.zone === 'brick' || l.id === 'alley') for (let a = l.a + 9 + r() * 12; a < l.b - 3; a += 19 + r() * 16) {
    const [mx, mz] = l.axis === 'z' ? [l.c, a] : [a, l.c]; if (!hasWall(mx + (l.axis === 'z' ? l.w + .4 : 0), mz + (l.axis === 'z' ? 0 : l.w + .4))) continue; const y = 5.4 + r() * 1.4;
    put(mx, 0, mz, l.axis === 'z' ? -PI / 2 : 0, (M, r) => { M.cable('vc', [0, y, -l.w], [1, y + .2, l.w], .45, .005, 0x333333, 12); for (let i = 0; i < 6; i++) { const t = (i + .8) / 7; M.at(t, y + .2 * t - .45 * 4 * t * (1 - t) - .02, -l.w + 2 * l.w * t, PI / 2 + (r() - .5) * .4, () => { M.sw = 1; M.quad('cloth', [[-.22, -.65, 0], [.22, -.65, 0], [.22, 0, 0], [-.22, 0, 0]], 0xffffff, L.CLOTH_UV['garm' + ((r() * 9) | 0)], true); M.sw = 0; }); } });
  }

  // parts of their own: the food carts and the microbus station (the city still opens without them)
  const extra = async (file, fn, ...a) => { try { return await (await import(file))[fn](group, ...a); } catch (e) { console.warn('street part not loaded:', file, String(e.stack || e).slice(0, 300)); return null; } };
  async function extraOwn(file, fn) { try { return await (await import(file))[fn]({ mats, lampAt, test: opts.test }); } catch (e) { console.warn('street part not loaded:', file, String(e.stack || e).slice(0, 300)); return null; } }
  const [food, mawqaf] = await Promise.all([extra('./food.js', 'makeFood', foodCarts, { test: opts.test }), extra('./mawqaf.js', 'makeMawqaf', { put, col, spot, seat, lampAt, take, tree, r, spots, seats, mats, colliders, test: opts.test })]);

  // ---------- the older streets are done: clear the new opening in the east rim (the tunnel road and the houses that are gone)
  older = false;
  { const gone = (x, z) => x > 164.2 && x < 182 && ((z > 36 && z < 50) || (x > 166.6 && z > 36 && z < 60)), wire = it => it.y === 0 && it.x === 160 && it.z > 35 && it.z < 60;
    const sift = (a, keep) => { let n = 0; for (const v of a) if (keep(v)) a[n++] = v; a.length = n; }, out = v => !gone(v.x, v.z) && !wire(v), mid = b => !gone((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    for (const c of chunks) for (const k of ['items', 'fars', 'fic', 'pal']) sift(c[k], out);
    sift(colliders, mid); sift(seats, out); sift(spots, out); sift(lampPositions, out); sift(parkedScooters, out); }

  // ---------- the ahwa on the square (mods/ahwa.js, town/ahwa.js): the flower bed, the bench and the lamp that stood on its ground go; the trees stay
  { const A = { x0: 12, x1: 36.5, z0: -98, z1: -88.2 }, trees = chunks.flatMap(c => [...c.fic, ...c.pal]), tree = v => trees.some(t => Math.abs(t.x - v.x) < .05 && Math.abs(t.z - v.z) < .05);
    const out = v => !(v.x > A.x0 && v.x < A.x1 && v.z > A.z0 && v.z < A.z1) || tree(v), mid = b => out({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }), sift = (a, keep) => { let n = 0; for (const v of a) if (keep(v)) a[n++] = v; a.length = n; };
    for (const c of chunks) for (const k of ['items', 'fars']) sift(c[k], out); sift(colliders, mid); sift(seats, out); sift(spots, out); sift(lampPositions, out); }

  // ---------- the hero shop on the square (mods/shop.js): its ground is cleared of the two east beds and their trees
  { const A = { x0: 46, x1: 70, z0: -108, z1: -92 }, out = v => !(v.x > A.x0 && v.x < A.x1 && v.z > A.z0 && v.z < A.z1), mid = b => out({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }), sift = (a, keep) => { if (!a) return; let n = 0; for (const v of a) if (keep(v)) a[n++] = v; a.length = n; };
    for (const c of chunks) for (const k of ['items', 'fars', 'fic', 'pal']) sift(c[k], out); sift(colliders, mid); sift(seats, out); sift(spots, out); sift(lampPositions, out); }
  // ---------- the flyover and the tunnel: parts of their own too; a missing or broken file never stops the city
  const big = (await Promise.all([extraOwn('./flyover.js', 'makeFlyover'), extraOwn('./tunnel.js', 'makeTunnel')])).filter(Boolean);
  const nc = await extraOwn('./newcairo.js', 'makeNewCairo'); if (nc) { big.push(nc); for (const v of nc.seats || []) seats.push({ zone: zoneAt(v.x, v.z), ...v }); for (const v of nc.spots || []) spots.push({ zone: zoneAt(v.x, v.z), ...v }); }
  const station = await extraOwn('./station.js', 'makeStation'); if (station) { big.push(station); for (const v of station.seats || []) seats.push({ zone: zoneAt(v.x, v.z), ...v }); for (const v of station.spots || []) spots.push({ zone: zoneAt(v.x, v.z), ...v }); }
  for (const p of big) { if (p.group && p.group.parent !== group) group.add(p.group); for (const c of p.colliders || []) colliders.push(c); for (const l of p.lampPositions || []) lampPositions.push(l); }

  // ====================================================================== the wider city (its own random stream)
  r = lcg(880301); seedN = 700001;
  for (const c of colliders.slice()) if (c.y0 < 2.5 && (c.x1 < -300 || c.x0 > 150 || c.z1 < -140)) take([c.x0 - .4, c.x1 + .4, c.z0 - .4, c.z1 + .4]); // nothing inside a pier or a portal
  junctions(ROADS.filter(o => o.id !== 'october'), (x, z) => surface(x, z) === 'road');
  junctions(ROADS.filter(o => o.id === 'october' || o.id === 'wallS'), (x, z) => surface(x, z) === 'road' && (x > 150 || x < -384));

  const newStrips = [];
  { const road = id => ROADS.find(o => o.id === id);
    const add = (id, area, ivOf, list = ROADS) => { const rd = road(id); for (const s of [-1, 1]) { const S = strip(rd.axis, rd.c + s * rd.road, s, rd.walk - rd.road); S.road = rd; S.area = area; S.iv = stripIv(rd, s, list, ivOf ? ivOf.map(v => [...v]) : [[rd.a - rd.ea, rd.b + rd.eb]]); newStrips.push(S); } };
    add('wcorn', 'west'); add('dokki', 'west'); add('wsouth', 'west');
    add('bridge', 'west', [[-396 - 8.5, -309.8]]);
    add('wallS', 'south'); add('newc', 'nc');
    add('tunnel', 'south', [[168, HILL.x0 - 1.5]]); add('tunnel', 'nc', [[HILL.x1 + 1.5, 328.5]]);
    add('october', 'south', [[152, NC.x0]]); add('october', 'nc', [[NC.x0, 327]]); add('october', 'west', [[-403, -386]]); // only where the flyover's road is on the ground
    for (const S of newStrips) if (S.axis === 'z') for (const [lo, hi] of [[-177.5, -158.5]]) if (S.road.c > -384 && S.road.c < 150) S.iv = subtract(S.iv, lo, hi);
  }
  const every = (S, first, step, jit, fn) => { for (const [a, b] of S.iv) for (let v = a + first; v < b - 1; v += step + r() * jit) fn(v); };
  const cornerPosts = S => { for (const [a, b] of S.iv) if (b - a > 8) for (const v of [a + .5, a + 1.7, b - 1.7, b - .5]) if (S.free(v - .15, v + .15, .1, .45)) { S.take(v - .15, v + .15, .1, .45); const [x, z] = S.w(v, .28); put(x, KB, z, 0, M => P.bollard(M), { detail: true }); col(x, z, .24, .24, .8); } };
  const against = (S, a, len, deep) => { const d = S.depth; if (!S.wall(a) || !S.free(a - len / 2, a + len / 2, d - deep, d)) return null; S.take(a - len / 2, a + len / 2, d - deep, d); return S.w(a, d - deep / 2); };
  const hedge = (S, a) => { const p = against(S, a, 3.6, .55); if (!p) return; const [x, z] = p; put(x, KB, z, S.yaw, (M, r) => { M.box('vc', 0, .14, 0, 3.4, .28, .5, rgb(170, 154, 128)); M.box('hedge', 0, .46, 0, 3.3, .38, .42, rgb(62, 92, 34)); for (let k = -1.5; k <= 1.5; k += .3) I.tuft(M, r, k, .56, 0, .16, .7 + r() * .3); }, { far: M => M.box('vc', 0, .35, 0, 3.4, .7, .5, 0x3a4c24) }); col(x, z, 3.4, .5, .5, KB, S.yaw); };
  const goods = (S, a) => { const p = against(S, a, 2.2, 1.0); if (!p) return; const [x, z] = p, k = r(); put(x, KB, z, S.yaw, k < .35 ? (M, r) => A.crates(M, r, 3 + (r() * 3 | 0)) : k < .5 ? I.cementBags : k < .65 ? (M, r) => { I.barrel(M, r); M.at(.7, 0, .1, r(), () => A.crates(M, r, 2)); } : (M, r) => { for (const q of [-.6, 0, .6]) { M.cyl('vc', q, 0, 0, .22, .17, .36, rgb(160, 92, 60), 8); I.tuft(M, r, q, .32, 0, .3 + r() * .15); } }, { detail: true }); col(x, z, 1.8, .7, .6, KB, S.yaw); };
  const benchOn = (S, a) => { if (!S.free(a - 1.1, a + 1.1, S.depth - .75, S.depth)) return; S.take(a - 1.1, a + 1.1, S.depth - .75, S.depth); const [x, z] = S.w(a, S.depth - .45); benchAt(x, z, S.yaw); };
  const roadLamp = (S, a) => lamp(S, a, [['plate0', 'plate1'], ['plate1', 'plate0'], ['plate3', 'plate3']][(Math.abs(a) | 0) % 3]);
  for (const S of newStrips) {
    if (S.area === 'nc') continue; // New Cairo is laid out by its own rules below
    const other = S.s > 0 ? 0 : 1;
    if (S.area === 'west') { // Dokki and Agouza: old shady trees, garden walls, a cafe here and there
      every(S, 5 + other * 9, 25, 2, a => roadLamp(S, a));
      every(S, 15 + r() * 20, 40, 24, a => { const k = r(); if (S.wall(a) && k < .45) cafeAt(S, a, 2); else if (k < .65) kioskAt(S, a, r() < .5 ? 0 : 1); else if (k < .8) cartAt(S, a, r() < .7 ? 'fruit' : 'ful', r() < .5 ? 0 : 1); });
      every(S, 3 + r() * 3, 7.5, 3.5, a => stripTree(S, a, r() < .16));
      every(S, 6 + r() * 4, 8, 7, a => { const k = r(); if (k < .46) hedge(S, a); else if (k < .58) benchOn(S, a); else if (k < .68) binAt(S, a); else if (k < .76) boxAt(S, a); else if (k < .84) scootStrip(S, a, 1); });
    } else { // the crowded end of town round the flyover and the tunnel mouth
      every(S, 4 + other * 11, 24, 3, a => roadLamp(S, a));
      every(S, 6 + r() * 6, 15, 8, a => { const k = r(); if (k < .28) cartAt(S, a, r() < .5 ? 'fruit' : 'ful', r() < .5 ? 0 : 1); else if (k < .42) kioskAt(S, a, r() < .5 ? 0 : 1); else if (k < .62 && S.wall(a)) cafeAt(S, a, 2); });
      every(S, 3, 4.6, 4, a => { const k = r(); if (k < .2) goods(S, a); else if (k < .36) scootStrip(S, a, 1 + (r() * 3 | 0)); else if (k < .46) boxAt(S, a); else if (k < .56) binAt(S, a); else if (k < .64) barrierAt(S, a); else if (k < .72 && S.wall(a) && S.free(a - 1.2, a + 1.2, S.depth - 1, S.depth)) { S.take(a - 1.2, a + 1.2, S.depth - 1, S.depth); chairsAt(...S.w(a, S.depth - .35), S.yaw, KB); } else if (k < .78) stripTree(S, a, r() < .4); });
    }
    every(S, 14 + r() * 20, 45, 30, a => { if (S.free(a - 1.2, a + 1.2, .9, 2.0)) spot(...S.w(a, 1.3), S.yaw + PI / 2, 'talk'); });
  }
  // ---------- New Cairo's pavements: granite kerbs, lawn strips, royal palms and LED masts in step, clipped hedges; nothing for sale, nothing lying about
  const royal = (x, z) => { const s = .8, c = chunkAt(x, z); const v = .9 + .1 * Math.abs(Math.sin(x * 3.1 + z * 1.7)); c.roy.push({ x, y: KB, z, s, rot: (x * 7 + z * 13) % 6.28, tint: [v * .92, v, v * .96] }); col(x, z, .36, .36, 4); take([x - .5, x + .5, z - .5, z + .5]); };
  for (const S of newStrips.filter(v => v.area === 'nc')) {
    const rd = S.road, wide = S.depth > 2.5, newc = rd.id === 'newc', gate = newc && S.s < 0, mall = newc && S.s > 0, g = NC.compound.gate, gz = [g.z - g.w / 2, g.z + g.w / 2];
    const cafes = a => gate && a > NC.cafes.z0 - 1 && a < NC.cafes.z1 + 1, plaza = a => mall && a > NC.plaza.z0 && a < NC.plaza.z1;
    const drives = mall ? NC.fuel.drives : [], open = (a0, a1) => (gate && a1 > gz[0] && a0 < gz[1]) || drives.some(d => a1 > d[0] && a0 < d[1]); // the drives into the compound and the petrol station
    const at = (a, u, fn, far, o = {}) => { const [x, z] = S.w(a, u); put(x, KB, z, S.yaw, fn, far ? { ...o, far } : o); return [x, z]; };
    // kerbs run right up to the corners and across the compound gate; at the petrol station's drives there are none
    let kerbs = S.road.id === 'october' ? [[NC.x0, 327]] : rd.id === 'tunnel' ? [[HILL.x1 + 1.5, 328.5]] : [[rd.a - rd.ea, rd.b + rd.eb]];
    for (const o of ROADS) if (o.axis !== rd.axis && o.c >= rd.a - .1 && o.c <= rd.b + .1 && (S.s > 0 ? o.b > rd.c + 1 : o.a < rd.c - 1)) kerbs = subtract(kerbs, o.c - o.road, o.c + o.road);
    for (const d of drives) kerbs = subtract(kerbs, d[0], d[1]);
    for (const [a0, a1] of kerbs) { const n = Math.ceil((a1 - a0) / 4.8), len = (a1 - a0) / n; for (let i = 0; i < n; i++) { const [x, z] = S.w(a0 + len * (i + .5), .12); put(x - 0, 0, z, S.yaw, (M, r) => I.granite(M, r, len), { far: M => M.box('vc', 0, KB / 2 + .008, 0, len, KB + .012, .29, 0x99958f) }); } }
    for (const [lo, hi] of S.iv) {
      if (hi - lo > 8) for (const a of [lo + .5, lo + 1.9, hi - 1.9, hi - .5]) if (!open(a - .2, a + .2) && S.free(a - .15, a + .15, .25, .55)) { S.take(a - .15, a + .15, .25, .55); const [x, z] = at(a, .4, M => I.steelPost(M), null, { detail: true }); col(x, z, .2, .2, .75); }
    }
    // palms stand on a 10 m beat along the road, the masts in every third gap, the lawn fills what is between
    const beat = wide ? 10 : 13, u = wide ? .74 : .5;
    for (const [lo, hi] of S.iv) for (let k = Math.ceil((lo + 3 - (S.s > 0 ? 0 : 5)) / beat); ; k++) { const a = k * beat + (S.s > 0 ? 0 : 5); if (a > hi - 2) break;
      if (!open(a - 1, a + 1) && S.free(a - .5, a + .5, u - .4, u + .4)) royal(...S.w(a, u));
      const l = a + beat / 2;
      if (((k % 3) + 3) % 3 === 1 && l < hi - 2 && !open(l - 1, l + 1) && S.free(l - .4, l + .4, u - .3, u + .3)) { S.take(l - .4, l + .4, u - .3, u + .3); const [x, z] = at(l, u, M => I.ledLamp(M), M => I.ledLamp(M, true)); col(x, z, .24, .24, 6.6); const f = [Math.sin(S.yaw), Math.cos(S.yaw)]; lampPositions.push({ x: x + f[0] * 1.44, y: KB + 6.52, z: z + f[1] * 1.44 }); }
    }
    if (!wide) continue;
    for (const [lo, hi] of S.iv) for (let a = lo + 3; a < hi - 3; a += beat / 2) { // lawn in 3.6 m pieces between trunks and masts
      if (plaza(a) || open(a - 2, a + 2) || !S.free(a - 1.8, a + 1.8, .42, 1.08)) continue; const [x, z] = at(a, .75, (M, r) => I.lawn(M, r, 3.6), M => I.lawn(M, lcg(1), 3.6, true)); }
    const back = S.depth - .3;
    for (const [lo, hi] of S.iv) for (let a = lo + 4, k = 0; a < hi - 4; a += 9, k++) {
      if (open(a - 3.2, a + 3.2) || plaza(a - 3) || plaza(a + 3)) continue;
      if (k % 3 === 2) { // a gap in the hedge line: a bench with its bin, or a pair of tubs
        if (!cafes(a) && (k % 2 ? S.free(a - 1.6, a + 1.6, S.depth - .75, S.depth) : false)) { const [x, z] = S.w(a - .3, S.depth - .36); put(x, KB, z, S.yaw, M => I.newBench(M), { far: M => I.newBench(M, true) }); col(x, z, 1.85, .55, .45, KB, S.yaw); for (const q of [-.45, .45]) seat(x + q * Math.cos(S.yaw), KB + .47, z - q * Math.sin(S.yaw), S.yaw, true); const [bx, bz] = at(a + 1.25, S.depth - .36, M => I.newBin(M), null, { detail: true }); col(bx, bz, .5, .5, 1); S.take(a - 1.6, a + 1.6, S.depth - .75, S.depth); }
        else for (const q of [-2, 2]) if (S.free(a + q - .45, a + q + .45, S.depth - .85, S.depth)) { S.take(a + q - .45, a + q + .45, S.depth - .85, S.depth); const [x, z] = at(a + q, S.depth - .42, (M, r) => I.planter(M, r), M => I.planter(M, lcg(2), true)); col(x, z, .8, .8, .9); }
      } else if (!cafes(a) && S.free(a - 2.7, a + 2.7, back - .28, back + .28)) { S.take(a - 2.7, a + 2.7, back - .28, back + .28); const [x, z] = at(a, back, (M, r) => I.hedgeRun(M, r, 5.4), M => I.hedgeRun(M, lcg(3), 5.4, true)); col(x, z, 5.4, .5, .8, KB, S.yaw); }
    }
    for (const [lo, hi] of S.iv) for (let a = lo + 18; a < hi - 6; a += 64) if (!open(a - 2, a + 2) && S.free(a - .2, a + .2, S.depth - 1.3, S.depth - .9)) spot(...S.w(a, S.depth - 1.1), S.yaw + PI / 2, 'talk');
  }
  // a way-finding blade by the drive, another by the mall, one on the way in from the tunnel
  for (const [x, z, yaw] of [[312.2, -103.5, 0], [327.8, -114.5, 0], [303, 48.6, PI / 2]]) { put(x, KB, z, yaw, M => I.waySign(M), { far: M => I.waySign(M, true) }); col(x, z, 1.1, .2, 2.3, KB, yaw); }

  // wires between the houses of the southern street of Dokki
  for (let x = -390; x < -330; x += 11 + r() * 8) wireAcross('z', x, -118, 6.9, 2, .5, 5.6, false);

  // ---------- under the flyover: hawkers, a tea corner and parked things along both edges; the middle is left to the piers
  { const Z = DECK.z, rect = (x, z, w, d) => [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    const fit = (x, z, w, d) => { const b = rect(x, z, w + .3, d + .2); if (taken(b)) return false; take(b); return true; };
    for (const [from, to] of [[-138, 104], [-376, -314]]) for (const side of [1, -1]) {
      const z = Z + side * 5.5, yaw = side > 0 ? PI : 0; // facing the middle
      for (let x = from + r() * 4; x < to; x += 4.2 + r() * 3.4) {
        const k = r(), low = x > 70; // under the ramp the deck comes down: only low things
        if (k < .2 && !low) { if (!fit(x, z, 2.7, 1.5)) continue; const type = ['clothes', 'spice', 'rug', 'clothes'][(r() * 4) | 0], fn = { clothes: A.clothesStall, spice: A.spiceStall, rug: A.rugStall }[type];
          const bz = z + side * .65; put(x, KB, bz, yaw, (M, r) => fn(M, r), { far: M => { M.box('vc', 0, .45, .6, 2.3, .9, .9, 0x7a5a40); M.box('vc', 0, 2.65, .65, 2.6, .12, 1.3, type === 'spice' ? 0x9a4a3c : 0x3f6a80); } }); col(x, z, 2.4, 1.3, 2.3); spot(x, bz - side * 1.05, yaw, 'stall-vendor'); spot(x - .4, bz - side * 1.9, yaw + PI, 'stall-customer'); }
        else if (k < .28) { if (!fit(x, z, 2.2, 1.2)) continue; const fruit = r() < .6; put(x, KB, z, yaw + PI / 2 * 0, (M, r) => fruit ? L.fruitCart(M, r) : L.fulCart(M, r, 1), { far: M => M.box('vc', 0, .8, 0, 1.7, 1, .9, 0x8a5a3a) }); col(x, z, 2.0, 1.0, 1.2); spot(x, z + side * .9, yaw, (fruit ? 'fruit' : 'ful') + '-vendor'); spot(x, z - side * 1.3, yaw + PI, (fruit ? 'fruit' : 'ful') + '-customer'); }
        else if (k < .46) { const n = 2 + (r() * 3 | 0); if (!fit(x, z, n * .95, 2)) continue; for (let i = 0; i < n; i++) scooterAt(x - (n - 1) * .46 + i * .92, z, (side > 0 ? 0 : PI) + (r() - .5) * .3, KB); }
        else if (k < .56) { if (!fit(x, z, 1.8, 1.0)) continue; chairsAt(x, z, yaw, KB); }
        else if (k < .68) { if (!fit(x, z, 1.6, 1.0)) continue; const q = r(); put(x, KB, z, yaw + (r() - .5), q < .4 ? (M, r) => A.crates(M, r, 3 + (r() * 3 | 0)) : q < .6 ? I.cementBags : q < .8 ? I.rubble : (M, r) => { I.barrel(M, r); M.at(.62, 0, .1, 0, () => I.barrel(M, r)); }, { detail: true }); col(x, z, 1.4, .8, .6); }
        else if (k < .73 && !low) { if (!fit(x, z, 1.9, 1.3)) continue; put(x, KB, z, yaw + PI, I.teaCart, { far: M => M.box('vc', 0, .8, 0, 1.6, 1, .9, 0x3a708c) }); col(x, z, 1.7, 1.0, 1.15); spot(x, z + side * .9, yaw, 'tea-vendor'); spot(x + 1.0, z - side * 1.1, yaw + PI, 'tea-customer'); }
        else if (k < .78) spot(x, z, yaw, 'talk');
      }
    }
  }

  // ---------- the river's edge under the flyover's end of the east bank
  for (let z = -178; z < -127.5; z += 9.6) { const len = Math.min(9.6, -127.5 - z); put(PX - .2, KB, z, -PI / 2, M => I.parapet(M, len, false), { far: M => I.parapet(M, len, true) }); }
  colliders.push({ x0: -146.4, x1: -145.75, y0: -4, y1: KB + 1.1, z0: -178, z1: -127 });

  // ====================================================================== the west bank: stone quay, parapet, a shady promenade, steps down to a landing
  { const WX = -300, STEPS = -24, under = z => Math.abs(z - DECK.z) < 9.5, onBridge = z => z > 34.5 && z < 51;
    // a segment runs along -z from its far end (local +x), with local +z out over the water
    for (const [z0, z1] of [[-330, 36.1], [49.9, 330]]) for (let z = z0; z < z1 - .5; z += 12) { const len = Math.min(12, z1 - z), near = z > -210 && z < 80; put(WX + .15, 0, z + len, PI / 2, (M, r) => I.embankment(M, len, r, !near), { far: (M, r) => I.embankment(M, len, r, true) }); }
    put(WX + .15, 0, 43, PI / 2, (M, r) => I.abutment(M, 13.8, r), { far: (M, r) => I.abutment(M, 13.8, r, true) });
    for (const [z0, z1] of [[-178, STEPS - 1.6], [STEPS + 1.6, 36], [50, 52.4]]) { for (let z = z0; z < z1 - .3; z += 9.6) { const len = Math.min(9.6, z1 - z); put(WX - .2, KB, z + len, PI / 2, M => I.parapet(M, len, false), { far: M => I.parapet(M, len, true) }); } }
    colliders.push({ x0: WX - .25, x1: WX + .4, y0: -4, y1: KB + 1.1, z0: -178, z1: 36.1 }, { x0: WX - .25, x1: WX + .4, y0: -4, y1: KB + 1.1, z0: 49.9, z1: 52.5 });
    put(WX, 0, STEPS, 0, (M, r) => I.quaySteps(M, r, false), { far: (M, r) => I.quaySteps(M, r, true) });
    // the two shut ends
    for (const [zz, yaw] of [[52.2, PI], [-177.2, 0]]) { put(-304.8, KB, zz, yaw, M => I.ironGate(M, 3.6, false), { far: M => I.ironGate(M, 3.6, true) }); for (const [x0, x1] of [[-309.6, -307.1], [-302.5, -300.2]]) put(yaw === 0 ? x0 : x1, KB, zz, yaw, (M, r) => I.hoarding(M, x1 - x0, r, false), { far: (M, r) => I.hoarding(M, x1 - x0, r, true) }); colliders.push({ x0: -309.8, x1: -300, y0: 0, y1: 3, z0: zz - .4, z1: zz + .4 }); }
    const blocked = (x, z, h) => taken([x - h, x + h, z - h, z + h]);
    for (let z = -172; z < 33; z += 7.6 + r() * 2.4) { if (under(z)) continue; const x = -307.6 + r() * .4; if (!blocked(x, z, .9)) tree(x, z, r() < .34, KB, true, 1.05 + r() * .15); }
    for (let z = -171.5; z < 34; z += 14.5) if (!under(z)) lampAt(WX - .75, z, null);
    for (let z = -166; z < 32; z += 8.7) { if (under(z) || Math.abs(z - STEPS) < 3.5) continue; const k = r(), x = -302.5 + r() * .25;
      if (blocked(x, z, 1.2)) continue;
      if (k < .62) benchAt(x, z, PI / 2); else if (k < .82) { put(-302.6, KB, z, PI / 2, (M, r) => I.bed(M, r, 3.2, 1.2, false), { far: (M, r) => I.bed(M, r, 3.2, 1.2, true) }); colliders.push({ x0: -303.2, x1: -302, y0: KB, y1: KB + .2, z0: z - 1.6, z1: z + 1.6 }); take([-303.4, -301.8, z - 1.8, z + 1.8]); } }
    for (const [z, x] of [[-92, -305], [-6, -305], [22, -305]]) { if (blocked(x, z, 1.4)) continue; put(x, KB, z, PI / 2, I.teaCart, { far: M => M.box('vc', 0, .8, 0, 1.6, 1.0, .9, 0x3a708c) }); col(x, z, 1.7, 1.0, 1.15, KB, PI / 2); take([x - 1.4, x + 1.4, z - 1.6, z + 1.6]); spot(x - .95, z + .3, PI / 2, 'tea-vendor'); spot(x + 1.0, z - .4, -PI / 2, 'tea-customer'); chairsAt(x + .4, z - 3, -PI / 2, KB); chairsAt(x + .4, z + 3, -PI / 2, KB); }
    for (let z = -150; z < 30; z += 29) { spot(-304, z + 4, 0, 'talk'); spot(-300.9, z + 9, PI / 2, 'lookout'); }
    put(-298, 0, -33, .04, (M, r) => I.gangway(M), { detail: true });
  }

  // ====================================================================== litter, by cause: gutters, wall bases, lanes
  { const per = new Map();
    const add = (x, z) => { const s = surface(x, z); if (s === 'river' || (Math.abs(x) < 4.2 && Math.abs(z) < 4.2)) return; if (x > 166.6 && x < 182 && z > -8.5 && z < 60) { r(); r(); return; } const c = chunkAt(x, z); let a = per.get(c); if (!a) per.set(c, a = []); a.push([x, ground(x, z), z, (r() * 8) | 0, r() * 6.28]); };
    for (const S of roadStrips) { const zn = zoneAt(...S.w((S.road.a + S.road.b) / 2, 1)), dirty = S.road.zone === 'nile' ? .4 : zn === 'brick' ? 1.3 : 1;
      for (const [a, b] of S.iv) for (let v = a; v < b; v += (1.5 + r() * 2.2) / dirty) add(...S.w(v, r() < .55 ? -.05 - r() * .7 : .3 + r() * (S.depth - .4))); }
    for (const l of LANES) { const dirty = l.zone === 'brick' ? .55 : l.zone === 'nile' ? .35 : 1; for (let v = l.a; v < l.b; v += (.9 + r() * 1.4) / dirty) { const u = l.c + (r() < .5 ? -1 : 1) * (l.w - .1 - r() * r() * 1.4); add(...(l.axis === 'z' ? [u, v] : [v, u])); } }
    for (const S of newStrips) { const dirty = { west: .45, south: 1.3 }[S.area]; if (dirty) for (const [a, b] of S.iv) for (let v = a; v < b; v += (1.5 + r() * 2.2) / dirty) add(...S.w(v, r() < .55 ? -.05 - r() * .7 : .3 + r() * (S.depth - .4))); }
    for (let x = -376; x < 104; x += .9 + r() * 1.3) if (x > -140 || x < -312) add(x, DECK.z + (r() < .5 ? -1 : 1) * (7.6 - r() * r() * 5));
    for (const [c, list] of per) for (let i = 0; i < list.length; i += 24) { const part = list.slice(i, i + 24); c.items.push({ x: 0, y: 0, z: 0, yaw: 0, seed: 5 + i, detail: true, fn: M => { for (const [x, y, z, k, a] of part) M.at(x, y, z, 0, () => P.litterPiece(M, k, a)); } }); } }

  // ====================================================================== geometry
  const FIC = [ficusTemplate(11, leaf.uv), ficusTemplate(29, leaf.uv), ficusTemplate(47, leaf.uv), ficusTemplate(83, leaf.uv)], PAL = [palmTemplate(5, leaf.uv, true), palmTemplate(17, leaf.uv), palmTemplate(41, leaf.uv, true)], ROYALS = makeRoyal(mats.leaf);
  const stats = { chunks: 0, built: 0, nearTris: 0, farTris: 0, maxStepMs: 0, slowStep: '', colliders: 0, lamps: 0, seats: 0, spots: 0, trees: 0, buildMs: 0 };
  const addMesh = (grp, geo, mat, cast, key) => { const m = new THREE.Mesh(geo, mat), t = geo.userData.q; if (t) { m.position.fromArray(t.c); m.scale.setScalar(t.s); m.updateMatrix(); } m.castShadow = cast; m.receiveShadow = true; m.name = 'street-' + key; m.matrixAutoUpdate = false; grp.add(m); return geo.index.count / 3; };
  const run = (M, it, far) => { M.cc = it.seed & 0xffff; M.sw = 0; M.detail = !far && !!it.detail; M.at(it.x, it.y, it.z, it.yaw, () => it.fn(M, lcg(it.seed), far)); };
  // far versions first: cheap, and they are what shows of anything not yet built
  for (const c of chunks) { if (!c.fars.length) { continue; } const M = new Mesher(); for (const it of c.fars) run(M, it, true); const g = M.geometry('solid'); if (g) { stats.farTris += addMesh(c.far, g, mats.solid, false, 'far'); addMesh(c.near, g, mats.solid, false, 'standin'); c.standin = c.near.children[0]; } c.fars = null; }
  for (const c of chunks) if (c.roy.length) { stats.farTris += instanceRoyal(ROYALS, c.roy, c.far, true).geometry.index.count / 3 * c.roy.length; c.royStand = instanceRoyal(ROYALS, c.roy, c.near, true); } // the palms' far form, the same crown
  // one small step of a chunk; returns false when the chunk is finished
  const step = c => {
    if (!c.M) c.M = new Mesher();
    const n = c.items.length, i = c.step++;
    if (i < n) { run(c.M, c.items[i], false); return true; }
    const k = i - n;
    if (k < 4) { const key = ['solid', 'tex', 'leaf', 'detail'][k], g = c.M.geometry(key); if (g) { stats.nearTris += addMesh(c.near, g, mats[key] || mats.solid, true, key); if (key === 'detail') c.detail = c.near.children[c.near.children.length - 1]; } return true; }
    if (k < 6) { const list = k === 4 ? c.fic : c.pal, tpl = k === 4 ? FIC[(c.id * 7 + 1) % 4] : PAL[(c.id * 5) % 3]; if (list.length) for (const m of instanceTree(tpl, list, mats, c.near)) { m.name = 'street-tree'; m.matrixAutoUpdate = false; stats.nearTris += m.geometry.index.count / 3 * m.count; } return true; }
    if (k === 6) { if (c.roy.length) stats.nearTris += instanceRoyal(ROYALS, c.roy, c.near, false).geometry.index.count / 3 * c.roy.length; return true; }
    if (c.royStand) { c.near.remove(c.royStand); c.royStand = null; } if (c.standin) { c.near.remove(c.standin); c.standin = null; } c.done = true; c.M = null; c.items = null; stats.built++; return false;
  };
  const dist = (c, x, z) => Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1));
  let cur = null;
  const work = (ms, x, z) => {
    const t0 = performance.now(); let t = t0;
    for (;;) {
      if (!cur || cur.done) { cur = null; let best = 1e9; for (const c of chunks) if (!c.done) { const d = dist(c, x, z) + Math.hypot((c.x0 + c.x1) / 2 - x, (c.z0 + c.z1) / 2 - z) * .01; if (d < best) { best = d; cur = c; } } if (!cur) return false; }
      const at = cur.step, c = cur; step(c); const now = performance.now();
      if (now - t > stats.maxStepMs) { stats.maxStepMs = now - t; stats.slowStep = `chunk ${c.id} step ${at}`; }
      t = now; if (now - t0 >= ms) return true;
    }
  };
  for (const c of chunks) if (dist(c, start.x, start.z) < 110) while (step(c));
  stats.maxStepMs = 0;

  // ---------- traffic light lenses: instanced discs whose colour follows the signal
  const dg = new THREE.CircleGeometry(.092, 12), dm = new THREE.MeshBasicMaterial({ color: 0xffffff }), lens = new THREE.InstancedMesh(dg, dm, discs.length), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), color = new THREE.Color(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  discs.forEach((d, i) => { q.setFromAxisAngle(up, d.yaw); mm.compose(at.fromArray(d.p), q, one); lens.setMatrixAt(i, mm); lens.setColorAt(i, color.setRGB(.1, .1, .1)); });
  lens.computeBoundingSphere(); lens.name = 'street-lenses'; group.add(lens);
  const ON = [[3, .25, .15], [3, 1.9, .1], [.2, 2.6, .8]], OFF = [[.22, .03, .03], [.22, .14, .02], [.02, .16, .06]];
  const state = { main: 'green', cross: 'red' }; let appM = '', appC = '';
  const apply = (m, c) => { if (m === appM && c === appC) return; appM = m; appC = c; state.main = m; state.cross = c;
    for (let i = 0; i < discs.length; i++) { const d = discs[i], st = d.group === 'main' ? m : c, on = (st === 'red' && d.slot === 0) || (st === 'amber' && d.slot === 1) || (st === 'green' && d.slot === 2), c3 = (on ? ON : OFF)[d.slot]; lens.setColorAt(i, color.setRGB(c3[0], c3[1], c3[2])); } lens.instanceColor.needsUpdate = true; };
  const ownCycle = t => { const c = t % 28; if (c < 14) apply('green', 'red'); else if (c < 16) apply('amber', 'red'); else if (c < 17) apply('red', 'red'); else if (c < 25) apply('red', 'green'); else if (c < 27) apply('red', 'amber'); else apply('red', 'red'); };
  let sigFn = null, lastGreen = 'main', noneSince = -1;
  const extCycle = t => { const v = sigFn(t);
    if (v === 'main' || v === 'cross') { lastGreen = v; noneSince = -1; apply(v === 'main' ? 'green' : 'red', v === 'cross' ? 'green' : 'red'); }
    else { if (noneSince < 0) noneSince = t; const amber = t - noneSince < 2; apply(lastGreen === 'main' && amber ? 'amber' : 'red', lastGreen === 'cross' && amber ? 'amber' : 'red'); } };
  ownCycle(0);
  // soft halos round the lamps, one set of points per chunk so what is behind the camera or far away costs nothing
  const haloMat = new THREE.PointsMaterial({ map: makeHaloTexture(), size: 2.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55, sizeAttenuation: true });
  { const hp = new Float32Array(lampPositions.length * 3); lampPositions.forEach((l, i) => { hp[i * 3] = l.x; hp[i * 3 + 1] = l.y; hp[i * 3 + 2] = l.z; });
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.computeBoundingSphere(); const halo = new THREE.Points(hg, haloMat); halo.name = 'street-halos'; group.add(halo); }

  // the water mirrors the far versions of what stands by the river
  river.reflect(chunks.concat(...big.map(p => p.chunks || [])).filter(c => c.x0 < -100 && c.x1 > -340 && c.far).flatMap(c => c.far.isMesh ? [c.far] : c.far.children), lampPositions);
  // shaders compile on first draw, so draw one of each kind (material, instanced or not) unculled during the first two frames
  const warm = new THREE.Group(); warm.name = 'street-warm'; { const seen = new Set(), list = [];
    group.traverse(o => { if (!o.isMesh || o.parent?.name === 'boats-mirrored') return; const k = o.material.uuid + (o.isInstancedMesh ? 'i' : ''); if (!seen.has(k)) { seen.add(k); list.push(o); } });
    for (const o of list) { const d = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, o.material, 1) : new THREE.Mesh(o.geometry, o.material);
      if (o.isInstancedMesh) { d.setMatrixAt(0, new THREE.Matrix4().makeScale(.001, .001, .001)); if (o.instanceColor) d.setColorAt(0, new THREE.Color(0)); d.position.y = -30; }
      else { o.updateWorldMatrix(true, false); o.matrixWorld.decompose(d.position, d.quaternion, d.scale); }
      d.castShadow = o.castShadow; d.receiveShadow = o.receiveShadow; d.frustumCulled = false; warm.add(d); } }
  group.add(warm); let frames = 0;
  Object.assign(stats, { chunks: chunks.length, colliders: colliders.length, lamps: lampPositions.length, seats: seats.length, spots: spots.length, trees: chunks.reduce((n, c) => n + c.fic.length + c.pal.length + c.roy.length, 0), buildMs: Math.round(performance.now() - T0) });
  const allChunks = chunks.concat(river.chunks, ...big.map(p => p.chunks || [])), known = new Set(allChunks);
  const workAll = (ms, x, z) => { const t0 = performance.now(), jobs = big.filter(p => p.work && !p.workDone); if (!jobs.length) return work(ms, x, z);
    jobs[inNewCairo(x, z) ? 'push' : 'unshift']({ own: true }); // where the hero is, is built first
    let left = false;
    for (const p of jobs) { const rest = ms - (performance.now() - t0); if (rest <= 0) return true;
      if (p.own) { if (work(rest, x, z)) left = true; continue; }
      try { if (p.work(rest, x, z)) left = true; else p.workDone = true; } catch (e) { p.workDone = true; console.warn('part stopped building:', String(e.stack || e).slice(0, 300)); }
      for (const c of p.chunks || []) if (!known.has(c)) { known.add(c); allChunks.push(c); } }
    return left; };
  return { group, music: station?.music || [], mart: station?.mart, atm: station?.atm, coffee: station?.coffee, colliders: colliders.concat(river.colliders), chunks: allChunks, bigParts: big, river, work: workAll, lampPositions, seats, spots, foodCarts, food, mawqaf, stats, signal: () => state, setSignal(fn) { sigFn = typeof fn === 'function' ? fn : null; appM = ''; noneSince = -1; },
    update(dt, time, hero) { food?.update?.(dt, time, hero); mawqaf?.update?.(dt, time, hero); for (let i = 0; i < big.length; i++) big[i].update?.(dt, time, hero); U.uTime.value = time; if (frames < 3 && ++frames === 3) group.remove(warm);
      if (hero) for (let i = 0; i < chunks.length; i++) { const c = chunks[i]; if (c.detail) c.detail.visible = dist(c, hero.x, hero.z) < (c.detail.visible ? 40 : 34); } river.update(time, hero); if (sigFn) extCycle(time); else ownCycle(time); } };
}
