// UP Mart: the convenience store of the Fuel Up station, a real room the hero walks into.
// Metres. The glass front is at x = 362 facing the forecourt (-x); the room runs back to x = 371 and from z = -9.05 to 11.45.
//   fridges and the frozen-food cabinet on the back wall, two gondolas with end caps, shelving on the other walls,
//   an ice-cream chest, the hot corner (back north), the till (by the north wall) and the sliding doors at z = 0.2..2.2.
// makeMart({ mod?, hemi? }) -> see work/bridge/mart/BRIEF.md (group, colliders, facings, doors, fridgeDoors, till,
//   cashier, inside, light, update(dt, hero), take, putBack; also seats, spots, load(), ready, stats)
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { KERB } from './plan.js';
import { K, rng } from './station-geo.js';
import { loadModels } from './station-kit.js';
import { M, CEIL, PANELS, CELL, makeAtlas, makeMaterial, makeGlass } from './mart-mat.js';
import { MGeo, makeLight, frame, colour } from './mart-geo.js';
import { loadExtra, placeUnit, backOf } from './mart-extras.js';

const PI = Math.PI, Y = KERB + .012;
const ROOM = { x0: 362, x1: 371, z0: -9.05, z1: 11.45, y: Y };
const DOOR = { x: 362, z: 1.2, half: 1.0, h: 2.45 };
const WALL = 0xe9e2d3, ORANGE = 0xff5212, DARK = 0x2a2c30, STEEL = 0xb9bdc2, WHITE = 0xeceae4, SHELF = 0xdcdad3;

const PART_KIND = n => n === 'screen' ? { kind: M.glow, glow: 1.1 } : n === 'lamp' ? { kind: M.glow, glow: 1.5 } : n === 'metal' ? { kind: M.metal } : /^(gloss|g\d)/.test(n) ? { kind: M.gloss } : { kind: M.paint };
const FIXTURES = ['pos', 'scanner', 'cardreader', 'basket', 'dome', 'sensor', 'roller', 'pastry'];
async function loadFixtures() {
  const L = new GLTFLoader(), out = {}, dir = new URL('../parts/mart/', import.meta.url).href;
  await Promise.all(FIXTURES.map(async name => {
    try {
      const gl = await L.loadAsync(dir + name + '.glb'), list = []; gl.scene.updateMatrixWorld(true);
      gl.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld), col = o.material.color;
        list.push({ pos: g.attributes.position.array, nor: g.attributes.normal.array, idx: g.index ? g.index.array : [...Array(g.attributes.position.count).keys()], col: [col.r, col.g, col.b], ...PART_KIND(o.material.name) }); g.dispose(); });
      out[name] = list;
    } catch (e) { console.warn('mart model missing', name, String(e).slice(0, 120)); out[name] = []; }
  }));
  return out;
}
// the station's baked models use its own surface numbers
const fromStation = parts => (parts || []).map(m => ({ ...m, kind: m.kind === K.lamp ? M.glow : m.kind === K.metal ? M.metal : m.kind === K.gloss ? M.gloss : M.paint, glow: m.kind === K.lamp ? 1.2 : 1 }));

export async function makeMart(opts = {}) {
  const T0 = performance.now();
  const [fx, st] = await Promise.all([loadFixtures(), opts.mod || loadModels()]);
  const model = { ...fx }; for (const n of ['bin', 'extinguisher', 'espresso', 'table', 'chair']) model[n] = fromStation(st[n]);
  let goodsMod = null;
  const importGoods = async () => { try { const m = await import('./mart-goods.js'); if (!m.GOODS || !m.makeGoods) throw new Error('interface'); return m; } catch (e) { console.warn('mart goods: using stand-ins', String(e).slice(0, 160)); return import('./mart-standin.js'); } };
  goodsMod = await importGoods();
  // the self-service coffee unit (2.2 m of counter) has its own module; its place is z = 6.5..8.7 on the back wall
  const coffeeUnit = await loadExtra('./station-coffee.js', 'makeCoffee'), COFFEE_Z = 7.6;
  let coffeeBoxes = [], coffee = null;
  if (coffeeUnit) { const x = ROOM.x1 - backOf(coffeeUnit) - .02; coffeeBoxes = placeUnit(coffeeUnit, x, Y, COFFEE_Z, -PI / 2); coffee = { kind: 'self', x, y: Y, z: COFFEE_Z, yaw: -PI / 2, obj: coffeeUnit }; }
  const T1 = performance.now();

  // ------------------------------------------------------------------ plan of the fixtures (needed first, for the baked shadows)
  const col = (x0, x1, z0, z1, y1, y0 = 0) => ({ x0, x1, y0, y1, z0, z1 });
  const GONDOLA_Z = [-.9, 3.3], GX0 = 364.6, GX1 = 368.2;
  const solids = [
    ...GONDOLA_Z.map(z => col(GX0 - .34, GX1 + .34, z - .45, z + .45, Y + 1.12)),
    col(370.25, 371, -2.45, 6.25, Y + 2.32),                                  // fridges and freezer cabinet
    col(370.14, 371, 8.72, 10.85, Y + 1.0),                                   // hot corner
    ...(coffeeUnit ? coffeeBoxes : [col(370.14, 371, 6.5, 8.72, Y + 1.0)]),   // the coffee unit's place
    col(370.55, 371, -9.05, -2.6, Y + 2.1), col(363.2, 370.2, -9.05, -8.63, Y + 2.1), col(363.3, 369.3, 11.03, 11.45, Y + 2.1),
    col(364.4, 366.2, -5.0, -4.1, Y + .9),                                    // ice-cream chest
    col(363.6, 366.6, 8.3, 9.05, Y + 1.0),                                    // till counter
  ];
  const small = [col(362.35, 362.85, -1.15, -.55, Y + .8), col(362.25, 362.75, 2.95, 3.45, Y + .95), col(362.12, 362.5, -2.0, -1.6, Y + .9)];
  const occluders = solids.map(c => ({ ...c, y0: Y }));
  const light = makeLight(ROOM, occluders);
  const atlas = makeAtlas(goodsMod.GOODS);                                             // first: it says where each sign is (CELL)
  const G = new MGeo(light), far = new MGeo(makeLight(ROOM, []), false);
  const glass = { p: [], n: [], uv: [], k: [], i: [] };
  const pane = (a, b, c, d, mist = 0) => { const s = glass.p.length / 3, u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]), n = u.cross(v).normalize();
    [a, b, c, d].forEach((p, j) => { glass.p.push(...p); glass.n.push(n.x, n.y, n.z); glass.uv.push(j === 1 || j === 2 ? 1 : 0, j > 1 ? 1 : 0); glass.k.push(mist); }); glass.i.push(s, s + 1, s + 2, s, s + 2, s + 3); };

  const facings = [], fridgeDoors = [];
  const rnd = rng(4711);
  const CAT = { chipsy_salt: 'crisps', chipsy_tomato: 'crisps', chipsy_cheese: 'crisps', chipsy_chili: 'crisps', bigchips: 'crisps', tiger: 'crisps', bakerolz: 'crisps',
    oreo: 'biscuits', biskrem: 'biscuits', tamr: 'biscuits', todo: 'biscuits', hohos: 'biscuits', molto: 'biscuits', domty_croissant: 'biscuits', toast: 'biscuits',
    indomie_chicken: 'grocery', indomie_veg: 'grocery', indomie_cup: 'grocery', arosa: 'grocery', lipton: 'grocery', nescafe: 'grocery', abuauf: 'grocery',
    tissues: 'home', freshener: 'home', water_baraka: 'water', water_aquafina: 'water', juice_small: 'juice', beyti_mango: 'juice',
    juhayna_milk: 'dairy', lamar_choco: 'dairy', rayeb: 'dairy', yogurt_mango: 'dairy', domty_feta: 'dairy', lavache: 'dairy',
    dairymilk: 'choc', galaxy: 'choc', flutes: 'choc', kitkat: 'choc', corona: 'choc', chiclets: 'gum', trident: 'gum', halls: 'gum' };
  const catOf = g => g.cat || CAT[g.id] || (g.dept === 'fridge' ? 'soft' : g.dept === 'freezer' ? (/ice|cone/i.test(g.id) ? 'ice' : 'frozen') : g.dept === 'counter' ? 'choc' : 'grocery');
  let turn = 0;
  // the shelf-edge label of one block: what it is and what it costs
  const label = (F, u, y, v, w, id) => { const uv = CELL['p:' + id], h = w * .3125; if (!uv) return;
    G.quad(F.p(u - w / 2, y + .004 - h, v), F.p(u + w / 2, y + .004 - h, v), F.p(u + w / 2, y + .004, v), F.p(u - w / 2, y + .004, v), M.sign, [.5, .5, .5], { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], glow: .96 }); };
  // fill one shelf with wide blocks of the goods of these kinds, the bigger packs lower down
  function stock(F, u0, u1, y, vFront, depth, clear, cats, o = {}) {
    const fits = goodsMod.GOODS.filter(g => cats.includes(catOf(g)) && g.h <= clear + .006).sort((a, b) => b.h - a.h);
    if (!fits.length) return;
    const level = o.level ?? 0, levels = o.levels ?? 1, lo = Math.floor(level * fits.length / levels), win = fits.slice(lo, lo + Math.max(2, Math.ceil(fits.length / levels) + 1));
    let u = u0 + .012, guard = 0;
    while (u < u1 - .05 && guard++ < 14) {
      let good = win[turn % win.length]; turn++;
      if (good.w + .006 > u1 - u) good = fits.find(g => g.w + .006 <= u1 - u); if (!good) break;
      const stepX = good.w + (o.gap ?? .006), space = u1 - .008 - u;
      let cols = Math.max(1, Math.min(Math.floor((space + .006) / stepX), o.cols ?? 3 + (rnd() * 4 | 0)));
      if (Math.floor((space - cols * stepX) / stepX) === 1) cols += 1;       // do not leave a sliver for one pack
      const rows = Math.max(1, Math.min(o.rows ?? (good.h < .08 ? 3 : 1), Math.floor(clear / (good.h + .004))));
      const stepZ = good.d + .008; let deep = Math.max(1, Math.min(o.deep ?? 6, Math.floor(depth / stepZ))), n = cols;
      if (rnd() < .1) { deep = 1; n = Math.max(1, Math.ceil(cols / 2)); }    // sold through: a half-empty facing
      const mid = u + n * stepX / 2, p = F.p(mid, y, vFront);
      facings.push({ id: 'f' + facings.length, good: good.id, x: p[0], y: p[1], z: p[2], yaw: F.yaw, cols: n, rows: n < cols ? 1 : rows, deep, stepX, stepZ, dept: o.dept || good.dept, door: o.door });
      if (o.label !== false) label(F, mid, y, vFront + (o.lv ?? .053), Math.min(.15, Math.max(.08, cols * stepX - .006)), good.id);
      u += cols * stepX + .012;
    }
  }
  const priceRail = (F, u0, u1, y, v) => { G.quad(F.p(u0, y - .046, v + .012), F.p(u1, y - .046, v + .012), F.p(u1, y + .006, v + .006), F.p(u0, y + .006, v + .006), M.metal, 0xd5d8dc, { ao: .9 }); };

  // metal shelving: uprights, a perforated back, shelves on brackets with price rails
  function shelving(F, w, depth, h, levels, cats, o = {}) {
    const hw = w / 2, hd = depth / 2, bays = Math.max(1, Math.round(w / 1.05)), bw = w / bays;
    G.box(F, -hw, hw, 0, .11, -hd, hd - .06, M.paint, DARK, { skip: 'bk' });                              // plinth
    G.box(F, -hw, hw, .11, h, -hd, -hd + .02, M.perf, 0xcfccc4, { skip: 'bk' });                         // back panel
    for (let i = 0; i <= bays; i++) { const u = -hw + i * bw; G.box(F, Math.max(-hw, u - .018), Math.min(hw, u + .018), .11, h + .03, -hd + .02, -hd + .045, M.metal, STEEL); }
    const step = (h - .14) / levels;
    for (let l = 0; l < levels; l++) {
      const y = .14 + l * step, d = l === 0 ? depth - .02 : depth - .07, v1 = -hd + d;
      G.box(F, -hw + .004, hw - .004, y - .024, y, -hd + .02, v1, M.paint, SHELF, { skip: 'kt', faces: { b: { ao: .45 } } });
      // the top of the shelf, darker towards the back
      G.quad(F.p(-hw + .004, y, v1), F.p(hw - .004, y, v1), F.p(hw - .004, y, -hd + .02), F.p(-hw + .004, y, -hd + .02), M.paint, SHELF, { ao: [.95, .95, .4, .4] });
      for (let i = 0; i <= bays; i++) { const u = Math.max(-hw + .02, Math.min(hw - .02, -hw + i * bw));       // brackets
        const a = F.p(u, y - .024, -hd + .045), b = F.p(u, y - .024, v1 - .02), c = F.p(u, y - .13, -hd + .045); G.quad(a, b, b, c, M.metal, 0x8d9096, { ao: .7 }); G.quad(b, a, c, c, M.metal, 0x8d9096, { ao: .7 }); }
      // under-shelf shade on the back panel
      if (l) G.quad(F.p(-hw, y - .15, -hd + .024), F.p(hw, y - .15, -hd + .024), F.p(hw, y - .024, -hd + .024), F.p(-hw, y - .024, -hd + .024), M.perf, 0x9d9a93, { ao: [.85, .85, .3, .3] });
      priceRail(F, -hw, hw, y, v1);
      stock(F, -hw + .025, hw - .025, y, v1 - .035, d - .06, step - .045, cats, { ...o, level: l, levels });
    }
    G.box(F, -hw, hw, h, h + .035, -hd, -hd + .07, M.paint, ORANGE);                                     // coloured top cap
  }
  const farShelf = (F, w, depth, h) => { const uv = CELL.stock, hw = w / 2, hd = depth / 2, a = { kind: M.sign, color: [.45, .45, .45], uv: [[uv[0], uv[1]], [uv[0] + (uv[2] - uv[0]) * Math.min(1, w / 4), uv[1]], [uv[0] + (uv[2] - uv[0]) * Math.min(1, w / 4), uv[3]], [uv[0], uv[3]]] }; far.box(F, -hw, hw, 0, h, -hd, hd, M.paint, SHELF, { faces: { f: a } }); };
  const run = (cx, cz, yaw, w, depth, h, levels, cats, o) => { const F = frame(cx, Y, cz, yaw); shelving(F, w, depth, h, levels, cats, o); farShelf(F, w, depth, h); return F; };

  // ------------------------------------------------------------------ the room
  {
    const { x0, x1, z0, z1 } = ROOM, T = Y + CEIL;
    G.grid([x0, Y, z0], [x0, Y, z1], [x1, Y, z1], [x1, Y, z0], .2, M.tile, 0xc9c0ae);
    far.grid([x0, Y, z0], [x0, Y, z1], [x1, Y, z1], [x1, Y, z0], 1.2, M.tile, 0xc9c0ae);
    for (const [g, s] of [[G, .5], [far, 2]]) {
      g.grid([x0, T, z0], [x1, T, z0], [x1, T, z1], [x0, T, z1], s, M.ceil, 0xe6e4de);                   // ceiling
      const walls = [[[x1, z0], [x1, z1]], [[x0, z0], [x1, z0]], [[x1, z1], [x0, z1]]];                  // back, south, north
      for (const [[ax, az], [bx, bz]] of walls) { g.grid([ax, Y, az], [bx, Y, bz], [bx, Y + 2.95, bz], [ax, Y + 2.95, az], g === G ? .3 : 1.5, M.paint, WALL);
        g.grid([ax, Y + 2.95, az], [bx, Y + 2.95, bz], [bx, T, bz], [ax, T, az], 1.5, M.paint, ORANGE); }
      // LED panels
      for (const x of PANELS.x) for (const z of PANELS.z) { if (z < z0 + .5 || z > z1 - .4) continue; g.quad([x - .55, T - .006, z - .3], [x + .55, T - .006, z - .3], [x + .55, T - .006, z + .3], [x - .55, T - .006, z + .3], M.glow, 0xfff6e8, { glow: 1.6 });
        if (g === G) for (const [a, b, c, d] of [[x - .58, x + .58, z - .33, z - .3], [x - .58, x + .58, z + .3, z + .33], [x - .58, x - .55, z - .3, z + .3], [x + .55, x + .58, z - .3, z + .3]]) g.quad([a, T - .012, c], [b, T - .012, c], [b, T - .012, d], [a, T - .012, d], M.metal, 0xd8d8d8); }
    }
    // skirting
    for (const [a, b, c, d] of [[x0, x1, z0, z0 + .025], [x0, x1, z1 - .025, z1], [x1 - .025, x1, z0, z1]]) G.box(frame(0, 0, 0, 0), a, b, Y, Y + .09, c, d, M.paint, DARK, { skip: 'b' });
    // air diffusers
    for (const [x, z] of [[364.9, -3], [367.5, 5.9], [364.9, 6.1]]) for (let i = 0; i < 4; i++) { const r = .3 - i * .065; for (const [a, b, c, d] of [[x - r, x + r, z - r, z - r + .03], [x - r, x + r, z + r - .03, z + r], [x - r, x - r + .03, z - r, z + r], [x + r - .03, x + r, z - r, z + r]]) G.quad([a, T - .01 - i * .004, c], [b, T - .01 - i * .004, c], [b, T - .01 - i * .004, d], [a, T - .01 - i * .004, d], M.metal, i & 1 ? 0x55575a : 0xd9d9d6); }
  }
  // signs on a wall: centre, the way it looks, width, atlas cell
  const board = (g, x, y, z, yaw, w, h, cell, glow = 1) => { const F = frame(x, y, z, yaw), uv = CELL[cell];
    g.quad(F.p(-w / 2, -h / 2, .012), F.p(w / 2, -h / 2, .012), F.p(w / 2, h / 2, .012), F.p(-w / 2, h / 2, .012), M.sign, [.5, .5, .5], { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], glow }); };
  const signAt = (x, y, z, yaw, w, cell) => { board(G, x, y, z, yaw, w, w / 4, cell, 1.15); board(far, x, y, z, yaw, w, w / 4, cell, 1.15); };

  // ------------------------------------------------------------------ gondolas with end caps
  // crisps on the first gondola; biscuits, cake and chocolate on the second
  for (const [z, cats, levels] of [[GONDOLA_Z[0], ['crisps'], 3], [GONDOLA_Z[1], ['biscuits', 'choc'], 4]]) {
    const mid = (GX0 + GX1) / 2, len = GX1 - GX0;
    for (const s of [-1, 1]) { const F = frame(mid, Y, z + s * .225, s > 0 ? 0 : PI); shelving(F, len, .45, 1.35, levels, cats); farShelf(F, len, .45, 1.35); }
    run(GX0 - .17, z, -PI / 2, .9, .33, 1.35, levels, cats);
    run(GX1 + .17, z, PI / 2, .9, .33, 1.35, levels, cats);
  }
  // wall shelving, each under its sign: groceries at the back; crisps and biscuits along the south wall; home and car care,
  // of which there is little, gets the short end of the north wall, and sweets stand behind the cashier
  run(370.78, -5.82, -PI / 2, 6.4, .43, 2.1, 5, ['grocery']);
  run(364.95, -8.84, 0, 3.5, .42, 2.1, 4, ['crisps']);
  run(368.45, -8.84, 0, 3.5, .42, 2.1, 5, ['biscuits']);
  run(365.35, 11.24, PI, 4.1, .42, 2.1, 5, ['choc', 'gum']);
  run(368.4, 11.24, PI, 1.8, .42, 2.1, 4, ['home']);
  signAt(370.95, Y + 2.6, -5.8, -PI / 2, 2.2, 'grocery'); signAt(365.6, Y + 2.6, -9.0, 0, 2.2, 'snacks'); signAt(368.4, Y + 2.6, -9.0, 0, 2.0, 'biscuits');
  signAt(368.4, Y + 2.6, 11.41, PI, 1.75, 'home'); signAt(364.6, Y + 2.6, 11.41, PI, 1.9, 'cashier');
  // hanging signs over the gondolas, two faced
  for (const [z, cell] of [[GONDOLA_Z[0], 'snacks'], [GONDOLA_Z[1], 'biscuits']]) { for (const yaw of [-PI / 2, PI / 2]) board(G, 366.4, Y + 2.55, z, yaw, 1.15, .29, cell, 1.1);
    for (const d of [-.45, .45]) G.box(frame(366.4, Y, z, -PI / 2), d - .006, d + .006, 2.68, CEIL, -.006, .006, M.metal, STEEL); }

  // ------------------------------------------------------------------ fridges and the frozen-food cabinet on the back wall
  function coldCabinet(cz, w, dept, sign, cats) {
    const F = frame(370.625, Y, cz, -PI / 2), hw = w / 2, hd = .375, H = 2.3, id = 'door' + fridgeDoors.length;
    G.box(F, -hw, -hw + .04, 0, H, -hd, hd, M.paint, 0x33363b, { faces: { r: { color: WHITE, ao: 1.15 } } });
    G.box(F, hw - .04, hw, 0, H, -hd, hd, M.paint, 0x33363b, { faces: { l: { color: WHITE, ao: 1.15 } } });
    G.quad(F.p(-hw, .2, -hd + .03), F.p(hw, .2, -hd + .03), F.p(hw, H - .3, -hd + .03), F.p(-hw, H - .3, -hd + .03), M.glow, 0xb4d2f4, { glow: .48 });
    G.box(F, -hw, hw, 0, .2, -hd, hd, M.paint, DARK, { faces: { t: { color: WHITE } } });
    for (let i = 0; i < 9; i++) G.box(F, -hw + .08, hw - .08, .04 + i * .016, .048 + i * .016, hd, hd + .004, M.metal, 0x60646a);
    G.box(F, -hw, hw, H - .3, H, -hd, hd, M.paint, DARK, { faces: { b: { kind: M.glow, color: 0xcfe4ff, glow: 1.5 } }, skip: '' });
    board(G, F.p(0, 0, hd)[0], Y + H - .15, F.p(0, 0, hd)[2], -PI / 2, w - .14, (w - .14) / (sign === 'water' || sign === 'juice' || sign === 'dairy' ? 4 : 4.6), sign, 1.2);
    for (const u of [-hw + .05, hw - .065]) G.box(F, u, u + .015, .22, H - .31, hd - .07, hd - .05, M.glow, 0xd4e8ff, { glow: 1.5 });
    const shelves = dept === 'freezer' ? [.22, .66, 1.1, 1.54] : [.22, .6, .98, 1.36, 1.72];
    shelves.forEach((y, l) => {
      if (l) { G.box(F, -hw + .045, hw - .045, y - .014, y, -hd + .05, hd - .11, M.metal, 0xe6eaee, { skip: 'k' }); }
      priceRail(F, -hw + .05, hw - .05, y, hd - .11);
      stock(F, -hw + .06, hw - .06, y, hd - .14, .56, (shelves[l + 1] ?? H - .32) - y - .03, cats, { door: id, dept, gap: .01, lv: .048, level: l, levels: shelves.length });
    });
    const p = F.p(0, 0, hd + .02);
    fridgeDoors.push({ id, x: p[0], z: p[2], yaw: -PI / 2, open: 0, want: 0, w: w - .06, h: H - .52, y: Y + .21, flat: false });
    // far view: the cabinet as a lit box of rows
    const uv = CELL.stock; far.box(F, -hw, hw, 0, H, -hd, hd, M.paint, DARK, { faces: { f: { kind: M.sign, color: [.6, .65, .72], uv: [[uv[0], uv[1]], [uv[0] + (uv[2] - uv[0]) * .3, uv[1]], [uv[0] + (uv[2] - uv[0]) * .3, uv[3]], [uv[0], uv[3]]] } } });
  }
  { let z = -2.45; for (const [sign, cat] of [['water', 'water'], ['drinks', 'soft'], ['drinks', 'soft'], ['juice', 'juice'], ['dairy', 'dairy'], ['dairy', 'dairy']]) { coldCabinet(z + .6, 1.2, 'fridge', sign, [cat]); z += 1.2; } coldCabinet(z + .75, 1.5, 'freezer', 'frozen', ['frozen']); }
  signAt(370.95, Y + 2.68, 1.2, -PI / 2, 2.4, 'drinks'); signAt(370.95, Y + 2.68, 5.5, -PI / 2, 1.3, 'frozen');

  // ------------------------------------------------------------------ the ice-cream chest with sliding glass lids
  {
    const F = frame(365.3, Y, -4.55, 0), hw = .9, hd = .45;
    G.box(F, -hw, hw, 0, .09, -hd + .04, hd - .04, M.paint, DARK);
    for (const [u0, u1, v0, v1] of [[-hw, hw, -hd, -hd + .07], [-hw, hw, hd - .07, hd], [-hw, -hw + .07, -hd + .07, hd - .07], [hw - .07, hw, -hd + .07, hd - .07]]) G.box(F, u0, u1, .09, .86, v0, v1, M.gloss, WHITE);
    G.quad(F.p(-hw, .66, hd), F.p(hw, .66, hd), F.p(hw, .66, -hd), F.p(-hw, .66, -hd), M.paint, 0xbfd6e4, { ao: 1.1 });
    for (const s of [-1, 1]) { G.box(F, -hw, hw, .6, .7, s * (hd + .004) - .004, s * (hd + .004) + .004, M.gloss, 0xb02a6a, { skip: '' }); board(G, F.p(0, 0, s * hd)[0], Y + .38, F.p(0, 0, s * hd)[2], s > 0 ? 0 : PI, 1.2, .3, 'ice', 1.05); }
    G.box(F, -hw - .012, hw + .012, .86, .9, -hd - .012, -hd + .06, M.metal, STEEL); G.box(F, -hw - .012, hw + .012, .86, .9, hd - .06, hd + .012, M.metal, STEEL);
    for (const s of [-1, 1]) {
      const id = 'lid' + (s < 0 ? 0 : 1), u = s * .43;
      const before = facings.length;
      for (const v of [-.19, .19]) stock(frame(365.3, Y, -4.55 + v, 0), u - .4, u + .4, .662, .18, .36, .21, ['ice'], { door: id, dept: 'freezer', rows: 2, deep: 3, cols: 2, label: false });
      // the price card on the front of the chest
      facings.slice(before).filter((f, i, a) => a.findIndex(o => o.good === f.good) === i).slice(0, 4).forEach((f, i) => label(F, u - .3 + i * .2, .8, hd + .02, .18, f.good));
      const p = F.p(u, 0, 0);
      fridgeDoors.push({ id, x: p[0], z: p[2], yaw: 0, open: 0, want: 0, w: .9, h: hd * 2 - .08, y: Y + (s < 0 ? .875 : .895), flat: true, slide: -s });
    }
    far.box(F, -hw, hw, 0, .9, -hd, hd, M.gloss, WHITE);
  }

  // ------------------------------------------------------------------ the hot corner (z = 8.72..10.85); the coffee unit stands beside it
  {
    const F = frame(370.57, Y, 8.65, -PI / 2), u0 = .08, u1 = 2.2, hd = .43;
    const cabinet = (a, b) => { for (const g of [G, far]) g.box(F, a, b, 0, .88, -hd, hd - .03, M.wood, 0x8a5a34);
      G.box(F, a, b, .88, .93, -hd, hd, M.gloss, 0x2e2b29);
      for (let u = a + .04; u < b - .5; u += .7) { G.box(F, u, u + .64, .06, .82, hd - .03, hd - .012, M.wood, 0xa06a3c); G.box(F, u + .24, u + .4, .7, .715, hd - .012, hd + .012, M.metal, STEEL); } };
    cabinet(u0, u1);
    if (!coffeeUnit) cabinet(-2.15, .05);      // until the coffee unit is there: plain counter
    const put = (n, u, v, y, yaw = 0, s = 1) => { const p = F.p(u, 0, v); G.model(model[n], p[0], Y + y, p[2], F.yaw + yaw, s); };
    put('roller', .55, -.02, .93); put('pastry', 1.52, -.02, .95); put('pastry', 1.52, -.05, 1.19);
    // glass case over the pastries
    G.box(F, 1.22, 1.82, 1.16, 1.175, -.2, .16, M.metal, STEEL, { skip: '' });
    for (const u of [1.22, 1.81]) for (const v of [-.2, .15]) G.box(F, u, u + .01, .93, 1.44, v, v + .01, M.metal, STEEL);
    pane(F.p(1.22, .93, .165), F.p(1.82, .93, .165), F.p(1.82, 1.44, .165), F.p(1.22, 1.44, .165)); pane(F.p(1.22, 1.44, .165), F.p(1.82, 1.44, .165), F.p(1.82, 1.44, -.2), F.p(1.22, 1.44, -.2));
    G.box(F, u0, u1, 1.55, 1.58, -hd, -hd + .24, M.wood, 0x8a5a34, { skip: 'k', faces: { b: { ao: .6 } } });
    for (let i = 0; i < 2; i++) stock(F, u0 + .1 + i * 1.02, u0 + 1.0 + i * 1.02, 1.58, -hd + .22, .2, .34, ['biscuits'], { rows: 2, deep: 2, lv: .04 });
    priceRail(F, u0, u1, 1.58, -hd + .24);
    signAt(370.95, Y + 2.68, 8.7, -PI / 2, 1.8, 'coffee');
    board(G, 370.955, Y + 1.98, 10.45, -PI / 2, .38, .57, 'posterCoffee');
  }

  // ------------------------------------------------------------------ the till
  const till = { x: 365.2, z: 7.7, yaw: 0 }, cashier = { x: 365.2, z: 9.65, yaw: PI };
  {
    const F = frame(365.1, Y, 8.675, PI), hw = 1.5, hd = .375;       // front towards the customers (-z); u points to -x
    for (const g of [G, far]) g.box(F, -hw, hw, 0, .9, -hd, hd - .02, M.wood, 0x7a4a2a);
    G.box(F, -hw - .02, hw + .02, .9, .95, -hd - .02, hd + .03, M.gloss, 0xd9d4c8);
    G.box(F, -hw, hw, .78, .86, hd - .02, hd - .008, M.gloss, ORANGE); G.box(F, -hw, hw, .02, .1, hd - .02, hd - .012, M.metal, STEEL);
    board(G, F.p(-.7, 0, hd)[0], Y + .48, F.p(-.7, 0, hd)[2], PI, .92, .23, 'logo'); board(G, F.p(-1.34, 0, hd)[0], Y + .48, F.p(-1.34, 0, hd)[2], PI, .24, .18, 'pay');
    // stepped chocolate and gum racks on the customers' side
    for (const [i, y] of [.22, .44, .66].entries()) { const v = hd + .2 - i * .055; G.box(F, -.1, 1.34, y - .012, y, hd - .02, v, M.metal, STEEL, { skip: 'k' }); G.box(F, -.1, 1.34, y, y + .02, v - .008, v, M.metal, 0x8d9096);
      stock(F, -.08, 1.33, y, v - .012, .14, .19, i === 1 ? ['gum'] : ['choc'], { rows: 1, deep: 3, lv: .032, level: 0 }); priceRail(F, -.1, 1.34, y - .004, v - .004); }
    for (const u of [-.12, 1.35]) G.box(F, u, u + .015, 0, .78, hd - .02, hd + .19, M.metal, 0x8d9096);
    G.model(model.pos, 365.15, Y + .95, 8.82, 0);                                        // screen towards the cashier
    G.model(model.scanner, 364.66, Y + .95, 8.72, .5);
    G.model(model.cardreader, 365.72, Y + .95, 8.45, PI);
    G.box(F, -1.35, -.8, .95, .958, -.2, .2, M.rubber, 0x1b1c1f);                        // goods mat
    stock(frame(365.1, Y, 8.675, PI), .55, 1.4, .952, .3, .2, .12, ['gum'], { rows: 2, deep: 2, cols: 3, label: false });
    G.box(F, -.2, .2, 0, .5, -hd - .36, -hd - .06, M.paint, DARK);                        // cashier's stool box
    board(G, 363.55, Y + .5, 8.68, -PI / 2, .5, .37, 'open');
  }

  // ------------------------------------------------------------------ by the door: baskets, bin, extinguisher, posters, camera, mat
  for (let i = 0; i < 6; i++) G.model(model.basket, 362.6, Y + .01 + i * .085, -.85, PI / 2);
  G.model(model.bin, 362.5, Y, 3.2, PI / 2, .85); G.model(model.extinguisher, 362.3, Y, -1.8, PI / 2, .85);
  for (const [x, z] of [[362.9, -8.4], [370.0, 10.6], [363.0, 6.4]]) G.model(model.dome, x, Y + CEIL, z, -PI / 4);
  signAt(362.9, Y + 2.3, -9.02, 0, .9, 'cctv');
  board(G, 369.9, Y + 1.7, -9.02, 0, .5, .75, 'posterIce');
  { const uv = CELL.mat, y = Y + .004; G.quad([362.2, y, .25], [362.2, y, 2.15], [363.2, y, 2.15], [363.2, y, .25], M.sign, [.5, .5, .5], { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], glow: .8 });
    G.quad([361.2, KERB + .012, .3], [361.2, KERB + .012, 2.1], [361.92, KERB + .012, 2.1], [361.92, KERB + .012, .3], M.rubber, 0x222327); }

  // ------------------------------------------------------------------ the glass front
  {
    const F = frame(362, Y, 1.2, -PI / 2);       // u to the right seen from outside = +z
    const L = ROOM.z0 - 1.2, R = ROOM.z1 - 1.2;
    for (const g of [G, far]) {
      for (const [a, b] of [[L, -DOOR.half], [DOOR.half, R]]) {
        g.box(F, a, b, 0, .14, -.04, .04, M.metal, 0x3a3d42);
        const n = Math.ceil((b - a) / 1.75); for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; g.box(F, u - .025, u + .025, .14, 3.3, -.04, .04, M.metal, 0x3a3d42); }
      }
      g.box(F, L, R, 3.2, 3.3, -.05, .05, M.metal, 0x3a3d42, { skip: '' });
      g.box(F, L, R, 2.52, 2.58, -.035, .035, M.metal, 0x3a3d42, { skip: '' });
      g.box(F, -DOOR.half - .06, DOOR.half + .06, DOOR.h, DOOR.h + .22, -.13, .1, M.paint, 0x1d1f22, { skip: '' });  // door header with its motor
      g.box(F, -DOOR.half, DOOR.half, DOOR.h - .012, DOOR.h, -.1, .08, M.glow, 0xfff1d8, { glow: 1.5, skip: '' });
      for (const v of [-.14, .11]) { const uv = CELL.auto, yaw = v > 0 ? -PI / 2 : PI / 2, p = F.p(0, 0, v); board(g, p[0], Y + DOOR.h + .11, p[2], yaw, .8, .2, 'auto', 1.1); }
    }
    for (const [a, b] of [[L, -DOOR.half], [DOOR.half, R]]) pane(F.p(a, .14, 0), F.p(b, .14, 0), F.p(b, 2.52, 0), F.p(a, 2.52, 0));
    pane(F.p(L, 2.58, 0), F.p(R, 2.58, 0), F.p(R, 3.2, 0), F.p(L, 3.2, 0));
    G.model(model.sensor, 361.86, Y + DOOR.h + .26, 1.2, -PI / 2); G.model(model.sensor, 362.14, Y + DOOR.h + .26, 1.2, PI / 2);
    // stickers and posters on the glass, both sides
    for (const [z, y, w, h, cell] of [[-1.0, 1.55, .5, .375, 'open'], [3.0, 1.45, .3, .22, 'pay'], [-4.4, 1.35, .7, 1.05, 'posterSnack'], [5.6, 1.35, .7, 1.05, 'posterCoffee'], [-6.9, 1.35, .7, 1.05, 'posterIce'], [3.6, 2.0, .6, .15, 'cctv']]) {
      for (const g of [G, far]) { board(g, 361.98, Y + y, z, -PI / 2, w, h, cell); board(g, 362.02, Y + y, z, PI / 2, w, h, cell); } }
    // a frosted orange band at waist height, broken at the door
    for (const g of [G, far]) for (const [a, b] of [[ROOM.z0, .15], [2.25, ROOM.z1]]) { g.quad([361.985, Y + .92, a], [361.985, Y + .92, b], [361.985, Y + 1.0, b], [361.985, Y + .92 + .08, a], M.sign, colour(ORANGE).map(v => v * .5), { glow: 1 }); g.quad([362.015, Y + .92, b], [362.015, Y + .92, a], [362.015, Y + 1.0, a], [362.015, Y + 1.0, b], M.sign, colour(ORANGE).map(v => v * .5), { glow: 1 }); }
  }

  // ------------------------------------------------------------------ meshes
  const group = new THREE.Group(); group.name = 'mart';
  const material = makeMaterial(atlas, Y), glassMat = makeGlass(), U = material.userData.U;
  const triCount = g => g.index.count / 3;
  const stats = {};
  const mesh = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.matrixAutoUpdate = false; m.castShadow = false; m.receiveShadow = false; group.add(m); return m; };
  const staticMesh = mesh(G.geometry(), material, 'mart-shell'); stats.tris = triCount(staticMesh.geometry);
  const farMesh = mesh(far.geometry(), material, 'mart-far'); stats.farTris = triCount(farMesh.geometry);
  const glassGeo = new THREE.BufferGeometry();
  glassGeo.setAttribute('position', new THREE.Float32BufferAttribute(glass.p, 3)); glassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(glass.n, 3));
  glassGeo.setAttribute('uv', new THREE.Float32BufferAttribute(glass.uv, 2)); glassGeo.setAttribute('aK', new THREE.Float32BufferAttribute(glass.k, 1)); glassGeo.setIndex(glass.i); glassGeo.computeBoundingSphere();
  const glassMesh = mesh(glassGeo, glassMat, 'mart-glass'); glassMesh.renderOrder = 3;

  // doors: every frame is one instanced draw and every pane another. Unit leaf: u 0..1, y 0..1, in the z = 0 plane
  const leafGeo = () => {
    const D = new MGeo(() => [1.05, 1.05, 1.08], false), F = frame(0, 0, 0, 0);
    for (const [u0, u1, y0, y1] of [[0, .045, 0, 1], [.955, 1, 0, 1], [.045, .955, 0, .035], [.045, .955, .965, 1]]) D.box(F, u0, u1, y0, y1, -.018, .018, M.metal, 0x4a4e55, { skip: '' });
    return D;
  };
  const unitPane = mist => { const g = new THREE.PlaneGeometry(.91, .93).translate(.5, .5, 0); g.setAttribute('aK', new THREE.Float32BufferAttribute(new Array(4).fill(mist), 1)); return g; };
  // fridge doors and freezer lids
  const fd = leafGeo(); for (const v of [-.035, .035]) fd.box(frame(0, 0, 0, 0), .86, .885, .3, .7, Math.min(v, v * .5), Math.max(v, v * .5), M.metal, 0xd6d9dd, { skip: '' });
  const fFrames = new THREE.InstancedMesh(fd.geometry(), material, fridgeDoors.length), fPanes = new THREE.InstancedMesh(unitPane(1), glassMat, fridgeDoors.length);
  // the shop's own two sliding leaves, with their stickers
  const sd = leafGeo(); { const F = frame(0, 0, 0, 0); sd.box(F, .045, .955, .4, .435, -.014, .014, M.sign, colour(ORANGE).map(v => v * .5), { glow: 1, skip: '' });
    for (const v of [-.02, .02]) sd.box(F, v > 0 ? .8 : .83, v > 0 ? .83 : .86, .34, .6, Math.min(v, v * 2.2), Math.max(v, v * 2.2), M.metal, 0xd6d9dd, { skip: '' }); }
  const sFrames = new THREE.InstancedMesh(sd.geometry(), material, 2), sPanes = new THREE.InstancedMesh(unitPane(0), glassMat, 2);
  for (const [m, n] of [[fFrames, 'mart-fridge-frames'], [fPanes, 'mart-fridge-glass'], [sFrames, 'mart-door-frames'], [sPanes, 'mart-door-glass']]) { m.name = n; group.add(m); }
  fPanes.renderOrder = 1; sPanes.renderOrder = 4;
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(1, 0, 0);
  function setFridge() {
    fridgeDoors.forEach((d, i) => {
      const rx = Math.cos(d.yaw), rz = -Math.sin(d.yaw), fx_ = Math.sin(d.yaw), fz = Math.cos(d.yaw);
      if (d.flat) { // a lid lies flat and slides along the chest
        const u = -d.w / 2 + d.slide * d.open * d.w * .92;
        Q.setFromAxisAngle(AX, -PI / 2); Mx.compose(P.set(d.x + u, d.y, d.z + d.h / 2), Q, S.set(d.w, d.h, 1));
      } else {
        Q.setFromAxisAngle(UP, d.yaw - d.open * 1.75); Mx.compose(P.set(d.x - rx * d.w / 2 + fx_ * .012, d.y, d.z - rz * d.w / 2 + fz * .012), Q, S.set(d.w, d.h, 1));
      }
      fFrames.setMatrixAt(i, Mx); fPanes.setMatrixAt(i, Mx);
    });
    fFrames.instanceMatrix.needsUpdate = fPanes.instanceMatrix.needsUpdate = true;
  }
  const doors = { open: 0, at: { x: DOOR.x, z: DOOR.z }, hold: 0 };
  function setSliding() {
    const s = doors.open * (DOOR.half - .04);
    for (const i of [0, 1]) { // leaf 0 slides towards -z, leaf 1 towards +z, both just inside the fixed glass
      Q.setFromAxisAngle(UP, -PI / 2); Mx.compose(P.set(362.075, Y + .012, i ? DOOR.z + s : DOOR.z - DOOR.half - s), Q, S.set(DOOR.half, DOOR.h - .03, 1));
      sFrames.setMatrixAt(i, Mx); sPanes.setMatrixAt(i, Mx);
    }
    sFrames.instanceMatrix.needsUpdate = sPanes.instanceMatrix.needsUpdate = true;
  }
  setFridge(); setSliding();
  for (const m of [fFrames, fPanes, sFrames, sPanes]) { m.computeBoundingSphere(); m.boundingSphere.radius += 1.2; }

  // ------------------------------------------------------------------ colliders (the doorway is left clear)
  const H = Y + 5.4;
  const ceilingBox = col(362.1, 371, -9.05, 11.45, H, Y + CEIL), headerBox = col(361.92, 362.12, DOOR.z - DOOR.half, DOOR.z + DOOR.half, H, Y + DOOR.h);
  const colliders = [
    col(361.95, 362.12, -9.2, DOOR.z - DOOR.half, H), col(361.95, 362.12, DOOR.z + DOOR.half, 11.6, H), headerBox, ceilingBox,
    col(361.95, 371.6, -9.2, -9.05, H), col(361.95, 371.6, 11.45, 11.6, H), col(371, 371.6, -9.2, 11.6, H),
    ...solids, ...small,
  ];

  // ------------------------------------------------------------------ goods: made when the hero first comes near
  let goods = null, filled = null, loading = null, ready;
  const readyP = new Promise(r => { ready = r; });
  const goodsMeshes = [];
  function load() {
    return loading ||= (async () => {
      try {
        goods = await goodsMod.makeGoods();
        const m = goods.material;
        // goods are lit by the scene, and under the roof that is almost nothing: let their own picture carry the shop's light
        if (m.userData.lift) m.userData.lift.value = .2;                   // a little less flat under the shop's light
        for (const mat of [m].flat()) if (mat && !mat.userData.martLit && !mat.userData.selfLit && mat.emissive && goodsMod.GOODS && !goodsMod.selfLit) {
          if (mat.map && !mat.emissiveMap) { mat.emissive.set(0xffffff); mat.emissiveMap = mat.map; mat.emissiveIntensity = .42; mat.needsUpdate = true; }
          mat.userData.martLit = true;
        }
        filled = goods.fill(facings);
        // send the pictures to the chip now, one per frame, while he is still up the street: on the doorstep it was one long stall
        const R = globalThis.KHAYYAL?.ctx?.R, pics = new Set(), look = v => { if (v?.isTexture) pics.add(v); };
        if (R?.initTexture) { for (const mt of [m, material, glassMat].flat()) { if (!mt) continue; Object.values(mt).forEach(look); Object.values(mt.uniforms || {}).forEach(u => look(u?.value)); }
          Object.values(U || {}).forEach(u => look(u?.value)); look(atlas); look(atlas?.texture);
          for (const t of pics) { if (t.image || t.source?.data) R.initTexture(t); await new Promise(r => setTimeout(r, 30)); } }
        for (const x of filled.meshes) { x.castShadow = false; goodsMeshes.push(x); group.add(x); x.visible = staticMesh.visible; }
      } catch (e) { console.warn('mart goods failed', String(e.stack || e).slice(0, 300)); }
      ready();
    })();
  }

  // ------------------------------------------------------------------ per frame
  let hemi = opts.hemi || null, hemiBase = 0, indoor = 0, near = null;
  const inside = (x, z) => x > ROOM.x0 && x < ROOM.x1 && z > ROOM.z0 && z < ROOM.z1;
  const show = (n, vis) => {
    staticMesh.visible = fFrames.visible = fPanes.visible = vis && n; farMesh.visible = vis && !n; glassMesh.visible = sFrames.visible = sPanes.visible = vis;
    for (const x of goodsMeshes) x.visible = vis && n;
    if (coffeeUnit) coffeeUnit.group.visible = vis && n;
  };
  show(false, false);
  if (coffeeUnit) group.add(coffeeUnit.group);
  // the hero's robot opponents stay out of the shop: while he is in it (or in its doorway) they wait on the forecourt
  function holdRobots(hero) {
    if (!(hero.x > ROOM.x0 - .8 && hero.x < ROOM.x1 && hero.z > ROOM.z0 && hero.z < ROOM.z1)) return;
    const bots = opts.bots?.() ?? globalThis.KHAYYAL?.ctx?.crew?.bots; if (!bots) return;
    for (const b of bots) {
      if (b.down < 0 || b.state === 'gone' || !b.p || b.p.x < 359 || b.p.z < ROOM.z0 - 1.5 || b.p.z > ROOM.z1 + 1.5) continue;
      // spread along the front, clear of the doorway
      b.p.x = 359; b.p.z = DOOR.z + [-4.2, -2.6, 2.6, 4.2][(b.i ?? 0) % 4]; b.v?.set(0, 0, 0); if (b.cool !== undefined) b.cool = Math.max(b.cool, .6);
      if (b.o) b.o.position.set(b.p.x, b.o.position.y, b.p.z);
    }
  }
  const api = {
    y: Y, GOODS: goodsMod.GOODS, coffee, group, colliders, facings, doors, fridgeDoors, till, cashier, inside, light: 0, stats, ready: readyP, load,
    seats: [],
    spots: [{ x: cashier.x, z: cashier.z, yaw: cashier.yaw, kind: 'barista' }, { x: 366.25, z: 7.75, yaw: 0, kind: 'queue' }, { x: 366.8, z: .4, yaw: PI, kind: 'queue' }, { x: 369.45, z: 3.9, yaw: PI / 2, kind: 'queue' }],
    update(dt, hero) {
      if (!hero) return;
      const dx = Math.max(0, ROOM.x0 - hero.x, hero.x - ROOM.x1), dz = Math.max(0, ROOM.z0 - hero.z, hero.z - ROOM.z1), d = Math.hypot(dx, dz);
      if (d < 100 && !loading) load();
      near = d < (near ? 17 : 13); show(near, d < 90);
      dt = Math.min(dt || 0, .05);
      const t = hero.y ?? KERB, air = t > KERB + .35;                  // a jump indoors must not be shoved out through a wall
      ceilingBox.y0 = air ? H : Y + CEIL; headerBox.y0 = air ? H : Y + DOOR.h;
      // the sliding doors: open when someone is within 3 m, shut 1.2 s after
      // the doors: for him within 3 m, and for anyone else who is at them
      const peds = opts.people?.() ?? globalThis.KHAYYAL?.city?.parts?.people?.people;
      let someone = Math.hypot(hero.x - DOOR.x, hero.z - DOOR.z) < 3;
      if (!someone && d < 30 && peds) for (const p of peds) if (p.placed !== false && Math.abs(p.x - DOOR.x) < 1.6 && Math.abs(p.z - DOOR.z) < 1.8) { someone = true; break; }
      if (someone) doors.hold = 1.2; else doors.hold -= dt;
      holdRobots(hero);
      const was = doors.open; doors.open = Math.max(0, Math.min(1, doors.open + (doors.hold > 0 ? dt * 1.9 : -dt * 1.4))); if (doors.open !== was) setSliding();
      let moved = false;
      for (const f of fridgeDoors) { const o = f.open; f.open += Math.max(-dt * 2.6, Math.min(dt * 2.6, (f.want || 0) - f.open)); if (f.open !== o) moved = true; }
      if (moved) setFridge();
      U.uHero.value.set(hero.x, t, hero.z);
      if (near) coffeeUnit?.update?.(dt);
      // the hero and the people are lit by the town's lights, and the roof keeps the sun off them: raise the sky light
      indoor += ((inside(hero.x, hero.z) ? 1 : 0) - indoor) * Math.min(1, dt * 5); api.light = indoor;
      if (!hemi && indoor > .01) { let root = group; while (root.parent) root = root.parent; root.traverse(o => { if (o.isHemisphereLight && !hemi) hemi = o; }); }
      if (hemi) { if (!hemiBase) hemiBase = hemi.intensity; hemi.intensity = hemiBase * (1 + 1.5 * indoor); }
    },
    take(id) { const f = facings.find(x => x.id === id); return f && filled ? filled.take(f) : null; },
    putBack() { return filled ? filled.putBack() : null; },
    get goods() { return goods; },
  };
  api.material = material; api.glassMaterial = glassMat; api.models = { espresso: model.espresso, table: model.table, chair: model.chair };
  Object.assign(stats, { facings: facings.length, colliders: colliders.length, loadMs: Math.round(T1 - T0), buildMs: Math.round(performance.now() - T1) });
  return api;
}
