// The vacant lot: sandy worn ground with chalk lines, brick walls, the two pipe goals and their torn nets, a painted goal,
// washing over the wall, stones, crates and the ball. Everything is merged or instanced; no lights are added.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { ConvexGeometry } from '/node_modules/three/examples/jsm/geometries/ConvexGeometry.js';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { Y, YARD, PASS, PITCH as P, GOAL as G } from './layout.js';
import { makeDress } from './dress.js';

const { sin, cos, PI, floor, max, min, abs, hypot, random, sqrt } = Math, V3 = THREE.Vector3;
let seed = 91; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rg = (a, b) => a + rnd() * (b - a), one = a => a[floor(rnd() * a.length)];

// ---- textures
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true, repeat = false) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
function valueNoise(n, cells) { const g = new Float32Array(cells * cells).map(rnd), out = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * cells, v = y / n * cells, i = floor(u), j = floor(v), fx = u - i, fy = v - j, a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy), q = (p, r) => g[(r % cells) * cells + (p % cells)]; out[y * n + x] = (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; } return out; }
function grain(base, spread, n = 256, cells = [8, 32, 128]) { const [c, g] = canvas(n, n), im = g.createImageData(n, n), L = cells.map(k => valueNoise(n, k)), col = new THREE.Color(base).getHex(), r = col >> 16 & 255, gg = col >> 8 & 255, b = col & 255;
  for (let i = 0; i < n * n; i++) { const k = 1 + ((L[0][i] - .5) * .9 + (L[1][i] - .5) * .6 + (L[2][i] - .5) * .5) * spread; im.data.set([r * k, gg * k, b * k, 255], i * 4); } g.putImageData(im, 0, 0); return c; }
function normalFrom(n, height, strength) { const [c, g] = canvas(n, n), im = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const h = (a, b) => height[((b + n) % n) * n + ((a + n) % n)], dx = (h(x + 1, y) - h(x - 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength, l = hypot(dx, dy, 1); im.data.set([(-dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], (y * n + x) * 4); } g.putImageData(im, 0, 0); return tex(c, false, true); }
const bumps = (strength = 3) => { const a = valueNoise(256, 24), b = valueNoise(256, 96), h = a.map((v, i) => v + b[i] * .6); return normalFrom(256, h, strength); };

// ---- ground: one canvas over the whole lot (x 72..109, z 61..85)
const GX0 = PASS.x0, GX1 = YARD.x1, GZ0 = YARD.z0, GZ1 = YARD.z1;
function groundTexture() {
  const W = 2048, k = W / (GX1 - GX0), H = Math.round((GZ1 - GZ0) * k), [c, g] = canvas(W, H), X = x => (x - GX0) * k, Z = z => (z - GZ0) * k;
  g.fillStyle = '#a58b68'; g.fillRect(0, 0, W, H);
  const blob = (x, z, r, color, a) => { const gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * k); gr.addColorStop(0, `rgba(${color},${a})`); gr.addColorStop(.6, `rgba(${color},${a * .6})`); gr.addColorStop(1, `rgba(${color},0)`); g.fillStyle = gr; g.fillRect(X(x - r), Z(z - r), r * 2 * k, r * 2 * k); };
  for (let i = 0; i < 520; i++) blob(rg(GX0, GX1), rg(GZ0, GZ1), rg(.3, 2.2), one(['196,170,132', '124,100,72', '150,128,98', '176,152,118', '105,90,72']), rg(.12, .4));
  // what is left of an old asphalt skin: broken patches with hard, ragged edges and cracks
  const patch = (x, z, r, a) => { // many overlapping blots make a torn edge that the sand has crept over
    for (let i = 0; i < 46; i++) { const t = rg(0, 7), q = r * sqrt(rnd()) * .85; blob(x + cos(t) * q * 1.6, z + sin(t) * q * .9, r * rg(.18, .42), '92,84,74', a * .55); }
    for (let i = 0; i < 500; i++) { const t = rg(0, 7), q = r * sqrt(rnd()); g.fillStyle = `rgba(${rnd() < .5 ? '45,40,35' : '190,170,140'},${a * .6})`; g.fillRect(X(x + cos(t) * q * 1.6), Z(z + sin(t) * q * .9), rg(1, 4), rg(1, 4)); } };
  for (const [x, z, r] of [[95, 66, 2.6], [101, 71, 1.8], [89, 70, 1.5], [103, 63, 1.3], [92, 81, 2.2], [77, 76, 2.6], [105, 80, 1.6]]) patch(x, z, r, rg(.45, .66));
  g.strokeStyle = 'rgba(45,36,28,.55)'; g.lineWidth = 1.6; for (let i = 0; i < 90; i++) { let x = rg(GX0, GX1), z = rg(GZ0, GZ1), a = rg(0, 7); g.beginPath(); g.moveTo(X(x), Z(z)); for (let j = 0; j < 9; j++) { a += rg(-.9, .9); x += cos(a) * .18; z += sin(a) * .18; g.lineTo(X(x), Z(z)); } g.stroke(); }
  // where they play it is trodden pale and smooth: before the goals and in the middle
  for (const [x, z, r] of [[P.x0 + 1.2, P.cz, 2.4], [P.x1 - 1.2, P.cz, 2.4], [P.cx, P.cz, 3], [P.cx - 4, P.cz + 2, 2], [P.cx + 4, P.cz - 2, 2]]) blob(x, z, r, '204,182,146', .5);
  // scuffs and footprints
  for (let i = 0; i < 2600; i++) { const x = rg(P.x0, P.x1), z = rg(P.z0, P.z1 + 1); g.save(); g.translate(X(x), Z(z)); g.rotate(rg(0, 7)); g.fillStyle = rnd() < .5 ? 'rgba(92,72,50,.16)' : 'rgba(210,190,155,.18)'; g.beginPath(); g.ellipse(0, 0, rg(.06, .14) * k, rg(.02, .05) * k, 0, 0, 7); g.fill(); g.restore(); }
  // gravel, each stone with its little shadow
  for (let i = 0; i < 12000; i++) { const x = rg(GX0, GX1), z = rg(GZ0, GZ1), edge = min(z - GZ0, P.z1 + 1.5 - z, x - P.x0 + 2, P.x1 + 2 - x), r = rg(.6, edge < 1 ? 3.6 : 1.9); g.fillStyle = 'rgba(40,30,20,.38)'; g.fillRect(X(x) + r * .5, Z(z) - r * .5, r, r); const v = rg(90, 200); g.fillStyle = `rgb(${v},${v * .9 | 0},${v * .74 | 0})`; g.fillRect(X(x), Z(z), r, r); }
  // litter: paper, bottle caps, peel
  for (let i = 0; i < 260; i++) { const x = rg(GX0, GX1), z = rnd() < .6 ? one([rg(GZ0, GZ0 + .5), rg(P.z1 + .4, GZ1)]) : rg(GZ0, GZ1); g.save(); g.translate(X(x), Z(z)); g.rotate(rg(0, 7)); g.fillStyle = one(['#e8e0cc', '#c9bfa8', '#b5402f', '#2f6f8f', '#d9a62e', '#4d7a45', '#d8d8d8']); g.globalAlpha = rg(.5, .9); if (rnd() < .3) { g.beginPath(); g.arc(0, 0, .022 * k, 0, 7); g.fill(); } else g.fillRect(0, 0, rg(.04, .16) * k, rg(.02, .08) * k); g.restore(); }
  // contact darkening and damp along the walls
  const band = (x0, z0, x1, z1, from, to, a) => { const gr = g.createLinearGradient(X(from[0]), Z(from[1]), X(to[0]), Z(to[1])); gr.addColorStop(0, `rgba(30,20,12,${a})`); gr.addColorStop(1, 'rgba(30,20,12,0)'); g.fillStyle = gr; g.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k); };
  band(GX0, GZ0, GX1, GZ0 + 1.3, [0, GZ0], [0, GZ0 + 1.3], .55); band(GX0, GZ1 - 1.2, GX1, GZ1, [0, GZ1], [0, GZ1 - 1.2], .5); band(GX1 - 1.3, GZ0, GX1, GZ1, [GX1, 0], [GX1 - 1.3, 0], .5);
  band(P.x0 - .1, P.z1, P.x1 + .1, P.z1 + .5, [0, P.z1], [0, P.z1 + .5], .4); band(P.x0 - .1, P.z1 - .5, P.x1 + .1, P.z1, [0, P.z1], [0, P.z1 - .5], .4);
  // chalk: hand drawn, rubbed out in places
  const line = pts => { for (let pass = 0; pass < 4; pass++) for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], d = hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .09); for (let j = 0; j < n; j++) { if (rnd() < .14) continue; const t = j / n, x = a[0] + (b[0] - a[0]) * t + rg(-.028, .028), z = a[1] + (b[1] - a[1]) * t + rg(-.028, .028); g.fillStyle = `rgba(245,240,228,${rg(.14, .42)})`; g.beginPath(); g.arc(X(x), Z(z), rg(.012, .034) * k, 0, 7); g.fill(); } } };
  const arc = (x, z, r, a0, a1) => line(Array.from({ length: 25 }, (_, i) => { const a = a0 + (a1 - a0) * i / 24; return [x + cos(a) * r, z + sin(a) * r]; }));
  line([[P.x0, P.z0 + .35], [P.x1, P.z0 + .35], [P.x1, P.z1 - .3], [P.x0, P.z1 - .3], [P.x0, P.z0 + .35]]); line([[P.cx, P.z0 + .35], [P.cx, P.z1 - .3]]); arc(P.cx, P.cz, 1.8, 0, PI * 2); arc(P.cx, P.cz, .06, 0, PI * 2);
  arc(P.x0, P.cz, 3, -PI / 2, PI / 2); arc(P.x1, P.cz, 3, PI / 2, PI * 1.5);
  return tex(c);
}

// ---- a brick with chipped, bevelled edges (one shape, instanced)
function brickGeo(w, h, d, b) { const pts = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pts.push(new V3(sx * (w / 2 - b), sy * h / 2, sz * d / 2), new V3(sx * w / 2, sy * (h / 2 - b), sz * d / 2), new V3(sx * w / 2, sy * h / 2, sz * (d / 2 - b)));
  const g = new ConvexGeometry(pts), p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = abs(n.getX(i)), ay = abs(n.getY(i)), az = abs(n.getZ(i)); uv.set(ax > max(ay, az) ? [p.getZ(i) * 3, p.getY(i) * 3] : ay > az ? [p.getX(i) * 3, p.getZ(i) * 3] : [p.getX(i) * 3, p.getY(i) * 3], i * 2); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }

export async function makeYard(S) {
  const group = new THREE.Group(); group.name = 'football-yard'; S.add(group); const solids = [], nrm = bumps(2.6), fine = bumps(1.6), mats = [];
  const M = (o) => { const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, ...o }); mats.push(m); return m; };
  const add = (geo, mat, name, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.receiveShadow = shadow; m.castShadow = false; group.add(m); return m; };

  // ground: the yard and the passage from eastlane
  { const quad = (x0, x1, z0, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2).translate((x0 + x1) / 2, Y + .012, (z0 + z1) / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - GX0) / (GX1 - GX0), 1 - (p.getZ(i) - GZ0) / (GZ1 - GZ0)); return g; };
    const map = groundTexture(), n = nrm.clone(); n.needsUpdate = true; n.repeat.set((GX1 - GX0) / 2.4, (GZ1 - GZ0) / 2.4);
    // the washing water lies about: damp patches in the colour, and a smooth film (low roughness) that catches the sky
    const g0 = map.image.getContext('2d'), cw = map.image.width, ch = map.image.height, [rc, rgx] = canvas(cw >> 2, ch >> 2); rgx.fillStyle = '#f7f7f7'; rgx.fillRect(0, 0, rc.width, rc.height);
    for (const [x, z, w, d] of [[84.6, 71.6, 2.4, 1.8], [101, 77, 2.6, 1.7], [88.6, 79.5, 1.6, 1.3], [76, 74, 2, 1.4]]) { const px = (x - 72) / 37 * cw, pz = (z - YARD.z0) / (YARD.z1 - YARD.z0) * ch, sx = w / 37 * cw / 2, sz = d / (YARD.z1 - YARD.z0) * ch / 2;
      for (let i = 0; i < 46; i++) { const a = rg(0, 7), q = Math.sqrt(rnd()), damp = i < 30, k = damp ? .95 : .55, ex = sx * rg(.22, .5), ez = sz * rg(.22, .5), ox = px + cos(a) * q * sx * k, oz = pz + sin(a) * q * sz * k;
        g0.fillStyle = damp ? 'rgba(70,50,30,.13)' : 'rgba(70,62,52,.3)'; g0.beginPath(); g0.ellipse(ox, oz, ex, ez, 0, 0, 7); g0.fill(); if (!damp) { rgx.fillStyle = 'rgba(8,8,8,.55)'; rgx.beginPath(); rgx.ellipse(ox / 4, oz / 4, ex / 4, ez / 4, 0, 0, 7); rgx.fill(); } } }
    const rough = tex(rc, false, false); rough.flipY = map.flipY;
    const gm = M({ roughnessMap: rough, map, normalMap: n, normalScale: new THREE.Vector2(.35, .35), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }), [dc, dg] = canvas(512, 512); dg.fillStyle = '#808080'; dg.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const x = rg(0, 512), y = rg(0, 512), r = rg(.7, 2.8), v = rg(60, 210) | 0; dg.fillStyle = 'rgba(30,25,20,.5)'; dg.fillRect(x + r * .5, y + r * .5, r, r); dg.fillStyle = `rgb(${v},${v},${v})`; dg.fillRect(x, y, r, r); }
    const grit = tex(dc, false, true); gm.onBeforeCompile = s => { s.uniforms.grit = { value: grit }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grit;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= .5 + texture2D(grit, vMapUv * vec2(29., 19.)).r;'); }; gm.customProgramCacheKey = () => 'football-ground';
    add(mergeGeometries([quad(YARD.x0, YARD.x1, YARD.z0, YARD.z1), quad(PASS.x0, PASS.x1, PASS.z0, PASS.z1)]), gm, 'ground'); }

  // ---- brick walls
  const clay = (() => { const c = grain(0xe6ded4, .65, 512, [12, 48, 160]), g = c.getContext('2d'); for (let i = 0; i < 2600; i++) { const x = rg(0, 512), y = rg(0, 512), r = rg(.6, 2.6); g.fillStyle = `rgba(40,18,10,${rg(.25, .7)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,235,215,.35)'; g.fillRect(x - r, y + r * .6, r * 2, 1.2); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(245,238,225,${rg(.05, .16)})`; g.beginPath(); g.ellipse(rg(0, 512), rg(0, 512), rg(6, 40), rg(3, 14), rg(0, 3), 0, 7); g.fill(); } return tex(c, true, true); })(), bricks = [], mortar = [];
  const wall = (x0, z0, x1, z1, courses, cap) => { const len = hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, bl = .25, bh = .072, gap = .007;
    for (let r = 0; r < courses; r++) { let s = r % 2 ? -bl / 2 : 0; while (s < len - .03) { const a = max(0, s), b = min(len, s + bl - gap); s += bl; if (b - a < .05 || r === courses - 1 && rnd() < (cap ? 0 : .12)) continue; const c = (a + b) / 2;
        bricks.push({ x: x0 + ux * c + rg(-.004, .004), y: Y + r * (bh + .006) + bh / 2, z: z0 + uz * c + rg(-.006, .006), yaw: yaw + rg(-.018, .018), sx: (b - a) / (bl - gap), col: rnd() < .12 ? one([0x776e62, 0x625c54]) : one([0x6e3826, 0x7a4230, 0x633020, 0x80492f, 0x6a3524, 0x592c1f]) }); } }
    const h = courses * (bh + .006); const g = new THREE.BoxGeometry(len - .02, h - .03, .088).rotateY(yaw).translate((x0 + x1) / 2, Y + (h - .03) / 2, (z0 + z1) / 2); mortar.push(g);
    if (cap) mortar.push(new THREE.BoxGeometry(len + .06, .05, .2).rotateY(yaw).translate((x0 + x1) / 2, Y + h + .02, (z0 + z1) / 2));
    solids.push({ x0: min(x0, x1) - .07, x1: max(x0, x1) + .07, z0: min(z0, z1) - .07, z1: max(z0, z1) + .07, h: h + (cap ? .05 : 0) }); };
  const GAP = [89.3, 91.5];
  wall(P.x0, P.z1 + .09, GAP[0], P.z1 + .09, 7); wall(GAP[1], P.z1 + .09, P.x1, P.z1 + .09, 7);
  for (const X of [P.x0 - .12, P.x1 + .12]) { wall(X, P.z0, X, P.cz - G.w / 2 - .18, 7); wall(X, P.cz + G.w / 2 + .18, X, P.z1 + .09, 7); }
  wall(107.9, 61.6, 107.9, 72.4, 12, true);                                                  // the higher wall behind the east goal, where the kids sit
  { const g = brickGeo(.243, .072, .118, .011), mesh = new THREE.InstancedMesh(g, M({ map: clay, normalMap: fine, roughness: .93 }), bricks.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), UP = new V3(0, 1, 0);
    bricks.forEach((b, i) => { mesh.setMatrixAt(i, m.compose(new V3(b.x, b.y, b.z), q.setFromAxisAngle(UP, b.yaw), new V3(b.sx, 1, 1))); mesh.setColorAt(i, c.setHex(b.col).multiplyScalar(rg(.82, 1.14))); }); mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.name = 'bricks'; group.add(mesh); }
  add(mergeGeometries(mortar), M({ map: tex(grain(0x9a8e7a, .6), true, true), normalMap: nrm, roughness: .97 }), 'mortar');

  // ---- stones and rubble
  { const geos = [], stone = (x, z, r, sy = .7) => { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position, a = rg(0, 9), v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .22 * sin(v.x * 23 + a) * sin(v.y * 19 + a * 2) + .16 * sin(v.z * 31 + v.x * 17 + a); p.setXYZ(i, v.x * k, max(v.y * k * sy, -r * sy * .55), v.z * k); } g.computeVertexNormals(); geos.push(g.rotateY(rg(0, 7)).translate(x, Y + r * sy * .5, z)); };
    for (const X of [P.x0, P.x1]) for (const s of [-1, 1]) { const out = X === P.x0 ? -1 : 1; stone(X + out * .2, P.cz + s * (G.w / 2 + .1), .17); stone(X + out * .36, P.cz + s * (G.w / 2 - .06), .1); }
    for (const [x, z, n] of [[84, 62.2, 26], [108.2, 83.6, 34], [85, 83.8, 18], [103, 61.6, 10], [73.5, 80.2, 14]]) for (let i = 0; i < n; i++) stone(x + rg(-1.1, 1.1), z + rg(-.6, .6) , rg(.04, i < 3 ? .26 : .13), rg(.5, .9));
    add(mergeGeometries(geos), M({ map: tex(grain(0x9c9282, .8), true, true), normalMap: nrm, roughness: .95, flatShading: true }), 'stones'); }

  // ---- crates and a jerrycan (painted plastic)
  { const by = {}; const box = (col, x, y, z, w, h, d, yaw = 0) => (by[col] ||= []).push(new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z));
    const crate = (col, x, y, z, yaw) => { const s = sin(yaw), c = cos(yaw), at = (u, v, h, w, ht, d) => box(col, x + u * c + v * s, y + h, z - u * s + v * c, w, ht, d, yaw);
      for (const u of [-.2, .2]) for (const v of [-.14, .14]) at(u, v, .14, .035, .28, .035); for (const h of [.025, .13, .262]) { at(0, -.15, h, .44, .045, .02); at(0, .15, h, .44, .045, .02); at(-.215, 0, h, .02, .045, .3); at(.215, 0, h, .02, .045, .3); }
      for (let i = -3; i <= 3; i++) at(i * .06, 0, .012, .025, .02, .3); solids.push({ x0: x - .23, x1: x + .23, z0: z - .18, z1: z + .18, h: y - Y + .3 }); };
    crate(0xb8392a, 85, Y, 63.2, .2); crate(0x2a5f9a, 85.05, Y + .3, 63.15, -.15); crate(0xd19a22, 99.5, Y, 75.2, .7); crate(0x2f7a4a, 87.4, Y, 75.8, -.4);
    for (const [col, list] of Object.entries(by)) add(mergeGeometries(list), M({ color: +col, map: tex(grain(0xdedede, .35), true, true), roughness: .5 }), 'crates'); }

  // ---- the south wall: a painted goal and what the children have written
  { const [c, g] = canvas(1024, 384), paint = (pts, w, col) => { g.strokeStyle = col; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { g.lineWidth = w * (k ? .45 : 1); g.globalAlpha = k ? .7 : .85; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + rg(-4, 4), y + rg(-4, 4))); g.stroke(); } g.globalAlpha = 1; };
    paint([[40, 384], [44, 70], [370, 62], [374, 384]], 17, '#e9e3d2'); for (let x = 90; x < 360; x += 46) paint([[x, 74], [x + 4, 380]], 3, '#d9d2c0'); for (let y = 130; y < 380; y += 52) paint([[52, y], [366, y - 4]], 3, '#d9d2c0');
    g.font = 'bold 92px "Geeza Pro", "Noto Naskh Arabic", serif'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillStyle = '#e9e3d2'; g.fillText('ملعب العترة', 700, 150); g.font = 'bold 54px "Geeza Pro", serif'; g.fillStyle = '#d9b13c'; g.fillText('اللي يكسّر شباك يدفعه', 700, 250); g.fillStyle = '#9fd4c4'; g.fillText('٣ أجوال وكانز ساقعة', 690, 330);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5000; i++) { g.globalAlpha = rg(.15, .8); g.fillRect(rg(0, 1024), rg(0, 384), rg(1, 8), rg(1, 6)); }
    const m = M({ map: tex(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, roughness: .9 });
    add(new THREE.PlaneGeometry(6.4, 2.4).translate(92, Y + 1.2, 61.045), m, 'wall-paint'); }

  // ---- washing on two lines along the south wall
  const time = { value: 0 };
  { const [c, g] = canvas(1024, 256), cell = (i, draw) => { g.save(); g.translate(i * 128, 0); g.beginPath(); g.rect(0, 0, 128, 256); g.clip(); draw(); g.restore(); };
    const cloth = col => { g.fillStyle = col; }, folds = () => { g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 10; i++) { const x = rg(0, 128), gr = g.createLinearGradient(x - 14, 0, x + 14, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},.16)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - 14, 0, 28, 256); } g.globalCompositeOperation = 'source-over'; };
    const shirt = col => () => { cloth(col); g.beginPath(); for (const [i, p] of [[30, 6], [50, 6], [64, 22], [78, 6], [98, 6], [126, 52], [106, 72], [98, 58], [100, 190], [28, 190], [30, 58], [22, 72], [2, 52]].entries()) g[i ? 'lineTo' : 'moveTo'](...p); g.fill(); folds(); };
    const jeans = () => { cloth('#3f5472'); g.beginPath(); for (const [i, p] of [[26, 4], [102, 4], [112, 250], [76, 250], [64, 80], [52, 250], [16, 250]].entries()) g[i ? 'lineTo' : 'moveTo'](...p); g.fill(); folds(); };
    const towel = (a, b) => () => { cloth(a); g.fillRect(8, 4, 112, 230); g.fillStyle = b; for (let y = 30; y < 220; y += 44) g.fillRect(8, y, 112, 14); folds(); };
    [shirt('#c8503a'), shirt('#e6e1d3'), jeans, towel('#d8cbb0', '#8a4a3c'), shirt('#2f6f8f'), towel('#9fb7d4', '#f0f0ec'), shirt('#e0b13c'), towel('#7e9482', '#d8cbb0')].forEach((f, i) => cell(i, f));
    const geos = [], rope = [];
    const line = (x0, x1, y, z) => { const n = 24, at = x => y - .16 * sin((x - x0) / (x1 - x0) * PI); for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n, d = new V3(b - a, at(b) - at(a), 0), g2 = new THREE.CylinderGeometry(.006, .006, d.length(), 4).rotateZ(-PI / 2 + Math.atan2(d.y, d.x)).translate((a + b) / 2, (at(a) + at(b)) / 2, z); rope.push(g2); }
      for (const x of [x0, x1]) rope.push(new THREE.BoxGeometry(.04, .04, z - 61).translate(x, y, (z + 61) / 2));
      let x = x0 + .5; while (x < x1 - .8) { const i = floor(rnd() * 8), w = i === 3 || i === 5 || i === 7 ? rg(.6, 1) : rg(.5, .68), h = rg(.62, .92), p = new THREE.PlaneGeometry(w, h, 5, 6), uv = p.attributes.uv, pos = p.attributes.position, ph = rg(0, 9), sway = new Float32Array(pos.count);
          for (let v = 0; v < pos.count; v++) { uv.setXY(v, (i + uv.getX(v)) / 8, uv.getY(v)); sway[v] = (.5 - pos.getY(v) / h) * 1 ; pos.setZ(v, .045 * sin(pos.getX(v) * 11 + ph) * (.4 + sway[v])); }
          p.computeVertexNormals(); p.setAttribute('sway', new THREE.BufferAttribute(sway, 1)); p.setAttribute('ph', new THREE.BufferAttribute(new Float32Array(pos.count).fill(ph), 1)); p.translate(x + w / 2, at(x + w / 2) - h / 2 + .03, z); geos.push(p); x += w + rg(.08, .5); } };
    line(89.3, 97.6, Y + 3.5, 61.5); line(85.5, 92.4, Y + 5.4, 61.4); line(101, 103, Y + 3.3, 61.4); line(99, 108.5, Y + 5.1, 61.65);
    const m = M({ map: tex(c), alphaTest: .5, side: THREE.DoubleSide, roughness: .95 });
    m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway, ph; uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sway * sway * (.10 * sin(uT * 1.7 + ph) + .04 * sin(uT * 4.1 + ph * 2. + position.x * 3.));'); };
    m.customProgramCacheKey = () => 'football-washing';
    add(mergeGeometries(geos), m, 'washing'); add(mergeGeometries(rope), M({ color: 0x2b2824 }), 'ropes'); }

  // ---- goals: the welded pipe frames (Sculta) and their torn nets
  const nets = [];
  { const glb = await new GLTFLoader().loadAsync('/web/parts/football/goal.glb'), chips = (base, chip, n) => { const c = grain(base, .35), g = c.getContext('2d'); for (let i = 0; i < n; i++) { g.fillStyle = chip; g.globalAlpha = rg(.3, .9); g.beginPath(); g.ellipse(rg(0, 256), rg(0, 256), rg(1, 9), rg(1, 4), rg(0, 3), 0, 7); g.fill(); } return tex(c, true, true); };
    const skin = { paint: M({ map: chips(0xcfc9b8, '#6e3418', 420), normalMap: fine, roughness: .55, metalness: .25 }), rust: M({ map: chips(0x6c3a20, '#2e1a10', 500), normalMap: fine, roughness: .72, metalness: .4 }), weld: M({ map: chips(0x4e3a2c, '#8a6a4a', 200), roughness: .5, metalness: .65 }) };
    glb.scene.updateMatrixWorld(true); const parts = {};
    glb.scene.traverse(o => { if (!o.isMesh) return; const k = o.material.name in skin ? o.material.name : 'rust', g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (!g.attributes.uv) { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) uv.set([(p.getX(i) + p.getZ(i)) * 2.5, p.getY(i) * 2.5], i * 2); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); } const keep = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) keep.setAttribute(a, g.attributes[a]); keep.setIndex(g.index); (parts[k] ||= []).push(keep); });
    const sides = [[P.x0, PI / 2], [P.x1, -PI / 2]];
    for (const k in parts) { const one_ = mergeGeometries(parts[k]); add(mergeGeometries(sides.map(([X, yaw]) => one_.clone().rotateY(yaw).translate(X, Y, P.cz))), skin[k], 'goal-' + k); }
    for (const X of [P.x0, P.x1]) for (const s of [-1, 1]) solids.push({ x0: X - .08, x1: X + .08, z0: P.cz + s * G.w / 2 - .08, z1: P.cz + s * G.w / 2 + .08, h: G.h });
    // nets: square mesh of dirty nylon; the west one is torn and hangs open in one corner
    const net = torn => { const [c, g] = canvas(1024, 512); g.strokeStyle = 'rgba(226,218,200,.95)'; g.lineWidth = 2.6; for (let x = 0; x <= 1024; x += 30) { g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 512; y += 30) g.lineTo(x + rg(-4, 4), y); g.stroke(); } for (let y = 0; y <= 512; y += 30) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 1024; x += 30) g.lineTo(x, y + rg(-4, 4)); g.stroke(); }
      if (torn) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2, r = rg(.5, 1.25); g[i ? 'lineTo' : 'moveTo'](800 + cos(a) * 120 * r, 340 + sin(a) * 110 * r); } g.fill(); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 12; i++) { const x = rg(690, 910), y = rg(250, 280); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rg(-30, 30), y + 60, x + rg(-20, 20), y + rg(60, 130)); g.stroke(); } }
      return tex(c); };
    for (const [X, yaw] of sides) {
      const W = G.w / 2, pts = [[0, G.h], [-.28, G.h - .02], [-G.depth, .95], [-G.depth, .04]], g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
      const grid = (nu, nv, f) => { const base = pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, t] = f(i / nu, j / nv); pos.push(...p); uv.push(...t); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } };
      const along = v => { const L = [0, .28, .28 + hypot(.52, .78), .28 + hypot(.52, .78) + .91], s = v * L[3], i = s < L[1] ? 0 : s < L[2] ? 1 : 2, t = (s - L[i]) / (L[i + 1] - L[i]); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; };
      grid(24, 16, (u, v) => { const [z, y] = along(v), sag = sin(u * PI) * sin(v * PI) * .05; return [[-W + u * 2 * W, y - sag * .5, z - sag], [u, 1 - v]]; });
      for (const s of [-1, 1]) grid(6, 6, (u, v) => { const top = u < .35 ? G.h - .02 * u / .35 : G.h - .02 - (G.h - .02 - .95) * (u - .35) / .65; return [[s * W, .04 + v * (top - .04), -u * G.depth], [u * .27, v * .9]]; });
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = add(g, M({ map: net(X === P.x0), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .8, emissive: 0x1a1814 }), 'net', false); m.position.set(X, Y, P.cz); m.rotation.y = yaw;
      nets.push({ m, X, base: Float32Array.from(pos), t: 9, at: [0, 0], k: 0 }); }
  }

  // ---- the ball: stitched panels, scuffed grey-brown with play
  const ball = (() => {
    const phi = (1 + sqrt(5)) / 2, pent = [], hex = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) { pent.push(new V3(0, a, b * phi), new V3(a, b * phi, 0), new V3(b * phi, 0, a)); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) hex.push(new V3(x, y, z)); for (const a of [-1, 1]) for (const b of [-1, 1]) hex.push(new V3(0, a / phi, b * phi), new V3(a / phi, b * phi, 0), new V3(b * phi, 0, a / phi));
    pent.forEach(v => v.normalize()); hex.forEach(v => v.normalize());
    const W = 320, H = 160, [c, g] = canvas(W, H), im = g.createImageData(W, H), height = new Float32Array(W * H), scuff = valueNoise(512, 24), dirt = valueNoise(512, 9), speck = valueNoise(512, 180), d = new V3();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const th = (y + .5) / H * PI, ph = (x + .5) / W * PI * 2; d.set(-cos(ph) * sin(th), cos(th), sin(ph) * sin(th));
      let a = 9, b = 9, black = false; const see = (v, w, p) => { const e = Math.acos(max(-1, min(1, d.dot(v)))) - w; if (e < a) { b = a; a = e; black = p; } else if (e < b) b = e; }; for (const v of pent) see(v, -.012, true); for (const v of hex) see(v, .006, false);
      const seam = min(1, (b - a) / .034), i = y * W + x, j = floor(y * 3.2) * 512 + floor(x * 1.6), sc = max(0, scuff[j] - .52) * 2.6, du = dirt[j], sp = speck[j];
      let col = black ? [38, 36, 34] : [236, 230, 214]; col = col.map((v, k) => v * (1 - du * .28) + [118, 92, 62][k] * du * .28); if (sp > .66) col = col.map((v, k) => v * .6 + [120, 96, 70][k] * .4);
      if (sc > 0) col = col.map((v, k) => v + ([168, 152, 128][k] - v) * min(1, sc)); const s = .42 + .58 * seam; im.data.set([col[0] * s, col[1] * s, col[2] * s, 255], i * 4); height[i] = sqrt(seam) + sp * .08 - sc * .1; }
    g.putImageData(im, 0, 0);
    const [n, ng] = canvas(W, H), ni = ng.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const h = (a, b) => height[min(H - 1, max(0, b)) * W + ((a + W) % W)], dx = (h(x + 1, y) - h(x - 1, y)) * 2.2, dy = (h(x, y + 1) - h(x, y - 1)) * 2.2, l = hypot(dx, dy, 1); ni.data.set([(-dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], (y * W + x) * 4); } ng.putImageData(ni, 0, 0);
    const m = M({ map: tex(c), normalMap: tex(n, false), roughness: .58, emissive: 0x0c0b09 }), mesh = new THREE.Mesh(new THREE.SphereGeometry(.13, 32, 20), m); mesh.name = 'ball'; mesh.receiveShadow = true; group.add(mesh);
    const [sc, sg] = canvas(64, 64), gr = sg.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(15,9,4,.7)'); gr.addColorStop(.5, 'rgba(15,9,4,.35)'); gr.addColorStop(1, 'rgba(15,9,4,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 64, 64);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: tex(sc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })); shade.renderOrder = 2; group.add(shade);
    const AX = new V3();
    return { mesh, shade, set(x, y, z, vx, vz, dt) { mesh.position.set(x, y + .018, z); const v = hypot(vx, vz); if (v > .05) mesh.rotateOnWorldAxis(AX.set(vz / v, 0, -vx / v), min(.5, v * dt / .11)); const h = max(0, y - Y - .11), s = .3 + h * .16; shade.position.set(x, Y + .02, z); shade.scale.set(s, 1, s); shade.material.opacity = 1 / (1 + h * 1.2); } };
  })();

  const dress = makeDress(group); solids.push(...dress.solids);

  return {
    group, solids, ball, dust: dress.dust, balconies: dress.balconies,
    // the net takes the ball: a swelling that rings and dies
    hitNet(x, y, z, k = 1) { const n = nets.find(n => abs(n.X - x) < 3); if (!n) return; n.t = 0; n.k = min(1.6, k); const local = (n.X === P.x0 ? 1 : -1) * -(z - P.cz); n.at = [local, y - Y]; },
    update(dt) { time.value += dt; for (const n of nets) { if (n.t > 2) continue; n.t += dt; const p = n.m.geometry.attributes.position, a = n.k * .3 * Math.exp(-n.t * 3) * cos(n.t * 14); for (let i = 0; i < p.count; i++) { const x = n.base[i * 3], y = n.base[i * 3 + 1], z = n.base[i * 3 + 2], w = z < -.1 ? Math.exp(-((x - n.at[0]) ** 2 + (y - n.at[1]) ** 2) * 2.2) * min(1, y * 3) : 0; p.setZ(i, z - w * (n.t > 2 ? 0 : a)); } p.needsUpdate = true; } },
  };
}
