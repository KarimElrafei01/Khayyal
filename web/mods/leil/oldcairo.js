// What Old Cairo gets on top of decor.js's lanterns: the tent makers' valances under the shades and their big panels on the bare
// walls, lit greetings over the gates, the great mosque and its minaret drawn in bulbs, and carts selling lanterns and Ramadan drinks.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvas } from './ramadan-kit.js';
import { ATLAS } from './khayameya.js';
import { loadModel, DESIGNS } from './fanoos.js';

const { sin, cos, PI, abs, floor, min } = Math, TAU = PI * 2;
// the lanes of Old Cairo as plan.js lays them: axis, middle, half width, from, to
const LANES = [
  { id: 'oldmain', X: false, c: 78.5, w: 4.5, a: -95, b: 34 }, { id: 'old2', X: false, c: 116, w: 2.2, a: -99, b: 34 },
  { id: 'oldA', X: true, c: -78, w: 2.2, a: 85, b: 150 }, { id: 'oldB', X: true, c: -41, w: 2.5, a: 85, b: 150 }, { id: 'oldC', X: true, c: 0, w: 2.2, a: 85, b: 150 },
];
const GREEN = 0x3fe08c, WARM = 0xffc766, WHITE = 0xffe6b8, RED = 0xff5a44;
// carts: what they sell, the lane, how far along, which side
const CARTS = [['fawanees', 'oldmain', -8.5, 1], ['drinks', 'oldmain', -31, 1], ['fawanees', 'oldmain', -62, -1], ['drinks', 'oldmain', 17, -1], ['fawanees', 'oldmain', -88, 1], ['fawanees', 'oldA', 122, 1], ['drinks', 'oldC', 128, -1]];

export async function loadOldCairo() {
  const [cart, jug, plan] = await Promise.all([loadModel('cart-ramadan'), loadModel('maeda-jug'), import(`../../${globalThis.KH_TOWN}/plan.js`)]);
  return { cart, jug, plan };
}

export function dressOldCairo({ assets, ctx, clothMat, zone, cord, hangOn, lantern, stand, at, wallAt, floorAt, warm, allBoxes, circles, lights }) {
  const { city } = ctx, { cart, jug, plan } = assets, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const free = (x, z, r) => { const y = floorAt(x, z); return y < 1 && !city.solve(x, z, r, y, y + 1.9).hit; };
  const P = (l, v, u, y) => l.X ? [v, y, l.c + u] : [l.c + u, y, v];
  let seed = 41; const Rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // cloth is gathered per zone, in the same buffers decor.js uses for its banners (position, uv, sway)
  const quad = (Z, p, uv, sway) => { for (const i of [0, 1, 2, 0, 2, 3]) { Z.cloth[0].push(...p[i]); Z.cloth[1].push(...uv[i]); Z.cloth[2].push(sway[i]); Z.box.expandByPoint(V(...p[i])); } };
  const VT = 1 - ATLAS.panel / ATLAS.h; // the valance strip is the bottom of the picture
  // a valance from a to b: scalloped swag of pointed tongues
  function valance(Z, a, b, drop = .46, sag = .1) {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = 6, u0 = floor(Rn() * 4) * .125, du = min(1 - u0, len / (drop * 12)); // (the strip is 12 times as long as it is tall)
    const top = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < n; i++) { const p = top(i / n), q = top((i + 1) / n), s = u0 + du * i / n, e = u0 + du * (i + 1) / n;
      quad(Z, [p, [p[0], p[1] - drop, p[2]], [q[0], q[1] - drop, q[2]], q], [[s, VT], [s, 0], [e, 0], [e, VT]], [0, .5, .5, 0]); }
  }
  // a tall panel flat on a wall: centre of its foot, the direction along the wall, out from the wall
  function panel(Z, x, y, z, tx, tz, nx, nz, w, h, k) {
    const nu = 6, nv = 4, u0 = k * 512 / ATLAS.w, du = 512 / ATLAS.w;
    const p = (i, j) => { const s = i / nu - .5, f = .022 * sin(i * 2.1 + k + j * .7) + .02; return [x + tx * s * w + nx * f, y + h * (j / nv), z + tz * s * w + nz * f]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) quad(Z, [p(i, j + 1), p(i, j), p(i + 1, j), p(i + 1, j + 1)], [[i, j + 1], [i, j], [i + 1, j], [i + 1, j + 1]].map(([a, b]) => [u0 + du * a / nu, VT + (1 - VT) * b / nv]), [0, 0, 0, 0]);
    cord(Z, V(x - tx * (w / 2 + .1) + nx * .05, y + h + .02, z - tz * (w / 2 + .1) + nz * .05), V(x + tx * (w / 2 + .1) + nx * .05, y + h + .02, z + tz * (w / 2 + .1) + nz * .05));
  }

  // ---------- the lanes
  const mosque = plan.LOTS.find(l => l.style === 'grandmosque');
  const onMosque = (x, z) => mosque && x > mosque.x0 - 1 && x < mosque.x1 + 1 && z > mosque.z0 - 1 && z < mosque.z1 + 1;
  for (const l of LANES) {
    const Z = zone('oc-' + l.id);
    for (const side of [-1, 1]) {
      // under the edge of the shades, a valance down each side
      const u = side * (l.w > 3 ? l.w - 1.3 : l.w - .28);
      for (let v = l.a; v + 2.4 <= l.b; v += 2.4) {
        const [mx, , mz] = P(l, v + 1.2, side * (l.w + .6), 0); if (!wallAt(mx, mz)) continue;
        valance(Z, P(l, v, u, 3.4), P(l, v + 2.4, u, 3.4));
      }
      // big panels where the wall is bare and nothing stands against it
      let k = side > 0 ? 1 : 0;
      for (let v = l.a + 2; v < l.b - 1; v += 3.4, k++) {
        const ends = [-.75, 0, .75].map(d => v + d);
        if (!ends.every(e => { const [wx, , wz] = P(l, e, side * (l.w + .3), 0), [ix, , iz] = P(l, e, side * (l.w - .3), 0); return wallAt(wx, wz) && !wallAt(ix, iz) && free(ix, iz, .22) && !onMosque(wx, wz); })) continue;
        const [x, , z] = P(l, v, side * (l.w - .09), 0), y = floorAt(x, z) + .38;
        panel(Z, x, y, z, l.X ? 1 : 0, l.X ? 0 : 1, l.X ? 0 : -side, l.X ? -side : 0, 1.36, 2.38, k % 3);
        if (k % 2 === 0) { const [gx, , gz] = P(l, v, side * (l.w - .9), 0); warm.push([gx, gz, 2.6, .2, .09, .04, 0]); }
      }
    }
  }
  // ---------- a greeting hung across the way in to each lane, and a big lantern at the crossings
  const sign = canvas(1024, 320, g => {
    g.fillStyle = '#14336a'; g.fillRect(0, 0, 1024, 320); g.strokeStyle = '#ecdfbe'; g.lineWidth = 10; g.strokeRect(16, 16, 992, 288); g.strokeStyle = '#dd9b1f'; g.lineWidth = 16; g.strokeRect(40, 40, 944, 240);
    for (const x of [130, 894]) for (const [r, n, c, k] of [[78, 16, '#ecdfbe', .86], [62, 8, '#9e231c', .7], [44, 8, '#dd9b1f', .55], [24, 8, '#14603f', .6]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * PI / n, q = i % 2 ? r * k : r; g[i ? 'lineTo' : 'moveTo'](x + cos(a) * q, 160 + sin(a) * q); } g.fill(); }
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 150px "Aref Ruqaa","Noto Naskh Arabic","Geeza Pro","Traditional Arabic",serif';
    g.lineWidth = 14; g.strokeStyle = '#3a1c06'; g.strokeText('رمضان كريم', 512, 170); g.fillStyle = '#ffe9a8'; g.fillText('رمضان كريم', 512, 170);
  }, { repeat: false });
  const signMat = new THREE.MeshBasicMaterial({ map: sign, color: 0xd8d8d8 }), signGeos = [];
  // yaw: the way its face looks
  function board(x, y, z, yaw, w) {
    const h = w * .3125, g = new THREE.PlaneGeometry(w, h); g.rotateY(yaw); g.translate(x, y, z); signGeos.push(g);
    const tx = cos(yaw) * (w / 2 + .08), tz = -sin(yaw) * (w / 2 + .08), ox = sin(yaw) * .04, oz = cos(yaw) * .04;
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [x + tx * s + ox, y + t * (h / 2 + .08), z + tz * s + oz]);
    for (let i = 0; i < 4; i++) lights.line(c[i], c[(i + 1) % 4], i % 2 ? GREEN : WARM, .17);
  }
  for (const [x, z, yaw, w] of [[78.5, -92.6, 0, 3.4], [78.5, 31, PI, 3.4], [86.2, -78, -PI / 2, 2.3], [86.2, -41, -PI / 2, 2.5], [86.2, 0, -PI / 2, 2.3], [116, 31, PI, 2.3]]) {
    const Z = zone('oc-signs'), tx = cos(yaw), tz = -sin(yaw), half = w / 2 + .9;
    board(x, 4.35, z, yaw, w); board(x, 4.35, z - cos(yaw) * .02, yaw + PI, w);
    cord(Z, V(x - tx * half, 4.95, z - tz * half), V(x + tx * half, 4.95, z + tz * half)); for (const s of [-1, 1]) cord(Z, V(x + tx * s * w * .42, 4.95, z + tz * s * w * .42), V(x + tx * s * w * .42, 4.35 + w * .156, z + tz * s * w * .42));
    valance(Z, [x - tx * half, 3.82 - (w > 3 ? 0 : .02), z - tz * half], [x + tx * half, 3.82, z + tz * half], .5, .08);
  }
  { const Z = zone('oc-cross'); for (const [x, z, size] of [[78.5, -78, 1.7], [78.5, -41, 1.9], [78.5, 0, 1.7], [116, -78, 1.3], [116, -41, 1.3], [116, 0, 1.3]]) { const y = 3.95 + size; hangOn(Z, V(x, y + .5, z), .5, size, DESIGNS[floor(Rn() * 5)], { swing: .02 }); cord(Z, V(x - 2.2, y + .7, z - 2.2), V(x, y + .5, z)); cord(Z, V(x + 2.2, y + .7, z + 2.2), V(x, y + .5, z)); warm.push([x, z, 5, .28, .15, .05, 0]); } }

  // ---------- the two gates: greetings on their faces, the arch and the tower tops in bulbs, a great lantern under the old arch
  {
    const Z = zone('oc-gates'), [alley, old] = [plan.GATES.find(g => g.axis === 'x'), plan.GATES.find(g => g.axis === 'z')];
    if (old) {
      const { x0, x1, z0, z1 } = old, cx = (x0 + x1) / 2;
      board(cx, 8.9, z1 + .14, 0, 5.2); board(cx, 8.9, z0 - .14, PI, 3.5);
      for (const [z, s] of [[z1 + .12, 1], [z0 - .12, -1]]) { let prev = null; for (let i = 0; i <= 18; i++) { const t = i / 9 - 1, q = [cx + t * 2.3, 4.5 + 2.75 * (1 - abs(t) ** 1.7), z]; if (prev) lights.line(prev, q, WARM, .2); prev = q; }
        for (const d of [-2.3, 2.3]) lights.line([cx + d, .9, z], [cx + d, 4.5, z], WARM, .25);
        lights.line([x0, 12.45, z + s * .05], [x1, 12.45, z + s * .05], GREEN, .3); lights.line([x0, 10.3, z + s * .03], [x1, 10.3, z + s * .03], WARM, .3); }
      for (const x of [x0 + .15, x1 - .15]) for (const y of [4.6, 9.2, 12.7]) lights.ring(x, y, z0 + .9, 2.47, y === 9.2 ? GREEN : WARM, .34);
      hangOn(Z, V(cx, 6.75, (z0 + z1) / 2), .1, 1.9, 'abuwelad', { swing: .02 });
      for (let i = 0; i < 4; i++) { const x = x0 + 1.4 + i * (x1 - x0 - 2.8) / 3; hangOn(Z, V(x, 6.9, z1 + .5), .25, .75 + (i % 2) * .3, DESIGNS[i]); cord(Z, V(x, 6.9, z1), V(x, 6.9, z1 + .5)); }
    }
    if (alley) { const { x0, x1, z0, z1, h } = alley, cz = (z0 + z1) / 2;
      for (const [x, yaw] of [[x1 + .14, PI / 2], [x0 - .14, -PI / 2]]) { board(x, h + 1.6, cz, yaw, 4.2); lights.line([x, h + .05, z0 + .8], [x, h + .05, z1 - .8], WARM, .25); lights.line([x, h + 3.4, z0], [x, h + 3.4, z1], GREEN, .3); } }
  }

  // ---------- the great mosque in bulbs
  if (mosque) {
    const { x0, x1, z0, z1 } = mosque, cz = (z0 + z1) / 2, hallX = x0 + 15.2, wallH = 11, hallH = 13.5, dx = (hallX + x1) / 2, mx = x0 + 2.75, mz = z0 + 2.75;
    const o = .14;
    for (const dy of [0, -.45]) { const c = dy ? GREEN : WARM, y = wallH - .12 + dy, h = hallH - .12 + dy;
      lights.line([x0 - o, y, z0], [x0 - o, y, cz - 4.8], c); lights.line([x0 - o, y, cz + 4.8], [x0 - o, y, z1], c);
      for (const z of [z0 - o, z1 + o]) { lights.line([x0, y, z], [hallX, y, z], c); lights.line([hallX, h, z], [x1, h, z], c); lights.line([hallX, y, z], [hallX, h, z], c, .4); }
      lights.line([x1 + o, h, z0], [x1 + o, h, z1], c); }
    for (const x of [x0 - o, x1 + o]) for (const z of [z0 - o, z1 + o]) lights.line([x, .9, z], [x, x > hallX ? hallH : wallH, z], WARM);
    // the portal: its frame and the pointed arch over the door
    const px = x0 - .72;
    for (const d of [-4.65, 4.65]) lights.line([px, .6, cz + d], [px, 16.35, cz + d], WARM, .36); for (const d of [-4.2, 4.2]) lights.line([px, .6, cz + d], [px, 15.9, cz + d], GREEN, .36);
    lights.line([px, 16.4, cz - 4.65], [px, 16.4, cz + 4.65], WARM, .36); lights.line([px, 15.9, cz - 4.2], [px, 15.9, cz + 4.2], GREEN, .36);
    { let prev = null; for (let i = 0; i <= 24; i++) { const t = i / 12 - 1, q = [px, 9 + 4.4 * (1 - abs(t) ** 1.6), cz + t * 2.9]; if (prev) lights.line(prev, q, WHITE, .24); prev = q; } }
    board(px - .02, 14.6, cz, -PI / 2, 5.4);
    // the dome: its drum and ribs
    const b = hallH - .9 + 1.2 + 2.6, prof = [[6.05, .1], [5.95, 1.8], [5.5, 3.8], [4.6, 5.9], [3.4, 7.7], [2, 9.3], [.85, 10.6], [.25, 11.6]];
    lights.ring(dx, b, cz, 6.9, WARM, .5); lights.ring(dx, b - 2.9, cz, 6.65, GREEN, .5);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; for (let i = 0; i + 1 < prof.length; i++) lights.line([dx + cos(a) * prof[i][0], b + prof[i][1], cz + sin(a) * prof[i][0]], [dx + cos(a) * prof[i + 1][0], b + prof[i + 1][1], cz + sin(a) * prof[i + 1][0]], WARM, .55); }
    // the minaret: rings at each gallery and lines up its sides
    for (const [y, r, c] of [[24.9, 2.6, GREEN], [26.95, 2.85, WARM], [31.6, 1.9, GREEN], [33.7, 2.3, WARM], [36.9, 1.2, GREEN]]) lights.ring(mx, y, mz, r, c, .3);
    for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; for (const [y0, y1, r] of [[11.4, 24.8, 2.34], [27.2, 31.5, 1.6], [34, 36.8, 1.08]]) lights.line([mx + cos(a) * r, y0, mz + sin(a) * r], [mx + cos(a) * r, y1, mz + sin(a) * r], k % 2 ? GREEN : WARM, .5); }
    // a crescent over the top
    for (let i = 0; i <= 34; i++) { const a = -2.35 + i / 34 * 4.7; lights.add(mx + sin(a) * 1.15, 42 - cos(a) * 1.15, mz, WHITE); lights.add(mx + sin(a) * .9, 42.22 - cos(a) * .9, mz, WHITE); }
    // ropes of bulbs from the galleries out over the roofs
    const Z = zone('oc-mosque');
    for (const [x, y, z, c] of [[73.2, 12, -52, RED], [73.2, 12, -12, GREEN], [100, 13, -46, WARM], [dx, 27.9, cz, WARM]]) { lights.line([mx, 26.4, mz], [x, y, z], c, .7, 1.2); cord(Z, V(mx, 26.4, mz), V(x, y, z)); }
    // two tall lanterns on stands at the door
    for (const s of [-1, 1]) stand(Z, x0 - 1.15, cz + s * 5.6, 1.75, 'burg', 1);
  }

  // ---------- carts
  const carts = [], jarAt = [], jugAt = [], placed = [];
  for (const [kind, id, v0, side] of CARTS) {
    const l = LANES.find(x => x.id === id), yaw = l.X ? (side > 0 ? PI : 0) : (side > 0 ? -PI / 2 : PI / 2); // front to the lane
    const tx = cos(yaw), tz = -sin(yaw), u = side * (l.w - .72);
    let spot = null;
    for (const d of [0, 1, -1, 2, -2, 3, -3, 4.5, -4.5, 6, -6]) for (const du of [0, .35, .8]) { if (spot) break; const [x, , z] = P(l, v0 + d, u - side * du, 0); if ([-1.2, -.6, 0, .6, 1.2, 1.7].every(s => free(x + tx * s, z + tz * s, .6))) spot = [x, z]; }
    if (!spot) continue;
    const [x, z] = spot, y = floorAt(x, z), Z = zone('oc-carts'), W = (a, h, c) => [x + tx * a + sin(yaw) * c, y + h, z + tz * a + cos(yaw) * c]; // along, up, to the front
    carts.push(at(x, y, z, yaw).clone()); placed.push({ kind, x, z, yaw }); Z.box.expandByPoint(V(x, y, z)).expandByPoint(V(x, y + 2.4, z));
    const hx = abs(tx) * 1.08 + abs(tz) * .68, hz = abs(tz) * 1.08 + abs(tx) * .68; allBoxes.push({ x0: x - hx, x1: x + hx, y0: y, y1: y + 2.3, z0: z - hz, z1: z + hz }); circles.push({ x, z, r: .9 });
    // the canopy of tent cloth and the valances round it and round the bed
    const roof = (c0, c1, h0, h1, k) => quad(Z, [W(-1.08, h0, c0), W(1.08, h0, c0), W(1.08, h1, c1), W(-1.08, h1, c1)], [[k / 3, 1], [(k + 1) / 3, 1], [(k + 1) / 3, .5], [k / 3, .5]], [0, 0, 0, 0]);
    const k = carts.length % 3; roof(.56, 0, 2.12, 2.42, k); roof(-.56, 0, 2.12, 2.42, k);
    for (const c of [-.56, .56]) { valance(Z, W(-1.08, 2.13, c), W(1.08, 2.13, c), .26, .02); valance(Z, W(-1.05, .73, c * .9), W(1.05, .73, c * .9), .3, .02); }
    for (const a of [-1.08, 1.08]) { valance(Z, W(a, 2.13, -.56), W(a, 2.13, .56), .26, .02); }
    if (kind === 'fawanees') {
      // lanterns in two ranks on the cart, small ones from the canopy rail, a few on the ground beside it
      const put = (a, h, c, size, glow) => { const p = W(a, h, c); lantern({ x: p[0], y: p[1] + size * .97, z: p[2], size, design: DESIGNS[floor(Rn() * 5)], swing: 0, glow, lod: 2.6 }); };
      for (let i = 0; i < 7; i++) put(-.84 + i * .28, .83, .24, .3 + Rn() * .17, i % 3 === 0);
      for (let i = 0; i < 5; i++) put(-.74 + i * .37, 1.14, -.27, .45 + Rn() * .24, i % 2 === 0);
      for (let i = 0; i < 6; i++) { const p = W(-.82 + i * .33, 2.06, .5), size = .26 + Rn() * .12; lantern({ x: p[0], y: p[1], z: p[2], size, design: DESIGNS[i % 5], swing: .09, glow: false, lod: 2.6 }); }
    } else {
      for (let i = 0; i < 4; i++) { const p = W(-.66 + i * .44, 1.14, -.27); jarAt.push([...p, yaw, [0xe9e2d0, 0x5a2408, 0x7a0a16, 0x2c1406][i]]); }
      for (let i = 0; i < 6; i++) jugAt.push(at(...W(-.8 + i * .22, .825, .2 + (i % 2) * .1), yaw + Rn() * 2, 1).clone());
      for (let i = 0; i < 16; i++) { const p = W(.55 + (i % 4) * .11, .825, .02 + floor(i / 4) * .11); jarAt.push([...p, yaw, 'glass']); }
    }
    hangOn(Z, V(...W(-1.3, 2.1, .56)), .02, .55, 'malak', { swing: .08 });
    const g = W(0, 0, .9); warm.push([g[0], g[2], 3.4, .42, .24, .08, 0]);
  }

  // ---------- meshes
  const group = new THREE.Group(); group.name = 'ramadan-oldcairo';
  const many = (geo, mat, list, place) => { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => place(m, o, i)); m.computeBoundingSphere(); m.castShadow = false; m.receiveShadow = true; group.add(m); return m; };
  for (const { geo, mat } of cart) many(geo, mat, carts, (m, M, i) => m.setMatrixAt(i, M));
  for (const { geo, mat } of jug) many(geo, mat, jugAt, (m, M, i) => m.setMatrixAt(i, M));
  // drink jars (a glass barrel of sobia, tamr hindi, karkade or carob with a brass lid and tap) and stacks of glasses
  const lathe = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const liquid = lathe([[.001, .07], [.13, .075], [.165, .13], [.172, .28], [.16, .4], [.12, .47], [.001, .475]]);
  const brass = mergeGeometries([lathe([[.001, 0], [.15, 0], [.155, .025], [.1, .045], [.135, .08], [.001, .08]]), lathe([[.001, .465], [.135, .465], [.14, .49], [.07, .53], [.025, .545], [.035, .575], [.001, .59]]),
    new THREE.TorusGeometry(.171, .008, 6, 24).rotateX(PI / 2).translate(0, .29, 0), new THREE.CylinderGeometry(.014, .014, .09, 8).rotateX(PI / 2).translate(0, .12, .19), new THREE.BoxGeometry(.012, .055, .012).translate(0, .15, .215)], false);
  const jars = jarAt.filter(j => j[4] !== 'glass'), glasses = jarAt.filter(j => j[4] === 'glass'), col = new THREE.Color(), brassMat = new THREE.MeshStandardMaterial({ color: 0xc79a3c, metalness: .85, roughness: .32, side: THREE.DoubleSide });
  many(liquid, new THREE.MeshStandardMaterial({ roughness: .08, metalness: .15, emissive: 0x1a1410 }), jars, (m, [x, y, z, yaw, c], i) => { m.setMatrixAt(i, at(x, y, z, yaw)); m.setColorAt(i, col.set(c)); });
  many(brass, brassMat, jars, (m, [x, y, z, yaw], i) => m.setMatrixAt(i, at(x, y, z, yaw)));
  many(new THREE.CylinderGeometry(.038, .028, .12, 10, 1, true).translate(0, .06, 0), new THREE.MeshStandardMaterial({ color: 0xdfeef0, roughness: .05, metalness: .3, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide }), glasses, (m, [x, y, z], i) => m.setMatrixAt(i, at(x, y, z)));
  if (signGeos.length) { const m = new THREE.Mesh(mergeGeometries(signGeos, false), signMat); m.name = 'ramadan-greetings'; group.add(m); for (const g of signGeos) g.dispose(); }
  return { group, signMat, sign, carts: placed };
}
