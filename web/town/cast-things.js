// The things of the street people and El Sayes: cardboard, blankets, sacks, bottles, a hand cart, bags, crates, a tin-can fire, tea, a cat.
// Everything solid shares one material (one small painted atlas x vertex colour), so a whole corner of belongings is one draw call.
// Local space of every builder: origin on the ground, +y up, +z the front.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyTunnelShade } from './tunnel-shared.js';
const { sin, cos, PI, max, min, abs, hypot, floor } = Math, TAU = PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- what the hero bumps into
/** wrap city.solve once, with our own list of standing boxes { x, z, hx, hz, y0, y1, yaw } */
export function solids(city) {
  if (city.castSolids) return city.castSolids;
  const list = [], solve = city.solve;
  city.solve = (x, z, r, y0, y1) => { const o = solve.call(city, x, z, r, y0, y1);
    for (const b of list) { if (b.y1 < y0 + .42 || b.y0 > y1) continue; const dx = o.x - b.x, dz = o.z - b.z; if (dx * dx + dz * dz > (b.hx + b.hz + r + .5) ** 2) continue;
      const s = sin(b.yaw), c = cos(b.yaw), u = dx * c - dz * s, v = dx * s + dz * c, pu = b.hx + r - abs(u), pv = b.hz + r - abs(v); if (pu <= 0 || pv <= 0) continue;
      if (pu < pv) { const k = u < 0 ? -pu : pu; o.x += k * c; o.z -= k * s; } else { const k = v < 0 ? -pv : pv; o.x += k * s; o.z += k * c; } }
    return o; };
  return city.castSolids = { list, add: (x, z, hx, hz, y0, y1, yaw = 0) => { const b = { x, z, hx, hz, y0, y1, yaw }; list.push(b); return b; } };
}
/** the footprint of a list of parts in their own space, or null for small and flat things he just steps over */
export function footprint(parts) {
  const b = new THREE.Box3(); for (const g of parts) { g.computeBoundingBox(); b.union(g.boundingBox); }
  const w = b.max.x - b.min.x, d = b.max.z - b.min.z; if (b.max.y < .2 || max(w, d) < .3) return null;
  return { cx: (b.max.x + b.min.x) / 2, cz: (b.max.z + b.min.z) / 2, hx: w / 2, hz: d / 2, h: max(.65, b.max.y) };
}

// ---------------------------------------------------------------- atlas: 4 x 2 cells of 256 px
export const CELL = { plain: 0, card: 1, wool: 2, check: 3, sack: 4, wood: 5, rust: 6, fur: 7 };
function atlas() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d'), r = seeded(77);
  const cell = (i, base, fn) => { g.save(); g.translate((i % 4) * 256, floor(i / 4) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); g.fillStyle = base; g.fillRect(0, 0, 256, 256); fn(); g.restore(); };
  const speck = (n, a, w = 2, h = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${a * r()})` : `rgba(255,255,255,${a * r()})`; g.fillRect(r() * 256, r() * 256, w * (.5 + r()), h * (.5 + r())); } };
  const blot = (n, col, rad) => { for (let i = 0; i < n; i++) { const x = r() * 256, y = r() * 256, q = rad * (.3 + r()), gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); } };
  cell(0, '#f4f2ee', () => { speck(2200, .09); blot(14, 'rgba(90,80,70,.12)', 50); });
  cell(1, '#b28a58', () => { for (let x = 0; x < 256; x += 7) { g.fillStyle = 'rgba(70,45,20,.13)'; g.fillRect(x, 0, 3, 256); } speck(2600, .13); blot(10, 'rgba(70,45,20,.3)', 55); g.strokeStyle = 'rgba(60,40,20,.45)'; g.lineWidth = 2; for (const y of [68, 190]) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + 3); g.stroke(); } g.fillStyle = 'rgba(205,180,130,.6)'; g.fillRect(112, 0, 34, 256); g.strokeStyle = 'rgba(40,30,20,.55)'; g.lineWidth = 4; g.strokeRect(28, 96, 52, 56); g.beginPath(); g.moveTo(42, 140); g.lineTo(54, 106); g.lineTo(66, 140); g.stroke(); });
  cell(2, '#d8d2c6', () => { for (let y = 0; y < 256; y += 3) { g.fillStyle = `rgba(0,0,0,${.06 + .08 * r()})`; g.fillRect(0, y, 256, 1.5); } for (const [y, h, c] of [[22, 26, '#8a4038'], [54, 8, '#3f5a6a'], [150, 40, '#5a5f48'], [196, 8, '#8a4038']]) { g.fillStyle = c; g.globalAlpha = .75; g.fillRect(0, y, 256, h); g.globalAlpha = 1; } speck(5200, .2, 1, 3); blot(10, 'rgba(60,50,40,.22)', 60); });
  cell(3, '#b9b4a8', () => { for (let i = 0; i < 256; i += 40) { g.fillStyle = 'rgba(40,50,70,.4)'; g.fillRect(i, 0, 17, 256); g.fillRect(0, i, 256, 17); g.fillStyle = 'rgba(120,40,30,.5)'; g.fillRect(i + 27, 0, 4, 256); g.fillRect(0, i + 27, 256, 4); } speck(4200, .18, 1, 2); blot(8, 'rgba(50,40,30,.25)', 60); });
  cell(4, '#d9d6cc', () => { for (let i = 0; i < 256; i += 6) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(i, 0, 2, 256); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, i, 256, 2); } g.fillStyle = 'rgba(40,90,150,.45)'; g.fillRect(0, 96, 256, 9); g.fillRect(0, 150, 256, 9); blot(16, 'rgba(70,55,35,.3)', 55); });
  cell(5, '#8d6a46', () => { for (let y = 0; y < 256; y += 2) { g.strokeStyle = `rgba(45,28,12,${.1 + .2 * r()})`; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + (r() - .5) * 7, 170, y + (r() - .5) * 7, 256, y); g.stroke(); } for (let y = 0; y < 256; y += 64) { g.fillStyle = 'rgba(30,18,8,.55)'; g.fillRect(0, y, 256, 3); } speck(900, .12); blot(8, 'rgba(30,20,10,.3)', 40); });
  cell(6, '#9a968e', () => { speck(2400, .14); blot(34, 'rgba(120,60,20,.7)', 34); blot(20, 'rgba(60,30,10,.6)', 18); for (let y = 30; y < 256; y += 46) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, 256, 3); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, y + 3, 256, 2); } });
  cell(7, '#c9b9a0', () => { blot(20, 'rgba(120,80,40,.55)', 40); for (let x = 10; x < 256; x += 27) { g.strokeStyle = 'rgba(55,38,24,.7)'; g.lineWidth = 7 + 4 * r(); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 14, 80, x - 14, 170, x + (r() - .5) * 20, 256); g.stroke(); } for (let i = 0; i < 2600; i++) { g.strokeStyle = r() < .5 ? 'rgba(40,28,16,.3)' : 'rgba(255,245,225,.3)'; g.lineWidth = 1; const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 3, y + 4 + 5 * r()); g.stroke(); } });
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let MATS = null;
export function mats() {
  if (MATS) return MATS;
  const solid = new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, roughness: .84, metalness: .03, side: THREE.DoubleSide }); applyTunnelShade(solid);
  const soft = (inner, outer) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, inner); q.addColorStop(1, outer); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const flame = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 96; const g = c.getContext('2d'); g.filter = 'blur(3px)'; for (const [w, h, col] of [[24, 84, '#c2380a'], [16, 62, '#ff8a14'], [9, 40, '#ffe27a']]) { g.fillStyle = col; g.beginPath(); g.moveTo(32 - w, 90); g.bezierCurveTo(32 - w, 90 - h * .45, 28, 90 - h * .55, 34, 90 - h); g.bezierCurveTo(34, 90 - h * .55, 32 + w, 90 - h * .45, 32 + w, 90); g.closePath(); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const add = (map, opacity) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  return MATS = { solid, flame: add(flame, .95), glow: add(soft('rgba(255,140,40,1)', 'rgba(255,90,0,0)'), .34), shade: new THREE.MeshBasicMaterial({ map: soft('rgba(0,0,0,.85)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }) };
}

// ---------------------------------------------------------------- geometry
const C = new THREE.Color();
/** colour a geometry and put its uv into one atlas cell (scale = how much of the cell it covers) */
export function skin(g, color = 0xffffff, cell = 'plain', sc = 1, shade = .05) {
  if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, P = g.attributes.position, U = g.attributes.uv, uv = new Float32Array(n * 2), col = new Float32Array(n * 3), i0 = CELL[cell];
  let lo = 0, lv = 0; if (U) for (let i = 0; i < n; i += 1) { lo = max(lo, U.getX(i)); lv = max(lv, U.getY(i)); }
  C.set(color);
  for (let i = 0; i < n; i++) { const u = U ? U.getX(i) / max(1, lo) : .5, v = U ? U.getY(i) / max(1, lv) : .5; uv[i * 2] = ((i0 % 4) + .03 + .94 * min(1, max(0, u * sc))) / 4; uv[i * 2 + 1] = (floor(i0 / 4) + .03 + .94 * min(1, max(0, v * sc))) / 2;
    const k = 1 + shade * sin(P.getX(i) * 31 + P.getY(i) * 57 + P.getZ(i) * 43); col[i * 3] = C.r * k; col[i * 3 + 1] = C.g * k; col[i * 3 + 2] = C.b * k; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', P); o.setAttribute('normal', g.attributes.normal); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.setAttribute('color', new THREE.BufferAttribute(col, 3)); return o;
}
export const merge = list => mergeGeometries(list);
/** move a list of parts together: turn by yaw, then shift */
export const put = (list, x, y, z, yaw = 0) => list.map(g => g.rotateY(yaw).translate(x, y, z));
const box = (w, h, d, c, cell, x = 0, y = 0, z = 0, sc = 1) => skin(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, cell, sc);
const cyl = (r0, r1, h, c, cell = 'plain', x = 0, y = 0, z = 0, n = 14, open = false) => skin(new THREE.CylinderGeometry(r0, r1, h, n, 1, open).translate(x, y, z), c, cell);
const tube = (pts, r, c, cell = 'plain', seg = 20, sides = 6) => skin(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, sides), c, cell);
const lathe = (prof, c, cell, n = 18) => skin(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), n), c, cell);
/** bend the points of a geometry with fn(vector) */
export function warp(g, fn) { const P = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); fn(v); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
const noise = (x, y, z) => sin(x * 13.1 + y * 7.7) * sin(y * 11.3 + z * 9.1) * sin(z * 12.7 + x * 5.3);

export function cardboard(w, d, r) {
  const sheet = (ww, dd, x, z, yaw, y) => { const g = new THREE.PlaneGeometry(ww, dd, 10, 14).rotateX(-PI / 2); warp(g, v => { const ex = abs(v.x) / (ww / 2), ez = abs(v.z) / (dd / 2); v.y = y + .012 * max(ex, ez) ** 4 + .004 * noise(v.x * 2 + x, 0, v.z * 2); v.x *= 1 + .025 * noise(v.x, 1, v.z); v.z *= 1 + .02 * noise(v.z, 2, v.x); }); return skin(g, 0xd9cdbb, 'card').rotateY(yaw).translate(x, 0, z); };
  return [sheet(w, d, 0, 0, (r() - .5) * .05, .012), sheet(w * .9, d * .36, (r() - .5) * .14, d * .36, (r() - .5) * .25, .022)];
}
export function crate(tint = 0x9a7d5a, h = .46) {
  const l = [];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) l.push(box(.04, h, .04, 0x8a6a48, 'wood', x * .19, h / 2, z * .15));
  for (let i = 0; i < 4; i++) l.push(box(.43, .018, .072, tint, 'wood', 0, h - .009, -.129 + i * .086));
  for (const y of [h * .28, h * .68]) { for (const z of [-.165, .165]) l.push(box(.43, .075, .012, tint, 'wood', 0, y, z)); for (const x of [-.212, .212]) l.push(box(.012, .075, .34, tint, 'wood', x, y, 0)); }
  return l;
}
export function bag(color, s, r) {
  const g = new THREE.SphereGeometry(.17 * s, 16, 12); const ph = r() * 9; warp(g, v => { const t = v.y / (.17 * s); const k = 1 + .2 * noise(v.x * 1.7 / s + ph, v.y * 1.7 / s, v.z * 1.7 / s) + .08 * noise(v.x * 5 / s, v.y * 5 / s, v.z * 5 / s); v.x *= k; v.z *= k; v.y = t < -.45 ? -.45 * .17 * s + (v.y + .45 * .17 * s) * .15 : v.y * (t > .6 ? 1.1 : .86); if (t > .5) { const q = 1 - (t - .5) * 1.5; v.x *= max(.15, q); v.z *= max(.15, q); } });
  const top = .17 * s * 1.02, y = .45 * .17 * s + .02;
  return [skin(g, color, 'plain', 1, .12).translate(0, y, 0), tube([[0, y + top - .03, 0], [.05 * s, y + top + .045 * s, .01], [.085 * s, y + top + .01, .02]], .011 * s, color), tube([[0, y + top - .03, 0], [-.045 * s, y + top + .05 * s, -.01], [-.075 * s, y + top, -.03]], .011 * s, color)];
}
export function sack(s, r, open = true) {
  const g = lathe([[.001, .004], [.2, .004], [.255, .1], [.245, .28], [.21, .44], [.17, .54], [.185, .6], [.2, .625], [.17, .62], [.15, .55], [.001, .5]], 0xd8d4c8, 'sack', 22); const ph = r() * 6;
  warp(g, v => { const a = Math.atan2(v.z, v.x), k = 1 + (.09 * sin(a * 3 + ph + v.y * 9) + .06 * sin(a * 7 - v.y * 23)) * min(1, v.y * 5); v.x *= k; v.z *= k * .92; v.y *= 1 + .05 * sin(a * 2 + ph); });
  const l = [g.scale(s, s, s)]; if (open) for (let i = 0; i < 9; i++) l.push(...put(bottle(r), (r() - .5) * .2 * s, (.47 + r() * .08) * s, (r() - .5) * .2 * s, 0).map(q => q)); return l;
}
export function bottle(r, lying = true) {
  const col = [0x7fb3a0, 0xbcd8e6, 0x6d9a52, 0xd8e2e6, 0x4f6f8a][r() * 5 | 0];
  const l = [lathe([[.001, 0], [.03, 0], [.034, .012], [.031, .06], [.034, .07], [.034, .15], [.013, .2], [.012, .225], [.001, .225]], col, 'plain', 10), cyl(.014, .014, .016, [0x2255aa, 0xaa3322, 0xdddddd][r() * 3 | 0], 'plain', 0, .232, 0, 10), cyl(.0348, .0348, .045, 0xcfc4a8, 'plain', 0, .105, 0, 10, true)];
  if (lying) { const a = r() * TAU; l.forEach(g => g.rotateZ(PI / 2 - .05).translate(.11, .034, 0).rotateY(a)); } return l;
}
export function bedding(r) { // folded blankets and a rolled mat
  const l = []; let y = 0;
  for (const [cell, tint, h] of [['wool', 0x9a8f86, .085], ['check', 0xa89c90, .07], ['wool', 0x788090, .06]]) { const g = new THREE.BoxGeometry(.66, h, .46, 14, 3, 10); warp(g, v => { const ex = abs(v.x) / .33, ez = abs(v.z) / .23; v.y *= 1 - .45 * max(ex ** 5, ez ** 5); v.y += .008 * noise(v.x * 3, y, v.z * 3); }); l.push(skin(g, tint, cell).rotateY((r() - .5) * .14).translate(0, y + h / 2, 0)); y += h * .86; }
  l.push(skin(new THREE.CylinderGeometry(.085, .085, .62, 18, 6).rotateZ(PI / 2), 0x8a8a6a, 'check').translate(0, y + .075, -.03)); for (const x of [-.18, .18]) l.push(skin(new THREE.TorusGeometry(.087, .008, 6, 18).rotateY(PI / 2), 0x4a3a2a).translate(x, y + .075, -.03));
  return l;
}
export function handcart(r) { // a flat hand cart on two bicycle wheels, loaded with flattened boxes and a tied sack
  const l = [];
  for (let i = 0; i < 6; i++) l.push(box(.14, .035, 1.5, [0x9a7a55, 0x8a6a48, 0xa08862][i % 3], 'wood', -.37 + i * .148, .56, 0));
  for (const x of [-.45, .45]) { l.push(box(.05, .08, 1.55, 0x2f6a78, 'wood', x, .53, 0), tube([[x, .53, -.75], [x * .9, .62, -1.05], [x * .72, .72, -1.3]], .022, 0x6b5a40, 'wood', 8), box(.04, .16, .04, 0x3a3a3a, 'rust', x, .66, .72)); l.push(tube([[x, .55, .5], [x, .03, .62]], .02, 0x555a5a, 'rust', 4));
    const w = []; w.push(skin(new THREE.TorusGeometry(.3, .028, 8, 30), 0x151515), skin(new THREE.TorusGeometry(.268, .011, 6, 30), 0xb0b0a8, 'rust'), cyl(.035, .035, .09, 0x808080, 'rust').rotateX(PI / 2));
    for (let i = 0; i < 16; i++) w.push(cyl(.0035, .0035, .53, 0x9a9a92, 'rust', 0, 0, 0, 4).rotateZ(i / 16 * PI));
    l.push(...put(w, x * 1.17, .33, .1, PI / 2)); }
  l.push(tube([[-.53, .33, .1], [.53, .33, .1]], .014, 0x444444, 'rust', 2), box(.9, .04, .04, 0x2f6a78, 'wood', 0, .72, .72));
  let y = .58; for (let i = 0; i < 6; i++) { const h = .022 + r() * .012; l.push(box(.55 + r() * .25, h, .7 + r() * .4, [0xd9cdbb, 0xc4b49a, 0xb8a888][i % 3], 'card', (r() - .5) * .1, y + h / 2, .14 + (r() - .5) * .12).rotateY((r() - .5) * .08)); y += h + .002; }
  l.push(...put(sack(.82, r, false), 0, y - .02, -.33, 1), tube([[-.45, .58, .35], [0, y + .06, .33], [.45, .58, .35]], .006, 0x3a5a7a, 'plain', 12, 4));
  return l;
}
export function tinFire() { // a cooking-oil tin with air holes, sticks and embers in it
  const l = [skin(new THREE.CylinderGeometry(.15, .145, .32, 20, 1, true), 0x8a7a68, 'rust').translate(0, .16, 0), skin(new THREE.TorusGeometry(.151, .009, 6, 24).rotateX(PI / 2), 0x5a4a40, 'rust').translate(0, .32, 0), cyl(.14, .14, .02, 0x140a06, 'plain', 0, .05, 0)];
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; l.push(skin(new THREE.CircleGeometry(.022, 8), 0xff7a1a, 'plain', 1, .5).translate(0, 0, .1496).rotateY(a).translate(0, .09, 0)); }
  for (let i = 0; i < 5; i++) { const a = i * 1.35; l.push(tube([[cos(a) * .05, .1, sin(a) * .05], [cos(a) * .16, .42 + .04 * (i % 3), sin(a) * .16]], .012, 0x3a2414, 'wood', 3, 5)); }
  for (const [x, z] of [[-.2, .02], [.17, .12], [.03, -.2]]) l.push(box(.07, .1, .11, 0x8a4a38, 'plain', x, .05, z));
  return l;
}
export function flames() { // [mesh group, update(t)]
  const M = mats(), g = new THREE.Group(), list = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.17, .3).translate(0, .14, 0), M.flame); m.rotation.y = i * PI / 4; m.position.set((i % 2 - .5) * .06, .2, (floor(i / 2) - .5) * .06); g.add(m); list.push(m); }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-PI / 2), M.glow); glow.position.y = .03; g.add(glow);
  return [g, t => { list.forEach((m, i) => { m.scale.set(.85 + .2 * sin(t * 9.1 + i * 2), .75 + .3 * sin(t * 12.7 + i * 1.7) * sin(t * 5.3 + i), 1); m.rotation.y = i * PI / 4 + .25 * sin(t * 2.3 + i); }); glow.scale.setScalar(.93 + .07 * sin(t * 11) * sin(t * 6.7)); }];
}
export function glassTea(full = true) { return [cyl(.029, .023, full ? .058 : .012, 0x8a2e08, 'plain', 0, full ? .032 : .008, 0, 12), skin(new THREE.CylinderGeometry(.032, .025, .09, 14, 1, true), 0xdfe8e4).translate(0, .046, 0), skin(new THREE.TorusGeometry(.032, .0022, 5, 18).rotateX(PI / 2), 0xf4faf8).translate(0, .091, 0)]; }
export function teapot() { return [lathe([[.001, 0], [.07, 0], [.095, .04], [.09, .085], [.055, .12], [.05, .13], [.001, .135]], 0x8a96a0, 'rust'), cyl(.014, .02, .03, 0x333333, 'plain', 0, .145, 0, 8), tube([[.08, .045, 0], [.13, .08, 0], [.155, .13, 0]], .013, 0x7a8690, 'rust', 8), tube([[-.07, .1, 0], [-.135, .095, 0], [-.135, .045, 0], [-.085, .03, 0]], .009, 0x222222, 'plain', 10)]; }
export function bread(r) { return [skin(new THREE.SphereGeometry(.09, 18, 10).scale(1, .2, 1), 0xc4904e, 'fur', .3).rotateY(r() * 6).translate(0, .018, 0)]; }
export function newspaper() { return [box(.42, .006, .3, 0xd8d4c8, 'plain', 0, .004, 0)]; }
export function chair() { // a white plastic chair that has seen many summers
  const l = [box(.42, .04, .4, 0xd8d4c6, 'plain', 0, .45, 0)];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) l.push(tube([[x * .22, 0, z * .21], [x * .18, .45, z * .17]], .022, 0xd0ccbe, 'plain', 3, 6));
  for (const x of [-.18, .18]) { l.push(tube([[x, .45, -.18], [x * 1.05, .7, -.22], [x, .9, -.25]], .022, 0xd4d0c2, 'plain', 8, 6), tube([[x * 1.1, .46, .15], [x * 1.22, .66, .08], [x * 1.15, .66, -.19]], .019, 0xd0ccbe, 'plain', 10, 6)); }
  for (const y of [.68, .77, .86]) l.push(box(.37, .05, .018, 0xd8d4c6, 'plain', 0, y, -.235));
  return l;
}
export function bucket(r) { return [lathe([[.001, 0], [.11, 0], [.135, .24], [.145, .245], [.128, .25], [.12, .2], [.001, .19]], 0x3a6a8a, 'rust'), tube([[-.14, .23, 0], [0, .36, .03], [.14, .23, 0]], .005, 0x555555, 'rust'), skin(new THREE.CircleGeometry(.118, 18).rotateX(-PI / 2), 0x6a7a80).translate(0, .205, 0), ...put([box(.12, .045, .09, 0xc8a83a, 'wool')], .03, .25, .02, r() * 3)]; }

/** a street cat sitting, facing +z. Its tail is a separate geometry so that it can flick. */
export function cat() {
  const fur = 0xd8c8ae, ball = (rx, ry, rz, x, y, z, c = fur, tilt = 0) => skin(new THREE.SphereGeometry(1, 18, 14).scale(rx, ry, rz).rotateX(tilt).translate(x, y, z), c, 'fur');
  const body = [ball(.07, .072, .105, 0, .115, -.035, fur, -.75), ball(.052, .07, .05, 0, .14, .035), ball(.046, .05, .04, 0, .185, .055), ball(.047, .042, .043, 0, .25, .072), ball(.022, .016, .018, 0, .235, .108, 0xf2ece0)];
  for (const s of [-1, 1]) body.push(skin(new THREE.ConeGeometry(.019, .042, 8).rotateZ(-s * .25).translate(s * .028, .296, .064), 0xc8b094, 'fur'), ball(.0065, .0075, .004, s * .018, .258, .111, 0x2a3008), ball(.035, .048, .062, s * .048, .062, -.045), tube([[s * .024, .13, .062], [s * .026, .06, .075], [s * .026, .012, .08]], .016, fur, 'fur', 6, 8), ball(.019, .012, .027, s * .027, .012, .092, 0xece4d4), ball(.018, .011, .034, s * .066, .011, .0, 0xece4d4));
  body.push(ball(.006, .0045, .004, 0, .242, .126, 0x8a4a44));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) body.push(tube([[s * .012, .234 - i * .004, .122], [s * .062, .238 - i * .012, .112]], .0006, 0xffffff, 'plain', 2, 3));
  const tail = [tube([[0, .05, -.11], [.07, .02, -.14], [.135, .018, -.08], [.14, .02, .02], [.1, .022, .08]], .0165, 0xc8b498, 'fur', 24, 8), ball(.0165, .0165, .0165, .1, .022, .08, 0xb89c7c)];
  return { body: merge(body), tail: merge(tail) };
}

/** a blanket over a sleeper: cap = [[ax,ay,az, bx,by,bz, radius]] capsules of the body in local space; hem = [x0, x1, z0, z1] */
export function blanket(caps, [x0, x1, z0, z1], cell, tint, r) {
  const NX = 34, NZ = 52, H = new Float32Array((NX + 1) * (NZ + 1)), ph = r() * 6;
  const hAt = (x, z) => { let h = .02; for (const [ax, ay, az, bx, by, bz, rad] of caps) { const dx = bx - ax, dz = bz - az, t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = hypot(x - ax - dx * t, z - az - dz * t), R = rad * 1.5; if (d < R) h = max(h, ay + (by - ay) * t + rad * (d < rad * .6 ? 1 : cos((d - rad * .6) / (R - rad * .6) * PI / 2)) - rad * max(0, (d - rad) / (R - rad)) * 1.2); } return h; };
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) H[j * (NX + 1) + i] = hAt(x0 + (x1 - x0) * i / NX, z0 + (z1 - z0) * j / NZ);
  // cloth does not follow hollows: relax upwards only, so it hangs from the high places
  for (let it = 0; it < 14; it++) for (let j = 1; j < NZ; j++) for (let i = 1; i < NX; i++) { const k = j * (NX + 1) + i, a = (H[k - 1] + H[k + 1] + H[k - NX - 1] + H[k + NX + 1]) / 4; if (a > H[k]) H[k] += (a - H[k]) * .85; }
  const g = new THREE.PlaneGeometry(1, 1, NX, NZ), P = g.attributes.position;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i, u = i / NX, v = j / NZ, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * v, e = min(1, min(u, 1 - u) * 9, min(v, 1 - v) * 12);
    let y = H[k]; y = .02 + (y - .02) * (.25 + .75 * Math.sqrt(e)) + .014 * sin(x * 26 + z * 9 + ph) * sin(z * 17 - x * 6) * (.4 + .6 * e) + .006 * noise(x * 4, ph, z * 4);
    P.setXYZ(k, x + .025 * sin(v * 17 + ph) * (1 - e), max(.018, y), z + .02 * sin(u * 13 + ph) * (1 - e)); }
  g.computeVertexNormals(); const n = g.attributes.normal; if (n.getY(floor(P.count / 2)) < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); }
  return skin(g, tint, cell, 1, .06);
}
