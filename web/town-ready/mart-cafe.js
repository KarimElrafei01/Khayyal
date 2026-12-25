// The two cafe fronts of the Fuel Up shop row: a shallow lit room behind clear glass, with a serving window, a counter and
// a barista's place behind it, the machine, shelves and warm hanging lamps. Baked light, the mart's materials: two draws.
import * as THREE from 'three';
import { KERB } from './plan.js';
import { M, CELL } from './mart-mat.js';
import { MGeo, frame } from './mart-geo.js';

const PI = Math.PI, Y = KERB + .012, FRONT = 362, BACK = 365.4, H = 3.28;
const BAYS = [{ z0: -23.45, z1: -9.3, win: -15, wall: 0x2f5a4e }, { z0: 11.75, z1: 18.25, win: 14.5, wall: 0x9a4a2e }];

export function makeCafes({ material, glassMaterial, models }) {
  const lamps = [];
  for (const b of BAYS) for (let z = b.z0 + 1.1; z < b.z1 - .6; z += 2.2) lamps.push([363.5, Y + 2.3, z]);
  const light = (x, y, z, nx, ny, nz) => {
    let e = 0, s = 0;
    for (const L of lamps) { const dx = L[0] - x, dy = L[1] - y, dz = L[2] - z, r2 = dx * dx + dy * dy + dz * dz; if (r2 > 14) continue; const r = Math.sqrt(r2) || 1; e += (.35 + .65 * Math.max(0, (nx * dx + ny * dy + nz * dz) / r)) / (1 + r2 * 1.5); s += 1 / (1 + r2 * 6); }
    const day = Math.max(0, -nx * .6 + ny * .4 + .2) * Math.exp(-(x - FRONT) / 1.2) * .35;
    let ao = 1; if (y - Y < .3) ao = .65 + 1.1 * Math.max(0, y - Y); if (x > BACK - .25) ao *= .85;
    return [(.42 + e * 1.5 + s * .35 + day) * ao, (.33 + e * 1.12 + s * .24 + day * .75) * ao, (.26 + e * .74 + s * .12 + day * .5) * ao];
  };
  const G = new MGeo(light, false), glass = { p: [], uv: [], n: [], k: [], i: [] };
  const pane = (z0, z1, y0, y1) => { const s = glass.p.length / 3; for (const [z, y, u, v] of [[z0, y0, 0, 0], [z1, y0, 1, 0], [z1, y1, 1, 1], [z0, y1, 0, 1]]) { glass.p.push(FRONT + .005, y, z); glass.n.push(-1, 0, 0); glass.uv.push(u, v); glass.k.push(0); } glass.i.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  const sign = (x, y, z, w, h, cell) => { const F = frame(x, y, z, -PI / 2), uv = CELL[cell]; G.quad(F.p(-w / 2, -h / 2, 0), F.p(w / 2, -h / 2, 0), F.p(w / 2, h / 2, 0), F.p(-w / 2, h / 2, 0), M.sign, [.5, .5, .5], { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], glow: 1 }); };
  const W = frame(0, 0, 0, 0), box = (x0, x1, y0, y1, z0, z1, kind, color, o) => G.box(W, x0, x1, y0, y1, z0, z1, kind, color, { skip: '', ...o });
  const spots = [], colliders = [];
  BAYS.forEach((b, n) => {
    const { z0, z1, win } = b;
    // the room
    G.grid([FRONT, Y, z0], [FRONT, Y, z1], [BACK, Y, z1], [BACK, Y, z0], .45, M.wood, 0x7a5232);
    G.grid([FRONT, Y + H, z0], [BACK, Y + H, z0], [BACK, Y + H, z1], [FRONT, Y + H, z1], .9, M.paint, 0x3a322c);
    G.grid([BACK, Y, z0], [BACK, Y, z1], [BACK, Y + H, z1], [BACK, Y + H, z0], .35, M.paint, b.wall);
    G.grid([FRONT, Y, z0], [BACK, Y, z0], [BACK, Y + H, z0], [FRONT, Y + H, z0], .6, M.paint, 0xd9c8a8);
    G.grid([BACK, Y, z1], [FRONT, Y, z1], [FRONT, Y + H, z1], [BACK, Y + H, z1], .6, M.paint, 0xd9c8a8);
    // the serving counter at the window: slatted front, stone top, till screen, cups
    box(362.12, 362.5, Y, Y + 1.0, win - 1.25, win + 1.25, M.wood, 0x6a3f22);
    for (let z = win - 1.2; z < win + 1.2; z += .14) box(362.095, 362.12, Y + .06, Y + .96, z, z + .07, M.wood, 0xb07a46);
    box(362.04, 362.54, Y + 1.0, Y + 1.05, win - 1.3, win + 1.3, M.gloss, 0xe6dccb);
    box(362.22, 362.3, Y + 1.05, Y + 1.36, win + .7, win + 1.06, M.paint, 0x17181a);
    for (let i = 0; i < 4; i++) box(362.2, 362.28, Y + 1.05, Y + 1.15 + i * .008, win - 1.1 + i * .11, win - 1.02 + i * .11, M.paint, i % 2 ? 0xf2ead8 : 0xc4571e);
    // the back bar with the machine, shelves of jars and cups, the menu
    box(364.75, BACK, Y, Y + .92, win - 2.4, win + 2.4, M.wood, 0x5a3820); box(364.7, BACK, Y + .92, Y + .96, win - 2.45, win + 2.45, M.gloss, 0x2e2925);
    G.model(models.espresso, 365.02, Y + .96, win - .45, -PI / 2, 1); G.model(models.espresso, 365.02, Y + .96, win + .7, -PI / 2, .72);
    for (const y of [1.62, 2.02]) { box(365.14, BACK, Y + y - .03, Y + y, win - 2.3, win + 2.3, M.wood, 0x8a5a34);
      for (let i = 0; i < 24; i++) { const z = win - 2.2 + i * .19, h = .12 + (i * 7 % 5) * .035; box(365.22, 365.32, Y + y, Y + y + h, z, z + .11, M.gloss, [0xe8e0d0, 0xb5471e, 0x2f4a3a, 0x6b3a20, 0xd9a43a][(i * 3 + (y > 1.8 ? 2 : 0)) % 5]); } }
    sign(BACK - .02, Y + 1.7, win + (n ? -2.7 : 2.9), .55, .82, 'posterCoffee');
    // hanging lamps
    for (const L of lamps) { if (L[2] < z0 || L[2] > z1) continue;
      box(L[0] - .006, L[0] + .006, L[1] + .12, Y + H, L[2] - .006, L[2] + .006, M.paint, 0x111111);
      box(L[0] - .13, L[0] + .13, L[1] + .02, L[1] + .12, L[2] - .13, L[2] + .13, M.paint, 0x1d1c1a);
      box(L[0] - .09, L[0] + .09, L[1] - .02, L[1] + .02, L[2] - .09, L[2] + .09, M.glow, 0xffc47a, { glow: 1.8 }); }
    // a table or two inside, well away from the window
    for (const z of n ? [16.9] : [-21.3, -18.8, -11.4]) { G.model(models.table, 363.2, Y, z); G.model(models.chair, 363.2, Y, z - .7, 0); G.model(models.chair, 363.2, Y, z + .7, PI); }
    // clear glass, open at the serving window, and its frame
    pane(z0, win - .8, Y + .12, Y + H); pane(win + .8, z1, Y + .12, Y + H); pane(win - .8, win + .8, Y + 2.3, Y + H);
    for (const z of [win - .82, win + .78]) box(FRONT - .045, FRONT + .03, Y, Y + 2.34, z, z + .04, M.metal, 0x2a2c30);
    box(FRONT - .045, FRONT + .03, Y + 2.28, Y + 2.34, win - .82, win + .82, M.metal, 0x2a2c30);
    spots.push({ x: 362.86, z: win, yaw: -PI / 2, kind: 'barista' });
    // the glass and counter in front, the back of the room behind him
    colliders.push({ x0: 361.95, x1: 362.5, y0: 0, y1: KERB + 5.5, z0: b.z0 - .2, z1: b.z1 + .2 }, { x0: 363.3, x1: 371.6, y0: 0, y1: KERB + 5.5, z0: b.z0 - .2, z1: b.z1 + .2 });
  });
  const group = new THREE.Group(); group.name = 'cafes';
  const add = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.matrixAutoUpdate = false; group.add(m); return m; };
  const room = add(G.geometry(), material, 'cafes-room');
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(glass.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(glass.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(glass.uv, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(glass.k, 1)); g.setIndex(glass.i); g.computeBoundingSphere();
  add(g, glassMaterial, 'cafes-glass').renderOrder = 2;
  return { group, spots, colliders, tris: room.geometry.index.count / 3, windows: BAYS.map(b => b.win) };
}
