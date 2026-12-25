// Al Maw2af, the microbus station: gate sign, destination boards, shade shelters, tea stand, kiosk, tyre corner, mast, wires and the
// callers' shouts. The vans are parked by the integrator from BAYS, the people are drawn and moved by people.js from the spots and
// seats laid down here, the ground is the 'mawqaf' cell of street-ground.js.
// makeMawqaf(group, { put, col, spot, seat, spots, seats, test }) -> { group, update(dt, time, hero), stats }
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { MAWQAF, MQ, BAYS } from './plan.js';
import * as L from './street-life.js';
import { KIND, makeSolidMaterial, makeSigns, DEST } from './mawqaf-mat.js';
import { MQ_LIVE } from './mawqaf-shared.js';

const { sin, cos, PI, abs, hypot, max, min, floor } = Math;
const MODELS = ['gantry', 'shelter', 'bench', 'teacart', 'stool', 'table', 'tyre', 'tyrelo', 'rim', 'drum', 'crate', 'bin', 'bollard', 'mast', 'boardpost', 'tools', 'zir'];
const HALF = { microbus: .86, minivan: .72, longvan: 1.0, highvan: .96, minibus: 1.06 };
const SHOUT = ['رمسيس رمسيس!', 'جيزة جيزة! واحد جيزة', 'عباسية عباسية', 'المرج يا أسطى!', 'حلوان.. حلوان', 'إمبابة وطالعين', 'السيدة السيدة!', 'عتبة! نفر واحد'];

async function loadModels() {
  const loader = new GLTFLoader(), out = {};
  await Promise.all(MODELS.map(async n => {
    const gltf = await loader.loadAsync(new URL('../city/models/mawqaf-' + n + '.glb', import.meta.url).href), parts = out[n] = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry, kind = KIND[o.material.name.replace(/-\d+$/, '')] ?? 0;
      // grain coordinates: per connected piece, x along its longest side
      const P = g.attributes.position, N = P.count, idx = g.index.array, root = new Int32Array(N).map((_, i) => i), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
      for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]); root[find(idx[i + 1])] = a; root[find(idx[i + 2])] = a; }
      const aL = new Float32Array(N * 3);
      if (kind === 2) { const box = new Map(), v = new THREE.Vector3(); for (let i = 0; i < N; i++) { const k = find(i); let b = box.get(k); if (!b) box.set(k, b = new THREE.Box3()); b.expandByPoint(v.fromBufferAttribute(P, i)); }
        for (let i = 0; i < N; i++) { const k = find(i), b = box.get(k), s = b.getSize(v.set(0, 0, 0)), ax = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2, p = [P.getX(i), P.getY(i), P.getZ(i)]; aL.set([p[ax] + (k % 97) * .137, p[(ax + 1) % 3] + (k % 31) * .061, p[(ax + 2) % 3]], i * 3); } }
      parts.push({ pos: P.array, nor: g.attributes.normal.array, ao: g.attributes.color, idx, aL, kind, color: o.material.color.clone(), rough: o.material.roughness, metal: o.material.metalness, matName: o.material.name }); });
  }));
  return out;
}

// collects triangles and makes one mesh of them
class Bag {
  constructor() { this.pos = []; this.nor = []; this.c = []; this.m = []; this.l = []; this.idx = []; this.n = 0; }
  vert(x, y, z, nx, ny, nz, col, ao, kind, rough, metal, lx = 0, ly = 0, lz = 0) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.c.push(col.r, col.g, col.b, ao); this.m.push(kind, rough, metal); this.l.push(lx, ly, lz); return this.n++; }
  model(parts, M, o = {}) {
    const N3 = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(), w = new THREE.Vector3();
    for (const p of parts) { const base = this.n, col = o.paint && p.kind === (o.paintKind ?? 0) ? o.paint : p.color;
      for (let i = 0; i < p.pos.length / 3; i++) { v.set(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]).applyMatrix4(M); w.set(p.nor[i * 3], p.nor[i * 3 + 1], p.nor[i * 3 + 2]).applyMatrix3(N3).normalize(); this.vert(v.x, v.y, v.z, w.x, w.y, w.z, col, p.ao.getX(i), p.kind, p.rough, p.metal, p.aL[i * 3], p.aL[i * 3 + 1], p.aL[i * 3 + 2]); }
      for (let i = 0; i < p.idx.length; i++) this.idx.push(base + p.idx[i]); }
  }
  geo(g, M, color, kind, rough = .8, metal = 0, ao = 1) {
    const N3 = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(), w = new THREE.Vector3(), P = g.attributes.position, N = g.attributes.normal, base = this.n, col = new THREE.Color(color);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const lx = v.x, ly = v.y, lz = v.z; v.applyMatrix4(M); w.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); this.vert(v.x, v.y, v.z, w.x, w.y, w.z, col, typeof ao === 'function' ? ao(lx, ly, lz) : ao, kind, rough, metal, lx, ly, lz); }
    if (g.index) for (const i of g.index.array) this.idx.push(base + i); else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
  }
  mesh(mat, name) {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.pos, 3)); g.setAttribute('normal', F(this.nor, 3)); g.setAttribute('aC', F(this.c, 4)); g.setAttribute('aM', F(this.m, 3)); g.setAttribute('aL', F(this.l, 3)); g.setIndex(this.idx); g.computeBoundingSphere(); this.pos = this.nor = this.c = this.m = this.l = this.idx = []; // the build lists are not needed any more
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
}

export async function makeMawqaf(parent, opts = {}) {
  const { col, spots, seats, put } = opts, group = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(); group.name = 'mawqaf'; group.add(near, far); parent.add(group);
  const t0 = performance.now(), M = await loadModels(), t1 = performance.now(), solid = makeSolidMaterial(), signs = makeSigns();
  let s = 8191; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, rg = (a, b) => a + (b - a) * r();
  const bags = [new Bag(), new Bag(), new Bag()], bagAt = x => bags[x < -41 ? 0 : x < -24 ? 1 : 2], farBag = new Bag();
  const mtx = (x, y, z, yaw = 0, sc = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, yaw, rz, 'YXZ')), new THREE.Vector3(sc, sc, sc));
  const model = (name, x, z, yaw = 0, o = {}) => bagAt(x).model(M[name], mtx(x, o.y || 0, z, yaw, o.sc || 1, o.rx || 0, o.rz || 0), o);
  const solidCol = (x, z, sx, sz, h, yaw = 0, y0 = 0) => col?.(x, z, sx, sz, h, y0, yaw);
  const addSpot = (kind, x, z, yaw, o = {}) => spots?.push({ x, z, yaw, kind: 'mq-' + kind, zone: 'downtown', must: true, ...o });
  const addSeat = (x, y, z, yaw, o = {}) => seats?.push({ x, y, z, yaw, bench: !o.tea, zone: 'downtown', ...o });
  const C = h => new THREE.Color(h);

  // ---------- painted boards: front (and, if asked, back) of a thin panel
  const sign = { pos: [], nor: [], uv: [], idx: [] };
  const quad = (name, x, y, z, yaw, w, h, o = {}) => { const u = signs.uv[name], c = cos(yaw), sn = sin(yaw), nx = sn, nz = c, lift = o.lift ?? .02;
    const face = (dir, uvr) => { const b = sign.pos.length / 3; for (const [a, bb, tu, tv] of [[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]]) { const lx = a * w / 2 * dir; sign.pos.push(x + c * lx + nx * lift * dir, y + bb * h / 2, z - sn * lx + nz * lift * dir); sign.nor.push(nx * dir, 0, nz * dir); sign.uv.push(uvr[tu], uvr[tv]); } sign.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    face(1, u); face(-1, o.both ? u : signs.uv.back);
    // the sheet itself, seen edge on
    bagAt(x).geo(new THREE.BoxGeometry(w + .02, h + .02, lift * 1.4), mtx(x, y, z, yaw), 0x2b2620, KIND.paint, .6, .3); };

  // ====================================================================== the gate and its sign
  const G = { x: -9.95, z: MQ.gates[0].z };
  model('gantry', G.x, G.z, PI / 2);
  quad('gantry', G.x, 4.42, G.z, PI / 2, 4.9, 1.04, { both: true, lift: .035 });
  for (const d of [-3, 3]) solidCol(G.x, G.z + d, .5, .5, 5.6);
  farBag.geo(new THREE.BoxGeometry(.14, .5, 6.1), mtx(G.x, 5.15, G.z), 0x2a5c4c, 0); for (const d of [-3, 3]) farBag.geo(new THREE.BoxGeometry(.19, 5.6, .19), mtx(G.x, 2.8, G.z + d), 0x2a5c4c, 0);

  // ====================================================================== the gates: ramps down from the pavement, bollards
  for (const gate of MQ.gates) {
    const d = gate.side === '+x' ? -1 : 1, ramp = new THREE.BufferGeometry(), W = 2.75, len = .8;
    const P = [[0, .156, -W], [0, .156, W], [len * d, .004, W - .2], [len * d, .004, -W + .2]], tri = d > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    const flat = tri.flatMap(i => P[i]); flat.push(...P[0], ...P[3], 0, 0, -W, ...P[1], 0, 0, W, ...P[2]);
    ramp.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3)); ramp.computeVertexNormals();
    bagAt(gate.x).geo(ramp, mtx(gate.x, 0, gate.z), 0x8d877a, KIND.concrete, .92, 0, .92);
    if (gate !== MQ.gates[0]) for (const dz of [-3.05, 3.05]) { const x = gate.x + d * .35, z = gate.z + dz; model('bollard', x, z, r() * 6); solidCol(x, z, .26, .26, .75); }
  }
  // worn tyres painted white along the edge between the gates, and bollards by the sign
  const white = C(0xb9b4a4), yellow = C(0xc99a22);
  for (let z = 109.3, i = 0; z < 118.4; z += .74, i++) { model('tyrelo', -9.86, z + rg(-.04, .04), r() * 6, { y: .17, sc: .9, rz: PI / 2 - .12 + rg(-.08, .08), paint: i % 3 === 2 ? yellow : white, paintKind: 4 }); }
  solidCol(-9.86, 113.8, .25, 9.4, .5);

  // ====================================================================== destination boards, and the fare board
  const rows = { A: BAYS.filter(b => b.row === 'A'), B: BAYS.filter(b => b.row === 'B'), C: BAYS.filter(b => b.row === 'C') };
  const boards = [];
  const board = (row, i, di, z, yaw) => { const list = rows[row], a = list[min(i, list.length - 1)], b = list[min(i + 1, list.length - 1)], x = a === b ? a.x + 1.75 : (a.x + b.x) / 2;
    if (MQ_LIVE.life) z = row === 'A' ? 95.35 : row === 'C' ? 130.25 : z;   // the vans swing through the aisle edge: the boards stand behind them
    model('boardpost', x, z, yaw); quad('dest' + di, x, 2.55, z, yaw, 1.3, .6, { both: true }); boards.push({ x, z, row, di });
    for (const d of [-.66, .66]) solidCol(x + cos(yaw) * d, z - sin(yaw) * d, .12, .12, 2.9); farBag.geo(new THREE.BoxGeometry(1.34, .62, .04), mtx(x, 2.55, z, yaw), [0xd8c898, 0x2a5080, 0xc89a30, 0x7a2a20][di % 4], 0); };
  board('A', 0, 0, 102.35, 0); board('A', 2, 1, 102.35, 0); board('A', 4, 2, 102.35, 0);
  board('B', 1, 3, 113.75, PI); board('B', 3, 4, 113.75, PI);
  board('C', 0, 5, 123.0, PI); board('C', 2, 6, 123.0, PI); board('C', 4, 7, 123.0, PI);
  model('boardpost', -11.4, 109.4, -PI / 2); quad('fare', -11.4, 2.55, 109.4, -PI / 2, 1.3, .6); solidCol(-11.4, 109.4, .14, 1.4, 2.9);
  model('boardpost', -58.3, 112.5, PI / 2); quad('nopark', -58.3, 2.55, 112.5, PI / 2, 1.3, .55, { both: true }); solidCol(-58.3, 112.5, .14, 1.4, 2.9);

  // ====================================================================== the two shade shelters on the island, benches back to back
  const roof = (x0, x1, zc, color) => { // corrugated sheets on a butterfly frame: two wings, sheets a metre wide, each its own tone
    for (const side of [-1, 1]) for (let a = x0, i = 0; a < x1 - .05; a += .9, i++) { const w = min(.94, x1 - a), g = new THREE.PlaneGeometry(w, 1.62, max(4, Math.round(w / .0225)), 3).rotateX(-PI / 2), P = g.attributes.position, lift = rg(-.008, .008), skew = rg(-.02, .02);
        for (let k = 0; k < P.count; k++) { const u = P.getX(k), v = P.getZ(k), d = abs(v + side * .81) ; P.setY(k, .017 * sin((u + w / 2) * 2 * PI / .09) + .17 * d / 1.0 + lift + (i % 2) * .006 + skew * u); }
        g.computeVertexNormals(); const rusty = r() < .13; bagAt(a).geo(g, mtx(a + w / 2, 2.83, zc + side * .81 + rg(-.015, .015)), rusty ? 0x8a7262 : color[floor(r() * color.length)], rusty ? KIND.rust : KIND.galv, .48, .75, .95); }
    farBag.geo(new THREE.BoxGeometry(x1 - x0, .08, 3.2), mtx((x0 + x1) / 2, 2.95, zc), color[0], 0); };
  for (const [x0, x1] of [[-50.4, -35.6], [-31.4, -16.6]]) {
    const zc = 116.0;
    for (let k = 0; k < 4; k++) { const x = x0 + .5 + k * (x1 - x0 - 1) / 3; model('shelter', x, zc, 0); solidCol(x, zc, .16, .16, 2.9); farBag.geo(new THREE.BoxGeometry(.12, 2.9, .12), mtx(x, 1.45, zc), 0x2a5070, 0); }
    roof(x0, x1, zc, [0x9a9c98, 0x8f928e, 0xa6a49a]);
    // fascia rails and the roof as something he can stand on
    for (const d of [-1.6, 1.6]) bagAt(x0).geo(new THREE.BoxGeometry(x1 - x0 + .06, .09, .03), mtx((x0 + x1) / 2, 3.05, zc + d), 0x214c6a, KIND.paint, .5, .2);
    col?.((x0 + x1) / 2, zc, x1 - x0, 3.1, .22, 2.84);
    for (let i = 0; i < 5; i++) { const x = x0 + 1.5 + i * (x1 - x0 - 3) / 4 + rg(-.12, .12);
      for (const [dz, yaw] of [[-.45, PI], [.45, 0]]) { const z = zc + dz; model('bench', x, z, yaw + rg(-.02, .02)); solidCol(x, z, 1.8, .5, .45); for (const k of [-.45, .45]) addSeat(x + k, .455, z, yaw); } }
    quad(x0 < -40 ? 'dest3' : 'dest4', (x0 + x1) / 2, 2.62, zc - 1.62, PI, 1.1, .5);
  }
  for (const x of [-33.5, -52.4]) { model('bin', x, 115.9, r() * 6); solidCol(x, 115.9, .5, .5, .9); }

  // ====================================================================== the tea stand, west end of the south corner
  const T = { x: -57.55, z: 98.3 };
  model('teacart', T.x, T.z, PI / 2); quad('tea', T.x - .295, 2.1, T.z, PI / 2, 1.6, .38, { lift: .012 }); solidCol(T.x, T.z, .75, 1.85, 1.0);
  addSpot('tea-vendor', T.x - .68, T.z - .25, PI / 2);
  // two little tables with stools round them
  for (const [tx, tz] of [[-55.8, 96.3], [-55.7, 100.4]]) { model('table', tx, tz, r() * 6); solidCol(tx, tz, .5, .5, .58);
    for (const a of [.35, 2.3, 4.3]) { const x = tx + sin(a) * .66, z = tz + cos(a) * .66; model('stool', x, z, a + rg(-.3, .3)); addSeat(x, .45, z, a + PI, { tea: true }); } }
  addSpot('tea-stand', -56.55, 98.0, -PI / 2 + .5, { clip: 'holdTea', holds: 'glass' }); addSpot('tea-stand', -56.4, 98.9, -PI / 2 - .5, { clip: 'holdTea', holds: 'glass' });
  model('crate', -58.3, 96.9, .2); model('crate', -58.33, 96.9, -.1, { y: .29 }); model('crate', -57.9, 100.0, 1.2); model('drum', -58.35, 99.8, 1, { sc: .95 }); solidCol(-58.3, 99.9, .8, .8, .9); solidCol(-58.3, 96.9, .5, .4, .6);
  // the awning: a striped cloth slung from four poles
  { const x0 = -58.85, x1 = -55.2, z0 = 96.0, z1 = 100.9, nx = 14, nz = 26, pos = [], idx = [], colr = [];
    const h = (u, v) => 2.62 - .12 * sin(PI * u) * (.6 + .4 * sin(PI * v)) - .12 * sin(PI * v) * sin(PI * u) - .16 * u + .02 * sin(v * 31) * sin(u * 9);
    for (let j = 0; j < nz; j++) { const g = new THREE.BufferGeometry(), p = [], q = []; const v0 = j / nz, v1 = (j + 1) / nz;
      for (let i = 0; i <= nx; i++) { const u = i / nx; for (const v of [v0, v1]) p.push(x0 + (x1 - x0) * u, h(u, v), z0 + (z1 - z0) * v); }
      for (let i = 0; i < nx; i++) { const a = i * 2; q.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      // a hanging scalloped edge on the open side
      const n = p.length / 3; for (let i = 0; i <= 4; i++) { const v = v0 + (v1 - v0) * i / 4, y = h(1, v); p.push(x1, y, z0 + (z1 - z0) * v, x1 + .03, y - .13 - .07 * sin(PI * i / 4), z0 + (z1 - z0) * v); }
      for (let i = 0; i < 4; i++) { const a = n + i * 2; q.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(q); g.computeVertexNormals();
      bagAt(x0).geo(g, new THREE.Matrix4(), [0x9a3326, 0xd8c8a0, 0x2c5a72, 0xd8c8a0][j % 4], KIND.cloth, .95, 0, .9); }
    for (const [x, z, hh] of [[x0, z0, 2.66], [x0, z1, 2.66], [x1, z0, 2.5], [x1, z1, 2.5]]) { bagAt(x).geo(new THREE.CylinderGeometry(.028, .03, hh, 8), mtx(x, hh / 2, z), 0x4a4038, KIND.steel, .6, .7, (lx, ly) => min(1, .5 + (ly + hh / 2))); solidCol(x, z, .08, .08, hh); }
    farBag.geo(new THREE.BoxGeometry(x1 - x0, .05, z1 - z0), mtx((x0 + x1) / 2, 2.55, (z0 + z1) / 2), 0x9a5a40, 0); }

  // ====================================================================== kiosk (the street's own), crates of bottles beside it
  { const x = -11.0, z = 96.3, yaw = -PI / 2;
    put?.(x, 0, z, yaw, (Me, rr) => L.kiosk(Me, rr, 1), { far: Me => Me.box('vc', 0, 1.2, 0, 1.6, 2.4, 1.5, 0x7a3a30) }); solidCol(x, z, 1.5, 1.6, 2.4);
    addSpot('kiosk-vendor', x, z, yaw); addSpot('kiosk-customer', x - 1.55, z + .15, PI / 2, { clip: 'idle', holds: 'shop' });
    for (const [dx, dz, y] of [[-.1, 1.25, 0], [-.1, 1.25, .29], [-.55, 1.45, 0]]) model('crate', x + dx, z + dz, rg(-.2, .2), { y }); solidCol(x - .3, z + 1.35, 1.0, .6, .6); }

  // ====================================================================== the tyre and repair corner, north west
  const rubberStack = (x, z, n) => { let y = .1; for (let i = 0; i < n; i++, y += .198) model(i < n - 1 ? 'tyrelo' : 'tyre', x + rg(-.035, .035), z + rg(-.035, .035), r() * 6, { y, rx: rg(-.015, .015) }); solidCol(x, z, .66, .66, y); };
  rubberStack(-58.35, 125.1, 4); rubberStack(-58.4, 125.85, 3); rubberStack(-57.7, 125.3, 2);
  for (const [z, a] of [[126.6, .2], [127.0, .26]]) model('tyre', -58.55 + (z - 126.6) * .1, z, PI / 2, { y: .32, rz: 0, rx: PI / 2 - a });
  model('tools', -57.35, 128.4, PI / 2); solidCol(-57.4, 128.2, .9, 2.2, .7);
  model('tyre', -56.0, 128.35, .4, { y: .1 }); model('rim', -56.0, 128.35, 1.1, { y: .02 }); model('rim', -57.9, 129.9, 0, { y: 0 }); model('rim', -55.5, 127.3, .5);
  model('drum', -58.3, 130.6, 0); model('drum', -57.65, 130.9, 2, { sc: .96 }); solidCol(-58, 130.75, 1.35, .7, .9);
  const tz0 = MQ_LIVE.life ? 130.5 : 124.0; model('boardpost', -55.3, tz0, PI / 2); quad('tyre', -55.3, 2.55, tz0, PI / 2, 1.3, .42, { both: true }); solidCol(-55.3, tz0, .14, 1.4, 2.9);
  addSpot('tyre-vendor', -55.98, 129.05, PI, { clip: 'squat' }); addSpot('driver', -55.25, 127.9, -PI / 4 - .6, { clip: 'holdTea', holds: 'glass' });

  // a wheel stood up against a flat one, as they are left
  model('tyre', -56.9, 126.0, 1.2, { y: .1 }); model('tyrelo', -56.88, 126.18, 1.2, { y: .46, rx: PI / 2 - .5 });
  // a blue enamel plate on its post by the far gate
  bagAt(-58).geo(new THREE.CylinderGeometry(.035, .04, 2.9, 10), mtx(-58.45, 1.45, 108.6), 0x6a6a64, KIND.galv, .5, .8); quad('private', -58.45, 2.6, 108.66, .9, .72, .42, { both: true }); solidCol(-58.45, 108.6, .1, .1, 2.9);

  // ====================================================================== water jar, mast, odds and ends
  model('zir', -11.3, 124.6, -PI / 2); solidCol(-11.3, 124.6, .55, .55, 1.1); quad('water', -9.72, 1.7, 124.6, -PI / 2, .85, .38);
  bagAt(-9.7).geo(new THREE.BoxGeometry(.05, 1.9, .05), mtx(-9.66, .95, 124.6), 0x3a362e, KIND.steel, .6, .7);
  const mast = { x: -11.1, z: 113.1 }; model('mast', mast.x, mast.z, -PI / 2); solidCol(mast.x, mast.z, .9, .9, 10);
  farBag.geo(new THREE.BoxGeometry(.3, 10, .3), mtx(mast.x, 5, mast.z), 0x7a7a74, 0); farBag.geo(new THREE.BoxGeometry(.3, .3, 1.8), mtx(mast.x, 10.5, mast.z), 0x333330, 0);
  for (const [x, z] of [[-11.6, 100.1], [-12.0, 128.3]]) { model('bin', x, z, r() * 6); solidCol(x, z, .5, .5, .9); }
  for (const [x, z, y] of [[-11.2, 129.8, 0], [-11.3, 130.3, 0], [-11.22, 130.05, .29]]) model('crate', x, z, rg(-.3, .3), { y }); solidCol(-11.25, 130.1, .6, .9, .6);
  model('drum', -10.6, 131.4, 1); solidCol(-10.6, 131.4, .6, .6, .9);
  for (let x = -53; x < -14; x += 3.9 + r()) { if (r() < .35) continue; const z = 132.55; model('tyrelo', x, z, 0, { y: .2, rx: PI / 2 - rg(0, .2), paint: white, paintKind: 4 }); }

  // ====================================================================== wires with little bulbs
  { const wire = new Bag(), bulb = new THREE.IcosahedronGeometry(1, 1);
    const run = (a, b, sag, lamps = true) => { const len = hypot(b[0] - a[0], b[2] - a[2]), n = max(6, Math.round(len / .8)), pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t)); }
      wire.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, .008, 3), new THREE.Matrix4(), 0x14120f, KIND.rubber, .9);
      if (lamps) { const curve = new THREE.CatmullRomCurve3(pts); for (let i = 1, m = floor(len / .75); i < m; i++) { const p = curve.getPoint(i / m); wire.geo(bulb, new THREE.Matrix4().makeScale(.035, .048, .035).setPosition(p.x, p.y - .075, p.z), [0xffc070, 0xffc070, 0xffd8a0, 0xff9a60, 0xb8e0c0][floor(r() * 5)], KIND.lamp, .3); wire.geo(new THREE.CylinderGeometry(.012, .018, .04, 5), mtx(p.x, p.y - .025, p.z), 0x1c1a16, KIND.plastic, .7); } } };
    run([mast.x, 7.4, mast.z], [-16.8, 3.1, 114.5], .5); run([mast.x, 7.4, mast.z], [G.x, 5.5, G.z + 3], .35); run([mast.x, 7.4, mast.z], [-12, 3.6, 124.6], .4, false);
    run([-35.7, 3.12, 114.45], [-31.3, 3.12, 114.45], .22); run([-35.7, 3.12, 117.55], [-31.3, 3.12, 117.55], .28);
    run([-55.2, 2.55, 96.0], [-55.2, 2.55, 100.9], .2); run([-55.2, 2.55, 100.9], [-50.3, 3.1, 114.45], .7); run([-16.8, 3.1, 117.5], [-12.2, 3.4, 131], .6, false);
    bagAt(-12.2).geo(new THREE.CylinderGeometry(.04, .05, 3.5, 8), mtx(-12.2, 1.75, 131), 0x4a4038, KIND.steel, .6, .7); solidCol(-12.2, 131, .1, .1, 3.4);
    const m = wire.mesh(solid, 'mawqaf-wires'); m.castShadow = false; near.add(m); }

  // ====================================================================== the people's places: callers, queues, drivers
  const callers = [], life = { loading: [], leaning: [] };   // with the maw2af feature on: which bay each caller works, which vans have a driver leaning on them
  { const at = (b, lx, lz) => [b.x + cos(b.yaw) * lx + sin(b.yaw) * lz, b.z - sin(b.yaw) * lx + cos(b.yaw) * lz];
    const pickRow = row => { const l = rows[row]; return [...l.filter(b => b.open), ...l.filter(b => !b.open)]; };
    // the right hand side of a van (-x of its own frame) is where the door is; the caller stands by it at the end nearest the passengers
    // one caller for every destination sign, at the van nearest to it (an open one if it is not much further)
    const signs = (row, list) => { const got = new Set(); return boards.filter(q => q.row === row).map(q => { const b = list.filter(v => !got.has(v)).sort((p, v) => abs(p.x - q.x) - (p.open ? 3 : 0) - abs(v.x - q.x) + (v.open ? 3 : 0))[0]; got.add(b); return [b, q]; }).filter(e => e[0]); };
    const queueing = { A: 2, B: 3, C: 2 }, used = [];
    for (const row of ['A', 'B', 'C']) { const list = pickRow(row), toward = row === 'C' ? -1 : 1;   // the way (in z) the passengers are
      signs(row, list).forEach(([b, nb], i) => { const hw = HALF[b.id] ?? .9, front = sin(PI / 2 - b.yaw) * toward > 0 ? 1 : -1, [x, z] = at(b, -(hw + .52), front * 1.7);
        const face = toward > 0 ? 0 : PI; addSpot('caller', x, z, face + (x < b.x ? -.35 : .35), { clip: 'call', clip2: 'callIn', dest: nb?.di ?? i }); callers.push({ x, z, dest: nb?.di ?? i }); used.push(b); life.loading.push({ dest: nb?.di ?? i, bay: BAYS.indexOf(b), x, z });
        if (!MQ_LIVE.life && (i === 0 || row === 'B')) { const n = i === 0 ? queueing[row] : 1; for (let k = 0; k < n; k++) { const [qx, qz] = at(b, -(hw + .48) - rg(-.06, .06), front * (.55 - k * .66)); addSpot('queue', qx, qz, b.yaw + (front > 0 ? 0 : PI) + rg(-.3, .3), { holds: [null, 'shop', 'duffel', 'pack', 'shop'][floor(r() * 5)] }); } } });
    }
    // families with their luggage, waiting just inside the gate by the road and at the far gate
    for (const [x, z, yaw, h] of [[-13.9, 107.4, .9, 'duffel'], [-13.0, 107.7, -1.6, 'shop'], [-13.6, 108.5, 3.0, null], [-15.6, 101.9, .5, 'pack'], [-14.8, 101.7, -.9, 'shop']]) addSpot('wait', x, z, yaw, { holds: h, clip: h ? 'idle' : 'talk' });
    // drivers, backs against their own vans on the driver's side, and two chatting over tea
    const rest = BAYS.filter(b => !used.includes(b));
    for (const i of [1, 5, 8]) { const b = rest[i % rest.length]; if (!b) continue; life.leaning.push(BAYS.indexOf(b)); const hw = HALF[b.id] ?? .9, [x, z] = at(b, hw + .24, 1.0); addSpot('driver', x, z, b.yaw + PI / 2, { clip: 'lean' }); }
    addSpot('driver', -54.75, 112.9, PI / 2 - .2, { clip: 'holdTea', holds: 'glass' }); addSpot('driver', -53.85, 112.75, -PI / 2 - .1, { clip: 'talk' });
  }

  // ---------- the finished meshes
  bags.forEach((b, i) => b.n && near.add(b.mesh(solid, 'mawqaf-solid-' + i)));
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sign.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(sign.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(sign.uv, 2)); g.setIndex(sign.idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, signs.mat); m.name = 'mawqaf-signs'; m.castShadow = m.receiveShadow = true; near.add(m); }
  { const m = farBag.mesh(solid, 'mawqaf-far'); m.castShadow = false; far.add(m); const gm = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 1.04), signs.mat), u = signs.uv.gantry, a = gm.geometry.attributes.uv;
    for (let i = 0; i < 4; i++) a.setXY(i, i % 2 ? u[2] : u[0], i < 2 ? u[3] : u[1]); gm.position.set(G.x + .09, 4.42, G.z); gm.rotation.y = PI / 2; gm.name = 'mawqaf-far-sign'; far.add(gm); }

  // ====================================================================== what the callers shout, shown over their heads when close
  const bubbles = SHOUT.map(t => { const c = document.createElement('canvas'); c.width = 384; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = 'rgba(251,243,222,.95)'; g.strokeStyle = 'rgba(60,40,20,.9)'; g.lineWidth = 5; g.beginPath(); g.roundRect(6, 6, 372, 90, 40); g.fill(); g.stroke(); g.beginPath(); g.moveTo(170, 94); g.lineTo(192, 124); g.lineTo(216, 94); g.fill(); g.beginPath(); g.moveTo(170, 96); g.lineTo(192, 124); g.lineTo(216, 96); g.stroke();
    g.fillStyle = '#3a2412'; g.font = 'bold 46px "Geeza Pro","Baghdad",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(t, 192, 52, 340);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; });
  const sprites = [0, 1, 2].map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbles[0], transparent: true, depthWrite: false, toneMapped: false })); sp.visible = false; sp.name = 'mawqaf-shout'; group.add(sp); return sp; });
  // callers with a recorded voice (set by mods/voices.js): one at a time, a random rest in between, the bubble follows the voice
  const out = { group, voiced: null, onShout: null, life }, said = new WeakMap(); const rest = {}; let voiceFree = 0; // rest: when the callers of one destination may shout again; voiceFree: nobody talks over another
  const speak = (p, time, d) => { let v = said.get(p); if (!v) said.set(p, v = { at: -9, next: time + .4 + Math.random() }); if (d < 45 && time >= v.next && time >= voiceFree && time >= (rest[p.spot.dest] || 0)) { v.at = time; v.next = time + 6 + Math.random() * 4; voiceFree = time + 3.2; rest[p.spot.dest] = time + 5.9 + Math.random() * 4; out.onShout(p, p.spot.dest % SHOUT.length); } return time - v.at; };
  const shout = (time, hero) => { let n = 0; const list = MQ_LIVE.callers;
    for (let i = 0; i < list.length; i++) { const p = list[i]; if (n >= 3) break; if (!p.spot || p.state !== 'stand' && p.state !== 'customer') continue; const d = hypot(p.x - hero.x, p.z - hero.z), voice = out.onShout && out.voiced?.has(p.spot.dest % SHOUT.length), len = voice ? 2.9 : 2.3, t = voice ? speak(p, time, d) : (time + i * 1.63) % 4.2; if (d > 12) continue;
      if (t > len) continue; const sp = sprites[n++], k = min(1, t / .15, (len - t) / .25), size = .8 + .2 * min(1, d / 6);
      sp.material.map = bubbles[p.spot.dest % bubbles.length]; sp.material.opacity = k * min(1, (12 - d) / 2); sp.position.set(p.x, p.y + 2.18 + .03 * sin(time * 9), p.z); sp.scale.set(1.08 * size * (.85 + .15 * k), .36 * size * (.85 + .15 * k), 1); sp.visible = true; }
    for (; n < 3; n++) sprites[n].visible = false; };

  const stats = { triangles: 0, meshes: 0, callers: callers.length, spots: spots?.filter(q => q.kind.startsWith('mq-')).length, seats: seats?.filter(q => q.x > MAWQAF.x0 && q.x < MAWQAF.x1 && q.z > MAWQAF.z0 && q.z < MAWQAF.z1).length };
  near.traverse(o => { if (o.isMesh) { stats.meshes++; stats.triangles += o.geometry.index.count / 3; } });
  const dist = h => hypot(max(MAWQAF.x0 - h.x, 0, h.x - MAWQAF.x1), max(MAWQAF.z0 - h.z, 0, h.z - MAWQAF.z1));
  far.visible = false;
  stats.loadMs = Math.round(t1 - t0); stats.buildMs = Math.round(performance.now() - t1);
  return Object.assign(out, { stats,
    update(dt, time, hero) { if (!hero) return; const d = dist(hero); near.visible = d < (near.visible ? 78 : 70); far.visible = !near.visible && d < 225; if (near.visible) shout(time, hero); else for (const sp of sprites) sp.visible = false; } });
}
