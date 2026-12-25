// What the new characters hold: small solid things made in code, one shared geometry per kind, vertex coloured.
// Geometry is in "hand space": origin in the palm, +y up, +z the way the person faces; positive x is his left.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
const { sin, cos, PI } = Math;

const C = new THREE.Color();
export function paint(g, color, shade = 0) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); C.set(color); const P = g.attributes.position, a = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const k = 1 + shade * (sin(P.getX(i) * 310 + P.getY(i) * 170) * sin(P.getZ(i) * 230 - P.getY(i) * 90)); a.set([C.r * k, C.g * k, C.b * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const box = (w, h, d, c, x = 0, y = 0, z = 0, sh = .05) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, sh);
const cyl = (r0, r1, h, c, x = 0, y = 0, z = 0, n = 12, open = false) => paint(new THREE.CylinderGeometry(r0, r1, h, n, 1, open).translate(x, y, z), c, .04);
const ball = (r, c, x = 0, y = 0, z = 0) => paint(new THREE.SphereGeometry(r, 9, 7).translate(x, y, z), c, .05);
const tube = (pts, r, c, seg = 20) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 5), c, .04);
// a cloth strip hanging from the fist: a ribbon along pts, with soft ripples, both faces
export function ribbon(pts, width, color, ripple = .012, nu = 8) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = 24, pos = [], idx = [], side = new THREE.Vector3(1, 0, 0), q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const t = i / n, p = curve.getPoint(t); for (let j = 0; j <= nu; j++) { const s = j / nu - .5; q.copy(p).addScaledVector(side, s * width * (1 - .12 * sin(t * PI))); q.z += ripple * sin(s * 17 + t * 9) * t + ripple * .6 * sin(s * 31 - t * 14); q.y += ripple * .5 * cos(s * 13) * t; pos.push(q.x, q.y, q.z); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1, a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals();
  const col = new Float32Array(f.attributes.position.count * 3); C.set(color); for (let i = 0; i < f.attributes.position.count; i++) { const y = f.attributes.position.getY(i), k = sin(y * 260) > .86 ? .72 : 1 + .06 * sin(y * 900) * sin(f.attributes.position.getX(i) * 700); col.set([C.r * k, C.g * k, C.b * k], i * 3); }
  f.setAttribute('color', new THREE.BufferAttribute(col, 3)); return f;
}

function notes(n, color) { const list = []; for (let i = 0; i < n; i++) list.push(paint(new THREE.BoxGeometry(.066, .0015, .14).rotateX(-.5).rotateY((i - n / 2) * .09).translate((i - n / 2) * .004, .012 + i * .0024, .03), i % 3 ? color : 0xb59a86, .18)); list.push(paint(new THREE.BoxGeometry(.072, .006, .02).rotateX(-.5).translate(0, .025, .02), 0x8a4a30)); return list; }

const MAKE = {
  money: () => notes(9, 0x9aab86),
  note: () => [paint(new THREE.BoxGeometry(.068, .0012, .14).rotateX(-.6).translate(0, .02, .04), 0xa9b99a, .2)],
  coin: () => [cyl(.012, .012, .003, 0xc9b26a, 0, .015, .02)],
  notebook: () => [box(.11, .016, .155, 0x3a2418, 0, .012, .03), box(.102, .013, .146, 0xe9e2cc, .004, .016, .03, .03), box(.11, .002, .155, 0x2c1a12, 0, .023, .03), box(.012, .004, .16, 0x8a2a1e, -.036, .025, .03)],
  pen: () => [paint(new THREE.CylinderGeometry(.0042, .0042, .14, 8).rotateX(.9).translate(0, .025, .02), 0x1c3a7a), paint(new THREE.CylinderGeometry(.0052, .0052, .03, 8).rotateX(.9).translate(0, .065, .07), 0x101010)],
  beads: () => { const l = []; for (let i = 0; i < 33; i++) { const a = i / 33 * PI * 2; l.push(ball(.0075, i % 11 ? 0x7a3c14 : 0xc8a060, sin(a) * .034 * (1 - .25 * (1 - cos(a)) / 2), -.075 + cos(a) * .082, .012 + .006 * sin(3 * a))); } l.push(ball(.01, 0x3a1c0c, 0, -.165, .012), tube([[0, -.168, .012], [.004, -.2, .012]], .0045, 0x5a1a14, 4)); return l; },
  whistle: () => [paint(new THREE.CylinderGeometry(.0105, .0105, .022, 12).rotateZ(PI / 2).translate(0, .012, .025), 0xb9bcc0), box(.02, .012, .03, 0xb9bcc0, 0, .017, .048), tube([[0, .012, .02], [.02, -.03, .01], [-.005, -.08, -.01], [.01, -.02, -.02], [0, .01, .01]], .0018, 0x1a1a1a, 24)],
  towel: () => [ribbon([[0, -.23, .02], [0, -.08, .025], [0, .015, .02], [0, .03, .0], [0, -.04, -.028], [0, -.19, -.03]], .11, 0xd6c49a, .009)],
  rag: () => [ribbon([[0, -.12, .02], [0, .01, .02], [0, .015, -.01], [0, -.09, -.02]], .1, 0x9a3a2a, .012)],
  glass: () => [cyl(.029, .022, .056, 0x7a2a0c, 0, .032, .02), cyl(.031, .0295, .03, 0xc7cfcb, 0, .075, .02, 14, true), cyl(.031, .031, .002, 0xc7cfcb, 0, .09, .02, 14, true)],
  bottle: () => [cyl(.032, .034, .16, 0x3f7a4a, 0, .03, .02), cyl(.013, .03, .05, 0x3f7a4a, 0, .135, .02), cyl(.014, .014, .018, 0xd8d8d8, 0, .168, .02), cyl(.0345, .0345, .05, 0xd9d4c0, 0, .025, .02)],
  bread: () => [paint(new THREE.SphereGeometry(.082, 16, 10).scale(1, .26, 1).rotateX(-.5).translate(0, .02, .05), 0xbd8a48, .22), paint(new THREE.TorusGeometry(.05, .006, 6, 16).rotateX(PI / 2 - .5).translate(0, .034, .055), 0x8a5a28, .3)],
  sandwich: () => [paint(new THREE.CylinderGeometry(.028, .02, .13, 12).rotateX(.35).translate(0, .045, .035), 0xe6dcc4, .12), paint(new THREE.SphereGeometry(.03, 10, 8).scale(1, .9, .8).translate(0, .115, .06), 0xb98440, .35)],
  can: () => [cyl(.033, .033, .11, 0x8d8a84, 0, .03, .02), cyl(.034, .034, .05, 0x8a3428, 0, .03, .02)],
  phone: () => [box(.07, .145, .009, 0x0c0d10, 0, .05, .03)],
  stick: () => [paint(new THREE.CylinderGeometry(.012, .009, .7, 7).rotateX(1.15).translate(0, -.08, .28), 0x4a3422, .2)],
  cardboard: () => [box(.42, .5, .012, 0x9a7a4e, 0, -.18, .05, .12)],
};
const CACHE = {};
export const PROPS = Object.keys(MAKE);
export function propGeo(name) { if (!MAKE[name]) return null; return CACHE[name] ||= mergeGeometries(MAKE[name]()); }
let MAT = null;
export const propMat = () => MAT ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .05, side: THREE.DoubleSide });
export const PROP_METAL = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .75 });
